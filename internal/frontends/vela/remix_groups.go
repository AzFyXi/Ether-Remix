package vela

import (
	"context"
	"net/http"
	"os"
	"slices"
	"strings"

	"github.com/braedonsaunders/ether/internal/frontend"
)

// Expose the two filtered catalogues only inside the animation shelf. Both
// the shelf and the source must be in the current viewer's authorized views.
func animationTabs(views []frontend.View, shelf frontend.View, wire object, tab string) string {
	if os.Getenv("VELA_FAMILY_CATALOG") == "1" && personalView(shelf) && shelf.ID == "2" && shelf.Type == frontend.TypeShow {
		wire["tabs"] = append(wire["tabs"].([]object), personalTab("anime", "Animés japonais"))
		if tab == "anime" { return shelf.ID }
		return ""
	}
	if !frenchWeb() || !remixBrowser(shelf) || !remixFolder(shelf) ||
		!strings.EqualFold(strings.TrimSpace(shelf.Name), "Dessins animés") {
		return ""
	}
	source := ""
	for _, v := range views {
		if !personalView(v) {
			continue
		}
		var key, name string
		switch {
		case v.ID == "1" && v.Type == frontend.TypeMovie:
			key, name = "animfilms", "Films TMDB"
		case v.ID == "2" && v.Type == frontend.TypeShow:
			key, name = "animseries", "Séries TMDB"
		default:
			continue
		}
		wire["tabs"] = append(wire["tabs"].([]object), personalTab(key, name))
		if tab == key {
			source = v.ID
		}
	}
	return source
}

func animationQuery(q *frontend.ItemQuery) {
	q.Filter.Genres = []string{"Animation"}
}

func scopeAnimation(view frontend.View, source, tab string, q *frontend.ItemQuery) {
	if os.Getenv("VELA_FAMILY_CATALOG") != "1" { return }
	if source != "" && tab == "anime" {
		q.Filter.RemixAnimation = "anime"
	} else if remixFolder(view) && strings.EqualFold(strings.TrimSpace(view.Name), "Dessins animés") {
		q.Filter.RemixAnimation = "family"
	}
}

type combinedReader interface {
	VelaCombined(context.Context, *frontend.Viewer, frontend.Device, string, string, frontend.ItemQuery, int) (frontend.Page, int, bool, error)
}

// Only pair explicitly configured, viewer-visible folders with their catalogue.
// Unpaired folders and profiles restricted to a folder keep their normal links.
func remixPair(views []frontend.View, view frontend.View) (string, string) {
	if !remixBrowser(view) || remixFolder(view) {
		return "", ""
	}
	var id, name string
	switch {
	case view.ID == "1" && view.Type == frontend.TypeMovie:
		id, name = os.Getenv("VELA_NAS_MOVIES"), "Films"
	case view.ID == "2" && view.Type == frontend.TypeShow:
		id, name = os.Getenv("VELA_NAS_SHOWS"), "Séries"
	}
	for _, folder := range views {
		if folder.ID == id && id != "" && remixFolder(folder) && remixBrowser(folder) && (folder.Type == view.Type || folder.Type == "mixed") {
			return id, name
		}
	}
	return "", ""
}

func remixNavigation(views []frontend.View) []frontend.View {
	hide := map[string]bool{}
	for _, view := range views {
		if id, _ := remixPair(views, view); id != "" {
			hide[id] = true
		}
	}
	return slices.DeleteFunc(slices.Clone(views), func(v frontend.View) bool { return hide[v.ID] })
}

func remixOptions(wire object, name string) {
	if name == "" {
		return
	}
	wire["name"] = name
	tabs := wire["tabs"].([]object)
	tabs = slices.Insert(tabs, 1, object{"id":"nas", "kind":"view", "layout":"grid", "label":"Sur le NAS", "search":true, "searchPlaceholder":"Rechercher sur le NAS", "sort":"popularity", "direction":"desc"})
	wire["tabs"] = tabs
}

func (i *instance) remixPage(r *http.Request, v *frontend.Viewer, id, folder string, q frontend.ItemQuery, c *liveCursor) (frontend.Page, bool, bool, error) {
	if folder != "" && r.URL.Query().Get("tab") == "nas" {
		id = folder
	} else if folder != "" && q.CollectionKey == 0 {
		if reader, ok := i.host.Experience.(combinedReader); ok {
			page, used, more, err := reader.VelaCombined(r.Context(), v, requestDevice(r), id, folder, q, c.LocalOffset)
			c.LocalOffset = used
			return page, more, true, err
		}
	}
	page, err := i.host.Experience.LibraryItems(r.Context(), v, requestDevice(r), id, q)
	// Theme pages count the entire authorized, filtered membership before
	// slicing. Preserve the count and avoid a second scan just for lookahead.
	if err == nil && id == folder && folder != "" && page.Total >= q.Offset+len(page.Items) {
		page.TotalExact = true
	}
	return page, false, false, err
}

func frenchWeb() bool { return os.Getenv("VELA_WEB_FR") == "1" }

var frenchSorts = map[string]string{
	"popularity":"Popularité", "title":"Titre", "year":"Année", "duration":"Durée",
	"added":"Date d’ajout", "released":"Date de sortie", "rating":"Note", "lastViewed":"Dernière lecture", "server":"Par défaut",
}
