package vela

import (
	"testing"

	"github.com/braedonsaunders/ether/internal/frontend"
)

func TestRemixPriority(t *testing.T) {
	src := []frontend.Row{{ID:"first"}, {Purpose:frontend.RowWatchlist}, {ID:"second"}, {Purpose:frontend.RowNextUp}, {Purpose:frontend.RowContinue}}
	got := priorityRows(src)
	if got[0].Title != "Reprendre" || got[1].Title != "À suivre" || got[2].Title != "Ma liste" || got[3].ID != "first" || got[4].ID != "second" || src[1].Title != "" {
		t.Fatal("home priority changed source or discovery order")
	}
}
