package vela

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"
)

func TestRemixRequestReview(t *testing.T) {
	t.Setenv("VELA_SEERR_KEY", "fake")
	t.Setenv("VELA_SEERR_USERS", `{"42":7,"9":1}`)
	if requestAccount(42) != 7 || requestAccount(9) != 0 || requestAccount(10) != 0 {
		t.Fatal("account map")
	}
	for _, p := range []int64{0, 2, 32|16, 32|128, 32|256, 1024|32768} {
		if reviewOnly(p, false, false) || reviewOnly(p, false, true) {
			t.Fatal("unsafe approval", p)
		}
	}
	var posts int
	s := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Header.Get("X-Api-User") != "7" || r.Header.Get("X-Api-Key") != "fake" {
			t.Error("wrong account")
		}
		switch r.URL.Path {
		case "/auth/me":
			ioJSON(w, `{"id":7,"permissions":32}`)
		case "/tv/44":
			ioJSON(w, `{"id":44,"seasons":[{"seasonNumber":1},{"seasonNumber":2}],"mediaInfo":{"status":4,"seasons":[{"seasonNumber":1,"status":5}]}}`)
		case "/request":
			var in struct{ MediaID int; Seasons []int; Is4k bool }
			if r.Method != "POST" || json.NewDecoder(r.Body).Decode(&in) != nil || len(in.Seasons) != 1 || in.Seasons[0] != 2 || in.MediaID != 44 || in.Is4k {
				t.Error("invalid payload")
			}
			posts++
			ioJSON(w, `{"status":1}`)
		default:
			t.Error("unexpected route")
		}
	}))
	defer s.Close()
	target := object{"series": true, "mediaType": "tv", "base": s.URL, "detail": s.URL+"/tv/44", "mediaId": int64(44)}
	ctx := context.Background()
	got := seerrOptions(ctx, target, 7, false, 0, false)
	if len(got["choices"].([]object)) != 2 || posts != 0 {
		t.Fatal(got)
	}
	for _, season := range []int{1, 3} {
		if seerrOptions(ctx, target, 7, true, season, false)["state"] != "blocked" {
			t.Fatal("existing or invalid season accepted")
		}
	}
	if seerrOptions(ctx, target, 7, true, 2, true)["state"] != "blocked" || seerrOptions(ctx, target, 7, true, 2, false)["state"] != "pending" || posts != 1 {
		t.Fatal("wrong number of submissions", posts)
	}
}

func ioJSON(w http.ResponseWriter, data string) { _, _ = w.Write([]byte(data)) }
