#!/usr/bin/env bash
# Builds dist/TvRemoteWeb.exe (Node single executable application). Run from Git Bash: ./build-exe.sh
set -euo pipefail
cd "$(dirname "$0")"
bash build.sh
rm -rf dist sea && mkdir dist sea
../ui/node_modules/.bin/esbuild server.js --bundle --platform=node --format=cjs --outfile=sea/server.cjs --log-level=error
node -e 'const fs=require("fs");const assets=Object.fromEntries(fs.readdirSync("public").map(n=>[n,"public/"+n]));fs.writeFileSync("sea/config.json",JSON.stringify({main:"sea/server.cjs",output:"sea/app.blob",disableExperimentalSEAWarning:true,assets}))'
node --experimental-sea-config sea/config.json
cp "$(command -v node)" dist/TvRemoteWeb.exe
npx --yes postject@1.0.0-alpha.6 dist/TvRemoteWeb.exe NODE_SEA_BLOB sea/app.blob --sentinel-fuse NODE_SEA_FUSE_fce680ab2cc467b6e072b8b5df1996b2
rm -rf sea
echo "Built $(pwd)/dist/TvRemoteWeb.exe"
