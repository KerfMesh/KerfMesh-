#!/data/data/com.termux/files/usr/bin/bash
set -eu
umask 077
cd "$HOME/.kerfmesh-phone"
export OLLAMA_HOST=127.0.0.1:11439 OLLAMA_NO_CLOUD=1 OLLAMA_NUM_PARALLEL=1 OLLAMA_MAX_LOADED_MODELS=1
if curl -fsS --max-time 2 http://127.0.0.1:11439/api/version >/dev/null 2>&1; then
 echo 'Port 11439 is already in use. Stop the other instance first.' >&2
 exit 1
fi
ollama serve >/dev/null 2>&1 &
pid=$!
trap 'kill "$pid" 2>/dev/null || true' EXIT
for i in {1..30}; do
 kill -0 "$pid" || { echo "Could not start Ollama."; exit 1; }
 if ollama list >/dev/null 2>&1; then break; fi
 sleep 1
done
if ! ollama show qwen2.5:1.5b >/dev/null 2>&1; then
 echo 'Downloading Qwen 2.5 (986 MB).'
 ollama pull qwen2.5:1.5b
fi
./kerfmesh-phone "$@"
