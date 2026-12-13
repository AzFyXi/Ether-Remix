package app

import (
	"context"

	"github.com/braedonsaunders/ether/internal/core"
	"github.com/braedonsaunders/ether/internal/pse/localmedia"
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
