package webclient

import (
	"bytes"
	"encoding/json"
	"image/png"
	"testing"
)

func TestRemixFrenchShellPWA(t *testing.T) {
	t.Setenv("VELA_WEB_LABEL","Jellyfin")
	t.Setenv("VELA_WEB_FR","1")
	b:=privateBrand(VelaBrand{})
	if b.IconAsset==nil || privateBrand(VelaBrand{IconVersion:"owner"}).IconVersion!="owner" {t.Fatal("owner icon priority")}
	for name,sz:=range map[string]int{"vela-icon-180.png":180,"vela-icon-192.png":192,"vela-icon-maskable-512.png":512,"favicon-32.png":32}{
		file,ok:=b.IconAsset(name)
		cfg,err:=png.DecodeConfig(bytes.NewReader(file.Data))
		if !ok || file.ETag=="" || err!=nil || cfg.Width!=sz || cfg.Height!=sz {t.Fatal("invalid app icon",name)}
	}
	var m map[string]any
	if json.Unmarshal(patchVelaManifest([]byte("{}"),"Jellyfin",true,"/vela"),&m)!=nil || m["display"]!="standalone" || m["start_url"]!="/vela" || m["name"]!="Jellyfin" || len(m["icons"].([]any))!=4 {t.Fatal("invalid install manifest")}
}
