package vela

import (
	"testing"

	"github.com/braedonsaunders/ether/internal/frontend"
)

func TestRemixRequestTargets(t *testing.T) {
	m := frontend.Title{Type: frontend.TypeMovie, Key: frontend.MovieKey(42)}
	for _, bad := range []string{"", "javascript:void(0)", "//evil.test", "https://key@box", "https://box?q=x", "https://box#x"} {
		t.Setenv("VELA_SEERR_URL", bad)
		if remixRequests(m, false) != nil {
			t.Error("unsafe address accepted")
		}
	}
	t.Setenv("VELA_SEERR_URL", "https://box.test/seerr/")
	if remixRequests(m, true) != nil || remixRequests(m, false)["detail"] != "https://box.test/seerr/api/v1/movie/42" {
		t.Error("unexpected movie target")
	}
	s := frontend.Title{Type: frontend.TypeShow, IDs: frontend.IDs{TMDB: 123}}
	if got := remixRequests(s, true); got["detail"] != "https://box.test/seerr/api/v1/tv/123" || got["base"] != "https://box.test/seerr/api/v1" {
		t.Error("local episodes do not imply a complete series")
	}
}
