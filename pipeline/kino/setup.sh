#!/usr/bin/env bash
# KINO-Engine einrichten (ca. 2-3 Min.). Legt /home/claude/kino (Engine) und /home/claude/film (Projekt-Vorlage) an.
set -e
HERE="$(cd "$(dirname "$0")" && pwd)"; K=${KINO_DIR:-/home/claude/kino}; F=${FILM_DIR:-/home/claude/film}
mkdir -p $K/src $K/lib $K/dl $F
cp "$HERE"/*.mjs "$HERE"/build.sh "$HERE"/package.json $K/; cp "$HERE"/src/* $K/src/
[ -f $F/story.mjs ] || cp "$HERE"/vorlage_schneekugel/* $F/
cd $K
get() { # name url
  [ -d lib/$1/lib ] || [ -x lib/$1/bin/ispc ] || { [ -s dl/$1.tgz ] || curl -sSL --retry 4 -o dl/$1.tgz "$2"; mkdir -p lib/$1; tar xzf dl/$1.tgz -C lib/$1 --strip-components=${3:-1}; }
}
get embree https://github.com/RenderKit/embree/releases/download/v4.4.0/embree-4.4.0.x86_64.linux.tar.gz ${EMBREE_STRIP:-0}
get ispc https://github.com/ispc/ispc/releases/download/v1.27.0/ispc-v1.27.0-linux.tar.gz 1
get oidn https://github.com/RenderKit/oidn/releases/download/v2.3.3/oidn-2.3.3.x86_64.linux.tar.gz 1
[ -d node_modules/koffi ] || npm i -s
python3 -c "import scipy, soundfile, cv2" 2>/dev/null || pip install --break-system-packages -q scipy soundfile opencv-python-headless 2>&1 | grep -v WARNING || true
bash build.sh >/dev/null && echo KINO_OK || { echo "KINO_FEHLER: siehe bash $K/build.sh"; exit 1; }
