#!/usr/bin/env bash
# Builds the shared interface into ui/dist
set -euo pipefail
cd "$(dirname "$0")"
node test.mjs
rm -rf dist && mkdir dist
npx tailwindcss -c tailwind.config.cjs -i tw.css -o dist/tw.css --minify 2>/dev/null
npx esbuild main.jsx --bundle --minify --jsx=automatic --target=chrome80 --loader:.woff2=dataurl --loader:.woff=empty \
  --define:process.env.NODE_ENV='"production"' --outfile=dist/app.js --log-level=warning
cat > dist/index.html <<'HTML'
<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no">
<link rel="stylesheet" href="tw.css"><link rel="stylesheet" href="app.css"></head><body><div id="root"></div><script src="app.js"></script></body></html>
HTML
