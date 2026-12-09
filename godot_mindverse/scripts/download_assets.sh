#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
REPO_ROOT="$(cd "$ROOT_DIR/.." && pwd)"
MODELS_DIR="$ROOT_DIR/assets/models"
IMAGES_DIR="$ROOT_DIR/assets/images"

mkdir -p "$MODELS_DIR" "$IMAGES_DIR"

echo "=== Copying MindVerse Study Slides & Splash Artwork ==="
SRC_IMG_DIR="$REPO_ROOT/public/assets/aistudio"

copy_if_exists() {
  local src="$1"
  local dst="$2"
  if [[ -f "$src" ]]; then
    cp -f "$src" "$dst"
    echo "  [OK] $(basename "$dst")"
  else
    echo "  [WARN] Missing image: $src"
  fi
}

LOGO_SRC="$SRC_IMG_DIR/file_000000006c5081fa8b10d7f9322ab21f_cc09e307.png"
copy_if_exists "$LOGO_SRC" "$IMAGES_DIR/splash_art.png"
copy_if_exists "$LOGO_SRC" "$ROOT_DIR/icon.png"
if [[ -f "$LOGO_SRC" ]]; then
  if command -v convert >/dev/null 2>&1; then
    convert "$LOGO_SRC" -resize 192x192^ -gravity center -extent 192x192 "$ROOT_DIR/icon_192.png"
    convert "$LOGO_SRC" -resize 328x328^ -gravity center -extent 328x328 -background "#040B1F" -gravity center -extent 432x432 "$ROOT_DIR/icon_432.png"
    echo "  [OK] icon_192.png & icon_432.png (resized)"
  else
    cp -f "$LOGO_SRC" "$ROOT_DIR/icon_192.png"
    cp -f "$LOGO_SRC" "$ROOT_DIR/icon_432.png"
    echo "  [OK] icon_192.png & icon_432.png (copied)"
  fi
fi
copy_if_exists "$SRC_IMG_DIR/file_00000000f3dc821198f08ccf95e91f9f_8d0b2051.png" "$IMAGES_DIR/slide_01.png"
copy_if_exists "$SRC_IMG_DIR/file_00000000858882118d29cbeb6390bb69_2929a42b.png" "$IMAGES_DIR/slide_02.png"
copy_if_exists "$SRC_IMG_DIR/file_00000000bf888211aee6e2e41b154c98_9136dbd0.png" "$IMAGES_DIR/slide_03.png"
copy_if_exists "$SRC_IMG_DIR/file_0000000031248211843f8e717ef25078_1285da38.png" "$IMAGES_DIR/slide_04.png"
copy_if_exists "$SRC_IMG_DIR/file_00000000c1308211baccbf8ba0cc53b5_e82a4387.png" "$IMAGES_DIR/slide_05.png"

echo "=== Downloading 20 Optimized 3D GLB Assets for Offline APK Bundle ==="
declare -A GLB_URLS=(
  ["hero"]="https://res.cloudinary.com/qv3ejner/image/upload/v1796663952/anime_student_character_3d_model_Clone1.glb"
  ["house_abandoned"]="https://res.cloudinary.com/qv3ejner/image/upload/v1796657928/abandoned_house-reduced.glb"
  ["house_tripo"]="https://res.cloudinary.com/qv3ejner/image/upload/v1796674813/Tripo_Demo_Model-reduced.glb"
  ["house_minka"]="https://res.cloudinary.com/qv3ejner/image/upload/v1796660056/japanese_house_minka-reduced.glb"
  ["house_modern"]="https://res.cloudinary.com/qv3ejner/image/upload/v1796660138/modern_house-reduced.glb"
  ["house_old"]="https://res.cloudinary.com/qv3ejner/image/upload/v1796660221/old_house.glb"
  ["village_gate"]="https://res.cloudinary.com/qv3ejner/image/upload/v1796674763/Tripo_Demo_Model_1.glb"
  ["rock_wall"]="https://res.cloudinary.com/qv3ejner/image/upload/v1796663141/rock_wall_retopo-reduced.glb"
  ["symbol_stone"]="https://res.cloudinary.com/qv3ejner/image/upload/v1796660186/broomend_of_crichie_pictish_symbol_stone-reduced-reduced.glb"
  ["rock_pile"]="https://res.cloudinary.com/qv3ejner/image/upload/v1796674319/rock_pile_3d_model.glb"
  ["pink_crystal"]="https://res.cloudinary.com/qv3ejner/image/upload/v1796674358/pink_crystal_cluster_3d_model_Clone1.glb"
  ["wooden_cart"]="https://res.cloudinary.com/qv3ejner/image/upload/v1796661091/medieval_wooden_cart-reduced.glb"
  ["hand_cart"]="https://res.cloudinary.com/qv3ejner/image/upload/v1796661465/hand_cart-reduced.glb"
  ["cow"]="https://res.cloudinary.com/qv3ejner/image/upload/v1796661513/cow-reduced.glb"
  ["npc_knight"]="https://res.cloudinary.com/qv3ejner/image/upload/v1796674291/medieval_knight_3d_model_Clone1.glb"
  ["tree_aspen"]="https://res.cloudinary.com/qv3ejner/image/upload/v1796663105/tree_aspen-reduced.glb"
  ["tree_emerald"]="https://res.cloudinary.com/qv3ejner/image/upload/v1796674232/tree_3d_model-reduced.glb"
  ["tree_ancient"]="https://res.cloudinary.com/qv3ejner/image/upload/v1796674254/ancient_tree_3d_model-reduced.glb"
  ["tree_pink"]="https://res.cloudinary.com/qv3ejner/image/upload/v1796663171/laying_under_a_tree_with_pink_leaves_and_wind.glb"
  ["yard_grass"]="https://res.cloudinary.com/qv3ejner/image/upload/v1796663171/yard_grass-reduced.glb"
)

for key in "${!GLB_URLS[@]}"; do
  url="${GLB_URLS[$key]}"
  out="$MODELS_DIR/${key}.glb"
  if [[ -s "$out" ]]; then
    echo "  [CACHED] ${key}.glb"
    continue
  fi
  echo "  [DL] ${key}.glb ..."
  if curl -fL --retry 3 --retry-delay 2 --connect-timeout 15 --max-time 90 -sS "$url" -o "$out"; then
    echo "  [OK] ${key}.glb ($(du -h "$out" | cut -f1))"
  else
    echo "  [WARN] Failed to download ${key}.glb — procedural fallback will be used automatically."
    rm -f "$out"
  fi
done

echo "=== Asset preparation complete! ==="
