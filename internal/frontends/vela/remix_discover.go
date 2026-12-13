package vela

import (
	"context"
	"net/http"
	"slices"
	"time"

	"github.com/braedonsaunders/ether/internal/frontend"
)

type tasteItem struct {
	title frontend.Title
	weight int
}

// Use actual watch state and explicit likes. Dislike overrides any older signal.
func affinityPicks(pool []frontend.Title, states map[frontend.RatingKey]frontend.WatchStatus, visible map[frontend.RatingKey]bool, limit int) []frontend.Title {
	var seeds []tasteItem
	for _, t := range pool {
		s := states[t.Key]
		if s.IsNotInterested || t.Adult || (s.UserRating > 0 && s.UserRating < 7) {
			continue
		}
		weight := 0
		switch {
		case s.IsFavorite || thumbsUp(s):
			weight = 5
		case s.ViewCount > 0:
			weight = 3
		case s.InWatchlist || s.ViewOffset > 0:
			weight = 1
		}
		if weight > 0 {
			seeds = append(seeds, tasteItem{t,weight})
		}
	}
	var ranked []tasteItem
	for _, t := range pool {
		s := states[t.Key]
		if t.Adult || t.PosterPath == "" || visible[t.Key] || t.IsFutureRelease(time.Now()) || s.IsNotInterested || s.UserRating != 0 || s.IsFavorite || s.InWatchlist || s.ViewCount > 0 || s.ViewOffset > 0 {
			continue
		}
		total := 0
		for _, seed := range seeds {
			shared := 0
			for _, g := range t.Genres {
				if g != "" && slices.Contains(seed.title.Genres,g) { shared++ }
			}
			n, _ := remixAffinity(seed.title,t)
			if shared > 0 || n > 0 {
				total += seed.weight * (shared*2 + min(n,12))
			}
		}
		if total > 0 { ranked = append(ranked, tasteItem{t,total}) }
	}
	slices.SortStableFunc(ranked,func(a,b tasteItem) int { return b.weight-a.weight })
	var out []frontend.Title
	for _, item := range ranked[:min(limit,len(ranked))] { out = append(out,item.title) }
	return out
}

func (i *instance) personalPicks(r *http.Request,v *frontend.Viewer,rows []frontend.Row) []frontend.Row {
	ctx,cancel := context.WithTimeout(i.host.Experience.NoProviderWait(r.Context()), 240*time.Millisecond)
	defer cancel()
	dev := requestDevice(r)
	seen, visible := map[frontend.RatingKey]bool{},map[frontend.RatingKey]bool{}
	var pool []frontend.Title
	var keys []frontend.RatingKey
	add := func(t frontend.Title) {
		if t.Key == 0 || seen[t.Key] || (t.Type != frontend.TypeMovie && t.Type != frontend.TypeShow) { return }
		seen[t.Key]=true
		keys=append(keys,t.Key)
		pool=append(pool,t)
	}
	for _,row:=range rows {
		for _, t:=range row.Items { visible[t.Key]=true; if row.Purpose==frontend.RowWatchlist || row.Purpose==frontend.RowContinue { add(t) } }
		for _,e:=range row.Entries { if e.Title!=nil { visible[e.Title.Key]=true; if row.Purpose==frontend.RowWatchlist || row.Purpose==frontend.RowContinue { add(*e.Title) } } }
	}
	views,err:=i.host.Experience.Views(ctx,v)
	if err!=nil { return rows }
	yes:=true
	for _,view:=range views {
		if !personalView(view) || ctx.Err()!=nil { continue }
		read:=func(q frontend.ItemQuery) {
			if ctx.Err()!=nil { return }
			if page,e:=i.host.Experience.LibraryItems(ctx,v,dev,view.ID,q); e==nil {
				for _,t:=range page.Items { add(t) }
			}
		}
		if i.offersFavorites() { read(frontend.ItemQuery{Limit:12,NoTotal:true,Favorite:&yes}) }
		read(frontend.ItemQuery{Limit:12,NoTotal:true,Watched:&yes,Sort:"lastViewed",Desc:true})
		q:=frontend.ItemQuery{Limit:64,NoTotal:true,Sort:"popularity",Desc:true}
		q.Filter.MinRating,q.Filter.MinVotes=6.5,1000
		if view.Type==frontend.TypeShow { q.Filter.MinRating,q.Filter.MinVotes=7,500 }
		read(q)
	}
	if len(keys)==0 || ctx.Err()!=nil { return rows }
	states,err:=i.host.Experience.UserData(ctx,v,keys)
	if err!=nil { return rows }
	result:=affinityPicks(pool,states,visible,min(rowItemLimit(r),14))
	if len(result)==0 { return rows }
	at:=slices.IndexFunc(rows,func(row frontend.Row) bool { n,_:=personalRank(row.Purpose);return n==3 })
	if at<0 { at=len(rows) }
	const id="remix-personal-picks"
	return slices.Insert(rows,at,frontend.Row{ID:id,Key:id,Title:"Pour toi",Purpose:frontend.RowRecommendation,Items:result})
}
