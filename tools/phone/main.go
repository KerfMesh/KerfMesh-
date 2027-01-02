// KerfMesh owner-side worker. No inbound port, browser, model tools or shell.
package main

import (
	"bufio"
	"bytes"
	"context"
	"crypto/aes"
	"crypto/cipher"
	"crypto/rand"
	"crypto/rsa"
	"crypto/sha256"
	"crypto/x509"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"os"
	"os/signal"
	"path/filepath"
	"strings"
	"time"
	"unicode/utf8"
)

const relayURL = "https://kerfmesh.com/api/phone"
const ollamaURL = "http://127.0.0.1:11439/api/"
const model = "qwen2.5:1.5b"

type phone struct {
	relay, local, token string
	key                 *rsa.PrivateKey
	client              *http.Client
}
type request struct {
	App    string `json:"app"`
	Prompt string `json:"prompt"`
}
type job struct {
	ID      string  `json:"id"`
	Payload *packet `json:"payload"`
}
type packet struct {
	Key  []byte `json:"key,omitempty"`
	IV   []byte `json:"iv"`
	Data []byte `json:"data"`
}

var denied = errors.New("pairing expired or revoked")
var invalid = errors.New("invalid response")

func (p *phone) exchange(ctx context.Context, endpoint string, body, out any) error {
	var data io.Reader
	method := "GET"
	if body != nil {
		raw, err := json.Marshal(body)
		if err != nil {
			return err
		}
		data, method = bytes.NewReader(raw), "POST"
	}
	req, err := http.NewRequestWithContext(ctx, method, endpoint, data)
	if err != nil {
		return err
	}
	req.Header.Set("Content-Type", "application/json")
	if endpoint == p.relay && p.token != "" {
		req.Header.Set("X-KerfMesh-Phone", p.token)
	}
	r, err := p.client.Do(req)
	if err != nil {
		return err
	}
	defer r.Body.Close()
	if r.StatusCode == 401 || r.StatusCode == 403 {
		return denied
	}
	if r.StatusCode != 200 {
		return invalid
	}
	b, err := io.ReadAll(io.LimitReader(r.Body, 32769))
	if err != nil || len(b) > 32768 {
		return invalid
	}
	return json.Unmarshal(b, out)
}
func (p *phone) relayCall(ctx context.Context, body, out any) error {
	ctx, cancel := context.WithTimeout(ctx, 12*time.Second)
	defer cancel()
	return p.exchange(ctx, p.relay, body, out)
}
func (p *phone) pair(ctx context.Context, path string) error {
	if b, err := os.ReadFile(path); err == nil && len(b) == 43 {
		p.token = string(b)
		return nil
	}
	fmt.Println("Open https://kerfmesh.com/analytics/phone as owner. Choose Create pairing code.")
	fmt.Print("Paste the one-time code here: ")
	code, err := bufio.NewReader(os.Stdin).ReadString('\n')
	if err != nil {
		return err
	}
	secret := make([]byte, 32)
	if _, err = rand.Read(secret); err != nil {
		return err
	}
	p.token = base64.RawURLEncoding.EncodeToString(secret)
	var ack struct{ Paired bool }
	err = p.relayCall(ctx, map[string]string{"action": "pair", "code": strings.TrimSpace(code)}, &ack)
	if err != nil || !ack.Paired {
		return denied
	}
	return os.WriteFile(path, []byte(p.token), 0600)
}
func (p *phone) open(j job) (request, cipher.AEAD, error) {
	var in request
	msg := j.Payload
	if msg == nil || len(j.ID) != 36 || len(msg.Key) != 256 || len(msg.IV) != 12 || len(msg.Data) > 1536 {
		return in, nil, invalid
	}
	key, err := rsa.DecryptOAEP(sha256.New(), rand.Reader, p.key, msg.Key, nil)
	if err != nil || len(key) != 32 {
		return in, nil, invalid
	}
	block, err := aes.NewCipher(key)
	if err != nil {
		return in, nil, invalid
	}
	aead, err := cipher.NewGCM(block)
	if err != nil {
		return in, nil, invalid
	}
	raw, err := aead.Open(nil, msg.IV, msg.Data, []byte("kerfmesh-request-v1"))
	if err != nil || json.Unmarshal(raw, &in) != nil {
		return in, nil, invalid
	}
	if prompts[in.App] == "" || strings.TrimSpace(in.Prompt) == "" || utf8.RuneCountInString(in.Prompt) > 200 {
		return in, nil, invalid
	}
	return in, aead, nil
}
func (p *phone) process(ctx context.Context, j job) *packet {
	input, box, err := p.open(j)
	if err != nil {
		return nil
	}
	cmd, err := p.translate(ctx, input)
	if err != nil {
		return nil
	}
	iv := make([]byte, box.NonceSize())
	if _, err = rand.Read(iv); err != nil {
		return nil
	}
	return &packet{IV: iv, Data: box.Seal(nil, iv, []byte(cmd), []byte(j.ID))}
}
func (p *phone) once(ctx context.Context, pub string) error {
	var j job
	err := p.relayCall(ctx, map[string]string{"action": "poll", "publicKey": pub}, &j)
	if err != nil || j.ID == "" {
		return err
	}
	answer := p.process(ctx, j)
	var done struct{ Accepted bool }
	if err = p.relayCall(ctx, map[string]any{"action": "finish", "id": j.ID, "result": answer}, &done); err != nil {
		return err
	}
	if !done.Accepted {
		return invalid
	}
	if answer == nil {
		fmt.Println("Unsupported request or model unavailable.")
	} else {
		fmt.Println("Sent a design proposal.")
	}
	return nil
}
func (p *phone) run(ctx context.Context) error {
	pub, err := x509.MarshalPKIXPublicKey(&p.key.PublicKey)
	if err != nil {
		return err
	}
	key := base64.StdEncoding.EncodeToString(pub)
	online := false
	delay := time.Second * 8
	for ctx.Err() == nil {
		err = p.once(ctx, key)
		if errors.Is(err, denied) {
			return err
		}
		if err != nil {
			if online || delay == 8*time.Second {
				fmt.Println("Relay unavailable. Retrying…")
			}
			online = false
			delay = min(60*time.Second, 2*delay)
		} else {
			if !online {
				fmt.Println("Connected. Press Ctrl+C to stop serving KerfMesh.")
			}
			online = true
			delay = 8 * time.Second
		}
		select {
		case <-ctx.Done():
		case <-time.After(delay):
		}
	}
	quit, cancel := context.WithTimeout(context.Background(), 4*time.Second)
	defer cancel()
	_ = p.relayCall(quit, map[string]string{"action": "stop"}, &struct{}{})
	return nil
}
func start() error {
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt)
	defer stop()
	home, err := os.UserHomeDir()
	if err != nil {
		return err
	}
	dir := filepath.Join(home, ".kerfmesh-phone")
	if err = os.MkdirAll(dir, 0700); err != nil {
		return err
	}
	path := filepath.Join(dir, "token")
	p := &phone{relay: relayURL, local: ollamaURL, client: &http.Client{
		CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse },
		Transport:     phoneTransport(),
	}}
	if len(os.Args) == 2 && os.Args[1] == "pair" {
		_ = os.Remove(path)
	}
	if p.key, err = rsa.GenerateKey(rand.Reader, 2048); err != nil {
		return err
	}
	check, cancel := context.WithTimeout(ctx, 10*time.Second)
	defer cancel()
	var info struct{ Models []struct{ Name string } }
	if err = p.exchange(check, p.local+"tags", nil, &info); err != nil {
		return errors.New("start local Ollama with the KerfMesh launcher first")
	}
	for _, m := range info.Models {
		if m.Name == model {
			if err = p.warm(ctx); err != nil {
				return err
			}
			if err = p.pair(ctx, path); err != nil {
				return err
			}
			err = p.run(ctx)
			if errors.Is(err, denied) {
				_ = os.Remove(path)
			}
			return err
		}
	}
	return errors.New("install the local " + model + " model first")
}
func main() {
	if err := start(); err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
}
