package localmedia

import (
	"strings"
	"testing"
)

func TestVelaLocalBadgeScopeStreams(t *testing.T) {
	v:=techStream{Kind:"video",Width:3840,Height:1610,Transfer:"smpte2084"}
	a:=techStream{Kind:"audio",Profile:"TrueHD + Atmos"}
	a.Tags.Language="fra"
	if strings.Join(techLabels([]techStream{v,a}),",")!="4K,HDR,Dolby Atmos,VF" {t.Fatal("verified stream metadata missing")}
	v.Disposition.Cover=1
	a.Kind="subtitle"
	if len(techLabels([]techStream{v,a}))!=0 {t.Fatal("cover or subtitles are not a film or a French audio stream")}
}
