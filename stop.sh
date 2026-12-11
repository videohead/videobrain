#!/bin/sh
# Stop the full videobrain stack.
set -eu
DIR="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"
PROJECT=videobrain
COMPOSE="$DIR/docker-compose.full.yml"
. "$DIR/../_lib.sh"
dc_down "$@"
