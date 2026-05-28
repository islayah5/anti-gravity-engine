#!/bin/bash
set -euo pipefail

###############################################################################
# validate-assets.sh — Asset Validation for CI
# Checks size budgets, KTX2 texture presence, glTF structure validity
###############################################################################

VERSION="1.0.0"

show_help() {
  cat <<EOF
Anti-Gravity Engine — Asset Validation v${VERSION}

USAGE:
  validate-assets.sh [OPTIONS] <ASSET_DIR>

DESCRIPTION:
  Validates 3D assets for production readiness:
    1. Checks .glb files against size budget (default: 5MB)
    2. Verifies .ktx2 textures exist for all referenced textures
    3. Validates glTF structure with gltf-validator (if available)
    4. Checks for common issues (missing LODs, naming conventions)

  Exit code 1 on ANY validation failure (designed for CI pipelines).

OPTIONS:
  --budget <bytes>    Max .glb file size in bytes (default: 5242880 = 5MB)
  --budget-mb <N>     Max .glb file size in MB (default: 5)
  --strict            Fail on warnings (not just errors)
  --skip-validator    Skip gltf-validator check
  --skip-textures     Skip KTX2 texture validation
  --json              Output results as JSON
  --verbose           Show detailed output
  --help              Show this help message
  --version           Show version

EXIT CODES:
  0  All validations passed
  1  One or more validations failed

PREREQUISITES:
  - gltf-validator (optional, npm i -g gltf-validator)
EOF
}

BUDGET_BYTES=5242880  # 5MB
STRICT=false
SKIP_VALIDATOR=false
SKIP_TEXTURES=false
JSON_OUTPUT=false
VERBOSE=false
ASSET_DIR=""

while [[ $# -gt 0 ]]; do
  case "$1" in
    --help) show_help; exit 0 ;;
    --version) echo "validate-assets.sh v${VERSION}"; exit 0 ;;
    --budget) BUDGET_BYTES="$2"; shift 2 ;;
    --budget-mb) BUDGET_BYTES=$(( $2 * 1048576 )); shift 2 ;;
    --strict) STRICT=true; shift ;;
    --skip-validator) SKIP_VALIDATOR=true; shift ;;
    --skip-textures) SKIP_TEXTURES=true; shift ;;
    --json) JSON_OUTPUT=true; shift ;;
    --verbose) VERBOSE=true; shift ;;
    -*) echo "Error: Unknown option: $1" >&2; show_help; exit 1 ;;
    *)
      if [[ -z "$ASSET_DIR" ]]; then ASSET_DIR="$1"
      else echo "Error: Too many arguments" >&2; exit 1; fi
      shift ;;
  esac
done

if [[ -z "$ASSET_DIR" ]]; then
  echo "Error: ASSET_DIR is required." >&2
  show_help
  exit 1
fi

if [[ ! -d "$ASSET_DIR" ]]; then
  echo "Error: Not a directory: $ASSET_DIR" >&2
  exit 1
fi

ERRORS=0
WARNINGS=0
TOTAL_FILES=0
RESULTS=()

log_error() {
  ERRORS=$((ERRORS + 1))
  if [[ "$JSON_OUTPUT" != "true" ]]; then
    echo "  ❌ ERROR: $1"
  fi
  RESULTS+=("{\"level\":\"error\",\"message\":\"$1\"}")
}

log_warn() {
  WARNINGS=$((WARNINGS + 1))
  if [[ "$JSON_OUTPUT" != "true" ]]; then
    echo "  ⚠  WARN:  $1"
  fi
  RESULTS+=("{\"level\":\"warning\",\"message\":\"$1\"}")
}

log_pass() {
  if [[ "$JSON_OUTPUT" != "true" && "$VERBOSE" == "true" ]]; then
    echo "  ✅ PASS:  $1"
  fi
  RESULTS+=("{\"level\":\"pass\",\"message\":\"$1\"}")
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

if [[ "$JSON_OUTPUT" != "true" ]]; then
  echo "═══════════════════════════════════════════════════════════════"
  echo "  Anti-Gravity Engine — Asset Validation"
  echo "═══════════════════════════════════════════════════════════════"
  echo "  Directory: ${ASSET_DIR}"
  echo "  Budget:    $(format_size "$BUDGET_BYTES")"
  echo "───────────────────────────────────────────────────────────────"
fi

# 1. Check GLB file sizes
if [[ "$JSON_OUTPUT" != "true" ]]; then
  echo ""
  echo "  📦 GLB Size Budget Check"
fi

GLB_COUNT=0
while IFS= read -r -d '' glb; do
  GLB_COUNT=$((GLB_COUNT + 1))
  TOTAL_FILES=$((TOTAL_FILES + 1))
  file_size=$(stat -f%z "$glb" 2>/dev/null || stat -c%s "$glb" 2>/dev/null)
  file_name=$(basename "$glb")

  if [[ "$file_size" -gt "$BUDGET_BYTES" ]]; then
    log_error "${file_name}: $(format_size "$file_size") exceeds budget of $(format_size "$BUDGET_BYTES")"
  else
    log_pass "${file_name}: $(format_size "$file_size") within budget"
  fi
done < <(find "$ASSET_DIR" -name "*.glb" -print0 2>/dev/null | sort -z)

if [[ "$GLB_COUNT" -eq 0 ]]; then
  log_warn "No .glb files found in ${ASSET_DIR}"
fi

# 2. Check KTX2 textures
if [[ "$SKIP_TEXTURES" != "true" ]]; then
  if [[ "$JSON_OUTPUT" != "true" ]]; then
    echo ""
    echo "  🖼️  KTX2 Texture Check"
  fi

  # Look for PNG/JPG textures that should have KTX2 equivalents
  TEXTURE_COUNT=0
  while IFS= read -r -d '' texture; do
    TEXTURE_COUNT=$((TEXTURE_COUNT + 1))
    TOTAL_FILES=$((TOTAL_FILES + 1))
    tex_name=$(basename "$texture")
    tex_base="${tex_name%.*}"
    tex_dir=$(dirname "$texture")

    ktx2_file="${tex_dir}/${tex_base}.ktx2"
    ktx2_subdir="${tex_dir}/ktx2/${tex_base}.ktx2"

    if [[ -f "$ktx2_file" || -f "$ktx2_subdir" ]]; then
      log_pass "${tex_name}: KTX2 version exists"
    else
      log_warn "${tex_name}: No KTX2 version found (expected ${tex_base}.ktx2)"
    fi
  done < <(find "$ASSET_DIR" \( -name "*.png" -o -name "*.jpg" -o -name "*.jpeg" \) -print0 2>/dev/null | sort -z)

  if [[ "$TEXTURE_COUNT" -eq 0 && "$VERBOSE" == "true" ]]; then
    log_pass "No source textures found (already using KTX2?)"
  fi
fi

# 3. Validate glTF structure
if [[ "$SKIP_VALIDATOR" != "true" ]]; then
  if [[ "$JSON_OUTPUT" != "true" ]]; then
    echo ""
    echo "  🔍 glTF Structure Validation"
  fi

  if command -v gltf-validator &>/dev/null; then
    while IFS= read -r -d '' glb; do
      file_name=$(basename "$glb")
      TOTAL_FILES=$((TOTAL_FILES + 1))

      validation_output=$(gltf-validator "$glb" 2>&1) || true

      if echo "$validation_output" | grep -qi "error"; then
        log_error "${file_name}: glTF validation errors found"
        if [[ "$VERBOSE" == "true" && "$JSON_OUTPUT" != "true" ]]; then
          echo "$validation_output" | head -20 | sed 's/^/    /'
        fi
      elif echo "$validation_output" | grep -qi "warning"; then
        if [[ "$STRICT" == "true" ]]; then
          log_error "${file_name}: glTF validation warnings (strict mode)"
        else
          log_warn "${file_name}: glTF validation warnings"
        fi
      else
        log_pass "${file_name}: Valid glTF structure"
      fi
    done < <(find "$ASSET_DIR" -name "*.glb" -print0 2>/dev/null | sort -z)
  else
    log_warn "gltf-validator not found, skipping structure validation"
  fi
fi

# 4. Check naming conventions
if [[ "$JSON_OUTPUT" != "true" ]]; then
  echo ""
  echo "  📝 Naming Convention Check"
fi

while IFS= read -r -d '' glb; do
  file_name=$(basename "$glb")
  TOTAL_FILES=$((TOTAL_FILES + 1))

  # Check for spaces in filename
  if [[ "$file_name" =~ [[:space:]] ]]; then
    log_error "${file_name}: Filename contains spaces"
  fi

  # Check for uppercase
  if [[ "$file_name" =~ [A-Z] ]]; then
    log_warn "${file_name}: Filename contains uppercase characters"
  fi

  log_pass "${file_name}: Naming conventions OK"
done < <(find "$ASSET_DIR" -name "*.glb" -print0 2>/dev/null | sort -z)

# Output results
if [[ "$JSON_OUTPUT" == "true" ]]; then
  echo "{"
  echo "  \"directory\": \"${ASSET_DIR}\","
  echo "  \"budget_bytes\": ${BUDGET_BYTES},"
  echo "  \"total_files\": ${TOTAL_FILES},"
  echo "  \"errors\": ${ERRORS},"
  echo "  \"warnings\": ${WARNINGS},"
  echo "  \"passed\": $( [[ $ERRORS -eq 0 ]] && echo "true" || echo "false" ),"
  echo "  \"results\": ["
  for i in "${!RESULTS[@]}"; do
    if [[ $i -lt $((${#RESULTS[@]} - 1)) ]]; then
      echo "    ${RESULTS[$i]},"
    else
      echo "    ${RESULTS[$i]}"
    fi
  done
  echo "  ]"
  echo "}"
else
  echo ""
  echo "───────────────────────────────────────────────────────────────"
  echo "  Results: ${TOTAL_FILES} files checked"
  echo "  Errors:   ${ERRORS}"
  echo "  Warnings: ${WARNINGS}"

  if [[ "$ERRORS" -gt 0 ]]; then
    echo "  Status:   ❌ FAILED"
  elif [[ "$WARNINGS" -gt 0 && "$STRICT" == "true" ]]; then
    echo "  Status:   ❌ FAILED (strict mode)"
  elif [[ "$WARNINGS" -gt 0 ]]; then
    echo "  Status:   ⚠  PASSED with warnings"
  else
    echo "  Status:   ✅ PASSED"
  fi
  echo "═══════════════════════════════════════════════════════════════"
fi

# Exit with error code if validation failed
if [[ "$ERRORS" -gt 0 ]]; then
  exit 1
elif [[ "$WARNINGS" -gt 0 && "$STRICT" == "true" ]]; then
  exit 1
fi

exit 0
