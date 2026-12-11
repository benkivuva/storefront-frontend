#!/usr/bin/env bash
# Start the backend the storefront talks to without memorising its runbook.
# The actual compose stack lives in the sibling storefront-backend repository.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
BACKEND_DIR="${STOREFRONT_BACKEND_DIR:-$ROOT/../storefront-backend}"
BACKEND_STACK="$BACKEND_DIR/scripts/local-stack.sh"

log() { printf '[storefront] %s\n' "$*" >&2; }

die() {
  log "$*"
  exit 1
}

need() {
  command -v "$1" >/dev/null 2>&1 \
    || die "missing '$1'. $2"
}

usage() {
  cat >&2 <<'EOF'
usage: scripts/local-stack.sh <command>

  up         build and start the backend, seed, bootstrap and smoke-test
  down       stop the backend, keep volumes
  reset      stop the backend and delete volumes and fixtures
  demo       seed the frontend demo user, cart, pending and paid order
  status     show compose status
  logs       follow backend logs
  seed       seed the catalog if it is empty
  bootstrap  create the load users, addresses, order and admin
  smoke      check the API, metrics, catalog and every worker
  cleanup    run the retention cleanup role once
  replay     replay outbox events: replay <from-rfc3339> <to-rfc3339>

After `up`, start the storefront with `corepack pnpm dev`.
Set STOREFRONT_BACKEND_DIR when the backend is not a sibling directory.
EOF
}

if [[ ! -f "$BACKEND_STACK" ]]; then
  log "cannot find the backend stack at $BACKEND_STACK"
  log "clone storefront-backend next to this repository, or set STOREFRONT_BACKEND_DIR"
  exit 1
fi

if [[ ! -x "$BACKEND_STACK" ]]; then
  die "backend stack script is not executable: chmod +x $BACKEND_STACK"
fi

command="${1:-}"

case "$command" in
  up)
    need docker "Install Docker Engine or Docker Desktop."
    need go "Install Go 1.22 or newer; the backend generates its dev key with go run."
    need curl "Install curl; the stack health checks use it."

    if ! docker info >/dev/null 2>&1; then
      die "the Docker daemon is not running. Start Docker and retry."
    fi
    ;;
  down|reset|status|logs|seed|demo|bootstrap|smoke|cleanup|replay)
    need docker "Install Docker Engine or Docker Desktop."

    if ! docker info >/dev/null 2>&1; then
      die "the Docker daemon is not running. Start Docker and retry."
    fi
    ;;
  ''|-h|--help|help)
    usage
    exit 0
    ;;
  *)
    usage
    exit 1
    ;;
esac

if [[ "$command" == "up" ]]; then
  "$BACKEND_STACK" up
  log "backend is ready at http://localhost:8080"
  log "start the storefront with: corepack pnpm dev"
  exit 0
fi

exec "$BACKEND_STACK" "$@"
