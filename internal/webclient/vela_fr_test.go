package webclient

import (
	"strings"
	"testing"
)

func TestRemixFrenchShell(t *testing.T) {
	doc := []byte(`<html><head><title>Vela</title></head><body></body></html>`)
	t.Setenv("VELA_WEB_FR", "")
	if got := string(patchVelaHTML(doc,"",false,false,"/vela")); got != string(doc) {
		t.Fatal("default shell must not change")
	}
	t.Setenv("VELA_WEB_FR","1")
	t.Setenv("VELA_WEB_AURORA","1")
	t.Setenv("VELA_WEB_LABEL", `Name"><script>alert(1)</script>`)
	got := string(patchVelaHTML(doc, "", false, false, "/films"))
	if strings.Count(got, "<script") != 1 || !strings.Contains(got, `src="/films/remix-fr.js"`) || !strings.Contains(got, `data-theme="aurora"`) || len(remixFrench) == 0 {
		t.Fatalf("unexpected web module tag %s", got)
	}
}
