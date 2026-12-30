#!/bin/bash
cd /home/claude/film_ny
while ! grep -q ALLDONE alle.log; do sleep 20; done
FORCE=1 node --expose-gc render.mjs shot chile
echo REDODONE
