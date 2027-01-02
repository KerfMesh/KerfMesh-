#!/bin/sh
# Run from the repository root after the hosted web build. Requires Go 1.23+.
set -eu
dest="${1:-$PWD/hosted/phone}"
mkdir -p "$dest"
cd tools/phone
CGO_ENABLED=0 GOOS=android GOARCH=arm64 go build -buildvcs=false -trimpath -ldflags='-s -w' -o "$dest/phone" .
gzip -n -9 -c "$dest/phone" > "$dest/kerfmesh-android-arm64.gz"
rm "$dest/phone"
digest=$(sha256sum "$dest/kerfmesh-android-arm64.gz" | cut -d' ' -f1)
sed -e "s/PHONE_SHA256/$digest/" -e '/^RUN_SCRIPT$/r run.sh' -e '/^RUN_SCRIPT$/d' install.sh > "$dest/install.sh"
bash -n "$dest/install.sh"
root=$(go env GOROOT)
{
 go version
 for file in "$root/LICENSE" "$root/PATENTS" "$root"/src/vendor/golang.org/x/*/LICENSE; do
  printf '\n%s\n' "${file#"$root"/}"
  cat "$file"
 done
} > "$dest/NOTICE.txt"
