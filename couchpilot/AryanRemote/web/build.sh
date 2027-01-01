#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
bash ../ui/build.sh
rm -rf public && mkdir public
cp ../ui/dist/* public/
cp web.js public/
sed -i 's|<script src="app.js">|<script src="web.js"></script><script src="app.js">|' public/index.html
