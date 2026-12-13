package vela

import (
	"context"
	"net/http"
	"time"

	"github.com/braedonsaunders/ether/internal/frontend"
	"github.com/braedonsaunders/ether/internal/frontend/kit/ids"
)

// One optional, policy-checked batch limited to the six visible candidates.
func (i *instance) bannerLogos(r *http.Request, token string, heroes []object) map[string]string {
	out := map[string]string{}
	signer, ok := i.host.ImageGrants.(frontend.ImagePageSigner)
	if !ok {
		return out
	}
	var titles []frontend.Title
	for _, hero := range heroes[:min(6, len(heroes))] {
		title, _ := hero["title"].(object)
		id, _ := title["id"].(string)
		if k, err := ids.ParseRatingKeyGUID(id); err == nil && k != 0 {
			titles = append(titles, frontend.Title{Key:k})
		}
	}
	ctx, cancel := context.WithTimeout(i.host.Experience.NoProviderWait(r.Context()), 120*time.Millisecond)
	defer cancel()
	page, err := signer.SignPage(ctx, frontend.ImagePageRequest{Credential:token, Device:requestDevice(r), Titles:titles, Kinds:[]string{frontend.ImageLogo}})
	if err == nil {
		for _, item := range page {
			for _, g := range item.Images {
				if g.Secret != "" && g.Image.Kind == frontend.ImageLogo && g.Image.Path != "" {
					out[ids.RatingKeyGUID(item.Item)], _ = imageSize(g.Image, g.Secret)["url"].(string)
					break
				}
			}
		}
	}
	return out
}
