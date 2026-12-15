// Package remixanimation shares the shelf policy between indexed and NAS reads.
package remixanimation

import (
	"os"
	"strings"

	"github.com/braedonsaunders/ether/internal/contentrating"
	"github.com/braedonsaunders/ether/internal/core"
)

func Enabled() bool { return os.Getenv("VELA_FAMILY_CATALOG") == "1" }

func Blocked(kw []string) []string { return append(kw, explicit...) }

var classics = []string{
	"olive et tom", "olive et tom, champions de foot", "captain tsubasa",
	"olive et tom - captain tsubasa le retour", "olive et tom - world youth",
	"olive et tom - shin captain tsubasa", "bouba", "bouba et frisquet",
	"bouba le petit ourson", "bouba, le petit ourson",
	"seton doubutsuki: kuma no ko jacky", "jacky, a bearcub", "jacky and jill",
	"les schtroumpfs", "the smurfs", "heidi", "maya l'abeille", "maya the bee",
	"les mystérieuses cités d'or", "the mysterious cities of gold", "inspecteur gadget",
	"inspector gadget", "il était une fois... la vie", "les aventures de tintin",
}

var explicit = []string{"hentai", "pornography", "pornographic", "erotic animation", "anime porn", "adult anime", "explicit sex", "erotica", "softcore"}
var mature = []string{"adult animation", "ecchi", "nudity", "sexual content", "erotic movie", "sex comedy"}
var anime = []string{"anime", "based on manga", "manga", "based on light novel"}
var familyGenres = []string{"Family", "Kids", "Famille", "Familial", "Enfants"}

func has(values, tags []string) bool {
	for _, v := range values {
		for _, k := range tags {
			if strings.EqualFold(strings.TrimSpace(v), k) {
				return true
			}
		}
	}
	return false
}

func Explicit(t *core.Title) bool {
	return t.Adult || has(t.Keywords, explicit) || has(t.Genres, explicit) ||
		strings.Contains(strings.ToLower(t.Title+" "+t.OriginalTitle+" "+t.EnglishTitle+" "+t.ShowTitle), "hentai")
}

func Match(t core.Title, mode string) bool {
	if Explicit(&t) { return false }
	classic := has([]string{t.Title, t.OriginalTitle, t.EnglishTitle}, classics)
	japanese := t.Language == "ja" || has(t.Keywords, anime)
	if mode == "anime" { return japanese && !classic }
	rank := contentrating.EnforceLevelOf(t.ContentRating)
	return rank <= contentrating.Parental && !has(t.Keywords, mature) &&
		(classic || (!japanese && (rank > 0 || has(t.Genres, familyGenres))))
}

// SQL uses fixed column names and bound parameters. It is applied before
// ordering, pagination and counting, alongside the viewer's existing rules.
func SQL(mode string) (string, []any) {
	var args []any
	list := func(column string, set []string) string {
		for _, item := range set { args = append(args, item) }
		return column+" IN ("+strings.TrimSuffix(strings.Repeat("?,",len(set)),",")+")"
	}
	kw := func(set []string) string {
		return "EXISTS (SELECT 1 FROM catalog_keywords rk WHERE rk.key=t.key AND "+list("lower(rk.keyword)",set)+")"
	}
	safe := "lower(t.title) NOT LIKE '%hentai%' AND lower(t.original_title) NOT LIKE '%hentai%' AND lower(t.english_title) NOT LIKE '%hentai%' AND NOT "+kw(explicit)
	if mode == "" { return safe, args }
	classic := "("+list("lower(t.title)",classics)+" OR "+list("lower(t.original_title)",classics)+" OR "+list("lower(t.english_title)",classics)+")"
	japanese := "(t.language='ja' OR "+kw(anime)+")"
	if mode == "anime" { return safe+" AND NOT "+classic+" AND "+japanese, args }
	family := "(t.content_rating_rank>0 OR EXISTS (SELECT 1 FROM catalog_genres rg WHERE rg.key=t.key AND "+list("rg.genre",familyGenres)+"))"
	return safe+" AND t.content_rating_rank<=2 AND ("+classic+" OR (NOT "+japanese+" AND "+family+")) AND NOT "+kw(mature), args
}
