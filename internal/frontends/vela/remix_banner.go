package vela

import (
	"context"
	"net/http"
	"time"

	"github.com/braedonsaunders/ether/internal/frontend"
	"github.com/braedonsaunders/ether/internal/frontend/kit/ids"
)

// Ask only for artwork belonging to the displayed title. This works when
// the app restored its bootstrap through a conditional request.
func (i *instance) remixVisit(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "private, no-store")
	v, token, err := i.viewer(r)
	if err != nil { fail(w,err,r); return }
	out := object{"mine": requestAccount(v.ID)>0 && seerrBase()!="", "preview": i.previewAvailable()}
	out["clientTrailers"] = i.trailerPlaybackMode() == trailerPlaybackClient
	id := r.URL.Query().Get("title")
	k, err := ids.ParseRatingKeyGUID(id)
	signer, ok := i.host.ImageGrants.(frontend.ImagePageSigner)
	if id!="" && err==nil && k!=0 && !k.IsPluginKey() && ok {
		ctx, cancel := context.WithTimeout(i.host.Experience.NoProviderWait(r.Context()), 600*time.Millisecond)
		defer cancel()
		d,e := i.host.Experience.Item(ctx,frontend.ItemRequest{Viewer:v,Device:requestDevice(r),Key:k})
		if e==nil && d.Title.Key==k && !d.Title.Adult {
			titles:=[]frontend.Title{d.Title}
			page,e:=signer.SignPage(ctx, frontend.ImagePageRequest{Credential:token, Device:requestDevice(r), Titles:titles, Kinds:[]string{frontend.ImageLogo}})
			if e==nil {
				for _, item:=range page {
					if item.Item!=k {continue}
					for _, g:=range item.Images {
						if g.Secret!="" && g.Image.Kind==frontend.ImageLogo && g.Image.Path!="" {
							out["logo"]=imageSize(g.Image,g.Secret)["url"]
							break
						}
					}
				}
			}
		}
	}
	send(w,200,out)
}
