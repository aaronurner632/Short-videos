#!/bin/bash
# rendert alle fehlenden Shots nacheinander (fortsetzbar): setsid nohup bash alle.sh > alle.log 2>&1 &
cd "$(dirname "$0")"; mkdir -p plates
node -e "import('./story.mjs').then((m)=>{const s=m.SHOTS.map((h)=>({name:h.name,T0:h.T0,T1:h.T1,f0:Math.round(h.T0*60),f1:Math.round(h.T1*60)}));require('fs').writeFileSync('shots.json',JSON.stringify(s,null,1));})"
for n in $(python3 -c "import json;print(*[s['name'] for s in json.load(open('shots.json'))])"); do [ -f plates/$n.mp4 ] && continue; node --expose-gc render.mjs shot $n || { sleep 3; node --expose-gc render.mjs shot $n; }; done
echo ALLDONE
