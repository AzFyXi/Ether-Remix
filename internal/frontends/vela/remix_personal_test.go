package vela

import (
	"strconv"
	"testing"

	"github.com/braedonsaunders/ether/internal/frontend"
)

func TestRemixSelectionCards(t *testing.T) {
	card := func(id, name, url string) object {
		return object{"title": object{"id": id, "name": name, "year": 2026,
			"artwork": []object{{"kind": frontend.ImagePoster, "sizes": []object{{"url": url}}}}}}
	}
	seen := map[string]bool{}
	cards := []object{card("1", "Film", ""), card("2", "Film", "/img"), card("3", " FILM ", "/img2")}
	if got := selectionCards(cards, seen); len(got) != 1 || got[0]["title"].(object)["id"] != "2" {
		t.Fatal(got)
	}
	if len(selectionCards(cards, seen)) != 0 {
		t.Fatal("duplicate between rows")
	}
	for n := 0; n < 40; n++ {
		cards = append(cards, card(strconv.Itoa(n+10), "film "+strconv.Itoa(n), "/poster"))
	}
	if len(selectionCards(cards, seen)) != 18 {
		t.Fatal("unexpected preview length")
	}
}

func TestRemixPersonalScope(t *testing.T) {
	t.Setenv("VELA_WEB_FR", "1")
	t.Setenv("VELA_REMIX_LIBRARY", "1")
	v := frontend.View{ID: "1", Type: frontend.TypeMovie}
	if !personalView(v) {
		t.Fatal("movie tabs missing")
	}
	v.TabsCustomized = true
	if personalView(v) {
		t.Fatal("overrode a custom library")
	}
}
