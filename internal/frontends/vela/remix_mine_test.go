package vela

import (
	"context"
	"fmt"
	"net/http"
	"net/http/httptest"
	"testing"
)

func TestRemixMine(t *testing.T) {
	s:=httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter,r *http.Request){
		if r.Method!="GET" || r.Header.Get("X-Api-User")!="9" { t.Error("identity or method") }
		switch r.URL.RequestURI() {
		case "/api/v1/auth/me": fmt.Fprint(w,`{"id":9}`)
		case "/api/v1/user/9/requests?take=21&skip=20": fmt.Fprint(w,`{"results":[{"requestedBy":{"id":9},"is4k":true,"media":{"tmdbId":12,"mediaType":"movie","status":5,"status4k":3},"status":2}]}`)
		default: t.Error("unexpected route")
		}
	}))
	defer s.Close()
	t.Setenv("VELA_SEERR_URL",s.URL)
	t.Setenv("VELA_SEERR_KEY","fixture")
	rows,ok:=listSeerr(context.Background(),9,20)
	if !ok || len(rows)!=1 || rows[0].allowedKey(9)==0 || rows[0].allowedKey(10)!=0 || rows[0].state()!="processing" {t.Fatal("request scope or status")}
	rows[0].Status=3
	if rows[0].state()!="declined"{t.Fatal("declined")}
}
