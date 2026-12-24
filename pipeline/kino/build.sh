#!/usr/bin/env bash
# Builds libkino.so (needs lib/embree, lib/ispc, lib/oidn – see setup_kino.sh)
set -e
cd "$(dirname "$0")"
E=lib/embree; I=lib/ispc/bin/ispc; O=lib/oidn
mkdir -p build
python3 src/split.py src/kino.ispc build/kino.gen.ispc
$I build/kino.gen.ispc -o build/kino_ispc.o -h build/kino_ispc.h --target=avx2-i32x8,avx512skx-x16 --pic -O3 --opt=fast-math --math-lib=fast -I$E/include --woff
g++ -O3 -march=x86-64-v3 -std=c++17 -fPIC -shared -Wl,-Bsymbolic -o build/libkino.so src/kino.cpp build/kino_ispc*.o -Ibuild -I$E/include -I$O/include -L$E/lib -L$O/lib -lembree4 -lOpenImageDenoise -lpthread -Wl,-rpath,'$ORIGIN/../lib/embree/lib:$ORIGIN/../lib/oidn/lib'
ls -la build/libkino.so
