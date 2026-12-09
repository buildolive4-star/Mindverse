import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { MeshoptSimplifier } from 'three/examples/jsm/libs/meshopt_simplifier.module.js';
import * as BufferGeometryUtils from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { GLB_ASSETS, type GlbAssetSpec } from '../data/gameData';
import type { GraphicsQuality, LoadingProgress } from '../types/game';

export interface LoadedAssetEntry {
  scene: THREE.Group;
  animations: THREE.AnimationClip[];
  isFallback: boolean;
}

const CACHE_NAME = 'mindverse-glb-v1';

function yieldToMain(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

function isMobileViewport(): boolean {
  return typeof window !== 'undefined' && (window.innerWidth < 900 || 'ontouchstart' in window);
}

function getMaxTextureDim(spec: GlbAssetSpec, quality: GraphicsQuality): number {
  const mobile = isMobileViewport();
  if (spec.isHero || spec.category === 'npc') {
    if (mobile) return quality === 'low' ? 768 : 1024;
    return 1024;
  }
  if (spec.category === 'house' || spec.category === 'cow' || spec.category === 'cart' || spec.category === 'gate') {
    if (mobile) return quality === 'low' ? 512 : quality === 'medium' ? 768 : 1024;
    return quality === 'low' ? 768 : 1024;
  }
  if (mobile) return quality === 'low' ? 384 : quality === 'medium' ? 512 : 768;
  if (quality === 'low') return 512;
  return 1024;
}

function bleedAlphaEdges(ctx: CanvasRenderingContext2D, w: number, h: number, fallbackRgb: [number, number, number]): void {
  const imgData = ctx.getImageData(0, 0, w, h);
  const d = imgData.data;
  const copy = new Uint8ClampedArray(d);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      if (copy[idx + 3] >= 36) continue;
      let rSum = 0;
      let gSum = 0;
      let bSum = 0;
      let count = 0;
      for (let dy = -2; dy <= 2; dy++) {
        const ny = y + dy;
        if (ny < 0 || ny >= h) continue;
        for (let dx = -2; dx <= 2; dx++) {
          const nx = x + dx;
          if (nx < 0 || nx >= w) continue;
          const nIdx = (ny * w + nx) * 4;
          if (copy[nIdx + 3] >= 36) {
            rSum += copy[nIdx];
            gSum += copy[nIdx + 1];
            bSum += copy[nIdx + 2];
            count++;
          }
        }
      }
      if (count > 0) {
        d[idx] = Math.round(rSum / count);
        d[idx + 1] = Math.round(gSum / count);
        d[idx + 2] = Math.round(bSum / count);
      } else {
        d[idx] = fallbackRgb[0];
        d[idx + 1] = fallbackRgb[1];
        d[idx + 2] = fallbackRgb[2];
      }
    }
  }
  ctx.putImageData(imgData, 0, 0);
}

interface TextureToneLift {
  gamma: number;
  gain: number;
  warmLift: [number, number, number];
}

function applyToneLift(ctx: CanvasRenderingContext2D, w: number, h: number, lift: TextureToneLift): void {
  const imgData = ctx.getImageData(0, 0, w, h);
  const d = imgData.data;
  const lutR = new Uint8Array(256);
  const lutG = new Uint8Array(256);
  const lutB = new Uint8Array(256);
  for (let v = 0; v < 256; v++) {
    const base = Math.pow(v / 255, lift.gamma) * 255 * lift.gain;
    lutR[v] = Math.min(255, Math.max(0, Math.round(base + lift.warmLift[0])));
    lutG[v] = Math.min(255, Math.max(0, Math.round(base + lift.warmLift[1])));
    lutB[v] = Math.min(255, Math.max(0, Math.round(base + lift.warmLift[2])));
  }
  for (let i = 0; i < d.length; i += 4) {
    d[i] = lutR[d[i]];
    d[i + 1] = lutG[d[i + 1]];
    d[i + 2] = lutB[d[i + 2]];
  }
  ctx.putImageData(imgData, 0, 0);
}

/**
 * Downscales oversized embedded textures onto an HTMLCanvasElement while preserving
 * UV channel bindings and never closing shared ImageBitmaps prematurely.
 */
function downscaleTexture(
  tex: THREE.Texture,
  maxDim: number,
  isColor: boolean,
  alphaBleedFallback?: [number, number, number],
  toneLift?: TextureToneLift
): THREE.Texture {
  const img = tex.image as { width?: number; height?: number } | undefined;
  if (!img || !img.width || !img.height) return tex;
  const w = img.width;
  const h = img.height;
  if (w <= maxDim && h <= maxDim && !alphaBleedFallback && !toneLift) {
    if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  const scale = Math.min(1, maxDim / Math.max(w, h));
  const nw = Math.max(16, Math.round(w * scale));
  const nh = Math.max(16, Math.round(h * scale));

  const canvas = document.createElement('canvas');
  canvas.width = nw;
  canvas.height = nh;
  const ctx = canvas.getContext('2d');
  if (!ctx) return tex;

  try {
    ctx.drawImage(img as CanvasImageSource, 0, 0, nw, nh);
    if (alphaBleedFallback) {
      bleedAlphaEdges(ctx, nw, nh, alphaBleedFallback);
    }
    if (toneLift) {
      applyToneLift(ctx, nw, nh, toneLift);
    }
  } catch {
    return tex;
  }

  const resized = new THREE.CanvasTexture(canvas);
  resized.wrapS = tex.wrapS;
  resized.wrapT = tex.wrapT;
  resized.repeat.copy(tex.repeat);
  resized.offset.copy(tex.offset);
  resized.center.copy(tex.center);
  resized.rotation = tex.rotation;
  resized.flipY = tex.flipY;
  resized.channel = tex.channel;
  resized.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  resized.generateMipmaps = true;
  resized.minFilter = THREE.LinearMipmapLinearFilter;
  resized.magFilter = THREE.LinearFilter;
  resized.anisotropy = isMobileViewport() ? 4 : 8;
  resized.needsUpdate = true;

  return resized;
}

function optimizeMaterialsInObject(root: THREE.Object3D, maxTexDim: number, assetKey: string): void {
  const visitedMats = new Set<THREE.Material>();
  // Cache by (image object + transform signature) so shared ImageBitmaps (e.g. cow ORM/AO) reuse one canvas cleanly
  const imageCache = new Map<unknown, Map<string, THREE.Texture>>();
  const replacedOriginals = new Set<THREE.Texture>();
  const cutoutFallback: [number, number, number] | undefined =
    assetKey === 'yard_grass'
      ? [98, 152, 52]
      : assetKey === 'tree_pink'
        ? [245, 168, 200]
        : undefined;

  // Keep 100% original crisp albedos on hero, knight, cow, carts & houses!
  // Gently lift only baked charcoal shadows on village_gate so carved relief stays crisp, never chalky.
  const colorToneLift: TextureToneLift | undefined =
    assetKey === 'village_gate'
      ? { gamma: 0.68, gain: 1.12, warmLift: [12, 10, 7] }
      : undefined;

  const processTex = (
    tex: THREE.Texture | null | undefined,
    isColor: boolean,
    bleedRgb?: [number, number, number],
    lift?: TextureToneLift
  ): THREE.Texture | null => {
    if (!tex) return null;
    const imgKey = tex.image ?? tex.uuid;
    const sig = `${isColor ? 1 : 0}_${tex.channel}_${tex.flipY ? 1 : 0}_${bleedRgb ? bleedRgb.join(',') : ''}_${lift ? lift.gamma : ''}`;
    let perImg = imageCache.get(imgKey);
    if (!perImg) {
      perImg = new Map<string, THREE.Texture>();
      imageCache.set(imgKey, perImg);
    }
    const cached = perImg.get(sig);
    if (cached) {
      if (cached !== tex) replacedOriginals.add(tex);
      return cached;
    }
    const out = downscaleTexture(tex, maxTexDim, isColor, bleedRgb, lift);
    perImg.set(sig, out);
    if (out !== tex) replacedOriginals.add(tex);
    return out;
  };

  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh || !mesh.material) return;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    mats.forEach((m) => {
      if (visitedMats.has(m)) return;
      visitedMats.add(m);
      const std = m as THREE.MeshStandardMaterial;
      if (std.map) std.map = processTex(std.map, true, cutoutFallback, colorToneLift);
      if (std.emissiveMap) std.emissiveMap = processTex(std.emissiveMap, true);
      if (std.normalMap) std.normalMap = processTex(std.normalMap, false);
      if (std.roughnessMap) std.roughnessMap = processTex(std.roughnessMap, false);
      if (std.metalnessMap) std.metalnessMap = processTex(std.metalnessMap, false);
      if (std.aoMap) std.aoMap = processTex(std.aoMap, false);

      // Cow: preserve crisp original hide texture; prevent broken/dark AO or metallic darkening
      if (assetKey === 'cow') {
        std.metalness = 0.0;
        std.metalnessMap = null;
        std.aoMap = null;
        std.roughness = Math.max(std.roughness ?? 0.78, 0.72);
        std.envMapIntensity = 0.9;
      }

      // Wooden Cart & Hand Cart: wood and cloth are dielectric — prevent metalness=1 blackening
      if (assetKey === 'wooden_cart' || assetKey === 'hand_cart') {
        std.metalness = Math.min(std.metalness ?? 0, 0.08);
        std.metalnessMap = null;
        std.aoMapIntensity = 0.35;
        std.roughness = Math.max(std.roughness ?? 0.78, 0.72);
        std.envMapIntensity = 0.9;
      }

      // Houses: keep original brick/wood/plaster textures vibrant — prevent metalness=1 dark crush
      if (assetKey.startsWith('house_')) {
        std.metalness = Math.min(std.metalness ?? 0, 0.12);
        std.metalnessMap = null;
        std.aoMapIntensity = 0.35;
        std.roughness = Math.max(std.roughness ?? 0.78, 0.72);
        std.envMapIntensity = 0.92;
      }

      // Organic trees & rock piles: keep natural diffuse sunlight response
      if (assetKey === 'tree_emerald' || assetKey === 'tree_ancient' || assetKey === 'rock_pile') {
        std.metalness = Math.min(std.metalness ?? 0, 0.1);
        std.metalnessMap = null;
        std.roughness = Math.max(std.roughness ?? 0.82, 0.76);
        std.envMapIntensity = 0.85;
      }

      // Hero Aryaveer: 100% original crisp outfit/face texture, cloth dielectric balance
      if (assetKey === 'hero') {
        std.metalness = Math.min(std.metalness ?? 0, 0.18);
        std.roughness = Math.max(std.roughness ?? 0.58, 0.54);
        std.envMapIntensity = 1.15;
      }

      // King Maharaj Rudrasen (Medieval Knight): 100% original armor texture with bright daylight steel gleam
      if (assetKey === 'npc_knight') {
        std.metalness = Math.min(std.metalness ?? 0, 0.52);
        std.roughness = Math.max(std.roughness ?? 0.36, 0.34);
        std.envMapIntensity = 1.45;
      }

      // Ancient Stone Arch Gate: strip dark metallic crush & give natural weathered sandstone detail
      if (assetKey === 'village_gate') {
        std.color.setHex(0xe8dbc8);
        std.metalness = 0.05;
        std.roughness = 0.86;
        std.metalnessMap = null;
        if (std.normalScale) std.normalScale.set(0.85, 0.85);
        std.emissive.setHex(0x282016);
        std.emissiveIntensity = 0.08;
        std.envMapIntensity = 0.65;
      }

      // Pink Cherry Blossom tree: crisp sakura blossom hue without blown-out neon glare
      if (assetKey === 'tree_pink') {
        const lowerName = (std.name || '').toLowerCase();
        if (lowerName.includes('leave')) {
          std.color.setHex(0xf6a6c4);
          std.emissive.setHex(0x4a162c);
          std.emissiveIntensity = 0.16;
          std.alphaTest = 0.45;
          std.roughness = 0.78;
          std.side = THREE.DoubleSide;
        }
      }

      // Yard grass cards: natural sunlit meadow green that matches terrain seamlessly
      if (assetKey === 'yard_grass') {
        std.aoMap = null;
        std.normalMap = null;
        std.roughnessMap = null;
        std.alphaTest = 0.44;
        std.roughness = 0.88;
        std.metalness = 0.0;
        std.color.setHex(0x8ec44d);
        std.emissive.setHex(0x1f3a10);
        std.emissiveIntensity = 0.15;
        std.side = THREE.DoubleSide;
      }

      // Pictish Symbol Stone: natural weathered highland stone (no chalky white washout)
      if (assetKey === 'symbol_stone') {
        std.color.setHex(0xd6cbb8);
        std.roughness = 0.88;
        std.metalness = 0.04;
      }

      // Pink crystal cluster: subtle glowing crystalline radiance
      if (assetKey === 'pink_crystal') {
        std.emissive.setHex(0x831843);
        std.emissiveIntensity = 0.25;
        std.roughness = 0.28;
        std.metalness = 0.12;
      }

      // Fragmented rock boundary wall: crisp natural carved stone relief (zero white glow)
      if (assetKey === 'rock_wall') {
        std.color.setHex(0xc8bfb0);
        std.roughness = 0.9;
        std.metalness = 0.0;
        if (std.normalScale) std.normalScale.set(0.85, 0.85);
        std.emissive.setHex(0x1e1a15);
        std.emissiveIntensity = 0.05;
        std.envMapIntensity = 0.55;
      }

      // Ensure crisp anisotropic sharpness balanced for mobile GPU texture bandwidth
      if (std.map) std.map.anisotropy = Math.min(isMobileViewport() ? 4 : 8, Math.max(std.map.anisotropy || 1, 4));
      std.needsUpdate = true;
    });
  });

  // Dispose only replaced wrapper textures AFTER traversal finishes (safe for shared bitmaps)
  replacedOriginals.forEach((oldTex) => {
    oldTex.dispose();
  });
}

function getTargetTriangles(assetKey: string, quality: GraphicsQuality): number | null {
  // Decimate the 5 ultra-high-poly instanced Tripo sculpts aggressively on mobile so GPUs stay at 50–60 FPS.
  const mobile = isMobileViewport();
  const mult = mobile
    ? quality === 'low'
      ? 0.65
      : quality === 'medium'
        ? 0.88
        : 1.25
    : quality === 'low'
      ? 0.72
      : quality === 'medium'
        ? 1.0
        : 1.3;
  const baseTargets: Record<string, number> = mobile
    ? {
        tree_emerald: 7200,
        tree_ancient: 7800,
        house_tripo: 13000,
        rock_pile: 2200,
        pink_crystal: 2000,
      }
    : {
        tree_emerald: 15000,
        tree_ancient: 15000,
        house_tripo: 24000,
        rock_pile: 3800,
        pink_crystal: 3200,
      };
  const base = baseTargets[assetKey];
  return base ? Math.round(base * mult) : null;
}

/**
 * UV-locked decimation using MeshoptSimplifier.simplifyWithAttributes + LockBorder
 * so dense Tripo static sculpts run smoothly on mobile with zero UV seam tearing.
 */
async function simplifyObjectMeshes(
  root: THREE.Object3D,
  assetKey: string,
  quality: GraphicsQuality
): Promise<void> {
  const targetTris = getTargetTriangles(assetKey, quality);
  if (!targetTris) return;

  try {
    await MeshoptSimplifier.ready;
  } catch {
    return;
  }

  const meshes: THREE.Mesh[] = [];
  root.traverse((obj) => {
    const m = obj as THREE.Mesh;
    if (m.isMesh && !(obj as THREE.SkinnedMesh).isSkinnedMesh && m.geometry && m.geometry.attributes.position) {
      meshes.push(m);
    }
  });

  for (const m of meshes) {
    const geo = m.geometry;
    const pos = geo.attributes.position;
    if (!pos || pos.count < 600) continue;

    const origIdxCount = geo.index ? geo.index.count : pos.count;
    const origTris = Math.floor(origIdxCount / 3);
    if (origTris <= targetTris * 1.15) continue;

    try {
      const norm = geo.attributes.normal;
      const uv = geo.attributes.uv;
      const positions = new Float32Array(pos.count * 3);
      const attrs = new Float32Array(pos.count * 5);
      for (let i = 0; i < pos.count; i++) {
        positions[i * 3] = pos.getX(i);
        positions[i * 3 + 1] = pos.getY(i);
        positions[i * 3 + 2] = pos.getZ(i);
        if (norm) {
          attrs[i * 5] = norm.getX(i);
          attrs[i * 5 + 1] = norm.getY(i);
          attrs[i * 5 + 2] = norm.getZ(i);
        }
        if (uv) {
          attrs[i * 5 + 3] = uv.getX(i);
          attrs[i * 5 + 4] = uv.getY(i);
        }
      }

      let srcIndices: Uint32Array;
      if (geo.index) {
        srcIndices =
          geo.index.array instanceof Uint32Array
            ? geo.index.array
            : new Uint32Array(geo.index.array);
      } else {
        srcIndices = new Uint32Array(pos.count);
        for (let i = 0; i < pos.count; i++) srcIndices[i] = i;
      }

      const validLen = Math.floor(srcIndices.length / 3) * 3;
      if (validLen < 1200) continue;
      const trimmedIndices = validLen === srcIndices.length ? srcIndices : srcIndices.subarray(0, validLen);
      const targetIdx = Math.min(validLen, Math.max(900, Math.floor(targetTris) * 3));

      // Heavy UV weight (4.0) + LockBorder protects every UV seam so textures stay 100% crisp
      const [simplifiedIdx] = MeshoptSimplifier.simplifyWithAttributes(
        trimmedIndices,
        positions,
        3,
        attrs,
        5,
        [0.4, 0.4, 0.4, 4.0, 4.0],
        null,
        targetIdx,
        0.075,
        ['LockBorder']
      );

      if (simplifiedIdx.length >= 600 && simplifiedIdx.length < validLen) {
        const finalAttr =
          pos.count <= 65535
            ? new THREE.BufferAttribute(new Uint16Array(simplifiedIdx), 1)
            : new THREE.BufferAttribute(simplifiedIdx, 1);
        geo.setIndex(finalAttr);
        geo.computeBoundingBox();
        geo.computeBoundingSphere();
      }
    } catch {
      // Non-fatal: keep original geometry
    }
    await yieldToMain();
  }
}

function bakeSkinnedMeshAtBindPose(skinned: THREE.SkinnedMesh): THREE.BufferGeometry {
  skinned.updateMatrixWorld(true);
  if (skinned.skeleton) {
    // Preserve loaded GLTF rest pose (do NOT call skeleton.pose() which breaks Z-up root bone orientation on tree_pink)
    skinned.skeleton.update();
  }
  const src = skinned.geometry;
  const posAttr = src.attributes.position;
  const cloned = src.clone();

  if (skinned.skeleton && src.attributes.skinIndex && src.attributes.skinWeight) {
    const skinIndices = src.attributes.skinIndex;
    const skinWeights = src.attributes.skinWeight;
    const boneMatrices = skinned.skeleton.boneMatrices;
    const outPos = cloned.attributes.position as THREE.BufferAttribute;
    const v = new THREE.Vector3();
    const skinnedVec = new THREE.Vector3();
    const temp = new THREE.Vector3();
    const m = new THREE.Matrix4();

    if (boneMatrices && boneMatrices.length >= 16) {
      for (let i = 0; i < posAttr.count; i++) {
        v.fromBufferAttribute(posAttr, i).applyMatrix4(skinned.bindMatrix);
        skinnedVec.set(0, 0, 0);
        for (let j = 0; j < 4; j++) {
          const w = skinWeights.getComponent(i, j);
          if (w === 0) continue;
          const bIdx = skinIndices.getComponent(i, j);
          m.fromArray(boneMatrices, bIdx * 16);
          temp.copy(v).applyMatrix4(m).multiplyScalar(w);
          skinnedVec.add(temp);
        }
        skinnedVec.applyMatrix4(skinned.bindMatrixInverse);
        outPos.setXYZ(i, skinnedVec.x, skinnedVec.y, skinnedVec.z);
      }
      outPos.needsUpdate = true;
    }
  }
  cloned.deleteAttribute('skinIndex');
  cloned.deleteAttribute('skinWeight');
  return cloned;
}

/**
 * Flattens multi-node static GLBs (such as abandoned_house with 1,291 nodes / 644 meshes,
 * and pink_wind tree with 261 skeleton bones) into minimal merged material-bucket meshes
 * so mobile GPUs render smoothly at 30–60 FPS.
 */
function flattenStaticModel(sourceRoot: THREE.Object3D, stripSkeleton: boolean, assetKey = ''): THREE.Group {
  sourceRoot.updateMatrixWorld(true);
  const buckets = new Map<string, { material: THREE.Material; geometries: THREE.BufferGeometry[] }>();

  sourceRoot.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh || !mesh.geometry) return;

    const isSkinned = (obj as THREE.SkinnedMesh).isSkinnedMesh;
    if (isSkinned && !stripSkeleton) return;

    const matArray = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    // Strip house_modern's raised 21m lawn slab so our multi-biome terrain shows naturally inside its yard
    if (
      assetKey === 'house_modern' &&
      matArray.some((m) => (m?.name || '').toLowerCase().includes('grass_material'))
    ) {
      return;
    }

    const baseGeom = isSkinned
      ? bakeSkinnedMeshAtBindPose(obj as THREE.SkinnedMesh)
      : mesh.geometry.clone();

    const groups =
      baseGeom.groups && baseGeom.groups.length > 0 && Array.isArray(mesh.material)
        ? baseGeom.groups
        : [{ start: 0, count: Infinity, materialIndex: 0 }];

    const worldMat = mesh.matrixWorld;

    if (groups.length === 1) {
      const mat = matArray[groups[0].materialIndex ?? 0] || matArray[0];
      if (!mat) {
        baseGeom.dispose();
        return;
      }
      baseGeom.applyMatrix4(worldMat);
      normalizeAttributes(baseGeom, Boolean(mat.vertexColors));
      const bucketKey = mat.uuid;
      if (!buckets.has(bucketKey)) {
        buckets.set(bucketKey, { material: mat, geometries: [] });
      }
      buckets.get(bucketKey)!.geometries.push(baseGeom);
    } else {
      baseGeom.applyMatrix4(worldMat);
      const mat = matArray[0];
      if (!mat) {
        baseGeom.dispose();
        return;
      }
      normalizeAttributes(baseGeom, Boolean(mat.vertexColors));
      const bucketKey = mat.uuid;
      if (!buckets.has(bucketKey)) {
        buckets.set(bucketKey, { material: mat, geometries: [] });
      }
      buckets.get(bucketKey)!.geometries.push(baseGeom);
    }
  });

  const mergedGroup = new THREE.Group();
  buckets.forEach(({ material, geometries }) => {
    if (geometries.length === 0) return;
    let finalGeo: THREE.BufferGeometry | null = null;
    if (geometries.length === 1) {
      // Keep single-mesh buckets indexed so mobile GPU vertex cache stays at ~85% efficiency!
      finalGeo = geometries[0];
    } else {
      try {
        const nonIndexedList = geometries.map((g) => {
          if (!g.index) return g;
          const ni = g.toNonIndexed();
          g.dispose();
          return ni;
        });
        finalGeo = BufferGeometryUtils.mergeGeometries(nonIndexedList, false);
        nonIndexedList.forEach((g) => g.dispose());
      } catch {
        // Fallback: keep individual meshes if attributes diverge unexpectedly
        geometries.forEach((g) => {
          const m = new THREE.Mesh(g, material);
          mergedGroup.add(m);
        });
        return;
      }
    }
    if (finalGeo) {
      if (material.vertexColors && !finalGeo.attributes.color) {
        material.vertexColors = false;
      }
      const mergedMesh = new THREE.Mesh(finalGeo, material);
      mergedGroup.add(mergedMesh);
    }
  });

  return mergedGroup;
}

function normalizeAttributes(geo: THREE.BufferGeometry, keepColor: boolean): void {
  const count = geo.attributes.position.count;
  if (!geo.attributes.normal) {
    geo.computeVertexNormals();
  }
  if (!geo.attributes.uv) {
    geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
  }
  if (keepColor) {
    const colorAttr = geo.attributes.color;
    const rgb = new Float32Array(count * 3);
    if (colorAttr) {
      const tmpCol = new THREE.Color();
      for (let i = 0; i < count; i++) {
        tmpCol.fromBufferAttribute(colorAttr, i);
        rgb[i * 3] = tmpCol.r;
        rgb[i * 3 + 1] = tmpCol.g;
        rgb[i * 3 + 2] = tmpCol.b;
      }
    } else {
      rgb.fill(1);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(rgb, 3));
  }
  // Clear morphAttributes on flattened static meshes so bounding boxes & shaders stay clean
  geo.morphAttributes = {};
  geo.morphTargetsRelative = false;
  // Keep only standard attributes so mergeGeometries succeeds uniformly
  for (const attrName of Object.keys(geo.attributes)) {
    if (
      attrName !== 'position' &&
      attrName !== 'normal' &&
      attrName !== 'uv' &&
      (!keepColor || attrName !== 'color')
    ) {
      geo.deleteAttribute(attrName);
    }
  }
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
}

function normalizeScaleAndGround(
  group: THREE.Group,
  targetHeight: number | undefined,
  bakeIntoGeometry: boolean
): THREE.Group {
  group.updateMatrixWorld(true);
  group.traverse((obj) => {
    const sk = obj as THREE.SkinnedMesh;
    if (sk.isSkinnedMesh && sk.skeleton) {
      // Preserve loaded GLTF rest pose (do NOT call skeleton.pose(), which flips Z-up armatures like hand_cart)
      sk.skeleton.update();
      sk.computeBoundingBox();
    }
  });

  const wrapper = new THREE.Group();
  wrapper.add(group);
  wrapper.updateMatrixWorld(true);

  const box = new THREE.Box3().setFromObject(wrapper);
  if (box.isEmpty()) return wrapper;
  const size = new THREE.Vector3();
  box.getSize(size);

  if (targetHeight && size.y > 0.001 && Number.isFinite(size.y)) {
    const s = targetHeight / size.y;
    group.scale.multiplyScalar(s);
    wrapper.updateMatrixWorld(true);
  }

  const scaledBox = new THREE.Box3().setFromObject(wrapper);
  if (!scaledBox.isEmpty()) {
    const center = new THREE.Vector3();
    scaledBox.getCenter(center);
    group.position.x -= center.x;
    group.position.z -= center.z;
    group.position.y -= scaledBox.min.y;
    wrapper.updateMatrixWorld(true);
  }

  // For static meshes used with InstancedMesh or direct geometry reuse, bake transform directly into BufferGeometry
  if (bakeIntoGeometry) {
    wrapper.updateMatrixWorld(true);
    wrapper.traverse((obj) => {
      const m = obj as THREE.Mesh;
      if (m.isMesh && m.geometry && !(obj as THREE.SkinnedMesh).isSkinnedMesh) {
        m.geometry.applyMatrix4(m.matrixWorld);
        m.geometry.computeBoundingBox();
        m.geometry.computeBoundingSphere();
      }
    });
    group.position.set(0, 0, 0);
    group.rotation.set(0, 0, 0);
    group.scale.set(1, 1, 1);
    wrapper.updateMatrixWorld(true);
  }

  return wrapper;
}

/**
 * Rich 3–12 part procedural fallback models so Safe Mode / offline skips still look cohesive.
 */
export function buildProceduralFallback(key: string): LoadedAssetEntry {
  const g = new THREE.Group();

  if (key === 'hero') {
    const robe = new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.7 });
    const trim = new THREE.MeshStandardMaterial({ color: 0xe6b84d, roughness: 0.35, metalness: 0.5 });
    const skin = new THREE.MeshStandardMaterial({ color: 0xe8be9e, roughness: 0.65 });
    const hair = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.8 });

    const legs = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.14, 0.75, 10), new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.85 }));
    legs.position.y = 0.38;
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.18, 0.65, 12), robe);
    torso.position.y = 1.05;
    const sash = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.035, 8, 16), trim);
    sash.rotation.x = Math.PI / 2;
    sash.position.y = 0.82;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.17, 14, 14), skin);
    head.position.y = 1.54;
    const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.185, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.6), hair);
    hairCap.position.y = 1.57;
    g.add(legs, torso, sash, head, hairCap);
    return { scene: g, animations: [], isFallback: true };
  }

  if (key.startsWith('house_')) {
    const wallPalette: Record<string, number> = {
      house_abandoned: 0x9ca3af,
      house_adobe: 0xd99b66,
      house_minka: 0xe5dccb,
      house_modern: 0xd6d3d1,
      house_old: 0xb08968,
    };
    const roofPalette: Record<string, number> = {
      house_abandoned: 0x4b5563,
      house_adobe: 0x9a4c2a,
      house_minka: 0x374151,
      house_modern: 0x1e293b,
      house_old: 0x7c2d12,
    };
    const wallMat = new THREE.MeshStandardMaterial({ color: wallPalette[key] ?? 0xc7b299, roughness: 0.85 });
    const roofMat = new THREE.MeshStandardMaterial({ color: roofPalette[key] ?? 0x7c2d12, roughness: 0.72 });
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.88 });
    const winMat = new THREE.MeshStandardMaterial({ color: 0xfde68a, emissive: 0xd97706, emissiveIntensity: 0.35, roughness: 0.3 });

    const plinth = new THREE.Mesh(new THREE.BoxGeometry(8.8, 0.6, 7.6), new THREE.MeshStandardMaterial({ color: 0x78716c, roughness: 0.9 }));
    plinth.position.y = 0.3;
    const body = new THREE.Mesh(new THREE.BoxGeometry(8.2, 4.4, 7.0), wallMat);
    body.position.y = 2.8;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(6.4, 3.2, 4), roofMat);
    roof.rotation.y = Math.PI / 4;
    roof.position.y = 6.5;
    const door = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.6, 0.25), woodMat);
    door.position.set(0, 1.9, 3.55);
    const winL = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.2, 0.2), winMat);
    winL.position.set(-2.3, 3.1, 3.55);
    const winR = winL.clone();
    winR.position.x = 2.3;
    g.add(plinth, body, roof, door, winL, winR);
    return { scene: g, animations: [], isFallback: true };
  }

  if (key === 'rock_wall') {
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x6b7280, roughness: 0.92, flatShading: true });
    for (let i = 0; i < 4; i++) {
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(1.2 + (i % 2) * 0.35, 0), stoneMat);
      rock.position.set((i - 1.5) * 1.45, 0.9 + (i % 2) * 0.2, (i % 2) * 0.2);
      rock.scale.set(1.1, 1.0 + (i % 3) * 0.2, 0.85);
      g.add(rock);
    }
    return { scene: g, animations: [], isFallback: true };
  }

  if (key === 'symbol_stone') {
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x78716c, roughness: 0.9 });
    const runeMat = new THREE.MeshStandardMaterial({ color: 0xe6b84d, roughness: 0.4, metalness: 0.4 });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, 0.4, 8), stoneMat);
    base.position.y = 0.2;
    const slab = new THREE.Mesh(new THREE.BoxGeometry(0.62, 1.9, 0.28), stoneMat);
    slab.position.y = 1.25;
    const glyph = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.03, 6, 12), runeMat);
    glyph.position.set(0, 1.45, 0.15);
    g.add(base, slab, glyph);
    return { scene: g, animations: [], isFallback: true };
  }

  if (key === 'wooden_cart' || key === 'hand_cart') {
    const wood = new THREE.MeshStandardMaterial({ color: 0x6b4226, roughness: 0.86 });
    const iron = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5, metalness: 0.6 });
    const bed = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.5, 2.3), wood);
    bed.position.y = 0.72;
    const wheelGeo = new THREE.TorusGeometry(0.42, 0.07, 8, 14);
    [-0.85, 0.85].forEach((wx) => {
      const w = new THREE.Mesh(wheelGeo, iron);
      w.rotation.y = Math.PI / 2;
      w.position.set(wx, 0.45, 0);
      g.add(w);
    });
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.4, 6), wood);
    handle.rotation.x = Math.PI / 2;
    handle.position.set(0, 0.7, 1.6);
    g.add(bed, handle);
    return { scene: g, animations: [], isFallback: true };
  }

  if (key === 'cow') {
    const hide = new THREE.MeshStandardMaterial({ color: 0xf5f5f4, roughness: 0.85 });
    const spot = new THREE.MeshStandardMaterial({ color: 0x44403c, roughness: 0.85 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.75, 1.65), hide);
    body.position.y = 0.9;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.45, 0.55), spot);
    head.position.set(0, 1.08, 0.95);
    [[-0.3, -0.55], [0.3, -0.55], [-0.3, 0.55], [0.3, 0.55]].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.07, 0.65, 8), hide);
      leg.position.set(lx, 0.32, lz);
      g.add(leg);
    });
    g.add(body, head);
    return { scene: g, animations: [], isFallback: true };
  }

  if (key.startsWith('tree_')) {
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c4033, roughness: 0.92 });
    const leafColors: Record<string, number> = {
      tree_aspen: 0x4d8b31,
      tree_emerald: 0x3b8c36,
      tree_ancient: 0x2f6f3e,
      tree_pink: 0xf472b6,
    };
    const leafMat = new THREE.MeshStandardMaterial({ color: leafColors[key] ?? 0x4d8b31, roughness: 0.78 });
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.4, 3.2, 8), trunkMat);
    trunk.position.y = 1.6;
    const c1 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.75, 1), leafMat);
    c1.position.y = 4.0;
    const c2 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.25, 1), leafMat);
    c2.position.set(0.8, 3.4, 0.4);
    const c3 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.15, 1), leafMat);
    c3.position.set(-0.7, 3.5, -0.5);
    g.add(trunk, c1, c2, c3);
    return { scene: g, animations: [], isFallback: true };
  }

  if (key === 'rock_pile') {
    const rm = new THREE.MeshStandardMaterial({ color: 0x78716c, roughness: 0.9, flatShading: true });
    for (let i = 0; i < 4; i++) {
      const r = new THREE.Mesh(new THREE.DodecahedronGeometry(0.45 + (i % 2) * 0.25, 0), rm);
      r.position.set((i - 1.5) * 0.38, 0.25 + (i % 2) * 0.14, ((i * 2) % 3 - 1) * 0.24);
      g.add(r);
    }
    return { scene: g, animations: [], isFallback: true };
  }

  if (key === 'pink_crystal') {
    const cm = new THREE.MeshStandardMaterial({
      color: 0xf472b6,
      emissive: 0x9d174d,
      emissiveIntensity: 0.45,
      roughness: 0.25,
    });
    for (let i = 0; i < 5; i++) {
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.22, 1.1 + (i % 3) * 0.35, 5), cm);
      spike.position.set(Math.cos(i * 1.2) * 0.28, 0.55, Math.sin(i * 1.2) * 0.28);
      spike.rotation.z = Math.cos(i * 1.2) * 0.22;
      g.add(spike);
    }
    return { scene: g, animations: [], isFallback: true };
  }

  if (key === 'village_gate') {
    const sm = new THREE.MeshStandardMaterial({ color: 0xd6b07a, roughness: 0.85 });
    const lp = new THREE.Mesh(new THREE.BoxGeometry(1.6, 5.8, 1.6), sm);
    lp.position.set(-3.8, 2.9, 0);
    const rp = new THREE.Mesh(new THREE.BoxGeometry(1.6, 5.8, 1.6), sm);
    rp.position.set(3.8, 2.9, 0);
    const top = new THREE.Mesh(new THREE.BoxGeometry(10.2, 1.3, 2.0), sm);
    top.position.set(0, 6.3, 0);
    g.add(lp, rp, top);
    return { scene: g, animations: [], isFallback: true };
  }

  if (key === 'npc_knight') {
    const armor = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.65, roughness: 0.35 });
    const cape = new THREE.MeshStandardMaterial({ color: 0x881337, roughness: 0.78 });
    const legs = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.16, 0.85, 8), armor);
    legs.position.y = 0.42;
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.2, 0.75, 8), cape);
    torso.position.y = 1.2;
    const helm = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 10), armor);
    helm.position.y = 1.76;
    g.add(legs, torso, helm);
    return { scene: g, animations: [], isFallback: true };
  }

  // yard_grass fallback
  const grassMat = new THREE.MeshStandardMaterial({ color: 0x4d9438, roughness: 0.85, side: THREE.DoubleSide });
  for (let i = 0; i < 6; i++) {
    const blade = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.65, 4), grassMat);
    const ang = (i / 6) * Math.PI * 2;
    blade.position.set(Math.cos(ang) * 0.22, 0.3, Math.sin(ang) * 0.22);
    blade.rotation.z = Math.cos(ang) * 0.25;
    g.add(blade);
  }
  return { scene: g, animations: [], isFallback: true };
}

export class AssetLoader {
  private cache = new Map<string, LoadedAssetEntry>();
  private cancelled = false;
  private gltfLoader: GLTFLoader;
  private dracoLoader: DRACOLoader;

  constructor() {
    this.dracoLoader = new DRACOLoader();
    this.dracoLoader.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.6/');
    this.gltfLoader = new GLTFLoader();
    this.gltfLoader.setDRACOLoader(this.dracoLoader);
    this.gltfLoader.setMeshoptDecoder(MeshoptDecoder);
  }

  public cancelAndUseSafeMode(): void {
    this.cancelled = true;
  }

  public getAsset(key: string): LoadedAssetEntry {
    return this.cache.get(key) ?? buildProceduralFallback(key);
  }

  public disposeTemplates(): void {
    this.cache.clear();
    this.dracoLoader.dispose();
  }

  private async fetchArrayBufferWithCache(
    url: string,
    onByteProgress: (loadedBytes: number, totalBytes: number) => void
  ): Promise<ArrayBuffer> {
    // Check Cache API first
    if ('caches' in window) {
      try {
        const cache = await caches.open(CACHE_NAME);
        const cached = await cache.match(url);
        if (cached) {
          const buf = await cached.arrayBuffer();
          onByteProgress(buf.byteLength, buf.byteLength);
          return buf;
        }
      } catch {
        // Cache API unavailable in private/sandbox context
      }
    }

    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 12000);

    try {
      const response = await fetch(url, { signal: controller.signal, mode: 'cors' });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const contentLength = Number(response.headers.get('content-length') || 0) || 4_500_000;
      const reader = response.body?.getReader();

      if (!reader) {
        const buf = await response.arrayBuffer();
        onByteProgress(buf.byteLength, buf.byteLength);
        return buf;
      }

      const chunks: Uint8Array[] = [];
      let received = 0;

      while (true) {
        if (this.cancelled) {
          controller.abort();
          throw new Error('Cancelled by Safe Mode');
        }
        const { done, value } = await reader.read();
        if (done) break;
        if (value) {
          chunks.push(value);
          received += value.byteLength;
          onByteProgress(received, Math.max(contentLength, received));
        }
      }

      const combined = new Uint8Array(received);
      let offset = 0;
      for (const c of chunks) {
        combined.set(c, offset);
        offset += c.byteLength;
      }

      // Store in Cache API asynchronously
      if ('caches' in window && received > 0) {
        caches
          .open(CACHE_NAME)
          .then((cache) => cache.put(url, new Response(combined.buffer.slice(0))))
          .catch(() => {});
      }

      return combined.buffer;
    } finally {
      window.clearTimeout(timeoutId);
    }
  }

  public async loadAll(
    quality: GraphicsQuality,
    onProgress: (state: LoadingProgress) => void
  ): Promise<Map<string, LoadedAssetEntry>> {
    this.cancelled = false;
    const startMs = performance.now();
    const total = GLB_ASSETS.length;
    const logs: string[] = ['Initializing MindVerse 3D asset pipeline...'];
    let hasError = false;

    const pushLog = (line: string) => {
      logs.push(line);
      if (logs.length > 4) logs.shift();
    };

    const emit = (completed: number, currentFrac: number, currentLabel: string) => {
      const elapsedSec = (performance.now() - startMs) / 1000;
      const overall = Math.min(1, (completed + currentFrac) / total);
      const percent = Math.round(overall * 100);
      let estimatedRemainingSec: number | null = null;
      if (overall > 0.06 && elapsedSec > 0.4) {
        estimatedRemainingSec = Math.max(0, Math.round((elapsedSec / overall) * (1 - overall)));
      }
      onProgress({
        percent,
        elapsedSec,
        estimatedRemainingSec,
        logs: [...logs],
        currentAsset: currentLabel,
        completedAssets: completed,
        totalAssets: total,
        hasError,
      });
    };

    emit(0, 0, GLB_ASSETS[0].label);

    for (let i = 0; i < total; i++) {
      const spec = GLB_ASSETS[i];

      if (this.cancelled) {
        pushLog(`Safe Mode active: procedural fallback for ${spec.label}`);
        this.cache.set(spec.key, buildProceduralFallback(spec.key));
        emit(i + 1, 0, spec.label);
        await yieldToMain();
        continue;
      }

      pushLog(`Downloading ${spec.label}...`);
      emit(i, 0.05, spec.label);

      try {
        const buffer = await this.fetchArrayBufferWithCache(spec.url, (loaded, totalB) => {
          const frac = Math.min(0.75, (loaded / Math.max(1, totalB)) * 0.75);
          emit(i, frac, spec.label);
        });

        if (this.cancelled) {
          this.cache.set(spec.key, buildProceduralFallback(spec.key));
          continue;
        }

        pushLog(`Optimizing ${spec.label} (textures & mesh)...`);
        emit(i, 0.82, spec.label);
        await yieldToMain();

        const gltf = await new Promise<GLTF>((resolve, reject) => {
          this.gltfLoader.parse(buffer, '', resolve, reject);
        });

        const maxDim = getMaxTextureDim(spec, quality);
        optimizeMaterialsInObject(gltf.scene, maxDim, spec.key);
        await yieldToMain();

        await simplifyObjectMeshes(gltf.scene, spec.key, quality);
        await yieldToMain();

        let finalScene: THREE.Group = gltf.scene;
        if (spec.flattenStatic) {
          finalScene = flattenStaticModel(gltf.scene, Boolean(spec.stripSkeleton), spec.key);
          // Dispose unmerged original geometries
          gltf.scene.traverse((obj) => {
            const m = obj as THREE.Mesh;
            if (m.isMesh && m.geometry) m.geometry.dispose();
          });
        }

        const bakeStatic = Boolean(spec.flattenStatic);
        if (spec.category === 'house') {
          finalScene = normalizeScaleAndGround(finalScene, 8.2, bakeStatic);
        } else if (spec.category === 'gate') {
          finalScene = normalizeScaleAndGround(finalScene, 7.2, bakeStatic);
        } else if (spec.category === 'wall') {
          finalScene = normalizeScaleAndGround(finalScene, 3.8, bakeStatic);
        } else if (spec.category === 'prop') {
          finalScene = normalizeScaleAndGround(finalScene, 2.2, bakeStatic);
        } else if (spec.category === 'rock') {
          finalScene = normalizeScaleAndGround(finalScene, 1.85, bakeStatic);
        } else if (spec.category === 'crystal') {
          finalScene = normalizeScaleAndGround(finalScene, 1.95, bakeStatic);
        } else if (spec.category === 'cart') {
          finalScene = normalizeScaleAndGround(finalScene, 1.55, bakeStatic);
        } else if (spec.category === 'cow') {
          finalScene = normalizeScaleAndGround(finalScene, 1.5, false);
        } else if (spec.category === 'npc') {
          finalScene = normalizeScaleAndGround(finalScene, 1.95, false);
        } else if (spec.category === 'tree') {
          const h = spec.key === 'tree_ancient' ? 9.2 : spec.key === 'tree_emerald' ? 8.6 : 7.8;
          finalScene = normalizeScaleAndGround(finalScene, h, bakeStatic);
        } else if (spec.category === 'grass') {
          finalScene = normalizeScaleAndGround(finalScene, 0.72, bakeStatic);
        } else if (spec.category === 'hero') {
          finalScene = normalizeScaleAndGround(finalScene, 1.78, false);
        }

        this.cache.set(spec.key, {
          scene: finalScene,
          animations: spec.keepAnimation ? gltf.animations : [],
          isFallback: false,
        });

        pushLog(`Ready: ${spec.label}`);
      } catch (err) {
        hasError = true;
        const msg = err instanceof Error ? err.message : 'Network error';
        pushLog(`Fallback used for ${spec.label} (${msg})`);
        this.cache.set(spec.key, buildProceduralFallback(spec.key));
      }

      emit(i + 1, 0, spec.label);
      await yieldToMain();
    }

    pushLog('Ancient Village prepared. Entering MindVerse...');
    emit(total, 0, 'Complete');
    return this.cache;
  }
}
