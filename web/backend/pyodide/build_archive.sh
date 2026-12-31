#!/usr/bin/env bash
# Build the in-browser PsychoPy core archive for the Pyodide backend worker.
#
# Output: static/pyodide/psychopy-core.zip  (gitignored)
# Contents: pruned PsychoPy and pure Python dependencies.
#
# Reproducible from clean upstream — no manual edits to psychopy sources.
set -euo pipefail

HERE="$(cd "$(dirname "$0")" && pwd)"
REPO="$(cd "$HERE/../../.." && pwd)"
CORE_REV=995f4b3531a09acfc803d5b0274aadf85068e2b9
OUT="$REPO/static/pyodide/psychopy-core.zip"
WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT
STAGE="$WORK/stage"
VENDOR="$WORK/vendor"
CORE_SRC="${PSYCHOPY_CORE_SRC:-$WORK/core}"

# Match the compiler to the module manifest, even if upstream dev changes.
if [ -z "${PSYCHOPY_CORE_SRC:-}" ]; then
  git init -q "$CORE_SRC"
  git -C "$CORE_SRC" fetch --depth 1 https://github.com/psychopy/psychopy.git "$CORE_REV"
  git -C "$CORE_SRC" checkout -q --detach FETCH_HEAD
fi

# Prune to the compiler modules and the bundled JavaScript translator.
echo "Pruning psychopy core ..."
PSYCHOPY_CORE_SRC="$CORE_SRC" PRUNE_OUT="$STAGE/psychopy" python3 "$HERE/prune_psychopy.py"

# Current PsychoPy vendors javascripthon. Older source overrides still
# import metapensiero from the external distribution.
deps=(esprima astunparse i18next json-tricks openpyxl pyyaml six et-xmlfile packaging)
if [ ! -d "$STAGE/psychopy/contrib/javascripthon" ]; then
  deps+=(javascripthon)
fi
echo "Vendoring pure-python deps ..."
python3 -m pip install --no-deps --target "$VENDOR" "${deps[@]}" >/dev/null
for name in esprima astunparse i18next metapensiero json_tricks openpyxl yaml et_xmlfile six.py packaging; do
  if [ -e "$VENDOR/$name" ]; then cp -R "$VENDOR/$name" "$STAGE/"; fi
done
find "$STAGE" -name "*.so" -delete 2>/dev/null || true

# Zip with package dirs at archive root (unpacked into site-packages)
find "$STAGE" -name "__pycache__" -type d -prune -exec rm -rf {} + 2>/dev/null || true
mkdir -p "$(dirname "$OUT")"
( cd "$STAGE" && zip -rq "$WORK/core.zip" . -x "*.pyc" )
mv "$WORK/core.zip" "$OUT"

echo "Built $OUT ($(du -h "$OUT" | cut -f1))"
