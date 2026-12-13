package webclient

import (
	"bytes"
	"crypto/sha256"
	"fmt"
	"image"
	"image/color"
	"image/png"
	"strings"
	"sync"

	"golang.org/x/image/vector"
)

// Retain any icon uploaded by the owner. Generate the same mark as the launch
// screen for this installation only, inside the maskable icon safe area.
func privateBrand(b VelaBrand) VelaBrand {
	if remixWebName("")=="Jellyfin" && b.IconVersion=="" {
		b.IconVersion="remix-aurora-1"
		b.IconIsSVG=false
		b.IconAsset=privateIcon
	}
	return b
}

var iconFiles sync.Map

func privateIcon(name string) (VelaIconAsset,bool) {
	if velaPWAIconPaths[name]!="image/png" {return VelaIconAsset{},false}
	if c,ok:=iconFiles.Load(name);ok {return c.(VelaIconAsset),true}
	n:=0
	switch name {
	case "favicon-16.png": n=16
	case "favicon-32.png": n=32
	case "favicon-48.png": n=48
	case "vela-icon-180.png": n=180
	case "vela-icon-192.png","vela-icon-maskable-192.png": n=192
	case "vela-icon-512.png","vela-icon-maskable-512.png": n=512
	default: return VelaIconAsset{},false
	}
	rect:=image.Rect(0,0,n,n)
	bg,ink:=image.NewRGBA(rect),image.NewRGBA(rect)
	for y:=0;y<n;y++ {
		for x:=0;x<n;x++ {
			k:=(x*3+y)*100/(4*n)
			k=max(0,min(100,(k-20)*100/60))
			bg.SetRGBA(x,y,color.RGBA{16,24,39,255})
			ink.SetRGBA(x,y,color.RGBA{uint8(170-106*k/100),uint8(92+104*k/100),uint8(195+60*k/100),255})
		}
	}
	scale:=float32(.76)
	if strings.Contains(name,"maskable") {scale=.60}
	a:=float32(n)
	path:=vector.NewRasterizer(n,n)
	for idx,pt:=range [][2]float32{{0,.05},{.32,.05},{.53,.54},{.75,.05},{1,.05},{.58,.98},{.46,.98}} {
		x,y:=a*(.5+scale*(pt[0]-.5)),a*(.51+scale*.88*(pt[1]-.5))
		if idx==0 {path.MoveTo(x,y)} else {path.LineTo(x,y)}
	}
	path.ClosePath()
	path.Draw(bg,rect,ink,image.Point{})
	var buf bytes.Buffer
	if png.Encode(&buf,bg)!=nil {return VelaIconAsset{},false}
	asset:=VelaIconAsset{ContentType:"image/png", Data:buf.Bytes(), ETag:fmt.Sprintf("\"%x\"",sha256.Sum256(buf.Bytes()))}
	iconFiles.Store(name,asset)
	return asset,true
}
