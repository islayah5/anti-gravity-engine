#!/bin/bash
set -euo pipefail

###############################################################################
# compress-textures.sh — KTX2 Texture Compression
# ETC1S for color/albedo, UASTC for normal/roughness/metallic maps
###############################################################################

VERSION="1.0.0"

show_help() {
  cat <<EOF
Anti-Gravity Engine — Texture Compression v${VERSION}

USAGE:
  compress-textures.sh [OPTIONS] <INPUT_DIR|FILE> [OUTPUT_DIR]

DESCRIPTION:
  Compresses textures to KTX2 format using toktx.
  Auto-detects texture type from filename conventions:

  ETC1S (smaller, lossy — for color textures):
    *_color.*, *_albedo.*, *_diffuse.*, *_basecolor.*, *_emissive.*

  UASTC (larger, near-lossless — for data textures):
    *_normal.*, *_roughness.*, *_metallic.*, *_ao.*, *_height.*,
    *_displacement.*, *_opacity.*, *_orm.*

OPTIONS:
  --force-etc1s        Force ETC1S for all textures
  --force-uastc        Force UASTC for all textures
  --quality <N>        ETC1S quality level 1-255 (default: 128)
  --clevel <N>         Compression level 0-5 (default: 2)
  --resize <WxH>       Resize textures (e.g., 1024x1024)
  --verbose            Show detailed toktx output
  --help               Show this help message
  --version            Show version

FILENAME CONVENTIONS:
  texture_color.png      → ETC1S (lossy, small)
  texture_normal.png     → UASTC (near-lossless)
  texture_roughness.png  → UASTC (near-lossless)
  texture_unknown.png    → ETC1S (default fallback)

PREREQUISITES:
  - toktx (from KTX-Software: https://github.com/KhronosGroup/KTX-Software)
EOF
}

FORCE_METHOD=""
QUALITY=128
CLEVEL=2
RESIZE=""
VERBOSE=false
INPUT=""
OUTPUT_DIR=""

while [[ $# -gt 0 ]]; do
  case "$1" in
    --help) show_help; exit 0 ;;
    --version) echo "compress-textures.sh v${VERSION}"; exit 0 ;;
    --force-etc1s) FORCE_METHOD="etc1s"; shift ;;
    --force-uastc) FORCE_METHOD="uastc"; shift ;;
    --quality) QUALITY="$2"; shift 2 ;;
    --clevel) CLEVEL="$2"; shift 2 ;;
    --resize) RESIZE="$2"; shift 2 ;;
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
  echo "Error: INPUT directory or file is required." >&2
  show_help
  exit 1
fi

if ! command -v toktx &>/dev/null; then
  echo "Error: toktx not found." >&2
  echo "Install KTX-Software: https://github.com/KhronosGroup/KTX-Software/releases" >&2
  exit 1
fi

# Determine texture type from filename
detect_texture_type() {
  local filename
  filename=$(basename "$1" | tr '[:upper:]' '[:lower:]')

  if [[ -n "$FORCE_METHOD" ]]; then
    echo "$FORCE_METHOD"
    return
  fi

  # UASTC for data textures (normal, roughness, metallic, AO, etc.)
  if [[ "$filename" =~ _(normal|roughness|metallic|metalness|ao|occlusion|height|displacement|opacity|orm|arm|mask) ]]; then
    echo "uastc"
  else
    # ETC1S for color/albedo/diffuse/emissive and fallback
    echo "etc1s"
  fi
}

compress_texture() {
  local input_file="$1"
  local output_file="$2"
  local method
  method=$(detect_texture_type "$input_file")

  local input_name
  input_name=$(basename "$input_file")
  local output_name
  output_name=$(basename "$output_file")

  local args=("--t2")

  if [[ "$method" == "uastc" ]]; then
    args+=("--uastc" "--uastc_quality" "2" "--zcmp" "5")
    local method_label="UASTC"
  else
    args+=("--bcmp" "--clevel" "$CLEVEL" "--qlevel" "$QUALITY")
    local method_label="ETC1S"
  fi

  if [[ -n "$RESIZE" ]]; then
    local width="${RESIZE%x*}"
    local height="${RESIZE#*x}"
    args+=("--resize" "${width}x${height}")
  fi

  args+=("$input_file" "$output_file")

  if [[ "$VERBOSE" == "true" ]]; then
    toktx "${args[@]}"
  else
    toktx "${args[@]}" 2>/dev/null
  fi

  local input_size
  input_size=$(stat -f%z "$input_file" 2>/dev/null || stat -c%s "$input_file" 2>/dev/null)
  local output_size
  output_size=$(stat -f%z "$output_file" 2>/dev/null || stat -c%s "$output_file" 2>/dev/null)

  printf "  %-40s → %-30s [%s]\\n" "$input_name" "$output_name" "$method_label"
}

echo "═══════════════════════════════════════════════════════════════"
echo "  Anti-Gravity Engine — Texture Compression"
echo "═══════════════════════════════════════════════════════════════"

TOTAL=0
SUCCESS=0
FAILED=0

if [[ -f "$INPUT" ]]; then
  # Single file mode
  OUTPUT_DIR="${OUTPUT_DIR:-$(dirname "$INPUT")}"
  output_file="${OUTPUT_DIR}/$(basename "${INPUT%.*}").ktx2"
  echo "  Mode: Single file"
  echo "───────────────────────────────────────────────────────────────"

  if compress_texture "$INPUT" "$output_file"; then
    SUCCESS=1
  else
    FAILED=1
  fi
  TOTAL=1
elif [[ -d "$INPUT" ]]; then
  # Directory mode
  OUTPUT_DIR="${OUTPUT_DIR:-${INPUT}/ktx2}"
  mkdir -p "$OUTPUT_DIR"
  echo "  Mode: Directory"
  echo "  Input:  ${INPUT}"
  echo "  Output: ${OUTPUT_DIR}"
  echo "───────────────────────────────────────────────────────────────"

  while IFS= read -r -d '' texture; do
    TOTAL=$((TOTAL + 1))
    output_file="${OUTPUT_DIR}/$(basename "${texture%.*}").ktx2"

    if compress_texture "$texture" "$output_file"; then
      SUCCESS=$((SUCCESS + 1))
    else
      FAILED=$((FAILED + 1))
      echo "  ⚠ Failed: $(basename "$texture")"
    fi
  done < <(find "$INPUT" -maxdepth 1 \( -name "*.png" -o -name "*.jpg" -o -name "*.jpeg" -o -name "*.webp" \) -print0 | sort -z)
else
  echo "Error: Not a file or directory: $INPUT" >&2
  exit 1
fi

echo "───────────────────────────────────────────────────────────────"
echo "  Total: ${TOTAL} | Success: ${SUCCESS} | Failed: ${FAILED}"
echo "═══════════════════════════════════════════════════════════════"

[[ "$FAILED" -eq 0 ]] || exit 1
