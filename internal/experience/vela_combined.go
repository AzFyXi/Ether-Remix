package experience

import (
	"context"
	"slices"

	"github.com/braedonsaunders/ether/internal/core"
	"github.com/braedonsaunders/ether/internal/frontend"
)

// VelaCombined uses two disjoint streams. Folder membership is already evaluated
// in full by the theme reader. Only request a page from the indexed catalogue.
// Never share membership, artwork or pagination state between viewers.
func (s *Service) VelaCombined(ctx context.Context, viewer *core.Viewer, device core.Device, main, folder string, q frontend.ItemQuery, consumed int) (core.Page, int, bool, error) {
	if s.d.Protocol != "vela" || !s.pseJellyfinThemeViewID(folder) || main == folder || q.Limit < 1 || q.Limit > 100 || consumed < 0 || consumed > q.Offset {
		return core.Page{}, 0, false, core.ErrNotFound
	}
	lq := q
	lq.Offset, lq.Limit = 0, 0
	local, err := s.LibraryItems(ctx, viewer, device, folder, lq)
	if err != nil {
		return core.Page{}, 0, false, err
	}
	if consumed > len(local.Items) {
		return core.Page{}, 0, false, frontend.ErrLiveGuideStale
	}
	rq := q
	rq.Filter.ExcludeKeys = slices.Clone(q.Filter.ExcludeKeys)
	localKeys := make(map[core.RatingKey]bool, len(local.Items))
	for _, item := range local.Items {
		localKeys[item.Key] = true
		rq.Filter.ExcludeKeys = append(rq.Filter.ExcludeKeys, item.Key)
	}
	rq.Offset, rq.Limit, rq.CheapTotal = q.Offset-consumed, q.Limit+1, false
	remote, err := s.LibraryItems(ctx, viewer, device, main, rq)
	if err != nil {
		return core.Page{}, 0, false, err
	}
	part := local.Items[consumed:min(len(local.Items), consumed+q.Limit+1)]
	window := append(slices.Clone(part), remote.Items...)
	if err := s.sortTitles(ctx, window, q); err != nil {
		return core.Page{}, 0, false, err
	}
	// Source tie breaks (collation, release precision) may differ. Always
	// consume prefixes, so a tie at the edge cannot skip a title.
	return velaWindow(window, part, remote, len(local.Items), localKeys, q.Limit, consumed)
}

func velaWindow(window, part []core.Title, remote core.Page, totalLocal int, keys map[core.RatingKey]bool, limit, consumed int) (core.Page, int, bool, error) {
	result := core.Page{Expanding: remote.Expanding}
	if remote.TotalExact && remote.Total >= 0 {
		result.Total, result.TotalExact = totalLocal+remote.Total, true
	}
	a, b := 0, 0
	for _, item := range window[:min(limit,len(window))] {
		if keys[item.Key] {
			if a >= len(part) {
				return core.Page{}, 0, false, frontend.ErrLiveGuideStale
			}
			result.Items = append(result.Items, part[a])
			a++
		} else {
			result.Items = append(result.Items, remote.Items[b])
			b++
		}
	}
	return result, consumed+a, len(window)>limit, nil
}
