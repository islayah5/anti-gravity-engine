#!/bin/bash
set -euo pipefail

###############################################################################
# compress.sh — The Golden Pipeline
# Full asset optimization: WELD → SIMPLIFY → DEDUP → PRUNE →
# TEXTURE COMPRESS → QUANTIZE → REORDER → GEOMETRY COMPRESS
###############################################################################

VERSION="1.0.0"

show_help() {
  cat <<EOF
Anti-Gravity Engine — Golden Compression Pipeline v${VERSION}

USAGE:
  compress.sh [OPTIONS] <INPUT.glb> [OUTPUT.glb]

DESCRIPTION:
  Runs the full optimization pipeline on a glTF/GLB file.
  Order: WELD → SIMPLIFY → DEDUP → PRUNE → TEXTURE COMPRESS →
         QUANTIZE → REORDER → GEOMETRY COMPRESS

OPTIONS:
  --compress <meshopt|draco>   Geometry compression method (default: meshopt)
  --texture-size <N>           Max texture dimension in px (default: 1024)
  --simplify-ratio <0.0-1.0>  Triangle reduction ratio (default: 1.0 = no simplify)
  --no-textures                Skip texture compression
  --verbose                    Show detailed gltf-transform output
  --dry-run                    Print commands without executing
  --help                       Show this help message
  --version                    Show version

EXAMPLES:
  compress.sh model.glb
  compress.sh --compress draco --texture-size 512 model.glb output.glb
  compress.sh --simplify-ratio 0.5 --no-textures model.glb

PREREQUISITES:
  - gltf-transform CLI (npm i -g @gltf-transform/cli)
  - toktx (for KTX2 texture compression, from KTX-Software)
EOF
}

# Defaults
COMPRESS_METHOD="meshopt"
TEXTURE_SIZE=1024
SIMPLIFY_RATIO="1.0"
SKIP_TEXTURES=false
VERBOSE=false
DRY_RUN=false
INPUT=""
OUTPUT=""

# Parse arguments
while [[ $# -gt 0 ]]; do
  case "$1" in
    --help) show_help; exit 0 ;;
    --version) echo "compress.sh v${VERSION}"; exit 0 ;;
    --compress) COMPRESS_METHOD="$2"; shift 2 ;;
    --texture-size) TEXTURE_SIZE="$2"; shift 2 ;;
    --simplify-ratio) SIMPLIFY_RATIO="$2"; shift 2 ;;
    --no-textures) SKIP_TEXTURES=true; shift ;;
    --verbose) VERBOSE=true; shift ;;
    --dry-run) DRY_RUN=true; shift ;;
    -*) echo "Unknown option: $1" >&2; show_help; exit 1 ;;
    *)
      if [[ -z "$INPUT" ]]; then
        INPUT="$1"
      elif [[ -z "$OUTPUT" ]]; then
        OUTPUT="$1"
      else
        echo "Error: Too many positional arguments" >&2; exit 1
      fi
      shift
      ;;
  esac
done

if [[ -z "$INPUT" ]]; then
  echo "Error: INPUT file is required." >&2
  show_help
  exit 1
fi

if [[ ! -f "$INPUT" ]]; then
  echo "Error: File not found: $INPUT" >&2
  exit 1
fi

OUTPUT="${OUTPUT:-${INPUT%.glb}.optimized.glb}"

# Ensure gltf-transform is available
if ! command -v gltf-transform &>/dev/null; then
  echo "Error: gltf-transform not found. Install with: npm i -g @gltf-transform/cli" >&2
  exit 1
fi

INPUT_SIZE=$(stat -f%z "$INPUT" 2>/dev/null || stat -c%s "$INPUT" 2>/dev/null)
TEMP_DIR=$(mktemp -d)
trap 'rm -rf "$TEMP_DIR"' EXIT

CURRENT="${INPUT}"
STEP=0

run_step() {
  local label="$1"
  shift
  STEP=$((STEP + 1))
  echo "  [${STEP}/8] ${label}..."

  if [[ "$DRY_RUN" == "true" ]]; then
    echo "    → $*"
    return
  fi

  local next="${TEMP_DIR}/step${STEP}.glb"

  if [[ "$VERBOSE" == "true" ]]; then
    "$@" "$CURRENT" "$next"
  else
    "$@" "$CURRENT" "$next" 2>/dev/null
  fi

  CURRENT="$next"
}

echo "═══════════════════════════════════════════════════════════════"
echo "  Anti-Gravity Engine — Golden Compression Pipeline"
echo "═══════════════════════════════════════════════════════════════"
echo "  Input:    ${INPUT}"
echo "  Output:   ${OUTPUT}"
echo "  Method:   ${COMPRESS_METHOD}"
echo "  Textures: $( [[ "$SKIP_TEXTURES" == "true" ]] && echo "skip" || echo "${TEXTURE_SIZE}px max" )"
echo "───────────────────────────────────────────────────────────────"

# Step 1: WELD — merge duplicate vertices
run_step "Weld vertices" gltf-transform weld --tolerance 0.0001

# Step 2: SIMPLIFY — reduce triangle count (if ratio < 1.0)
if (( $(echo "$SIMPLIFY_RATIO < 1.0" | bc -l) )); then
  run_step "Simplify geometry (ratio: ${SIMPLIFY_RATIO})" \
    gltf-transform simplify --ratio "$SIMPLIFY_RATIO" --error 0.01
else
  STEP=$((STEP + 1))
  echo "  [${STEP}/8] Simplify geometry... (skipped, ratio=1.0)"
fi

# Step 3: DEDUP — remove duplicate accessors, materials, meshes
run_step "Deduplicate resources" gltf-transform dedup

# Step 4: PRUNE — remove unused nodes, materials, textures
run_step "Prune unused resources" gltf-transform prune

# Step 5: TEXTURE COMPRESS — KTX2 encoding
if [[ "$SKIP_TEXTURES" == "false" ]]; then
  STEP=$((STEP + 1))
  echo "  [${STEP}/8] Compress textures (KTX2, ${TEXTURE_SIZE}px)..."
  if [[ "$DRY_RUN" != "true" ]]; then
    local_next="${TEMP_DIR}/step${STEP}.glb"
    gltf-transform resize --width "$TEXTURE_SIZE" --height "$TEXTURE_SIZE" "$CURRENT" "${TEMP_DIR}/resized.glb" 2>/dev/null || true
    if [[ -f "${TEMP_DIR}/resized.glb" ]]; then
      CURRENT="${TEMP_DIR}/resized.glb"
    fi

    if command -v toktx &>/dev/null; then
      gltf-transform ktx2 --compress etc1s "$CURRENT" "$local_next" 2>/dev/null || \
        cp "$CURRENT" "$local_next"
    else
      echo "    ⚠ toktx not found, using built-in texture compression"
      gltf-transform optimize --texture-compress webp "$CURRENT" "$local_next" 2>/dev/null || \
        cp "$CURRENT" "$local_next"
    fi
    CURRENT="$local_next"
  fi
else
  STEP=$((STEP + 1))
  echo "  [${STEP}/8] Compress textures... (skipped)"
fi

# Step 6: QUANTIZE — reduce attribute precision
run_step "Quantize attributes" gltf-transform quantize

# Step 7: REORDER — optimize GPU draw order
run_step "Reorder primitives" gltf-transform reorder

# Step 8: GEOMETRY COMPRESS — meshopt or draco
if [[ "$COMPRESS_METHOD" == "draco" ]]; then
  run_step "Compress geometry (Draco)" gltf-transform draco
else
  run_step "Compress geometry (Meshopt)" gltf-transform meshopt
fi

# Finalize
if [[ "$DRY_RUN" != "true" ]]; then
  cp "$CURRENT" "$OUTPUT"

  OUTPUT_SIZE=$(stat -f%z "$OUTPUT" 2>/dev/null || stat -c%s "$OUTPUT" 2>/dev/null)
  SAVINGS=$(( (INPUT_SIZE - OUTPUT_SIZE) * 100 / INPUT_SIZE ))

  echo "───────────────────────────────────────────────────────────────"
  echo "  ✅ Complete!"
  echo "  Before: $(numfmt --to=iec "$INPUT_SIZE" 2>/dev/null || echo "${INPUT_SIZE} bytes")"
  echo "  After:  $(numfmt --to=iec "$OUTPUT_SIZE" 2>/dev/null || echo "${OUTPUT_SIZE} bytes")"
  echo "  Saved:  ${SAVINGS}%"
  echo "═══════════════════════════════════════════════════════════════"
else
  echo "───────────────────────────────────────────────────────────────"
  echo "  ✅ Dry run complete — no files were modified."
  echo "═══════════════════════════════════════════════════════════════"
fi
