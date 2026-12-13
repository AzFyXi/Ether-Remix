package vela

import (
	"context"
	"net/http"
	"slices"
	"time"

	"github.com/braedonsaunders/ether/internal/frontend"
)

type recentNASReader interface {
	VelaRecentLocal(context.Context, *frontend.Viewer) []frontend.RatingKey
}

func (i *instance) withRecentNAS(r *http.Request, v *frontend.Viewer, rows []frontend.Row) []frontend.Row {
	at := slices.IndexFunc(rows, func(row frontend.Row) bool { return row.Title == "Sélection Netflix" })
	reader, ok := i.host.Experience.(recentNASReader)
	if !ok || at < 0 || v == nil {
		return rows
	}
	ctx, cancel := context.WithTimeout(i.host.Experience.NoProviderWait(r.Context()), 250*time.Millisecond)
	defer cancel()
	keys := reader.VelaRecentLocal(ctx, v)
	if len(keys) == 0 {
		return rows
	}
	views, err := i.host.Experience.Views(ctx, v)
	if err != nil {
		return rows
	}
	found := map[frontend.RatingKey]frontend.Title{}
	for _, view := range views {
		folder, _ := remixPair(views, view)
		if folder == "" || ctx.Err() != nil {
			continue
		}
		q := frontend.ItemQuery{Limit: len(keys), NoTotal: true}
		q.Filter.IncludeKeys = keys
		page, err := i.host.Experience.LibraryItems(ctx, v, requestDevice(r), folder, q)
		if err != nil {
			continue
		}
		for _, t := range page.Items {
			if !t.Adult && t.Type == view.Type {
				found[t.Key] = t
			}
		}
	}
	const id = "remix-nas-recent"
	recent := frontend.Row{ID: id, Key: id, Title: "Nouveautés du NAS", Purpose: frontend.RowRecentlyAdded}
	for _, k := range keys {
		if t, ok := found[k]; ok {
			recent.Items = append(recent.Items, t)
			if len(recent.Items) >= min(rowItemLimit(r), 20) {
				break
			}
		}
	}
	if len(recent.Items) == 0 {
		return rows
	}
	return slices.Insert(slices.Clone(rows), at, recent)
}

func popularThreshold(name string) (float64, int64) {
	switch name {
	case "Films populaires", "Popular Movies", "Popular Right Now":
		return 6.5, 1000
	case "Séries populaires", "Popular Shows", "Popular TV Right Now":
		return 7, 500
	}
	return 0, 0
}

// Prefer IMDb where present. Missing counts still pass through the upstream
// TMDB vote filter. No remote lookup or reordering of the full library.
func qualityEntries(name string, entries []object) []object {
	floor, votes := popularThreshold(name)
	if floor == 0 {
		return entries
	}
	return slices.DeleteFunc(entries, func(entry object) bool {
		title, ok := entry["title"].(object)
		if !ok {
			return false
		}
		scores, _ := title["ratings"].([]frontend.RatingScore)
		for _, src := range []string{"imdb", "tmdb"} {
			for _, s := range scores {
				if s.Source == src && s.Scale > 0 && s.Value > 0 && s.Value <= s.Scale {
					return s.Value*10 < floor*s.Scale || (s.Votes > 0 && s.Votes < votes)
				}
			}
		}
		return false
	})
}

// Keep explicit placements and personal picks. Prefer well-rated discoveries,
// falling back only when the catalogue has too few scored hero candidates.
func preferHighlights(candidates []heroCandidate) []heroCandidate {
	preferred := make([]heroCandidate, 0, len(candidates))
	var others []heroCandidate
	for _, c := range candidates {
		title, _ := c.hero["title"].(object)
		scores, _ := title["ratings"].([]frontend.RatingScore)
		floor := 7.0
		if title["kind"] == "show" || title["kind"] == "episode" {
			floor = 7.5
		}
		value := 0.0
		for _, score := range scores {
			if score.Scale <= 0 || score.Value <= 0 || score.Value > score.Scale {
				continue
			}
			if score.Source == "imdb" || score.Source == "tmdb" {
				value = score.Value * 10 / score.Scale
				if score.Source == "imdb" {
					break
				}
			}
		}
		if c.ownerHero || c.personal || value >= floor {
			preferred = append(preferred, c)
		} else {
			others = append(others, c)
		}
	}
	return append(preferred, others...)
}

func uniqueSelections(rows []object) []object {
	seen := map[string]bool{}
	return slices.DeleteFunc(rows, func(row object) bool {
		name, _ := row["name"].(string)
		switch name {
		case "Sélection Netflix", "Sélection Prime Video", "Sélection Disney+", "Sélection Apple TV+", "Nouveautés du NAS":
		default:
			if floor, _ := popularThreshold(name); floor == 0 {
				return false
			}
		}
		items, ok := row["items"].([]object)
		if !ok {
			return false
		}
		items = slices.DeleteFunc(items, func(item object) bool {
			title, _ := item["title"].(object)
			id, _ := title["id"].(string)
			if id == "" {
				return false
			}
			duplicate := seen[id]
			seen[id] = true
			return duplicate
		})
		row["items"] = items
		return len(items) == 0 && row["nextCursor"] == nil
	})
}
