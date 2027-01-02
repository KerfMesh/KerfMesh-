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

func TestComplexRequests(t *testing.T) {
	for _, c := range []struct{ app, text, want string }{
		{"kerfmesh.viewer", "Design a gear pair with 20 and 40 teeth, module 2, 15 mm face width and 12 mm shafts", "gears 20/40 module 2 face 15 mm shaft 12 mm"},
		{"kerfmesh.viewer", "coupling 160 x 40 x 14 mm 6 bolts 10 mm PCD 110 mm", ""},
		{"kerfmesh.duct", "4 m right; 2 m front; T branch S1 at 1 m right 1.5 m 160 mm; reduce S2 to 200 mm", ""},
		{"kerfmesh.interior", "room 7 x 6 m; add dining set for 6; budget 250000", ""},
	} {
		if c.want == "" {
			c.want = c.text
		}
		got, err := (&phone{}).translate(context.Background(), request{c.app, c.text})
		if got != c.want || err != nil {
			t.Errorf("wanted %s, got %s", c.want, got)
		}
	}
	if retained(request{"kerfmesh.viewer", "gears 20/40 module 2 face 15 mm shaft 12 mm"}, "gears 20/30 module 2 face 15 mm shaft 12 mm") ||
		retained(request{"kerfmesh.duct", "Make a 4 m duct with a branch"}, "4 m right") ||
		retained(request{"kerfmesh.interior", "add dining set for 6"}, "add dining set for 4") {
		t.Fatal("lossy translation accepted")
	}
}
func TestComplexLive(t *testing.T) {
	if os.Getenv("KM_TEST_OLLAMA") != "1" {
		t.Skip("requires local model")
	}
	p := &phone{local: ollamaURL, client: http.DefaultClient}
	expected := []string{"gears 24/48 module 2 face 20 mm shaft 14 mm", "room 7 x 6 m; add dining set for 6", "4 m right; T branch S1 at 1 m right 1.5 m 160 mm"}
	for i, r := range []request{
		{"kerfmesh.viewer", "Pair two spur gears of 24 and 48 teeth with module 2, face 20 mm and shaft diameter 14 mm"},
		{"kerfmesh.interior", "Furnish a 7 by 6 m room with a dining set for 6"},
		{"kerfmesh.duct", "Run 4 m right then add a T branch on S1 at 1 m to the right, 1.5 m long and 160 mm diameter"},
	} {
		out, err := p.translate(context.Background(), r)
		if err != nil || out != expected[i] {
			t.Errorf("%s: %v, expected %s", r.App, err, expected[i])
		}
		t.Log(r.App, out)
	}
}

func TestSlotConstraints(t *testing.T) {
	input := request{"kerfmesh.duct", "Run 5 m right then add a Y branch on S1 at 2 m to the left, 1.2 m long and 180 mm diameter"}
	plan := formFor(input)
	if plan == nil {
		t.Fatal("expected branch form")
	}
	valid := `{"main_length_m":"5","parent_span":"1","distance_along_m":"2","branch_length_m":"1.2","outlet_mm":"180"}`
	out, err := plan.render(valid)
	if err != nil || out != "5 m right; Y branch S1 at 2 m left 1.2 m 180 mm" || !retained(input, out) {
		t.Fatal(out, err)
	}
	for _, bad := range []string{"{}", strings.Replace(valid, `"180"`, `"100"`, 1), strings.Replace(valid, `"1.2"`, `"2"`, 1)} {
		if _, err := plan.render(bad); err == nil {
			t.Fatal("accepted invalid fields")
		}
	}
}
