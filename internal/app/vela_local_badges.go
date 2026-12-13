package app

import (
	"context"

	"github.com/braedonsaunders/ether/internal/core"
	"github.com/braedonsaunders/ether/internal/pse/localmedia"
	"github.com/braedonsaunders/ether/internal/watchlist"
)

// Called only with an already authorized Vela page. Never return paths.
func (s *surfaceExperience) VelaLocalBadges(ctx context.Context, v *core.Viewer, titles []core.Title) map[core.RatingKey]bool {
	if s == nil || s.protocol != "vela" || v == nil {
		return nil
	}
	return localmedia.IndexedForViewer(ctx, s.localBadgeDB, v.ID, titles)
}

func (s *surfaceExperience) VelaRecentLocal(ctx context.Context, v *core.Viewer) []core.RatingKey {
	if s == nil || s.protocol != "vela" || v == nil {
		return nil
	}
	return localmedia.RecentKeysForViewer(ctx, s.localBadgeDB, v.ID)
}

func (s *surfaceExperience) VelaVideoLabels(ctx context.Context, v *core.Viewer, key core.RatingKey) ([]string, bool) {
	if s == nil || s.protocol != "vela" { return nil, false }
	return localmedia.VideoLabels(ctx, s.localBadgeDB, v, key)
}

// Membership only. The caller must intersect with the viewer's library.
func (s *surfaceExperience) VelaWatchKeys(ctx context.Context, v *core.Viewer) ([]core.RatingKey, error) {
	if s == nil || s.protocol != "vela" || s.localBadgeDB == nil || v == nil || v.ID <= 0 {
		return nil, core.ErrNotAvailable
	}
	return watchlist.ExportKeys(ctx, s.localBadgeDB, v.ID)
}
