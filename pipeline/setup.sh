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
echo SETUP_OK
