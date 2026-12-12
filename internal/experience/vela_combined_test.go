package experience

import (
	"testing"
	"github.com/braedonsaunders/ether/internal/core"
)

func TestVelaWindow(t *testing.T) {
	a,b,c := core.Title{Key:1}, core.Title{Key:2}, core.Title{Key:3}
	remote := core.Page{Items:[]core.Title{b,c}, Total:2, TotalExact:true}
	page, used, more, err := velaWindow([]core.Title{b,a,c}, []core.Title{a}, remote, 1, map[core.RatingKey]bool{1:true}, 2, 0)
	if err!=nil || used!=1 || !more || page.Total!=3 || page.Items[0].Key!=2 || page.Items[1].Key!=1 { t.Fatal("incorrect merge",err) }
	page, used, more, err = velaWindow([]core.Title{c}, nil, core.Page{Items:[]core.Title{c}}, 1, map[core.RatingKey]bool{1:true}, 2, 1)
	if err!=nil || used!=1 || more || page.TotalExact || page.Items[0].Key!=3 { t.Fatal("incorrect tail",err) }
}
