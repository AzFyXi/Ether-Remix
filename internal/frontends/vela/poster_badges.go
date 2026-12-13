// Vela-only poster rendering. The optional NAS indicator uses one bounded local index lookup per page.
// Enabled with VELA_POSTER_BADGES=1. Original source and viewer policy still
// flow through ImageGrants.Serve. Only complete responses can be decorated.
package vela

import (
	"bytes"
	"context"
	"crypto/sha256"
	"fmt"
	"image"
	"image/color"
	"image/draw"
	"image/jpeg"
	_ "image/png"
	"math"
	"net/http"
	"net/url"
	"os"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/braedonsaunders/ether/internal/frontend"
	kitimages "github.com/braedonsaunders/ether/internal/frontend/kit/images"
	"golang.org/x/image/font"
	"golang.org/x/image/font/gofont/gobold"
	"golang.org/x/image/font/opentype"
	"golang.org/x/image/math/fixed"
	"golang.org/x/image/vector"
	"golang.org/x/sync/singleflight"
	_ "golang.org/x/image/webp"
)

var posterOptIn = os.Getenv("VELA_POSTER_BADGES") == "1"

var nasBadges = os.Getenv("VELA_NAS_BADGES") == "1"
var imdbBadges = os.Getenv("VELA_IMDB_BADGES") == "1"

type posterScores struct {
	critic, tmdb, hint string
	imdb bool
}

type localIndex interface {
	VelaLocalBadges(context.Context, *frontend.Viewer, []frontend.Title) map[frontend.RatingKey]bool
}

func (i *instance) localPosterHints(r *http.Request, v *frontend.Viewer, ts []frontend.Title) map[frontend.RatingKey]string {
	if !posterOptIn || !nasBadges || v == nil {
		return nil
	}
	source, ok := i.host.Experience.(localIndex)
	if !ok {
		return nil
	}
	local := source.VelaLocalBadges(r.Context(), v, ts)
	hints := make(map[frontend.RatingKey]string)
	for _, t := range ts {
		if t.Type == frontend.TypeMovie || t.Type == frontend.TypeShow {
			hints[t.Key] = "?"
			if local[t.Key] {
				hints[t.Key] = "NAS"
			}
		}
	}
	return hints
}
type posterEntry struct {
	scores posterScores
	until  time.Time
}

// Direct-mapped caches: a collision merely evicts an entry. Never retain a
// credential, URL or the source pixels. Compare full hashes before reuse.
var posterState struct {
	sync.Mutex
	scores [16384]struct {
		key [32]byte
		val posterEntry
	}
	rendered [192]struct {
		key [32]byte
		data []byte
	}
}

func posterSlot(key [32]byte, size int) int {
	return (int(key[0])*256 + int(key[1])) % size
}

func badgeScores(rows []frontend.RatingScore) posterScores {
	var s posterScores
	for _, r := range rows {
		if !(r.Scale > 0 && r.Value >= 0 && r.Value <= r.Scale) || math.IsInf(r.Scale, 0) {
			continue
		}
		p := int(math.Round(100 * (r.Value / r.Scale)))
		switch r.Source {
		case "tomatoes", "rt-critics":
			s.critic = strconv.Itoa(p) + "%"
		case "tmdb":
			if !s.imdb {
				s.tmdb = fmt.Sprintf("%d,%d", p/10, p%10)
			}
		case "imdb":
			if imdbBadges && r.Value > 0 {
				s.imdb = true
				s.tmdb = fmt.Sprintf("IMDb %d,%d", p/10, p%10)
			}
		}
	}
	return s
}

func rememberPosters(art []object, rows []frontend.RatingScore) {
	rememberPosterHints(art, rows, "")
}

func rememberPosterHints(art []object, rows []frontend.RatingScore, hint string) {
	if !posterOptIn {
		return
	}
	s := badgeScores(rows)
	s.hint = hint
	variant := sha256.Sum256([]byte(s.critic + "|" + s.tmdb + "|" + hint))
	for _, a := range art {
		if a["kind"] != frontend.ImagePoster {
			continue
		}
		sizes, _ := a["sizes"].([]object)
		for _, size := range sizes {
			raw, _ := size["url"].(string)
			path, _, _ := strings.Cut(raw, "?")
			secret, ok := strings.CutPrefix(path, "/vela/v0/images/")
			if !ok || secret == "" {
				continue
			}
			// Distinguish the new artwork in existing clients' URL caches.
			size["url"] = raw + fmt.Sprintf("&vb=6%x", variant[:5])
			key := sha256.Sum256([]byte(secret))
			posterState.Lock()
			slot := &posterState.scores[posterSlot(key, len(posterState.scores))]
			slot.key = key
			slot.val = posterEntry{s, time.Now().Add(45*time.Minute)}
			posterState.Unlock()
		}
	}
}

type badgeWriter struct {
	http.ResponseWriter
	scores posterScores
	request *http.Request
}

func posterResponse(w http.ResponseWriter, r *http.Request, q url.Values) http.ResponseWriter {
	q.Del("vb")
	if !posterOptIn || (r.Method != "GET" && r.Method != "HEAD") || q.Get("blur") == "1" || q.Get("format") != "" || r.Header.Get("Range") != "" {
		return w
	}
	key := sha256.Sum256([]byte(r.PathValue("secret")))
	posterState.Lock()
	entry := posterState.scores[posterSlot(key, len(posterState.scores))]
	posterState.Unlock()
	if entry.key != key || time.Now().After(entry.val.until) {
		return w
	}
	width, _ := strconv.Atoi(q.Get("w"))
	height, _ := strconv.Atoi(q.Get("h"))
	if width >= 160 && width < 440 && (height == 0 || 10*height >= 13*width) {
		q.Set("w", "480")
		q.Set("h", "720")
	} else if width < 160 || width > 900 {
		return w
	}
	if entry.val.scores == (posterScores{}) {
		return w
	}
	original := r.Clone(r.Context())
	r.Header.Del("If-None-Match")
	r.Header.Del("If-Modified-Since")
	return &badgeWriter{w, entry.val.scores, original}
}

func (w *badgeWriter) WriteHeader(status int) {
	if status == http.StatusOK && w.request.Method == http.MethodHead {
		w.Header().Del("Content-Length")
		w.Header().Del("ETag")
		w.Header().Set("Cache-Control", "private, no-cache")
	}
	w.ResponseWriter.WriteHeader(status)
}

func (w *badgeWriter) Write(p []byte) (int, error) {
	h := w.Header()
	if len(p) > 4<<20 || !strings.HasPrefix(h.Get("Content-Type"), "image/") || h.Get("Content-Length") != strconv.Itoa(len(p)) {
		return w.ResponseWriter.Write(p)
	}
	noStore := strings.Contains(h.Get("Cache-Control"), "no-store")
	out := badgeImage(p, w.scores, !noStore)
	if out == nil {
		return w.ResponseWriter.Write(p)
	}
	h.Set("Content-Type", "image/jpeg")
	h.Del("Content-Length")
	h.Del("ETag")
	if !noStore {
		h.Set("Cache-Control", "private, max-age=900")
		if kitimages.NotModified(w.ResponseWriter, w.request, kitimages.ETag(out, "image/jpeg")) {
			return len(p), nil
		}
	}
	h.Set("Content-Length", strconv.Itoa(len(out)))
	_, err := w.ResponseWriter.Write(out)
	if err != nil {
		return 0, err
	}
	return len(p), nil
}

var badgeFont = sync.OnceValue(func() *opentype.Font {
	f, _ := opentype.Parse(gobold.TTF)
	return f
})
var badgeSlots = make(chan struct{}, 3)
var badgeFlights singleflight.Group

func badgeImage(p []byte, scores posterScores, cache bool) []byte {
	digest := sha256.Sum256(p)
	key := sha256.Sum256(append(digest[:], scores.critic+"|"+scores.tmdb+"|"+scores.hint...))
	idx := posterSlot(key, len(posterState.rendered))
	if cache {
		posterState.Lock()
		slot := posterState.rendered[idx]
		posterState.Unlock()
		if slot.key == key && slot.data != nil {
			return slot.data
		}
	}
	// Share only identical authorized pixels with the same badge variant.
	// Private no-store responses never enter the flight or the rendered cache.
	if !cache { return drawPoster(p, scores, key, idx, false) }
	v, _, _ := badgeFlights.Do(string(key[:]), func() (any, error) {
		return drawPoster(p, scores, key, idx, true), nil
	})
	data, _ := v.([]byte)
	return data
}

func drawPoster(p []byte, scores posterScores, key [32]byte, idx int, cache bool) []byte {
	config, _, err := image.DecodeConfig(bytes.NewReader(p))
	if err != nil || config.Width < 160 || config.Width > 900 || config.Height > 1500 || config.Height < config.Width || badgeFont() == nil {
		return nil
	}
	badgeSlots <- struct{}{}
	defer func() { <-badgeSlots }()
	src, _, err := image.Decode(bytes.NewReader(p))
	if err != nil {
		return nil
	}
	canvas := image.NewRGBA(src.Bounds())
	draw.Draw(canvas, canvas.Bounds(), src, src.Bounds().Min, draw.Src)
	height := max(19, config.Width*9/100)
	face, err := opentype.NewFace(badgeFont(), &opentype.FaceOptions{Size: float64(height)*0.66, DPI: 72, Hinting: font.HintingFull})
	if err != nil {
		return nil
	}
	defer face.Close()
	gap := max(3, height/7)
	y := canvas.Bounds().Max.Y - height - 2*gap
	right := canvas.Bounds().Max.X - 2*gap
	label := font.Drawer{Dst: canvas, Face: face}
	if scores.hint != "" {
		left, top := 2*gap, 2*gap
		end := left+label.MeasureString(scores.hint).Ceil()+4*gap
		ink := color.RGBA{R: 253, G: 189, B: 74, A: 255}
		if scores.hint == "NAS" {
			ink = color.RGBA{R: 85, G: 239, B: 164, A: 255}
		}
		pill := image.NewUniform(color.RGBA{A: 220})
		radius := height/4
		for d := 0; d < height; d++ {
			edge := max(0, radius-1-min(d, height-1-d))
			inset := radius-int(math.Round(math.Sqrt(float64(radius*radius-edge*edge))))
			draw.Draw(canvas, image.Rect(left+inset, top+d, end-inset, top+d+1), pill, image.Point{}, draw.Over)
		}
		label.Src = image.NewUniform(ink)
		label.Dot = fixed.P(left+2*gap, top+height*3/4)
		label.DrawString(scores.hint)
	}
	for i, s := range []string{scores.tmdb, scores.critic} {
		if s == "" {
			continue
		}
		width := label.MeasureString(s).Ceil()+height*3/2
		if i == 0 && scores.imdb {
			width = label.MeasureString(s).Ceil()+4*gap
		}
		left := right-width
		r := max(2, height/5)
		bg := image.NewUniform(color.RGBA{0,0,0,211})
		for d:=0; d<height; d++ {
			edge := max(0, r-1-min(d,height-1-d))
			inset := r-int(math.Round(math.Sqrt(float64(r*r-edge*edge))))
			draw.Draw(canvas, image.Rect(left+inset,y+d,right-inset,y+d+1), bg, image.Point{}, draw.Over)
		}
		txt := color.RGBA{255,201,0,255}
		if i == 1 {
			txt = color.RGBA{255,255,255,255}
		}
		if i != 0 || !scores.imdb {
			badgeSymbol(canvas, image.Rect(left+gap,y,left+gap+height,y+height), i==1)
		}
		label.Src = image.NewUniform(txt)
		label.Dot = fixed.P(right-2*gap-label.MeasureString(s).Ceil(),y+height*3/4)
		label.DrawString(s)
		y -= height+gap
	}
	var out bytes.Buffer
	if jpeg.Encode(&out, canvas, &jpeg.Options{Quality: 93}) != nil {
		return nil
	}
	if cache && out.Len() <= 192<<10 {
		posterState.Lock()
		posterState.rendered[idx].key = key
		posterState.rendered[idx].data = bytes.Clone(out.Bytes())
		posterState.Unlock()
	}
	return out.Bytes()
}

// Draw the two pictograms directly at output resolution.
func badgeSymbol(dst draw.Image, rect image.Rectangle, tomato bool) {
	size := rect.Dx()
	poly := func(c color.RGBA, n int, radius, inner, cy, stretch float64) {
		z := vector.NewRasterizer(size, size)
		for j := 0; j<n; j++ {
			theta := 2*math.Pi*float64(j)/float64(n)
			r := radius
			if j%2 != 0 { r = inner }
			x := float32((.5+math.Sin(theta)*r)*float64(size))
			y := float32((cy-math.Cos(theta)*r*stretch)*float64(size))
			if j==0 { z.MoveTo(x,y) } else { z.LineTo(x,y) }
		}
		z.ClosePath()
		z.Draw(dst,rect,image.NewUniform(c),image.Point{})
	}
	if tomato {
		poly(color.RGBA{255,53,23,255},32,.335,.335,.55,.88)
		poly(color.RGBA{61,186,66,255},10,.228,.076,.29,.7)
	} else {
		poly(color.RGBA{255,201,0,255},10,.355,.175,.505,1)
	}
}
