package localmedia

import (
	"context"
	"testing"

	"github.com/braedonsaunders/ether/internal/core"
	"github.com/braedonsaunders/ether/internal/store"
)

func TestVelaLocalBadgeScope(t *testing.T) {
	db := store.OpenTest(t)
	ctx := context.Background()
	for _, stmt := range []string{
		"INSERT INTO pse_local_roots(id,name,path,kind) VALUES('a','Sample','/sample','video')",
		"INSERT INTO pse_media_sources(id,owner_user_id) VALUES('local:a',1)",
		"INSERT INTO pse_media_shares(source_id,viewer_id) VALUES('local:a',3)",
	} {
		if _, err := db.Exec(stmt); err != nil {
			t.Fatal(err)
		}
	}
	m, s := core.MovieKey(42), core.ShowKey(55)
	for n, k := range []core.RatingKey{m, core.EpisodeKey(55, 2, 4)} {
		if _, err := db.Exec("INSERT INTO pse_local_files(root_id,path,kind,size,modified,data,title_key) VALUES('a',?,'video',1,1,'{}',?)", n, k); err != nil {
			t.Fatal(err)
		}
	}
	titles := []core.Title{{Key: m, Type: core.TypeMovie}, {Key: s, Type: core.TypeShow},
		{Key: core.ShowKey(54), Type: core.TypeShow}, {Key: core.ShowKey(56), Type: core.TypeShow}}
	for _, viewer := range []int64{0, 2, 1, 3, 2} {
		for _, key := range []core.RatingKey{m, core.MovieKey(55), core.MovieKey(99)} {
			var direct, original bool
			query := "SELECT " + KnownMovieSQL("t.key", viewer) + ", " + KnownSQL("t.key", viewer) + " FROM (SELECT CAST(? AS BIGINT) AS key) t"
			if err := db.QueryRowContext(ctx, query, key).Scan(&direct, &original); err != nil {
				t.Fatal(err)
			}
			if direct != original || direct != (key == m && (viewer == 1 || viewer == 3)) {
				t.Fatalf("movie scope mismatch for viewer %d and key %d", viewer, key)
			}
		}
		recent := RecentKeysForViewer(ctx, db, viewer)
		if viewer == 1 || viewer == 3 {
			if len(recent) != 2 || recent[0] != s || recent[1] != m {
				t.Fatalf("wrong recent keys: %v", recent)
			}
		} else if len(recent) != 0 {
			t.Fatal("private recent titles disclosed")
		}
		got := IndexedForViewer(ctx, db, viewer, titles)
		if viewer == 1 || viewer == 3 {
			if !got[m] || !got[s] || len(got) != 2 {
				t.Fatalf("wrong page: %v", got)
			}
		} else if len(got) != 0 {
			t.Fatal("private folder disclosed")
		}
	}
}
