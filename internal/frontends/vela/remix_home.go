package vela

import (
	"context"
	"net/http"
	"slices"
	"time"

	"github.com/braedonsaunders/ether/internal/frontend"
)

func personalRank(p frontend.RowPurpose) (int, string) {
	switch p {
	case frontend.RowContinue:
		return 0, "Reprendre"
	case frontend.RowNextUp:
		return 1, "À suivre"
	case frontend.RowWatchlist:
		return 2, "Ma liste"
	}
	return 3, ""
}

// Retain native receipts, order within each group, and the original source slice.
func priorityRows(src []frontend.Row) []frontend.Row {
	rows := slices.Clone(src)
	for n := range rows {
		if _, label := personalRank(rows[n].Purpose); label != "" {
			rows[n].Title = label
		}
	}
	slices.SortStableFunc(rows, func(a, b frontend.Row) int {
		x, _ := personalRank(a.Purpose)
		y, _ := personalRank(b.Purpose)
		return x - y
	})
	return rows
}

// Fill missing personal previews from the signed-in viewer's authorized library.
// Never run a provider search, expose raw keys or cache a profile globally.
func (i *instance) personalHome(r *http.Request, v *frontend.Viewer, src []frontend.Row) []frontend.Row {
	rows := priorityRows(src)
	ctx, cancel := context.WithTimeout(i.host.Experience.NoProviderWait(r.Context()), 300*time.Millisecond)
	defer cancel()
	dev, count := requestDevice(r), min(rowItemLimit(r), 20)
	missing := func(p frontend.RowPurpose) bool {
		return len(rows) < limit(r) && ctx.Err() == nil && !slices.ContainsFunc(rows, func(row frontend.Row) bool { return row.Purpose == p })
	}
	add := func(id string, p frontend.RowPurpose, items []frontend.Title) {
		if len(items) != 0 {
			rows = append(rows, frontend.Row{ID: id, Key: id, Purpose: p, Items: items[:min(len(items), count)]})
		}
	}
	if a, ok := i.host.Experience.(frontend.LibraryActivity); ok && missing(frontend.RowContinue) {
		if page, err := a.Resume(ctx, v, dev, "", []frontend.MediaType{frontend.TypeMovie, frontend.TypeEpisode}, 0, count, false); err == nil {
			add("remix-resume", frontend.RowContinue, page.Items)
		}
	}
	if a, ok := i.host.Experience.(frontend.NextUpActivity); ok && missing(frontend.RowNextUp) {
		if items, err := a.NextUp(ctx, v, dev, count); err == nil {
			add("remix-next", frontend.RowNextUp, items)
		}
	}
	if a, ok := i.host.Experience.(watchKeysReader); ok && missing(frontend.RowWatchlist) {
		keys, err := a.VelaWatchKeys(ctx, v)
		if err == nil && len(keys) > 0 {
			keys = keys[:min(80, len(keys))]
			found := map[frontend.RatingKey]frontend.Title{}
			views, _ := i.host.Experience.Views(ctx, v)
			for _, view := range views {
				if !personalView(view) || ctx.Err() != nil {
					continue
				}
				q := frontend.ItemQuery{Limit: len(keys), NoTotal: true}
				q.Filter.IncludeKeys = keys
				if page, err := i.host.Experience.LibraryItems(ctx, v, dev, view.ID, q); err == nil {
					for _, t := range page.Items {
						if !t.Adult && t.Type == view.Type {
							found[t.Key] = t
						}
					}
				}
			}
			var saved []frontend.Title
			for _, k := range keys {
				if t, ok := found[k]; ok {
					saved = append(saved, t)
					delete(found, k)
				}
			}
			add("remix-saved", frontend.RowWatchlist, saved)
		}
	}
	return priorityRows(rows)
}
