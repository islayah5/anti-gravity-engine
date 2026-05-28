#!/bin/bash
set -euo pipefail

###############################################################################
# compress-models.sh — Geometry Compression
# Meshopt (default, 50-100x faster decode) or Draco (better ratio, slower)
###############################################################################

VERSION="1.0.0"

show_help() {
  cat <<EOF
Anti-Gravity Engine — Model Geometry Compression v${VERSION}

USAGE:
  compress-models.sh [OPTIONS] <INPUT.glb> [OUTPUT.glb]

DESCRIPTION:
  Compresses glTF geometry using Meshopt (default) or Draco encoding.

  Meshopt: 50-100x faster decode on GPU, good compression ratio.
  Draco:   Better compression ratio, slower decode (CPU-bound).

OPTIONS:
  --method <meshopt|draco|both>  Compression method (default: meshopt)
  --quantize                     Apply attribute quantization before compression
  --weld                         Weld vertices before compression
  --verbose                      Show detailed output
  --help                         Show this help message
  --version                      Show version

EXAMPLES:
  compress-models.sh model.glb
  compress-models.sh --method draco model.glb output.glb
  compress-models.sh --method both --quantize model.glb

PREREQUISITES:
  - gltf-transform CLI (npm i -g @gltf-transform/cli)
EOF
}

METHOD="meshopt"
QUANTIZE=false
WELD=false
VERBOSE=false
INPUT=""
OUTPUT=""

while [[ $# -gt 0 ]]; do
  case "$1" in
    --help) show_help; exit 0 ;;
    --version) echo "compress-models.sh v${VERSION}"; exit 0 ;;
    --method) METHOD="$2"; shift 2 ;;
    --quantize) QUANTIZE=true; shift ;;
    --weld) WELD=true; shift ;;
    --verbose) VERBOSE=true; shift ;;
    -*) echo "Error: Unknown option: $1" >&2; show_help; exit 1 ;;
    *)
      if [[ -z "$INPUT" ]]; then INPUT="$1"
      elif [[ -z "$OUTPUT" ]]; then OUTPUT="$1"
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

get_size() {
  stat -f%z "$1" 2>/dev/null || stat -c%s "$1" 2>/dev/null
}

format_size() {
  local bytes="$1"
  if [[ "$bytes" -ge 1048576 ]]; then
    echo "$(echo "scale=2; $bytes / 1048576" | bc)MB"
  elif [[ "$bytes" -ge 1024 ]]; then
    echo "$(echo "scale=1; $bytes / 1024" | bc)KB"
  else
    echo "${bytes}B"
  fi
}

compress_with_method() {
  local method="$1"
  local input="$2"
  local output="$3"

  local temp_dir
  temp_dir=$(mktemp -d)
  trap 'rm -rf "$temp_dir"' RETURN

  local current="$input"

  if [[ "$WELD" == "true" ]]; then
    echo "  → Welding vertices..."
    gltf-transform weld --tolerance 0.0001 "$current" "${temp_dir}/welded.glb" 2>/dev/null
    current="${temp_dir}/welded.glb"
  fi

  if [[ "$QUANTIZE" == "true" ]]; then
    echo "  → Quantizing attributes..."
    gltf-transform quantize "$current" "${temp_dir}/quantized.glb" 2>/dev/null
    current="${temp_dir}/quantized.glb"
  fi

  echo "  → Compressing with ${method}..."
  if [[ "$method" == "draco" ]]; then
    gltf-transform draco "$current" "$output" 2>/dev/null
  else
    gltf-transform meshopt "$current" "$output" 2>/dev/null
  fi

  local input_size
  input_size=$(get_size "$input")
  local output_size
  output_size=$(get_size "$output")
  local savings=$(( (input_size - output_size) * 100 / input_size ))

  echo "  ✅ ${method}: $(format_size "$input_size") → $(format_size "$output_size") (${savings}% smaller)"
}

INPUT_SIZE=$(get_size "$INPUT")
echo "═══════════════════════════════════════════════════════════════"
echo "  Anti-Gravity Engine — Model Compression"
echo "═══════════════════════════════════════════════════════════════"
echo "  Input: ${INPUT} ($(format_size "$INPUT_SIZE"))"
echo "  Method: ${METHOD}"
echo "───────────────────────────────────────────────────────────────"

if [[ "$METHOD" == "both" ]]; then
  MESHOPT_OUT="${INPUT%.glb}.meshopt.glb"
  DRACO_OUT="${INPUT%.glb}.draco.glb"

  echo ""
  echo "  [1/2] Meshopt compression:"
  compress_with_method "meshopt" "$INPUT" "$MESHOPT_OUT"

  echo ""
  echo "  [2/2] Draco compression:"
  compress_with_method "draco" "$INPUT" "$DRACO_OUT"

  echo ""
  echo "───────────────────────────────────────────────────────────────"
  echo "  Outputs:"
  echo "    Meshopt: ${MESHOPT_OUT}"
  echo "    Draco:   ${DRACO_OUT}"
else
  OUTPUT="${OUTPUT:-${INPUT%.glb}.${METHOD}.glb}"
  compress_with_method "$METHOD" "$INPUT" "$OUTPUT"
  echo ""
  echo "  Output: ${OUTPUT}"
fi

echo "═══════════════════════════════════════════════════════════════"
