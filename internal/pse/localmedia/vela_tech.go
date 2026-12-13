package localmedia

import (
	"context"
	"database/sql"
	"encoding/json"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"sync"
	"time"

	"github.com/braedonsaunders/ether/internal/core"
	"github.com/braedonsaunders/ether/internal/pse/mediaaccess"
)

type techFile struct{ id, size, modified int64 }
var techCache sync.Map
var techSlots = make(chan struct{},2)

type techStream struct {
	Kind string `json:"codec_type"`
	Width, Height int
	Transfer string `json:"color_transfer"`
	Profile string
	Tags struct{ Language string }
	Disposition struct { Cover int `json:"attached_pic"` }
	Extra []struct{ Type string `json:"side_data_type"` } `json:"side_data_list"`
}

func techLabels(streams []techStream) []string {
	var res string
	var hdr, atmos, fr bool
	for _,s:=range streams {
		switch s.Kind {
		case "video":
			if s.Disposition.Cover!=0 || s.Width<=0 || s.Height<=0 || res!="" { continue }
			switch {
			case s.Width>=3800 || s.Height>=2160: res="4K"
			case s.Width>=1900 || s.Height>=1080: res="1080p"
			case s.Width>=1280 || s.Height>=720: res="720p"
			}
			hdr=s.Transfer=="smpte2084" || s.Transfer=="arib-std-b67"
			for _,x:=range s.Extra { if strings.Contains(x.Type,"DOVI"){hdr=true} }
		case "audio":
			lang:=strings.ToLower(strings.Split(strings.ReplaceAll(s.Tags.Language,"_","-"),"-")[0])
			fr=fr || lang=="fr" || lang=="fra" || lang=="fre"
			atmos=atmos || strings.Contains(strings.ToLower(s.Profile),"atmos")
		}
	}
	out:=[]string{}
	if res!="" {out=append(out,res)}
	if hdr {out=append(out,"HDR")}
	if atmos {out=append(out,"Dolby Atmos")}
	if fr {out=append(out,"VF")}
	return out
}

// Called on demand for the local playback choice. Check access and reopen
// the indexed, confined file before trusting a cached probe. Never send paths.
func VideoLabels(ctx context.Context, db *sql.DB, v *core.Viewer, key core.RatingKey) ([]string,bool) {
	if v==nil || v.ID<=0 || db==nil || key<=0 {return nil,false}
	ctx=core.WithCatalogViewer(ctx,v)
	var id int64
	if err:=db.QueryRowContext(ctx,"SELECT id FROM pse_local_files WHERE title_key=? AND kind='video' AND "+mediaaccess.Predicate("'local:'||root_id",v.ID)+" ORDER BY size DESC,id LIMIT 1",key).Scan(&id); err!=nil {return nil,false}
	f,meta,err:=(&Library{DB:db}).Open(ctx,id)
	if err!=nil {return nil,false}
	defer f.Close()
	k:=techFile{id,meta.Size,meta.Modified}
	if entry,ok:=techCache.Load(k);ok {return entry.([]string),true}
	select {case techSlots<-struct{}{}: defer func(){<-techSlots}(); default: return nil,true}
	ctx,cancel:=context.WithTimeout(ctx,4500*time.Millisecond)
	defer cancel()
	probe:="ffprobe"
	if exe,e:=os.Executable();e==nil {
		path:=filepath.Join(filepath.Dir(exe),"ffprobe")
		if st,e:=os.Stat(path);e==nil && st.Mode().IsRegular(){probe=path}
	}
	cmd:=exec.CommandContext(ctx,probe,"-v","error","-protocol_whitelist","file","-format_whitelist","matroska,webm,mov,mp4,m4a,3gp,3g2,mj2,avi,mpegts,mpeg,asf","-probesize","8000000","-analyzeduration","4000000","-show_streams","-of","json","/proc/self/fd/3")
	cmd.ExtraFiles=[]*os.File{f}
	var out probeOutput
	cmd.Stdout=&out
	var data struct{Streams []techStream}
	if cmd.Run()!=nil || json.Unmarshal(out.Bytes(),&data)!=nil {return nil,true}
	labels:=techLabels(data.Streams)
	techCache.Store(k,labels)
	time.AfterFunc(30*time.Minute,func(){techCache.Delete(k)})
	return labels,true
}
