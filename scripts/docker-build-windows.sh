#!/bin/sh
set -eu
exec "$(dirname "$0")/docker-build.sh" windows "$@"
