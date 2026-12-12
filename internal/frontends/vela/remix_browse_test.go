package vela

import (
	"testing"

	"github.com/braedonsaunders/ether/internal/frontend"
)

func TestRemixDefaultCatalogueTabs(t *testing.T) {
	t.Setenv("VELA_REMIX_LIBRARY", "1")
	v := frontend.View{ID: "1", Type: frontend.TypeMovie, Tabs: []frontend.ViewTab{
		{ID: "recommended", Kind: "recommended", Label: "Recommendations"},
		{ID: "library", Kind: "library", Label: "Library"},
		{ID: "collections", Kind: "collections", Label: "Collections"},
	}}
	wire := libraryWire(v)
	if wire["tabs"].([]object)[0]["kind"] != "library" || wire["browse"].(object)["defaultSort"] != "popularity" {
		t.Fatal("materialized catalogue defaults should open the popular grid")
	}
	v.TabsCustomized = true
	if remixBrowser(v) || libraryWire(v)["tabs"].([]object)[0]["kind"] != "recommended" {
		t.Fatal("owner settings must keep priority")
	}
}

func TestRemixGenrePicker(t *testing.T) {
	names := remixGenreNames([]frontend.Title{
		{Genres: []string{"Drame", "Action", ""}},
		{Genres: []string{"Drame", " Comédie "}},
	})
	if len(names) != 3 || names[0] != "Action" || names[1] != "Comédie" || names[2] != "Drame" {
		t.Fatalf("unexpected genres: %v", names)
	}
}
