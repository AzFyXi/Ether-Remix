package vela

import (
	"testing"
	"github.com/braedonsaunders/ether/internal/frontend"
)

func TestRemixPersonalPicks(t *testing.T) {
	movie:=func(k frontend.RatingKey,g string) frontend.Title {
		return frontend.Title{Key:k,Genres:[]string{g},PosterPath:"/poster",Type:frontend.TypeMovie}
	}
	pool:=[]frontend.Title{movie(1,"romance"),movie(2,"thriller"),movie(3,"romance"),movie(4,"thriller"),movie(5,"thriller")}
	states:=map[frontend.RatingKey]frontend.WatchStatus{1:{ViewCount:1},2:{IsFavorite:true},5:{IsNotInterested:true}}
	got:=affinityPicks(pool,states,nil,14)
	if len(got)!=2 || got[0].Key!=4 || got[1].Key!=3 { t.Fatal("incorrect ranking or exclusions") }
	if len(affinityPicks(pool,nil,nil,14))!=0 { t.Fatal("empty history must not invent affinities") }
	states[2]=frontend.WatchStatus{UserRating:9}
	if got=affinityPicks(pool,states,map[frontend.RatingKey]bool{4:true},14); len(got)!=1 || got[0].Key!=3 { t.Fatal("duplicate visible pick") }
}
