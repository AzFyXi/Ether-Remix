package vela

import (
	"crypto/sha256"
	"net/http"
	"slices"
	"strings"
	"sync"
	"time"

	"github.com/braedonsaunders/ether/internal/frontend"
)

// Vela 0.3.4 reads the genre picker from the navigation response. Facets
// otherwise counts the entire catalogue at startup. Sample only titles the
// viewer may browse. The subsequent filter still queries the entire library.
var remixPickers struct {
	sync.Mutex
	slots [512]struct {
		key   [32]byte
		until time.Time
		names []string
	}
}

func remixGenreNames(titles []frontend.Title) []string {
	seen := map[string]bool{}
	names := []string{}
	for _, t := range titles {
		for _, g := range t.Genres {
			g = strings.TrimSpace(g)
			if g != "" && len(g) <= 256 && !seen[g] {
				seen[g] = true
				names = append(names, g)
				if len(names) == 128 {
					break
				}
			}
		}
		if len(names) >= 128 {
			break
		}
	}
	slices.Sort(names)
	return names
}

func (i *instance) remixGenres(r *http.Request, v *frontend.Viewer, scope string, view frontend.View, wire object) {
	filters := wire["browse"].(object)["filters"].(object)
	if filters["genre"] != true {
		return
	}
	key := sha256.Sum256([]byte(hashJSON([]any{scope, view, r.Header.Get("Accept-Language")})))
	slot := &remixPickers.slots[posterSlot(key, len(remixPickers.slots))]
	remixPickers.Lock()
	hit := slot.key == key && time.Now().Before(slot.until)
	names := slot.names
	remixPickers.Unlock()
	if !hit {
		if r.Context().Err() != nil {
			return
		}
		q := frontend.ItemQuery{Sort: frontend.SortOrder("popularity"), Desc: true, Limit: 120, NoTotal: true}
		page, err := i.host.Experience.LibraryItems(r.Context(), v, requestDevice(r), view.ID, q)
		if err != nil {
			return
		}
		names = remixGenreNames(page.Items[:min(120, len(page.Items))])
		remixPickers.Lock()
		slot.key, slot.names, slot.until = key, names, time.Now().Add(5*time.Minute)
		remixPickers.Unlock()
	}
	filters["genres"] = names
}
