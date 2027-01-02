package main

import (
	"context"
	"crypto/aes"
	"crypto/cipher"
	"crypto/rand"
	"crypto/rsa"
	"crypto/sha256"
	"crypto/x509"
	"encoding/base64"
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"testing"
)

func sealTest(t *testing.T, p *phone, app string) (job, cipher.AEAD) {
	t.Helper()
	key := make([]byte, 32)
	rand.Read(key)
	wrapped, err := rsa.EncryptOAEP(sha256.New(), rand.Reader, &p.key.PublicKey, key, nil)
	if err != nil {
		t.Fatal(err)
	}
	block, _ := aes.NewCipher(key)
	box, _ := cipher.NewGCM(block)
	iv := make([]byte, 12)
	rand.Read(iv)
	raw, _ := json.Marshal(request{App: app, Prompt: "Create a 40 mm ball"})
	data := box.Seal(nil, iv, raw, []byte("kerfmesh-request-v1"))
	return job{ID: strings.Repeat("a", 36), Payload: &packet{wrapped, iv, data}}, box
}
func TestService(t *testing.T) {
	key, err := rsa.GenerateKey(rand.Reader, 2048)
	if err != nil {
		t.Fatal(err)
	}
	count := 0
	local := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		count++
		if r.URL.Path != "/api/chat" || r.Header.Get("X-KerfMesh-Phone") != "" {
			t.Error("unexpected route or token leak")
		}
		b, _ := io.ReadAll(r.Body)
		var config map[string]any
		if json.Unmarshal(b, &config) != nil || config["model"] != model || config["stream"] != false || config["tools"] != nil {
			t.Error("invalid local request")
		}
		json.NewEncoder(w).Encode(map[string]any{"done": true, "message": map[string]string{"content": `{"command":"sphere 40 mm"}`}})
	}))
	defer local.Close()
	p := &phone{local: local.URL + "/api/", key: key, client: local.Client(), token: "private"}
	j, box := sealTest(t, p, "kerfmesh.viewer")
	out := p.process(context.Background(), j)
	if out == nil {
		t.Fatal("empty answer")
	}
	text, err := box.Open(nil, out.IV, out.Data, []byte(j.ID))
	if err != nil || string(text) != "sphere 40 mm" {
		t.Fatal("incorrect answer")
	}
	bad, _ := sealTest(t, p, "unknown")
	if p.process(context.Background(), bad) != nil {
		t.Fatal("bad app accepted")
	}
	j.Payload.Data[2] ^= 1
	if p.process(context.Background(), j) != nil || count != 1 {
		t.Fatal("tampered request accepted")
	}
}
func TestLive(t *testing.T) {
	if os.Getenv("KM_TEST_OLLAMA") != "1" {
		t.Skip("needs the owner-selected local model")
	}
	p := &phone{local: ollamaURL, client: http.DefaultClient}
	if err := p.warm(context.Background()); err != nil {
		t.Fatal(err)
	}
	for _, item := range []request{{"kerfmesh.viewer", "Design a box 120 mm wide, 80 mm high and 10 mm deep"}, {"kerfmesh.duct", "Run a duct 3 m to the right then 2 m to the front"}, {"kerfmesh.interior", "Make a room 6 by 5 m and add a chair"}, {"kerfmesh.motion", "Switch off gravity"}} {
		result, err := p.translate(context.Background(), item)
		if err != nil {
			t.Error(item.App, err)
		} else {
			t.Log(item.App, result)
		}
	}
}

func TestModelWording(t *testing.T) {
	for _, c := range []struct{ app, text, want string }{
		{"kerfmesh.duct", "length 3 m right; length 2 m front", "3 m right; 2 m front"},
		{"kerfmesh.duct", "length 8 m; diameter 315 mm", "length 8 m; diameter 315 mm"},
		{"kerfmesh.viewer", "box 120 mm x 80 mm x 10 mm", "box 120 x 80 x 10 mm"},
		{"kerfmesh.interior", "room 6 x 5 m; add chair", "room 6 x 5 m; add chair"},
	} {
		if got := canonical(c.app, c.text); got != c.want {
			t.Errorf("got %q, want %q", got, c.want)
		}
	}
}

func TestClaimAndFinish(t *testing.T) {
	private, err := rsa.GenerateKey(rand.Reader, 2048)
	if err != nil {
		t.Fatal(err)
	}
	p := &phone{key: private, token: strings.Repeat("b", 43)}
	j, box := sealTest(t, p, "kerfmesh.viewer")
	calls := 0
	network := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		calls++
		if r.URL.Path == "/api/chat" {
			if r.Header.Get("X-KerfMesh-Phone") != "" {
				t.Error("local model received the device token")
			}
			json.NewEncoder(w).Encode(map[string]any{"done": true, "message": map[string]string{"content": `{"command":"sphere 40 mm"}`}})
			return
		}
		if r.URL.Path != "/api/phone" || r.Header.Get("X-KerfMesh-Phone") != p.token {
			t.Error("incorrect relay target")
		}
		var event struct {
			Action, PublicKey, ID string
			Result                *packet
		}
		if err := json.NewDecoder(r.Body).Decode(&event); err != nil {
			t.Error(err)
			return
		}
		switch event.Action {
		case "poll":
			if len(event.PublicKey) != 392 {
				t.Error("invalid relay key")
			}
			json.NewEncoder(w).Encode(j)
		case "finish":
			if event.ID != j.ID || event.Result == nil {
				t.Error("missing job id or answer")
				return
			}
			plain, err := box.Open(nil, event.Result.IV, event.Result.Data, []byte(event.ID))
			if err != nil || string(plain) != "sphere 40 mm" {
				t.Error("incorrect encrypted reply")
			}
			io.WriteString(w, `{"accepted":true}`)
		default:
			t.Error("unexpected request")
		}
	}))
	defer network.Close()
	p.local = network.URL + "/api/"
	p.relay = network.URL + "/api/phone"
	p.client = network.Client()
	key, err := x509.MarshalPKIXPublicKey(&private.PublicKey)
	if err != nil {
		t.Fatal(err)
	}
	if err = p.once(context.Background(), base64.StdEncoding.EncodeToString(key)); err != nil || calls != 3 {
		t.Fatal("relay round trip failed", err)
	}
}
