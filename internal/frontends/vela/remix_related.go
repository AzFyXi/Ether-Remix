package vela

import (
	"context"
	"net/http"
	"slices"
	"strings"
	"time"

	"github.com/braedonsaunders/ether/internal/frontend"
)

func remixRank(seed frontend.Title, candidates []frontend.Title) []frontend.Title {
	seen := map[frontend.RatingKey]bool{seed.Key:true}
	scores := make(map[frontend.RatingKey]int)
	out := []frontend.Title{}
	for _, t := range candidates {
		if seen[t.Key] || t.Type != seed.Type || t.Title == "" {
			continue
		}
		seen[t.Key] = true
		n := 0
		for _, g := range seed.Genres {
			if slices.Contains(t.Genres, g) { n += 3 }
		}
		for _, k := range seed.Keywords {
			if slices.Contains(t.Keywords, k) { n += 2 }
		}
		if base, _, _ := strings.Cut(seed.Title, " :"); len(base) >= 4 && strings.HasPrefix(t.Title, base) { n += 6 }
		if n == 0 && len(seed.Genres)>0 { continue }
		scores[t.Key] = n
		out = append(out, t)
	}
	slices.SortStableFunc(out, func(a,b frontend.Title) int { return scores[b.Key]-scores[a.Key] })
	return out[:min(12,len(out))]
}

// Bound optional work. Reuse the viewer's catalogue, policies and signed
// artwork grants. No metadata provider requests or cross-viewer results.
func (i *instance) remixRelated(r *http.Request, v *frontend.Viewer, token string, seed frontend.Title) []object {
	ctx, cancel := context.WithTimeout(i.host.Experience.NoProviderWait(r.Context()), 480*time.Millisecond)
	defer cancel()
	dev := requestDevice(r)
	q := frontend.ItemQuery{Limit:40, NoTotal:true}
	simCtx, stop := context.WithTimeout(ctx, 200*time.Millisecond)
	page, _ := i.host.Experience.Similar(simCtx, v, dev, seed.Key, q)
	stop()
	candidates := page.Page.Items
	ranked := remixRank(seed, candidates)
	if len(ranked)<6 && len(seed.Genres)>0 && ctx.Err()==nil {
		id := "1"
		if seed.Type == frontend.TypeShow { id = "2" }
		q.Filter.Genres = []string{seed.Genres[len(seed.Genres)-1]}
		q.Sort, q.Desc = "popularity", true
		if other, err := i.host.Experience.LibraryItems(ctx, v, dev, id, q); err == nil {
			ranked = remixRank(seed, append(candidates, other.Items...))
		}
	}
	if len(ranked)==0 || ctx.Err()!=nil { return nil }
	items, err := i.titles(r.WithContext(ctx), v, token, ranked)
	if err != nil { return nil }
	out := []object{}
	for _, t := range items {
		art, _ := t["artwork"].([]object)
		for _, image := range art {
			sizes, _ := image["sizes"].([]object)
			if image["kind"] == frontend.ImagePoster && len(sizes)>0 {
				out = append(out, object{"id":t["id"], "name":t["name"], "year":t["year"], "poster":sizes[0]["url"]})
				break
			}
		}
	}
	return out
}
