package vela

import (
	"testing"

	"github.com/braedonsaunders/ether/internal/frontend"
)

func TestRemixDetailAffinity(t *testing.T) {
	seed := frontend.Title{Type: frontend.TypeMovie, Key: 1, Title: "A", CollectionID: 8,
		Directors: []frontend.Person{{Name: "D", TMDB: 12}}, Cast: []frontend.Person{{Name: "C", TMDB: 5}}}
	saga, director, actor, hidden := seed, seed, seed, seed
	saga.Key, saga.Cast, saga.Directors = 2, nil, nil
	director.Key, director.CollectionID = 3, 0
	actor.Key, actor.CollectionID, actor.Directors = 4, 0, nil
	hidden.Key, hidden.Adult = 5, true
	got := remixRank(seed, []frontend.Title{actor, director, hidden, saga, seed, saga})
	if len(got) != 3 || got[0].Key != 2 || got[1].Key != 3 || got[2].Key != 4 {
		t.Fatalf("unexpected rank: %v", got)
	}
}
