package vela

import (
	"testing"

	"github.com/braedonsaunders/ether/internal/frontend"
)

func TestRemixShelfQuality(t *testing.T) {
	entry := func(value float64, votes int64) object {
		return object{"title": object{"ratings": []frontend.RatingScore{
			{Source: "tmdb", Value: 8, Scale: 10, Votes: 8000},
			{Source: "imdb", Value: value, Scale: 10, Votes: votes},
		}}}
	}
	list := func() []object { return []object{entry(2.5, 2000), entry(6.5, 1000), entry(7, 500), entry(8, 0)} }
	for name, want := range map[string]int{"Films populaires": 2, "Séries populaires": 2, "Top 10 du jour": 4, "Favoris": 4} {
		if got := len(qualityEntries(name, list())); got != want {
			t.Errorf("%s: got %d, want %d", name, got, want)
		}
	}
}

func TestRemixDedupKeepsPersonalAndRankedRows(t *testing.T) {
	row := func(name string) object {
		return object{"name": name, "items": []object{{"title": object{"id": "a"}}}}
	}
	got := uniqueSelections([]object{row("Favoris"), row("Sélection Netflix"), row("Films populaires"), row("Top 10 du jour")})
	if len(got) != 3 || got[1]["name"] != "Sélection Netflix" || got[2]["name"] != "Top 10 du jour" {
		t.Fatal(got)
	}
}
