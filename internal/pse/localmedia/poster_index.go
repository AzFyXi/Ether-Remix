package localmedia

import (
	"context"
	"database/sql"
	"strings"
	"time"

	"github.com/braedonsaunders/ether/internal/core"
	"github.com/braedonsaunders/ether/internal/pse/mediaaccess"
)

// IndexedForViewer is a hint, not a playback grant. No file opens or network
// requests. Each visible show needs just one matching episode. Bound the
// time and page size; unavailable data always falls back to unknown.
func IndexedForViewer(ctx context.Context, db *sql.DB, viewer int64, titles []core.Title) map[core.RatingKey]bool {
	if db == nil || viewer <= 0 || len(titles) == 0 {
		return nil
	}
	ctx, cancel := context.WithTimeout(ctx, 80*time.Millisecond)
	defer cancel()
	args := make([]any, 0, 3*min(256, len(titles)))
	seen := map[core.RatingKey]bool{}
	for _, t := range titles {
		if t.Key <= 0 || seen[t.Key] || (t.Type != core.TypeShow && t.Type != core.TypeMovie) {
			continue
		}
		lo, hi := t.Key, t.Key
		if t.Type == core.TypeShow {
			id := t.Key.TMDB()
			if t.Key.Kind() != core.KindShow || id <= 0 || id >= 100000000 {
				continue
			}
			lo, hi = core.EpisodeKey(id, 0, 0), core.EpisodeKey(id, 999, 9999)
		}
		args = append(args, t.Key, lo, hi)
		seen[t.Key] = true
		if len(seen) == 256 {
			break
		}
	}
	if len(args) == 0 {
		return nil
	}
	query := "WITH wanted(k,lo,hi) AS (VALUES " + strings.Repeat("(?,?,?),", len(seen)-1) + "(?,?,?)) " +
		"SELECT k FROM wanted WHERE EXISTS (SELECT 1 FROM pse_local_files lf JOIN pse_local_roots lr ON lr.id=lf.root_id " +
		"WHERE lf.title_key BETWEEN wanted.lo AND wanted.hi AND lf.kind='video' AND " +
		mediaaccess.Predicate("'local:'||lr.id", viewer) + ")"
	rows, err := db.QueryContext(ctx, query, args...)
	if err != nil {
		return nil
	}
	defer rows.Close()
	found := make(map[core.RatingKey]bool)
	for rows.Next() {
		var k core.RatingKey
		if rows.Scan(&k) != nil {
			return nil
		}
		found[k] = true
	}
	if rows.Err() != nil {
		return nil
	}
	return found
}

// Recently modified videos, not row IDs (a rescan can rebuild the index).
// Only return candidates. The surface must still check library membership.
func RecentKeysForViewer(ctx context.Context, db *sql.DB, viewer int64) []core.RatingKey {
	if db == nil || viewer <= 0 {
		return nil
	}
	rows, err := db.QueryContext(ctx, "SELECT lf.title_key FROM pse_local_files lf JOIN pse_local_roots lr ON lr.id=lf.root_id "+
		"WHERE lf.title_key>0 AND lf.kind='video' AND "+mediaaccess.Predicate("'local:'||lr.id", viewer)+
		" ORDER BY lf.modified DESC, lf.id DESC LIMIT 300")
	if err != nil {
		return nil
	}
	defer rows.Close()
	var out []core.RatingKey
	seen := map[core.RatingKey]bool{}
	for len(out) < 60 && rows.Next() {
		var k core.RatingKey
		if rows.Scan(&k) != nil {
			return nil
		}
		if k.Kind() == core.KindEpisode {
			k = core.ShowKey(k.TMDB())
		}
		if !seen[k] && (k.Kind() == core.KindMovie || k.Kind() == core.KindShow) {
			seen[k] = true
			out = append(out, k)
		}
	}
	if rows.Err() != nil {
		return nil
	}
	return out
}
