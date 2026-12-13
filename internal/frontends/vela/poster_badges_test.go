package vela

import (
	"bytes"
	"image"
	"image/png"
	"net/http/httptest"
	"strconv"
	"testing"

	"github.com/braedonsaunders/ether/internal/frontend"
)

func TestPosterBadges(t *testing.T) {
	was := posterOptIn
	defer func(){ posterOptIn = was }()
	posterOptIn = true
	scores := []frontend.RatingScore{
		{Source:"popcorn",Value:12,Scale:100},
		{Source:"tomatoes",Value:97,Scale:100},
		{Source:"tmdb",Value:80,Scale:100},
	}
	if got:=badgeScores(scores); got.critic!="97%" || got.tmdb!="8,0" {
		t.Fatalf("wrong labels: %+v",got)
	}
	if got:=badgeScores([]frontend.RatingScore{{Source:"tomatoes",Value:101,Scale:100},{Source:"tmdb",Scale:0}}); got!=(posterScores{}) {
		t.Fatal("invalid ratings must be hidden")
	}
	art:=[]object{{"kind":frontend.ImagePoster,"sizes":[]object{{"url":"/vela/v0/images/test1?w=214&h=750"}}}}
	rememberPosters(art,scores)
	r:=httptest.NewRequest("GET","/vela/v0/images/test1?w=214&h=750",nil)
	r.SetPathValue("secret","test1")
	w:=httptest.NewRecorder()
	q:=r.URL.Query()
	out:=posterResponse(w,r,q)
	if out==w || q.Get("w")!="500" || q.Get("h")!="750" { t.Fatal("wrong variant") }
	var src bytes.Buffer
	if err:=png.Encode(&src,image.NewRGBA(image.Rect(0,0,480,720))); err!=nil { t.Fatal(err) }
	out.Header().Set("Content-Type","image/png")
	out.Header().Set("Content-Length",strconv.Itoa(src.Len()))
	if n,err:=out.Write(src.Bytes()); err!=nil || n!=src.Len(){ t.Fatal(n,err) }
	img,kind,err:=image.Decode(bytes.NewReader(w.Body.Bytes()))
	if err!=nil || kind!="jpeg" || img.Bounds()!=image.Rect(0,0,480,720){ t.Fatal(kind,err) }
	red, gold:=0,0
	for y:=600;y<720;y++{
		for x:=325;x<480;x++{
			rr,g,b,_:=img.At(x,y).RGBA()
			if rr>44000 && g<28000 && b<24000 && y<660 { red++ }
			if rr>45000 && g>35000 && b<20000 && y>=660 { gold++ }
		}
	}
	if red<80 || gold<80 { t.Fatalf("unreadable badges: red %d gold %d",red,gold) }
	if !bytes.Equal(badgeImage(src.Bytes(),badgeScores(scores),true),w.Body.Bytes()) { t.Fatal("repeated render changed") }
	r.SetPathValue("secret","other")
	if posterResponse(w,r,q)!=w { t.Fatal("wrong scope") }
	r.SetPathValue("secret","test1")
	posterOptIn=false
	if posterResponse(w,r,q)!=w { t.Fatal("flag must disable the feature") }
}

func TestNASBadgeCacheAndRatings(t *testing.T) {
	old := imdbBadges
	defer func() { imdbBadges = old }()
	imdbBadges = true
	scores := badgeScores([]frontend.RatingScore{{Source: "imdb", Value: 8.3, Scale: 10}, {Source: "tmdb", Value: 8, Scale: 10}})
	if !scores.imdb || scores.tmdb != "IMDb 8,3" {
		t.Fatal("IMDb and TMDB must stay distinct")
	}
	var src bytes.Buffer
	if err := png.Encode(&src, image.NewRGBA(image.Rect(0, 0, 480, 720))); err != nil {
		t.Fatal(err)
	}
	scores.hint = "NAS"
	owner := badgeImage(src.Bytes(), scores, true)
	scores.hint = "?"
	guest := badgeImage(src.Bytes(), scores, true)
	if len(owner) == 0 || len(guest) == 0 || bytes.Equal(owner, guest) {
		t.Fatal("poster hint must participate in the cache key")
	}
}
