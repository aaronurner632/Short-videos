#!/usr/bin/env bash
# One-time setup in a fresh session. Work dir: /home/claude/vid
set -e
mkdir -p /home/claude/vid /home/claude/tts
cp -n "$(dirname "$0")"/* /home/claude/vid/ 2>/dev/null || true
cd /home/claude/vid
pip install --break-system-packages -q kokoro-onnx soundfile playwright 2>&1 | grep -v WARNING || true
[ -f package.json ] || npm init -y >/dev/null
npm i -s three @expo-google-fonts/anton
mkdir -p fonts && cp node_modules/@expo-google-fonts/anton/400Regular/Anton_400Regular.ttf fonts/
for f in kokoro-v1.0.onnx voices-v1.0.bin; do
  [ -s /home/claude/tts/$f ] || curl -sSL -o /home/claude/tts/$f https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/$f
done
which google-chrome ffmpeg >/dev/null
# Human-sounding voice (Chatterbox, CPU) in its own venv; tts.py falls back to Kokoro if this fails
if [ ! -x /home/claude/cb/venv/bin/python3 ]; then
  (python3 -m venv /home/claude/cb/venv && /home/claude/cb/venv/bin/pip -q install torch==2.6.0 torchaudio==2.6.0 --index-url https://download.pytorch.org/whl/cpu \
   && /home/claude/cb/venv/bin/pip -q install chatterbox-tts) >/dev/null 2>&1 || echo "WARN: chatterbox install failed -> Kokoro fallback"
fi
/home/claude/cb/venv/bin/python3 -c "from chatterbox.tts import ChatterboxTTS as C; C.from_pretrained(device='cpu')" >/dev/null 2>&1 && echo CHATTERBOX_OK || echo "WARN: chatterbox not ready -> Kokoro fallback"
echo SETUP_OK
