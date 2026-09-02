#!/bin/sh
set -eu

project_dir=$(CDPATH= cd -- "$(dirname "$0")/.." && pwd)
archive="$project_dir/public/downloads/foundrs-club-extension.zip"

cd "$project_dir/extension"
zip -q -FS -r "$archive" manifest.json service-worker.js x-collector.js player-bridge.js README.md
echo "Packaged $archive"
