package vela

import (
	"net/url"
	"os"
	"strconv"
	"strings"

	"github.com/braedonsaunders/ether/internal/frontend"
)

// A user-initiated deep link. Never submit, approve or infer a request from
// playback errors. Seerr owns authentication, availability and quotas.
func remixRequests(t frontend.Title, local bool) object {
	base := strings.TrimRight(strings.TrimSpace(os.Getenv("VELA_SEERR_URL")), "/")
	u, err := url.Parse(base)
	if err != nil || u.Hostname() == "" || (u.Scheme != "https" && u.Scheme != "http") ||
		u.User != nil || u.RawQuery != "" || u.ForceQuery || u.Fragment != "" || strings.ContainsAny(base, "#\\") {
		return nil
	}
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
		"requests": u.JoinPath("requests").String(),
		"series": kind == "tv",
	}
}
