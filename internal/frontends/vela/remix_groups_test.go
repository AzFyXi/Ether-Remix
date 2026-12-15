package vela

import (
	"net/http/httptest"
	"testing"
	"strings"
	"github.com/braedonsaunders/ether/internal/remixanimation"
	"github.com/braedonsaunders/ether/internal/frontend"
)

func TestRemixFamily(t *testing.T) {
	t.Setenv("VELA_WEB_FR", "1")
	t.Setenv("VELA_REMIX_LIBRARY", "1")
	t.Setenv("VELA_FAMILY_CATALOG", "1")
	shows := frontend.View{ID:"2", Type:frontend.TypeShow}
	if animationTabs([]frontend.View{shows}, shows, libraryWire(shows), "anime") != "2" { t.Fatal("missing series tab") }
	for _, row := range []struct{ title frontend.Title; family, anime bool }{
		{frontend.Title{Title:"Olive et Tom", Language:"ja"}, true,false},
		{frontend.Title{Title:"Bouba", Language:"ja"}, true,false},
		{frontend.Title{Title:"Bouba Le petit ourson", Language:"ja"}, true,false},
		{frontend.Title{Title:"Olive et Tom - World Youth", Language:"ja"}, true,false},
		{frontend.Title{Title:"Les Schtroumpfs"}, true,false},
		{frontend.Title{Title:"One Piece", Language:"ja"}, false,true},
		{frontend.Title{Title:"Unknown"}, false,false},
		{frontend.Title{Genres:[]string{"Kids"}}, true,false},
		{frontend.Title{Genres:[]string{"Animation","Familial"}}, true,false},
		{frontend.Title{Genres:[]string{"Animation","Familial"}, Keywords:[]string{"hentai"}}, false,false},
		{frontend.Title{Genres:[]string{"Animation","Familial"}, Language:"ja"}, false,true},
		{frontend.Title{Title:"Bouba", Keywords:[]string{"hentai"}}, false,false},
		{frontend.Title{Title:"Les Simpson",ContentRating:"TV-14"}, false,false},
		{frontend.Title{Title:"Hentai", Language:"ja"}, false,false},
	} {
		if remixanimation.Match(row.title,"family") != row.family || remixanimation.Match(row.title,"anime") != row.anime { t.Errorf("wrong shelf for %q",row.title.Title) }
	}
	for _, mode := range []string{"family","anime"} {
		sql,args := remixanimation.SQL(mode)
		if strings.Count(sql,"?") != len(args) { t.Fatal("mismatched animation query parameters") }
	}
}

func TestRemixFolderScope(t *testing.T) {
	t.Setenv("VELA_REMIX_LIBRARY","1")
	t.Setenv("VELA_NAS_MOVIES","5101")
	main := frontend.View{ID:"1", Type:frontend.TypeMovie}
	local := frontend.View{ID:"5101", Type:frontend.TypeMovie}
	for _, v := range []frontend.View{main,local} {
		if id,_:=remixPair([]frontend.View{v},v); id!="" || len(remixNavigation([]frontend.View{v}))!=1 { t.Fatal("unpaired folder") }
	}
	views := []frontend.View{main,local}
	id, name := remixPair(views,main)
	if id!="5101" || name!="Films" || len(remixNavigation(views))!=1 { t.Fatal("merge") }
	w := libraryWire(main)
	remixOptions(w, name)
	if w["tabs"].([]object)[1]["id"]!="nas" { t.Fatal("missing tab") }
	req:=httptest.NewRequest("GET","/items?tab=nas",nil)
	if _,_,_,code:=libraryQuery(req,main,w); code!=404 { t.Fatal("unpaired tab accepted") }
}
func TestRemixCountScope(t *testing.T) {
	p := frontend.Page{Items: []frontend.Title{{Key: 1}}, Total: 100}
	if exactRemixCount(p, false) || !exactRemixCount(p, true) {
		t.Fatal("only theme membership is complete without TotalExact")
	}
	p.TotalExact = true
	if !exactRemixCount(p, false) || !exactRemixCount(frontend.Page{TotalExact: true}, false) {
		t.Fatal("exact counts including zero should be shown")
	}
	p.ScanTruncated = true
	if exactRemixCount(p, true) || exactRemixCount(p, false) {
		t.Fatal("truncated totals should never be shown")
	}
}

func TestRemixRelated(t *testing.T) {
	seed := frontend.Title{Key:1,Type:frontend.TypeMovie,Title:"Un film",Genres:[]string{"A","B"}}
	x,y,z:=seed,seed,seed
	x.Key,x.Genres=2,[]string{"A"}
	y.Key=3
	z.Key,z.Type=4,frontend.TypeShow
	got:=remixRank(seed,[]frontend.Title{seed,x,z,y,y})
	if len(got)!=2 || got[0].Key!=3 || got[1].Key!=2 { t.Fatal("ranking") }
}

func TestAnimationShelfGrants(t *testing.T) {
	t.Setenv("VELA_WEB_FR", "1")
	t.Setenv("VELA_REMIX_LIBRARY", "1")
	shelf := frontend.View{ID: "5102", Name: "Dessins animés", Type: frontend.TypeMovie}
	films := frontend.View{ID: "1", Type: frontend.TypeMovie}
	shows := frontend.View{ID: "2", Type: frontend.TypeShow}
	wire := libraryWire(shelf)
	if animationTabs([]frontend.View{shelf, films}, shelf, wire, "animseries") != "" || len(wire["tabs"].([]object)) != 2 {
		t.Fatal("folder access must not add unauthorized TV shows")
	}
	wire = libraryWire(shelf)
	if animationTabs([]frontend.View{shelf, films, shows}, shelf, wire, "animseries") != "2" || len(wire["tabs"].([]object)) != 3 {
		t.Fatal("missing authorized animation tabs")
	}
	shelf.Tabs = []frontend.ViewTab{{ID:"animseries",Kind:"view",Layout:"grid",Search:true}}
	q,_,_,code := libraryQuery(httptest.NewRequest("GET","/items?tab=animseries&query=abc",nil),shelf,wire)
	animationQuery(&q)
	if code != 0 || q.Filter.Query != "abc" || len(q.Filter.Genres)!=1 || q.Filter.Genres[0]!="Animation" {
		t.Fatal("animation filter or search lost")
	}
	shelf.Name = "Miyazaki"
	if animationTabs([]frontend.View{shelf,films},shelf,libraryWire(shelf),"animfilms")!="" {
		t.Fatal("unrelated folder changed")
	}
}
