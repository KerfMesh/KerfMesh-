#!/data/data/com.termux/files/usr/bin/bash
set -eu
umask 077
if [ "$(uname -m)" != aarch64 ] || [ -z "${PREFIX:-}" ]; then echo 'Use 64-bit ARM Android with Termux.'; exit 1; fi
command -v ollama >/dev/null || { echo 'Run pkg install curl ollama first.'; exit 1; }
mkdir -p "$HOME/.kerfmesh-phone"
cd "$HOME/.kerfmesh-phone"
curl -fsS https://kerfmesh.com/phone/kerfmesh-android-arm64.gz -o phone.gz
echo 'PHONE_SHA256  phone.gz' | sha256sum -c -
gzip -dc phone.gz > next
chmod 700 next
mv next kerfmesh-phone
rm phone.gz
cat > "$PREFIX/bin/kerfmesh" <<'LAUNCHER'
RUN_SCRIPT
LAUNCHER
chmod 700 "$PREFIX/bin/kerfmesh"
exec "$PREFIX/bin/kerfmesh" "$@"
