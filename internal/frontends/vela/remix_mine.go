package vela

import (
	"context"
	"encoding/json"
	"net/http"
	"os"
	"strconv"
	"time"

	"github.com/braedonsaunders/ether/internal/core"
	"github.com/braedonsaunders/ether/internal/frontend"
	"github.com/braedonsaunders/ether/internal/frontend/kit/ids"
)

type myRequest struct {
	Status int
	Is4k bool
	CreatedAt time.Time
	RequestedBy struct{ ID int64 }
	Media struct {
		TmdbID int64
		MediaType string
		Status,Status4k int
	}
	Seasons []seerrSeason
}

func (q myRequest) allowedKey(user int64) core.RatingKey {
	id:=q.Media.TmdbID
	if user<=1 || q.RequestedBy.ID!=user || id<=0 || id>=100000000 {return 0}
	switch q.Media.MediaType {
	case "movie": return core.MovieKey(id)
	case "tv": return core.ShowKey(id)
	}
	return 0
}

func (q myRequest) state() string {
	switch q.Status {
	case 3: return "declined"
	case 4: return "failed"
	}
	status:=q.Media.Status
	if q.Is4k { status=q.Media.Status4k }
	switch status {
	case 5: return "available"
	case 4: return "partial"
	}
	switch q.Status {
	case 1: return "pending"
	case 2: return "processing"
	case 5: return "completed"
	}
	return "unknown"
}

func listSeerr(ctx context.Context,user int64,offset int) ([]myRequest,bool) {
	base:=seerrBase()
	if user<=1 || base=="" {return nil,false}
	var me struct{ID int64}
	if seerrCall(ctx,user,base+"/auth/me",nil,&me)!=nil || me.ID!=user {return nil,false}
	var result struct{ Results []myRequest }
	endpoint:=base+"/user/"+strconv.FormatInt(user,10)+"/requests?take=21&skip="+strconv.Itoa(offset)
	if seerrCall(ctx,user,endpoint,nil,&result)!=nil || result.Results==nil {return nil,false}
	return result.Results,true
}

// Seerr can know about restricted titles. Only pass through cards that also
// belong to a library visible to this viewer. No user or query proxy.
func (i *instance) remixMine(w http.ResponseWriter,r *http.Request) {
	w.Header().Set("Cache-Control","private, no-store")
	v,_,err:=i.viewer(r)
	if err!=nil {fail(w,err,r);return}
	user:=requestAccount(v.ID)
	offset,err:=strconv.Atoi(r.URL.Query().Get("offset"))
	if user==0 || err!=nil || offset<0 || offset>10000 || offset%20!=0 {
		problem(w,404,"not-found","not_found");return
	}
	ctx,cancel:=context.WithTimeout(i.host.Experience.NoProviderWait(r.Context()),8*time.Second)
	defer cancel()
	raw,ok:=listSeerr(ctx,user,offset)
	if !ok {problem(w,503,"transient","not_available");return}
	chunk:=raw[:min(20,len(raw))]
	var keys []frontend.RatingKey
	for _,q:=range chunk {if k:=q.allowedKey(user);k!=0 {keys=append(keys,k)}}
	found:=map[frontend.RatingKey]string{}
	if len(keys)>0 {
		views,e:=i.host.Experience.Views(ctx,v)
		if e!=nil {fail(w,e,r);return}
		for _,view:=range views {
			if !personalView(view) {continue}
			query:=frontend.ItemQuery{Limit:len(keys),NoTotal:true}
			query.Filter.IncludeKeys=keys
			page,e:=i.host.Experience.LibraryItems(ctx,v,requestDevice(r),view.ID,query)
			if e!=nil {fail(w,e,r);return}
			for _,t:=range page.Items {if !t.Adult && t.Type==view.Type {found[t.Key]=t.Title}}
		}
	}
	items:=[]object{}
	for _,q:=range chunk {
		k:=q.allowedKey(user)
		if k==0 || found[k]=="" {continue}
		seasons:=[]int{}
		for _,s:=range q.Seasons {if s.SeasonNumber>0 && s.SeasonNumber<1000 {seasons=append(seasons,s.SeasonNumber)}}
		date:=""
		if !q.CreatedAt.IsZero(){date=q.CreatedAt.Format("02/01/2006")}
		items=append(items,object{"id":ids.RatingKeyGUID(k),"name":found[k],"date":date,"state":q.state(),"seasons":seasons,"uhd":q.Is4k})
	}
	w.Header().Set("Content-Type","application/json")
	_ = json.NewEncoder(w).Encode(object{"items":items,"more":len(raw)>20 && offset<10000,"preview":os.Getenv("VELA_SEERR_SUBMIT")!="1"})
}
