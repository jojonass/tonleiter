#!/bin/sh
# Rebuild the app and copy it to the repo root, ready to commit.
# Then: git add -A && git commit -m "..." && git push   (the Publish site workflow updates the live site)
set -e
cd "$(dirname "$0")"
[ -d node_modules/abcjs ] || npm install
python3 build.py
cp -R site/. ..
cp dist/tonleiter.html ../Tonleiter-offline.html
echo "Built. Site files and Tonleiter-offline.html are in the repo root."
