package vela

import (
	"net/url"
	"os"
	"strconv"
	"strings"

	"github.com/braedonsaunders/ether/internal/frontend"
)

func seerrBase() string {
	base := strings.TrimRight(strings.TrimSpace(os.Getenv("VELA_SEERR_URL")), "/")
	u, err := url.Parse(base)
	if err != nil || u.Hostname() == "" || (u.Scheme != "https" && u.Scheme != "http") ||
		u.User != nil || u.RawQuery != "" || u.ForceQuery || u.Fragment != "" || strings.ContainsAny(base, "#\\") {
		return ""
	}
	return u.JoinPath("api/v1").String()
}

// Keep all target addresses server-side. The client cannot supply a TMDB ID.
func remixRequests(t frontend.Title, local bool) object {
	base := seerrBase()
	if base == "" { return nil }
	u, err := url.Parse(base)
	if err != nil { return nil }
	kind := "movie"
	if t.Type == frontend.TypeShow {
		kind = "tv"
	} else if t.Type != frontend.TypeMovie || local {
		return nil
	}
	id := t.IDs.TMDB
	if id == 0 && !t.Key.Allocated() && !t.Key.IsPluginKey() {
		id = t.Key.TMDB()
	}
	if id <= 0 || id >= 100000000 {
		return nil
	}
	return object{
		"detail": u.JoinPath(kind, strconv.FormatInt(id, 10)).String(),
		"base": base,
		"mediaId": id, "mediaType": kind,
		"series": kind == "tv",
	}
}
