package webclient

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestRemixFrenchShellCache(t *testing.T) {
	for _, test := range []struct {
		method, tag string
		code int
		length int
	}{
		{"GET", "", 200, len(remixFrench)},
		{"HEAD", "", 200, 0},
		{"GET", "W/"+remixFrenchDoc.etag, 304, 0},
		{"GET", `"old"`, 200, len(remixFrench)},
	} {
		w := httptest.NewRecorder()
		r := httptest.NewRequest(test.method, "/vela/remix-fr.js", nil)
		r.Header.Set("If-None-Match", test.tag)
		writeNoCacheDoc(w, r, remixFrenchDoc)
		if w.Code != test.code || w.Body.Len() != test.length || w.Header().Get("ETag") == "" || w.Header().Get("X-Content-Type-Options") != "nosniff" || w.Header().Get("Cache-Control") == "" {
			t.Fatalf("invalid cache response for %s: %v", test.method, w.Code)
		}
	}
	if len(remixFrench) == 0 || !strings.HasPrefix(http.DetectContentType(remixFrench), "text/") {
		t.Fatal("empty or binary module")
	}
}

func TestRemixFrenchShell(t *testing.T) {
	doc := []byte(`<html><head><title>Vela</title></head><body></body></html>`)
	t.Setenv("VELA_WEB_FR", "")
	if got := string(patchVelaHTML(doc,"",false,false,"/vela")); got != string(doc) {
		t.Fatal("default shell must not change")
	}
	t.Setenv("VELA_WEB_FR","1")
	t.Setenv("VELA_YOUTUBE_CLIENT_ID","123-public.apps.googleusercontent.com")
	if !strings.Contains(string(patchVelaHTML(doc,"",false,false,"/vela")), `data-youtube-client="123-public.apps.googleusercontent.com"`) { t.Fatal("missing public OAuth client") }
	t.Setenv("VELA_YOUTUBE_CLIENT_ID","not-a-client-id")
	if strings.Contains(string(patchVelaHTML(doc,"",false,false,"/vela")), "data-youtube-client") { t.Fatal("unexpected OAuth value") }
	t.Setenv("VELA_WEB_AURORA","1")
	t.Setenv("VELA_WEB_LABEL", `Name"><script>alert(1)</script>`)
	got := string(patchVelaHTML(doc, "", false, false, "/films"))
	if strings.Count(got, "<script") != 1 || !strings.Contains(got, `src="/films/remix-fr.js"`) || !strings.Contains(got, `data-theme="aurora"`) || len(remixFrench) == 0 {
		t.Fatalf("unexpected web module tag %s", got)
	}
}
