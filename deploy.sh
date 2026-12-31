#!/bin/sh
# Builds the public preview outside iCloud (so node_modules never syncs) and
# uploads it to Netlify. Usage: ./deploy.sh        (add "dev" to run it locally)
set -e
SRC="$(cd "$(dirname "$0")" && pwd)"
OUT="${TMPDIR:-/tmp}/snapsup-build"
mkdir -p "$OUT"
rsync -a --delete --exclude node_modules --exclude .netlify --exclude .env "$SRC/site" "$SRC/netlify" "$SRC/netlify.toml" "$SRC/package.json" "$OUT/"
cd "$OUT"
npm install --no-audit --no-fund --silent
if [ "$1" = "dev" ]; then exec netlify dev --port 8899 --no-open; fi
exec netlify deploy --prod --site 86e1ca61-9f75-4a8d-9591-e6d72d261570
