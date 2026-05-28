#!/bin/bash
set -euo pipefail

###############################################################################
# generate-lods.sh — LOD Generation
# Creates 3 LOD levels: full (lod0), 50% (lod1), 25% (lod2) triangle count
###############################################################################

VERSION="1.0.0"

show_help() {
  cat <<EOF
Anti-Gravity Engine — LOD Generation v${VERSION}

USAGE:
  generate-lods.sh [OPTIONS] <INPUT.glb> [OUTPUT_DIR]

DESCRIPTION:
  Generates 3 levels of detail from a source glTF/GLB model:
    LOD 0: Full quality (copy of input, optionally welded)
    LOD 1: 50% triangle count
    LOD 2: 25% triangle count

OUTPUT NAMING:
  model.lod0.glb  — Full detail
  model.lod1.glb  — 50% triangles
  model.lod2.glb  — 25% triangles

OPTIONS:
  --ratios <r1,r2,r3>  Custom ratios (default: 1.0,0.5,0.25)
  --error <N>          Max simplification error threshold (default: 0.01)
  --compress           Apply meshopt compression to all LODs
  --weld               Weld vertices before simplification
  --verbose            Show detailed output
  --help               Show this help message
  --version            Show version

EXAMPLES:
  generate-lods.sh model.glb
  generate-lods.sh --compress --weld model.glb ./output/
  generate-lods.sh --ratios 1.0,0.6,0.3,0.1 model.glb

PREREQUISITES:
  - gltf-transform CLI (npm i -g @gltf-transform/cli)
EOF
}

RATIOS="1.0,0.5,0.25"
ERROR_THRESHOLD="0.01"
COMPRESS=false
WELD=false
VERBOSE=false
INPUT=""
OUTPUT_DIR=""

while [[ $# -gt 0 ]]; do
  case "$1" in
    --help) show_help; exit 0 ;;
    --version) echo "generate-lods.sh v${VERSION}"; exit 0 ;;
    --ratios) RATIOS="$2"; shift 2 ;;
    --error) ERROR_THRESHOLD="$2"; shift 2 ;;
    --compress) COMPRESS=true; shift ;;
    --weld) WELD=true; shift ;;
    --verbose) VERBOSE=true; shift ;;
    -*) echo "Error: Unknown option: $1" >&2; show_help; exit 1 ;;
    *)
      if [[ -z "$INPUT" ]]; then INPUT="$1"
      elif [[ -z "$OUTPUT_DIR" ]]; then OUTPUT_DIR="$1"
      else echo "Error: Too many arguments" >&2; exit 1; fi
      shift ;;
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

if ! command -v gltf-transform &>/dev/null; then
  echo "Error: gltf-transform not found. Install: npm i -g @gltf-transform/cli" >&2
  exit 1
fi

OUTPUT_DIR="${OUTPUT_DIR:-$(dirname "$INPUT")}"
mkdir -p "$OUTPUT_DIR"

BASENAME=$(basename "${INPUT%.glb}")
INPUT_SIZE=$(stat -f%z "$INPUT" 2>/dev/null || stat -c%s "$INPUT" 2>/dev/null)

# Parse ratios
IFS=',' read -ra RATIO_ARRAY <<< "$RATIOS"

echo "═══════════════════════════════════════════════════════════════"
echo "  Anti-Gravity Engine — LOD Generation"
echo "═══════════════════════════════════════════════════════════════"
echo "  Input:   ${INPUT}"
echo "  Output:  ${OUTPUT_DIR}/"
echo "  Levels:  ${#RATIO_ARRAY[@]} (ratios: ${RATIOS})"
echo "───────────────────────────────────────────────────────────────"

TEMP_DIR=$(mktemp -d)
trap 'rm -rf "$TEMP_DIR"' EXIT

# Optionally weld vertices first
SOURCE="$INPUT"
if [[ "$WELD" == "true" ]]; then
  echo "  Welding vertices..."
  gltf-transform weld --tolerance 0.0001 "$INPUT" "${TEMP_DIR}/welded.glb" 2>/dev/null
  SOURCE="${TEMP_DIR}/welded.glb"
fi

for i in "${!RATIO_ARRAY[@]}"; do
  ratio="${RATIO_ARRAY[$i]}"
  lod_file="${OUTPUT_DIR}/${BASENAME}.lod${i}.glb"

  if [[ "$ratio" == "1.0" || "$ratio" == "1" ]]; then
    echo "  [LOD ${i}] ratio=${ratio} (full quality)..."
    if [[ "$COMPRESS" == "true" ]]; then
      gltf-transform meshopt "$SOURCE" "$lod_file" 2>/dev/null
    else
      cp "$SOURCE" "$lod_file"
    fi
  else
    echo "  [LOD ${i}] ratio=${ratio} (${ratio}x triangles)..."
    SIMPLIFY_OUTPUT="${TEMP_DIR}/lod${i}.glb"

    if [[ "$VERBOSE" == "true" ]]; then
      gltf-transform simplify --ratio "$ratio" --error "$ERROR_THRESHOLD" "$SOURCE" "$SIMPLIFY_OUTPUT"
    else
      gltf-transform simplify --ratio "$ratio" --error "$ERROR_THRESHOLD" "$SOURCE" "$SIMPLIFY_OUTPUT" 2>/dev/null
    fi

    if [[ "$COMPRESS" == "true" ]]; then
      gltf-transform meshopt "$SIMPLIFY_OUTPUT" "$lod_file" 2>/dev/null
    else
      cp "$SIMPLIFY_OUTPUT" "$lod_file"
    fi
  fi

  LOD_SIZE=$(stat -f%z "$lod_file" 2>/dev/null || stat -c%s "$lod_file" 2>/dev/null)
  REDUCTION=$(( (INPUT_SIZE - LOD_SIZE) * 100 / INPUT_SIZE ))
  echo "    → ${lod_file} (${REDUCTION}% smaller)"
done

echo "───────────────────────────────────────────────────────────────"
echo "  ✅ Generated ${#RATIO_ARRAY[@]} LOD levels"
echo ""
echo "  Usage in @ag/scene:"
echo "    import { LODModel } from '@ag/scene';"
echo "    <LODModel basePath=\"/models/${BASENAME}\" levels={${#RATIO_ARRAY[@]}} />"
echo "═══════════════════════════════════════════════════════════════"
