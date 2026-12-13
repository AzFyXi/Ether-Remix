package vela

import (
	"context"
	"net/http"
	"time"
	"github.com/braedonsaunders/ether/internal/frontend"
)

type techReader interface {
	VelaVideoLabels(context.Context, *frontend.Viewer, frontend.RatingKey) ([]string, bool)
}

func (i *instance) remixTech(w http.ResponseWriter,r *http.Request) {
	w.Header().Set("Cache-Control","private, no-store")
	v,_,err:=i.viewer(r)
	if err!=nil {fail(w,err,r);return}
	k,err:=key(r)
	reader,ok:=i.host.Experience.(techReader)
	if err!=nil || k.IsPluginKey() || !ok {problem(w,404,"not-found","not_found");return}
	ctx,cancel:=context.WithTimeout(i.host.Experience.NoProviderWait(r.Context()),6*time.Second)
	defer cancel()
	d,err:=i.host.Experience.Item(ctx,frontend.ItemRequest{Viewer:v,Device:requestDevice(r),Key:k})
	if err!=nil || d.Title.Key!=k || d.Title.Adult || (d.Title.Type!=frontend.TypeMovie && d.Title.Type!=frontend.TypeEpisode) {
		problem(w,404,"not-found","not_found");return
	}
	labels,available:=reader.VelaVideoLabels(ctx,v,k)
	send(w,200,object{"available":available,"labels":labels})
}
