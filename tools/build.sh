#!/usr/bin/env bash
# Build the simulation to docs/play/game.wasm. `tools/build.sh check` also runs
# the Blood tests, checker and linter. Pinned to Blood 0.0.28.
set -euo pipefail
cd "$(dirname "$0")/.."
BLOOD="${BLOOD:-$HOME/.blood/toolchains/v0.0.28/blood}"
[[ -x "$BLOOD" ]] || BLOOD=$(command -v blood)
"$BLOOD" --version | grep -qF "blood 0.0.28 " || { echo "Blood 0.0.28 is required" >&2; exit 1; }

# The compiler store has to live outside the checkout, and it must not be
# shared with another project. Set HURRY_CACHE to keep it between builds.
if [[ -z "${HURRY_CACHE:-}" ]]; then
  HURRY_CACHE=$(mktemp -d "${TMPDIR:-/tmp}/hurry-hard.XXXXXXXX")
  trap 'rm -rf -- "$HURRY_CACHE"' EXIT
fi
mkdir -p "$HURRY_CACHE/tmp"
export XDG_CACHE_HOME="$HURRY_CACHE/cache" BLOOD_DB="$HURRY_CACHE/db" TMPDIR="$HURRY_CACHE/tmp"

# Apple's clang has no WebAssembly backend, so look for Homebrew's LLVM.
if [[ "$(uname -s)" == Darwin ]]; then
  for tree in /opt/homebrew/opt /usr/local/opt; do
    for ver in @22 "" @21; do
      [[ ! -x "$tree/llvm$ver/bin/clang" ]] || : "${BLOOD_CC:=$tree/llvm$ver/bin/clang}"
      [[ ! -x "$tree/lld$ver/bin/wasm-ld" ]] || : "${BLOOD_WASM_LD:=$tree/lld$ver/bin/wasm-ld}"
    done
  done
  export BLOOD_CC BLOOD_WASM_LD
fi

if [[ "${1:-}" == blood ]]; then shift; exec "$BLOOD" "$@"; fi
if [[ "${1:-}" == check ]]; then
  "$BLOOD" test
  "$BLOOD" check
  "$BLOOD" lint
fi
"$BLOOD" build sim --emit cdylib --target wasm32-unknown-unknown --release -o "$HURRY_CACHE/game.wasm"
node tools/bindings.mjs "$HURRY_CACHE/game.wasm"
install -m 644 "$HURRY_CACHE/game.wasm" docs/play/game.wasm
