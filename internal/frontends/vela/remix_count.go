package vela

import (
	"context"
	"net/http"
	"time"

	"github.com/braedonsaunders/ether/internal/frontend"
)

// The separate /remix-count endpoint has its own finite budget because
// a cold catalogue count can outlast the 15 s deadline for /libraries pages.
// Count separately from scrolling. Use the same viewer, library policy and
// local-key exclusion as the grid, with no image grants or provider wait.
func (i *instance) remixCount(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "private, no-store")
	v, _, err := i.viewer(r)
	if err != nil {
		fail(w, err, r)
		return
	}
	ctx, cancel := context.WithTimeout(i.host.Experience.NoProviderWait(r.Context()), 26*time.Second)
	defer cancel()
	r = r.WithContext(ctx)
	views, err := i.host.Experience.Views(ctx, v)
	if err != nil {
		fail(w, err, r)
		return
	}
	for _, view := range views {
		if view.ID != r.PathValue("id") || !remixBrowser(view) {
			continue
		}
		folder, label := remixPair(views, view)
		wire := i.offeredLibraryWire(view)
		remixOptions(wire, label)
		tab := r.URL.Query().Get("tab")
		animation := animationTabs(views, view, wire, tab)
		nas := r.URL.RawQuery == "tab=nas" && folder != ""
		if animation != "" && r.URL.RawQuery == "tab="+tab {
			view.Tabs = []frontend.ViewTab{{ID: tab, Kind: "view", Layout: "grid", Search: true}}
		} else if nas {
			view.Tabs = []frontend.ViewTab{{ID: "nas", Kind: "view", Layout: "grid", Search: true}}
		} else if r.URL.RawQuery != "" {
			break
		}
		q, _, _, code := libraryQuery(r, view, wire)
		if code != 0 {
			break
		}
		q.Limit, q.NoTotal, q.CheapTotal = 1, false, false
		id := view.ID
		if animation != "" {
			id = animation
			folder = ""
			animationQuery(&q)
		}
		scopeAnimation(view, animation, tab, &q)
		page, _, _, err := i.remixPage(r, v, id, folder, q, &liveCursor{})
		if err != nil {
			fail(w, err, r)
			return
		}
		if exactRemixCount(page, nas || (animation == "" && remixFolder(view))) {
			send(w, 200, object{"total": page.Total})
		} else {
			send(w, 200, object{})
		}
		return
	}
	problem(w, 404, "not-found", "not_found")
}

// The theme reader evaluates every authorized member before slicing.
// For indexed or merged libraries never substitute a page-size estimate.
func exactRemixCount(p frontend.Page, theme bool) bool {
	return (theme || p.TotalExact) && p.Total >= len(p.Items) && !p.ScanTruncated
}
