#!/bin/sh
# Start the full videobrain stack: web UI, control API, polling API, and MCP.
# Requires the sibling ../controlbrain package (@brain/control) for the web and
# control builds — cloned from github.com/videohead/controlbrain into
# /opt/dev-projects/controlbrain.
set -eu
DIR="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"
PROJECT=videobrain
COMPOSE="$DIR/docker-compose.full.yml"
if [ ! -d "$DIR/../controlbrain" ]; then
  echo "[$PROJECT] ERROR: missing $DIR/../controlbrain (the @brain/control package)." >&2
  echo "  git clone https://github.com/videohead/controlbrain $DIR/../controlbrain" >&2
  exit 1
fi
HEALTH="http://127.0.0.1:8936/"
HEALTH_TRIES=90
. "$DIR/../_lib.sh"
dc_up "$@"
