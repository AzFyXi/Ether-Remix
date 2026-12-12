package vela

import (
	"net/http"
	"os"
	"strconv"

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
		q := frontend.ItemQuery{Limit: 18, NoTotal: true, Sort: frontend.SortOrder(spec.sort), Desc: true}
		page, err := i.host.Experience.LibraryItems(r.Context(), v, requestDevice(r), view.ID, q)
		if err != nil {
			fail(w, err, r)
			return
		}
		if len(page.Items) > 0 {
			rows = append(rows, frontend.Row{ID: "remix-" + view.ID + "-" + spec.sort, Title: spec.label, Purpose: spec.purpose, Items: page.Items[:min(len(page.Items), q.Limit)]})
		}
	}
	markLandscapeRows(rows, view)
	entries, err := i.rowsToWire(r, v, token, rows, &view, nil, false, 18)
	if err != nil {
		fail(w, err, r)
		return
	}
	varyLanguage(w)
	cache(w, r, object{"items": entries, "continuation": "exhausted"})
}
