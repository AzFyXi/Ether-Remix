package vela

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"os"
	"strconv"
	"time"

	"github.com/braedonsaunders/ether/internal/frontend"
)

// An explicit map of Ether viewer IDs to non-admin Seerr IDs. Never fall
// back to Seerr user 1, guess by display name, or take an identity from JS.
func requestAccount(viewer int64) int64 {
	var users map[string]int64
	if viewer <= 0 || os.Getenv("VELA_SEERR_KEY") == "" || json.Unmarshal([]byte(os.Getenv("VELA_SEERR_USERS")), &users) != nil {
		return 0
	}
	id := users[strconv.FormatInt(viewer, 10)]
	if id <= 1 {
		return 0
	}
	return id
}

var requestHTTP = &http.Client{
	Timeout: 5 * time.Second,
	CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse },
}

func seerrCall(ctx context.Context, user int64, endpoint string, payload object, result any) error {
	method := "GET"
	var body io.Reader
	if payload != nil {
		method = "POST"
		b, err := json.Marshal(payload)
		if err != nil {
			return err
		}
		body = bytes.NewReader(b)
	}
	req, err := http.NewRequestWithContext(ctx, method, endpoint, body)
	if err != nil || user <= 1 || os.Getenv("VELA_SEERR_KEY") == "" {
		return errors.New("invalid request settings")
	}
	req.Header.Set("X-Api-Key", os.Getenv("VELA_SEERR_KEY"))
	req.Header.Set("X-Api-User", strconv.FormatInt(user, 10))
	req.Header.Set("Content-Type", "application/json")
	resp, err := requestHTTP.Do(req)
	if err != nil {
		return err
	}
	defer resp.Body.Close()
	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		return errors.New("request rejected")
	}
	return json.NewDecoder(io.LimitReader(resp.Body, 2<<20)).Decode(result)
}

type seerrSeason struct {
	SeasonNumber int
	Status       int
	Status4k     int
}

type seerrInfo struct {
	ID int64
	Seasons []seerrSeason
	MediaInfo struct {
		Status int
		Status4k int
		Seasons []seerrSeason
		Requests []struct {
			Is4k bool
			Status int
			Seasons []seerrSeason
		}
	}
}

// Only standard requests that require review. Seerr also checks quotas and
// permissions on POST. Block management and automatic approvals locally.
func reviewOnly(p int64, series, uhd bool) bool {
	if p <= 0 || p&(2|16) != 0 {
		return false
	}
	if uhd {
		if series {
			return p&(1024|4096) != 0 && p&(32768|131072) == 0
		}
		return p&(1024|2048) != 0 && p&(32768|65536) == 0
	}
	if series {
		return p&(32|524288) != 0 && p&(128|512) == 0
	}
	return p&(32|262144) != 0 && p&(128|256) == 0
}

func (info seerrInfo) state(season int, uhd bool) string {
	m := info.MediaInfo
	status := m.Status
	if uhd {
		status = m.Status4k
	}
	if season > 0 && status != 5 {
		status = 0
		for _, s := range m.Seasons {
			if s.SeasonNumber == season {
				status = s.Status
				if uhd {
					status = s.Status4k
				}
			}
		}
	}
	switch status {
	case 5:
		return "available"
	case 2:
		return "pending"
	case 3:
		return "processing"
	case 4:
		return "partial"
	}
	for _, req := range m.Requests {
		if req.Is4k != uhd || (req.Status != 1 && req.Status != 2) {
			continue
		}
		if season == 0 {
			return "pending"
		}
		for _, s := range req.Seasons {
			if s.SeasonNumber == season {
				return "pending"
			}
		}
	}
	return "open"
}

func seerrOptions(ctx context.Context, target object, user int64, submit bool, season int, uhd bool) object {
	unavailable := object{"state": "unavailable"}
	base := target["base"].(string)
	series := target["series"].(bool)
	var me struct{ ID, Permissions int64 }
	if seerrCall(ctx, user, base+"/auth/me", nil, &me) != nil || me.ID != user {
		return unavailable
	}
	var info seerrInfo
	if seerrCall(ctx, user, target["detail"].(string), nil, &info) != nil || info.ID != target["mediaId"] {
		return unavailable
	}
	choices := []object{}
	add := func(n int) {
		for _, high := range []bool{false, true} {
			state := info.state(n, high)
			if state == "open" && !reviewOnly(me.Permissions, series, high) {
				continue
			}
			choices = append(choices, object{"season": n, "uhd": high, "state": state})
		}
	}
	if series {
		for _, s := range info.Seasons {
			if s.SeasonNumber > 0 && s.SeasonNumber < 1000 {
				add(s.SeasonNumber)
			}
		}
	} else {
		add(0)
	}
	if !submit {
		return object{"choices": choices}
	}
	for _, c := range choices {
		if c["season"] != season || c["uhd"] != uhd || c["state"] != "open" {
			continue
		}
		payload := object{"mediaId": info.ID, "mediaType": target["mediaType"], "is4k": uhd}
		if series {
			payload["seasons"] = []int{season}
		}
		var response struct{ Status int }
		if seerrCall(ctx, user, base+"/request", payload, &response) != nil {
			return object{"state": "recheck"}
		}
		if response.Status == 1 {
			return object{"state": "pending"}
		}
		if response.Status == 2 {
			return object{"state": "processing"}
		}
		return object{"state": "recheck"}
	}
	return object{"state": "blocked"}
}

func (i *instance) remixRequestAPI(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "private, no-store")
	v, _, err := i.viewer(r)
	if err != nil {
		fail(w, err, r)
		return
	}
	user := requestAccount(v.ID)
	k, err := key(r)
	if err != nil || user == 0 || k.IsPluginKey() {
		problem(w, 404, "not-found", "not_found")
		return
	}
	ctx, cancel := context.WithTimeout(r.Context(), 10*time.Second)
	defer cancel()
	d, err := i.host.Experience.Item(ctx, frontend.ItemRequest{Viewer: v, Device: requestDevice(r), Key: k})
	if err != nil {
		fail(w, err, r)
		return
	}
	hints := i.localPosterHints(r, v, []frontend.Title{d.Title})
	target := remixRequests(d.Title, hints[d.Title.Key] == "NAS")
	if target == nil || d.Title.Adult {
		problem(w, 404, "not-found", "not_found")
		return
	}
	var in struct {
		Season int
		UHD bool
		Confirm bool
	}
	submit := r.Method == "POST"
	if submit && (body(r, &in) != nil || !in.Confirm || os.Getenv("VELA_SEERR_SUBMIT") != "1") {
		problem(w, 403, "forbidden", "request_disabled")
		return
	}
	result := seerrOptions(ctx, target, user, submit, in.Season, in.UHD)
	result["enabled"] = os.Getenv("VELA_SEERR_SUBMIT") == "1"
	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(result)
}
