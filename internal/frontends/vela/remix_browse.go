package vela

import (
	"context"
	"net/http"
	"os"
	"strconv"
	"strings"
	"time"

	"github.com/braedonsaunders/ether/internal/frontend"
)

func remixFolder(view frontend.View) bool {
	id, err := strconv.ParseInt(view.ID, 10, 64)
	return err == nil && frontend.IsPSEThemeJellyfinView(id)
}

// Leave custom tabs, plugins and non-video libraries alone.
func remixBrowser(view frontend.View) bool {
	return os.Getenv("VELA_REMIX_LIBRARY") == "1" && view.PluginID == "" && view.KindKey == "" &&
		!view.TabsCustomized && len(view.HiddenBrowseTabs) == 0 &&
		(view.Type == frontend.TypeMovie || view.Type == frontend.TypeShow || remixFolder(view))
}

type watchKeysReader interface {
	VelaWatchKeys(context.Context, *frontend.Viewer) ([]frontend.RatingKey, error)
}

func personalView(view frontend.View) bool {
	return frenchWeb() && remixBrowser(view) && !remixFolder(view) && (view.ID == "1" || view.ID == "2")
}

func personalTab(id, name string) object {
	return object{"id": id, "label": name, "kind": "view", "layout": "grid", "search": true,
		"searchPlaceholder": "Rechercher dans " + strings.ToLower(name), "sort": "popularity", "direction": "desc"}
}

// Require an actual granted poster, rather than assuming a metadata path is
// sufficient. Deduplicate only these previews, never the full library.
func selectionCards(entries []object, seen map[string]bool) []object {
	out := make([]object, 0, 18)
	for _, entry := range entries {
		t, _ := entry["title"].(object)
		images, _ := t["artwork"].([]object)
		hasPoster := false
		for _, image := range images {
			if image["kind"] != frontend.ImagePoster {
				continue
			}
			sizes, _ := image["sizes"].([]object)
			for _, size := range sizes {
				if path, _ := size["url"].(string); path != "" {
					hasPoster = true
					break
				}
			}
		}
		id, _ := t["id"].(string)
		name, _ := t["name"].(string)
		year, _ := t["year"].(int)
		normalized := strings.ToLower(strings.Join(strings.Fields(name), " ")) + "/" + strconv.Itoa(year)
		if !hasPoster || id == "" || name == "" || seen[id] || seen[normalized] {
			continue
		}
		seen[id], seen[normalized] = true, true
		out = append(out, entry)
		if len(out) == 18 {
			break
		}
	}
	return out
}

// Use the authorized library browser for bounded previews. No whole-catalogue
// totals, collection expansion, shared viewer caches or provider requests.
func (i *instance) remixShelves(w http.ResponseWriter, r *http.Request, v *frontend.Viewer, token string, view frontend.View) {
	rows := []frontend.Row{}
	for _, spec := range []struct {
		sort, label string
		purpose frontend.RowPurpose
	}{
		{"popularity", "Les plus populaires", frontend.RowRecommendation},
		{"released", "Sorties récentes", frontend.RowRecentlyReleased},
	} {
		if len(rows) >= limit(r) {
			break
		}
		q := frontend.ItemQuery{Limit: 72, NoTotal: true, Sort: frontend.SortOrder(spec.sort), Desc: true}
		q.Filter.DateAddedTo = time.Now().UTC().Truncate(time.Hour).Unix()
		q.Filter.MinVotes, q.Filter.MinRating = 1000, 6.5
		if view.Type == frontend.TypeShow {
			q.Filter.MinVotes, q.Filter.MinRating = 500, 7
		}
		if spec.sort == "released" {
			// Give new releases time to accumulate votes.
			q.Filter.MinVotes, q.Filter.MinRating = 30, 5.5
		}
		page, err := i.host.Experience.LibraryItems(r.Context(), v, requestDevice(r), view.ID, q)
		if err != nil {
			fail(w, err, r)
			return
		}
		candidates := make([]frontend.Title, 0, 48)
		for _, title := range page.Items {
			if title.Adult || title.IsFutureRelease(time.Now()) || title.PosterPath == "" {
				continue
			}
			candidates = append(candidates, title)
			if len(candidates) == 48 {
				break
			}
		}
		if len(candidates) > 0 {
			rows = append(rows, frontend.Row{ID: "remix-" + view.ID + "-" + spec.sort, Title: spec.label, Purpose: spec.purpose, Items: candidates})
		}
	}
	markLandscapeRows(rows, view)
	entries, err := i.rowsToWire(r, v, token, rows, &view, nil, false, 18)
	if err != nil {
		fail(w, err, r)
		return
	}
	visible := []object{}
	seen := map[string]bool{}
	for _, row := range entries {
		cards, _ := row["items"].([]object)
		if row["name"] == "Les plus populaires" {
			name := "Films populaires"
			if view.Type == frontend.TypeShow {
				name = "Séries populaires"
			}
			cards = qualityEntries(name, cards)
		}
		cards = selectionCards(cards, seen)
		if len(cards) != 0 {
			row["items"] = cards
			visible = append(visible, row)
		}
	}
	varyLanguage(w)
	cache(w, r, object{"items": visible, "continuation": "exhausted"})
}
