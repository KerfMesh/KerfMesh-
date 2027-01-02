package main

import (
	"context"
	"net"
	"net/http"
	"os/exec"
	"runtime"
	"time"
)

// The cross-compiled Go binary has no Bionic resolver. Ask Termux curl for
// the address on a new Android connection. No credentials, prompts or model
// output enter this invocation. Go still verifies the original TLS hostname.
func phoneTransport() *http.Transport {
	dialer := &net.Dialer{Timeout: 8 * time.Second}
	return &http.Transport{MaxConnsPerHost: 1, IdleConnTimeout: 45 * time.Second,
		DialContext: func(ctx context.Context, network, addr string) (net.Conn, error) {
			if runtime.GOOS == "android" && addr == "kerfmesh.com:443" {
				cmd := exec.CommandContext(ctx, "curl", "-q", "--noproxy", "*", "--max-time", "7", "-sS", "-o", "/dev/null", "-w", "%{remote_ip}", "https://kerfmesh.com/favicon.svg")
				out, err := cmd.Output()
				if err != nil {
					return nil, err
				}
				ip := net.ParseIP(string(out))
				if ip == nil {
					return nil, invalid
				}
				addr = net.JoinHostPort(ip.String(), "443")
			}
			return dialer.DialContext(ctx, network, addr)
		}}
}
