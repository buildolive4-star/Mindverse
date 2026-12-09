import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

export function detectSoftwareGl(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

export function createStudioEnvironment(renderer: THREE.WebGLRenderer, scene: THREE.Scene): THREE.Texture {
  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;
  pmremGenerator.dispose();
  return envTex;
}

/**
 * Deterministic terrain height function for the massive 280m x 280m Ancient Village
 * (±135m walled kingdom) plus surrounding scenic foothills out to ±190m.
 */
export function groundHeightAt(x: number, z: number): number {
  // Sacred Water Pond (Kund) basin beside Ancient Temple (-13, -44)
  const distPond = Math.hypot(x + 13, z + 44);
  if (distPond < 7.2) {
    const t = 1 - distPond / 7.2;
    return -0.7 * t * t;
  }

  // Second Scenic Pond: East Sanctuary Mirror Pond (28, -82)
  const distEastPond = Math.hypot(x - 28, z + 82);
  if (distEastPond < 7.9) {
    const t = 1 - distEastPond / 7.9;
    return -0.72 * t * t;
  }

  // Keep main avenues, outer ring boulevard, squares, and district compounds crisp & flat
  const onNSRoad = Math.abs(x) < 5.2 && z > -130 && z < 124;
  const onEWRoad = Math.abs(z) < 5.0 && Math.abs(x) < 122;
  const onRingX = Math.abs(Math.abs(x) - 78) < 4.4 && Math.abs(z) < 84;
  const onRingZ = Math.abs(Math.abs(z) - 78) < 4.4 && Math.abs(x) < 84;
  const inSquare = Math.hypot(x, z) < 13.5;
  const inAshram = Math.hypot(x + 28, z + 14) < 12;
  const inMarket = Math.hypot(x - 30, z - 8) < 12;
  const inKnowledge = Math.hypot(x - 24, z + 24) < 10.5;
  const inTemple = Math.hypot(x, z + 44) < 12.5;
  const inSouthPlaza = Math.hypot(x, z - 78) < 12.5;
  const inWestPavilion = Math.hypot(x + 86, z) < 11.5;
  const inEastBazaar = Math.hypot(x - 86, z) < 13.5;

  if (
    onNSRoad ||
    onEWRoad ||
    onRingX ||
    onRingZ ||
    inSquare ||
    inAshram ||
    inMarket ||
    inKnowledge ||
    inTemple ||
    inSouthPlaza ||
    inWestPavilion ||
    inEastBazaar
  ) {
    return 0;
  }

  // Smooth, open meadow horizon outside the ±135m village wall (no artificial bumpy hills/mountains)
  const edgeDist = Math.max(Math.abs(x) - 136, Math.abs(z) - 136, 0);
  if (edgeDist > 0) {
    return Math.sin(x * 0.045) * Math.cos(z * 0.045) * 0.16;
  }

  // Gentle meadow micro-undulation inside village lawns (staying flat near roads & walls)
  const wallFade = Math.min(1, Math.min(135 - Math.abs(x), 135 - Math.abs(z)) / 10);
  const meadow =
    Math.sin(x * 0.11) * Math.cos(z * 0.13) * 0.11 + Math.sin(x * 0.055 - z * 0.075) * 0.06;
  return meadow * Math.max(0, wallFade);
}

function createMicroGlassRoughnessTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  for (let i = 0; i < img.data.length; i += 4) {
    // Values mapped into 0.02 - 0.08 linear roughness range (5..21 / 255)
    const n = Math.floor(6 + Math.random() * 15);
    img.data[i] = n;
    img.data[i + 1] = n;
    img.data[i + 2] = n;
    img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  return tex;
}

function createMicroNormalTexture(strength = 1.0): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const nx = (Math.sin(x * 0.37 + y * 0.19) * 0.5 + (Math.random() - 0.5) * 0.5) * strength;
      const ny = (Math.cos(y * 0.41 - x * 0.13) * 0.5 + (Math.random() - 0.5) * 0.5) * strength;
      img.data[idx] = Math.max(0, Math.min(255, Math.floor(128 + nx * 24)));
      img.data[idx + 1] = Math.max(0, Math.min(255, Math.floor(128 + ny * 24)));
      img.data[idx + 2] = 255;
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  return tex;
}

/**
 * Ultra-Realistic Optical Crystal Glass Material:
 * - IOR 1.52 (Schlick F0 ≈ 0.0426)
 * - Metallic 0.0, Roughness 0.02 - 0.08 micro-noise variation
 * - Clearcoat 1.0, Clearcoat Roughness 0.02, Specular 1.0
 * - Subtle normal perturbation + edge chromatic dispersion & dynamic sky/sun reflection highlights
 */
export function createOpticalCrystalGlassMaterial(
  isSoftwareGl: boolean,
  tintHex = 0xe6f6ff
): THREE.MeshPhysicalMaterial {
  const roughnessMap = createMicroGlassRoughnessTexture();
  const normalMap = createMicroNormalTexture(0.28);

  const mat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(tintHex),
    metalness: 0.0,
    roughness: 0.045,
    roughnessMap,
    normalMap,
    normalScale: new THREE.Vector2(0.06, 0.06),
    ior: 1.52,
    reflectivity: 0.92,
    specularIntensity: 1.0,
    specularColor: new THREE.Color(0xffffff),
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    transmission: 0,
    transparent: true,
    opacity: isSoftwareGl ? 0.42 : 0.34,
    envMapIntensity: 2.25,
    depthWrite: false,
    side: THREE.FrontSide,
  });

  // Inject Schlick F0 edge chromatic dispersion & angle-based sun/sky specular shimmer
  mat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <dithering_fragment>',
      `
      vec3 mvViewDir = normalize(vViewPosition);
      float ndotv = clamp(abs(dot(normalize(normal), mvViewDir)), 0.0, 1.0);
      // Schlick Fresnel with IOR 1.52 -> F0 = 0.0426
      float f0 = 0.0426;
      float schlick = f0 + (1.0 - f0) * pow(1.0 - ndotv, 5.0);
      float edgeBand = pow(1.0 - ndotv, 2.8);
      // Chromatic dispersion spectral fringe at grazing edges
      vec3 dispersionTint = vec3(
        0.55 + 0.45 * sin(edgeBand * 7.5 + 0.0),
        0.72 + 0.28 * sin(edgeBand * 7.5 + 2.1),
        0.92 + 0.08 * sin(edgeBand * 7.5 + 4.2)
      );
      vec3 skyBounce = mix(vec3(0.45, 0.72, 1.0), vec3(1.0, 0.92, 0.76), clamp(normal.y * 0.5 + 0.5, 0.0, 1.0));
      gl_FragColor.rgb += dispersionTint * edgeBand * 0.26 + skyBounce * schlick * 0.42;
      gl_FragColor.a = clamp(gl_FragColor.a + schlick * 0.48 + edgeBand * 0.22, 0.22, 0.92);
      #include <dithering_fragment>
      `
    );
  };
  mat.customProgramCacheKey = () => (isSoftwareGl ? 'crystal-glass-sw-v2' : 'crystal-glass-hw-v2');

  return mat;
}

function createMeadowDetailTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Rich sunlit meadow base (balanced mid-tone so biome shader blends cleanly without muddy or neon spots)
  ctx.fillStyle = '#5c8a3c';
  ctx.fillRect(0, 0, size, size);

  // Layered organic soil, moss, and clover patches
  for (let i = 0; i < 620; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = 6 + Math.random() * 20;
    ctx.fillStyle =
      i % 4 === 0
        ? 'rgba(66, 108, 42, 0.28)'
        : i % 4 === 1
          ? 'rgba(110, 148, 66, 0.24)'
          : i % 4 === 2
            ? 'rgba(104, 86, 52, 0.16)'
            : 'rgba(78, 124, 48, 0.22)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Crisp micro grass blades & dappled sunlit tips
  for (let i = 0; i < 6400; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const len = 2.6 + Math.random() * 5.8;
    const dx = (Math.random() - 0.5) * 2.5;
    ctx.strokeStyle =
      i % 4 === 0
        ? 'rgba(148, 184, 88, 0.45)'
        : i % 4 === 1
          ? 'rgba(42, 76, 28, 0.52)'
          : i % 4 === 2
            ? 'rgba(84, 132, 50, 0.42)'
            : 'rgba(122, 158, 72, 0.36)';
    ctx.lineWidth = 1.05;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + dx, y - len);
    ctx.stroke();
  }

  // Subtle wildflower meadow flecks
  for (let i = 0; i < 65; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(244, 234, 198, 0.48)' : 'rgba(234, 192, 86, 0.42)';
    ctx.beginPath();
    ctx.arc(x, y, 1.2 + Math.random() * 0.9, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(72, 72);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Multi-biome procedural terrain ("Jameen") material extending MeshStandardMaterial
 * via tiled high-detail grass/earth texture + macro biome blending (meadow, sunlit clearings,
 * warm earthen trails, and stone pond bank).
 */
export function createTerrainMaterial(maxAnisotropy: number): THREE.MeshStandardMaterial {
  const detailMap = createMeadowDetailTexture(maxAnisotropy);
  const normalMap = createMicroNormalTexture(0.75);
  normalMap.repeat.set(76, 76);
  normalMap.anisotropy = maxAnisotropy;

  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: detailMap,
    roughness: 0.92,
    metalness: 0.0,
    envMapIntensity: 0.24,
    normalMap,
    normalScale: new THREE.Vector2(0.54, 0.54),
  });

  mat.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying vec3 vTerrainWorldPos;\nvarying vec3 vTerrainWorldNormal;\n' +
      shader.vertexShader.replace(
        '#include <worldpos_vertex>',
        `
        #include <worldpos_vertex>
        vTerrainWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
        vTerrainWorldNormal = normalize(mat3(modelMatrix) * objectNormal);
        `
      );

    shader.fragmentShader =
      `
      varying vec3 vTerrainWorldPos;
      varying vec3 vTerrainWorldNormal;
      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }
      float vnoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
          mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }
      ` +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
        #include <color_fragment>
        vec2 wp = vTerrainWorldPos.xz;
        float n1 = vnoise(wp * 0.048);
        float n2 = vnoise(wp * 0.22);
        float n3 = vnoise(wp * 1.15);
        float nDetail = vnoise(wp * 3.1);

        // Natural daylight meadow palette (rich lush green, warm sunlit clearing, packed earth trails)
        vec3 deepMeadow = vec3(0.58, 0.72, 0.44);
        vec3 sunlitGrass = vec3(0.86, 0.94, 0.66);
        vec3 goldenClover = vec3(0.92, 0.90, 0.62);
        vec3 warmSoil = vec3(0.82, 0.66, 0.46);
        vec3 stoneRim = vec3(0.76, 0.70, 0.60);

        vec3 biomeTint = mix(deepMeadow, sunlitGrass, smoothstep(0.24, 0.78, n1 * 0.64 + n2 * 0.36));
        biomeTint = mix(biomeTint, goldenClover, smoothstep(0.70, 0.92, n1 * n2 * 1.4) * 0.28);
        biomeTint *= (0.90 + n3 * 0.14 + nDetail * 0.05);

        // Subtle warm earthen shoulder along grand cobblestone avenues for natural blending
        float roadEdgeNS = (1.0 - smoothstep(3.4, 5.4, abs(wp.x))) * step(-126.0, wp.y) * step(wp.y, 120.0);
        float roadEdgeEW = (1.0 - smoothstep(3.1, 5.1, abs(wp.y))) * step(-118.0, wp.x) * step(wp.x, 118.0);
        float ringEdgeX = (1.0 - smoothstep(2.4, 4.2, abs(abs(wp.x) - 78.0))) * step(-82.0, wp.y) * step(wp.y, 82.0);
        float ringEdgeZ = (1.0 - smoothstep(2.4, 4.2, abs(abs(wp.y) - 78.0))) * step(-82.0, wp.x) * step(wp.x, 82.0);
        float roadBlend = clamp(max(max(roadEdgeNS, roadEdgeEW), max(ringEdgeX, ringEdgeZ)) * 0.34, 0.0, 0.34);

        // Soil trail masks around compound landmarks and pond banks
        float ashramDist = length(wp - vec2(-28.0, -14.0));
        float knowledgeDist = length(wp - vec2(24.0, -24.0));
        float marketDist = length(wp - vec2(30.0, 8.0));
        float pondDist = length(wp - vec2(-13.0, -44.0));
        float eastPondDist = length(wp - vec2(28.0, -82.0));

        float trailMask = clamp(
          (1.0 - smoothstep(4.5, 11.5, ashramDist)) * 0.48 +
          (1.0 - smoothstep(4.5, 10.5, knowledgeDist)) * 0.42 +
          (1.0 - smoothstep(3.8, 9.5, marketDist)) * 0.44 +
          roadBlend,
          0.0,
          0.62
        );

        vec3 col = mix(biomeTint, warmSoil * (0.88 + n3 * 0.16), trailMask);

        // Wet stone / sandy banks around Sacred Kund & East Mirror Pond
        float bankMask = clamp(
          (1.0 - smoothstep(5.2, 9.2, pondDist)) + (1.0 - smoothstep(5.8, 9.8, eastPondDist)),
          0.0,
          1.0
        );
        col = mix(col, stoneRim * (0.86 + n3 * 0.14), bankMask);

        diffuseColor.rgb *= col;
        `
      );
  };
  mat.customProgramCacheKey = () => 'mindverse-terrain-biome-v7';
  return mat;
}

export function createCobblestoneTexture(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;

  // Deep earthy mortar crevices
  ctx.fillStyle = '#3b2c1d';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#181818';
  bCtx.fillRect(0, 0, size, size);

  const rows = 8;
  const cols = 6;
  const cellW = size / cols;
  const cellH = size / rows;

  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (cellW * 0.5);
    for (let c = -1; c <= cols; c++) {
      const jitterX = (Math.random() - 0.5) * 2.4;
      const jitterY = (Math.random() - 0.5) * 2.0;
      const x = c * cellW + offset + 3.5 + jitterX;
      const y = r * cellH + 3.5 + jitterY;
      const w = cellW - 7;
      const h = cellH - 7;

      // Deep rich weathered heritage stone & slate pavers (rich contrast, never blows out pale white)
      const base = 98 + Math.floor(Math.random() * 34);
      const warmShift = Math.floor(Math.random() * 18);
      const rCol = Math.min(168, base + 22 + warmShift);
      const gCol = Math.min(152, base + 9 + Math.floor(warmShift * 0.45));
      const bCol = Math.max(54, base - 20);

      const grad = ctx.createLinearGradient(x, y, x + w, y + h);
      grad.addColorStop(0, `rgb(${Math.min(182, rCol + 12)},${Math.min(166, gCol + 10)},${Math.min(138, bCol + 8)})`);
      grad.addColorStop(1, `rgb(${Math.max(36, rCol - 20)},${Math.max(32, gCol - 18)},${Math.max(26, bCol - 16)})`);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 8);
      ctx.fill();

      // Matching raised height slab in bumpMap
      const bumpVal = 175 + Math.floor(Math.random() * 55);
      bCtx.fillStyle = `rgb(${bumpVal},${bumpVal},${bumpVal})`;
      bCtx.beginPath();
      bCtx.roundRect(x + 1, y + 1, w - 2, h - 2, 7);
      bCtx.fill();

      // Natural stone pores & mineral grain in both albedo and bump
      for (let s = 0; s < 26; s++) {
        const px = x + 5 + Math.random() * (w - 10);
        const py = y + 4 + Math.random() * (h - 8);
        const pw = 1.5 + Math.random() * 2.8;
        ctx.fillStyle = s % 3 === 0 ? 'rgba(218, 198, 160, 0.16)' : 'rgba(54, 38, 20, 0.22)';
        ctx.fillRect(px, py, pw, pw);
        bCtx.fillStyle = s % 2 === 0 ? 'rgba(90,90,90,0.28)' : 'rgba(240,240,240,0.22)';
        bCtx.fillRect(px, py, pw, pw);
      }

      // Chiseled edge shading
      ctx.strokeStyle = 'rgba(42, 30, 18, 0.35)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }

  // Moss wisps tucked into mortar crevices
  for (let m = 0; m < 45; m++) {
    const mx = Math.random() * size;
    const my = Math.floor(Math.random() * rows) * cellH;
    ctx.fillStyle = 'rgba(58, 92, 34, 0.34)';
    ctx.beginPath();
    ctx.ellipse(mx, my, 4 + Math.random() * 7, 2.0, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.anisotropy = maxAnisotropy;

  return { map, bumpMap };
}

/**
 * Chiseled heritage sandstone block texture + bumpMap for curbs, pedestals, and temple masonry.
 */
export function createCarvedSandstoneTexture(
  maxAnisotropy: number,
  darkVariant = false
): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;

  ctx.fillStyle = darkVariant ? '#35302a' : '#58412b';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#202020';
  bCtx.fillRect(0, 0, size, size);

  const rows = 6;
  const cols = 4;
  const cw = size / cols;
  const ch = size / rows;

  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * (cw * 0.5);
    for (let c = -1; c <= cols; c++) {
      const x = c * cw + off + 3;
      const y = r * ch + 3;
      const w = cw - 6;
      const h = ch - 6;
      const v = darkVariant ? 88 + Math.floor(Math.random() * 26) : 136 + Math.floor(Math.random() * 28);
      const rCol = darkVariant ? v + 6 : v + 32;
      const gCol = darkVariant ? v + 2 : v + 4;
      const bCol = darkVariant ? v - 6 : v - 36;
      ctx.fillStyle = `rgb(${rCol},${gCol},${bCol})`;
      ctx.fillRect(x, y, w, h);

      const bv = 170 + Math.floor(Math.random() * 55);
      bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bCtx.fillRect(x + 1, y + 1, w - 2, h - 2);

      for (let s = 0; s < 35; s++) {
        const px = x + Math.random() * w;
        const py = y + Math.random() * h;
        ctx.fillStyle = s % 2 === 0 ? 'rgba(35,24,14,0.16)' : 'rgba(240,220,185,0.12)';
        ctx.fillRect(px, py, 2.5, 2.5);
        bCtx.fillStyle = s % 2 === 0 ? 'rgba(85,85,85,0.25)' : 'rgba(235,235,235,0.2)';
        bCtx.fillRect(px, py, 2.5, 2.5);
      }
    }
  }

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2, 2);
  map.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(2, 2);
  bumpMap.anisotropy = maxAnisotropy;

  return { map, bumpMap };
}

/**
 * Radial ancient temple courtyard mosaic texture for Mandapa Square (replaces flat yellow disc!).
 */
export function createMandapaPlazaTexture(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 1024;
  const cx = size / 2;
  const cy = size / 2;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;

  // Base weathered heritage stone courtyard
  ctx.fillStyle = '#473625';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#242424';
  bCtx.fillRect(0, 0, size, size);

  // Concentric rings of carved radial sandstone tiles
  const rings = [
    { rIn: 48, rOut: 120, segs: 16, pal: ['#9a7750', '#ab855b', '#8d6b46'] },
    { rIn: 126, rOut: 225, segs: 24, pal: ['#b28c62', '#a07b52', '#c19a6e'] },
    { rIn: 232, rOut: 335, segs: 32, pal: ['#8f7354', '#a4835e', '#7e6549'] },
    { rIn: 342, rOut: 382, segs: 40, pal: ['#c5963e', '#b68532', '#d2a44c'] }, // Inlaid ornamental brass-sandstone ring
    { rIn: 388, rOut: 500, segs: 44, pal: ['#a5825b', '#93714d', '#b48f66'] },
  ];

  for (const ring of rings) {
    const step = (Math.PI * 2) / ring.segs;
    for (let i = 0; i < ring.segs; i++) {
      const a0 = i * step + 0.008;
      const a1 = (i + 1) * step - 0.008;
      const col = ring.pal[(i * 7 + ring.segs) % ring.pal.length];

      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(cx, cy, ring.rOut, a0, a1);
      ctx.arc(cx, cy, ring.rIn, a1, a0, true);
      ctx.closePath();
      ctx.fill();

      const bv = 175 + ((i * 23) % 45);
      bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bCtx.beginPath();
      bCtx.arc(cx, cy, ring.rOut - 1, a0, a1);
      bCtx.arc(cx, cy, ring.rIn + 1, a1, a0, true);
      bCtx.closePath();
      bCtx.fill();
    }
  }

  // Subtle carved lotus petal lines in inner courtyard
  ctx.strokeStyle = 'rgba(218, 178, 92, 0.45)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * 124, cy + Math.sin(a) * 124);
    ctx.lineTo(cx + Math.cos(a) * 224, cy + Math.sin(a) * 224);
    ctx.stroke();
  }

  // Stone grain & natural weathering speckle across entire plaza
  for (let s = 0; s < 5500; s++) {
    const px = Math.random() * size;
    const py = Math.random() * size;
    ctx.fillStyle = s % 3 === 0 ? 'rgba(245, 226, 188, 0.1)' : 'rgba(42, 30, 18, 0.16)';
    ctx.fillRect(px, py, 2.2, 2.2);
    bCtx.fillStyle = s % 2 === 0 ? 'rgba(90,90,90,0.22)' : 'rgba(235,235,235,0.18)';
    bCtx.fillRect(px, py, 2.2, 2.2);
  }

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.anisotropy = maxAnisotropy;

  return { map, bumpMap };
}

export function createSacredWaterMaterial(isSoftwareGl: boolean): {
  material: THREE.MeshPhysicalMaterial;
  uniforms: { uTime: { value: number } };
} {
  const uniforms = { uTime: { value: 0 } };
  const mat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(0x1f6e8c),
    roughness: 0.08,
    metalness: 0.05,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    ior: 1.333,
    transparent: true,
    opacity: isSoftwareGl ? 0.78 : 0.86,
    envMapIntensity: 1.65,
  });

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.vertexShader =
      'uniform float uTime;\nvarying vec3 vWaterPos;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
        #include <begin_vertex>
        float rDist = length(position.xz);
        float ripple = sin(rDist * 4.5 - uTime * 2.6) * 0.025 + cos(position.x * 2.4 + uTime * 1.9) * 0.015;
        transformed.y += ripple;
        vWaterPos = transformed;
        `
      );

    shader.fragmentShader =
      'uniform float uTime;\nvarying vec3 vWaterPos;\n' +
      shader.fragmentShader.replace(
        '#include <dithering_fragment>',
        `
        vec3 viewD = normalize(vViewPosition);
        float fresnel = pow(1.0 - clamp(abs(dot(normalize(normal), viewD)), 0.0, 1.0), 3.0);
        float rEdge = clamp(length(vWaterPos.xz) / 6.5, 0.0, 1.0);
        vec3 deepWater = vec3(0.06, 0.30, 0.42);
        vec3 shallowTurq = vec3(0.18, 0.56, 0.62);
        gl_FragColor.rgb = mix(deepWater, shallowTurq, smoothstep(0.35, 0.96, rEdge)) * 0.55 + gl_FragColor.rgb * 0.45;
        float c1 = sin(vWaterPos.x * 4.6 + uTime * 2.0) * cos(vWaterPos.z * 4.6 - uTime * 1.6);
        float c2 = sin((vWaterPos.x - vWaterPos.z) * 3.4 - uTime * 1.4);
        float caustic = pow(max(0.0, (c1 + c2) * 0.5), 2.2);
        float shoreFoam = smoothstep(0.86, 0.99, rEdge) * (0.45 + 0.55 * sin(uTime * 2.4 + vWaterPos.x * 3.0));
        vec3 skyTint = vec3(0.62, 0.86, 1.0);
        gl_FragColor.rgb = mix(gl_FragColor.rgb, skyTint, fresnel * 0.58);
        gl_FragColor.rgb += vec3(0.16, 0.26, 0.28) * caustic + vec3(0.85, 0.92, 0.95) * shoreFoam * 0.25;
        #include <dithering_fragment>
        `
      );
  };
  mat.customProgramCacheKey = () => 'sacred-kund-water-v2';

  return { material: mat, uniforms };
}

/**
 * Rich carved heritage teakwood grain texture for Torana beams, wishing well, fences & market stalls.
 */
export function createTimberTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#5a341b';
  ctx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y += 2) {
    const wave = Math.sin(y * 0.09) * 14;
    const tone = 70 + Math.floor(Math.sin(y * 0.27) * 16 + Math.random() * 14);
    ctx.fillStyle = `rgb(${tone + 26},${Math.floor(tone * 0.68)},${Math.floor(tone * 0.36)})`;
    ctx.fillRect(0, y, size, 2);
    if (y % 18 === 0) {
      ctx.fillStyle = 'rgba(26, 14, 6, 0.38)';
      ctx.fillRect(0, y + (wave > 0 ? 1 : 0), size, 1.5);
    }
  }
  for (let i = 0; i < 600; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(32, 16, 6, 0.2)' : 'rgba(165, 112, 66, 0.14)';
    ctx.fillRect(Math.random() * size, Math.random() * size, 14 + Math.random() * 24, 1.2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Striped handwoven village canopy cloth texture (zero flat plastic awnings!).
 */
export function createWovenClothTexture(
  primaryHex: string,
  stripeHex: string,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = primaryHex;
  ctx.fillRect(0, 0, size, size);

  // Broad handloom stripes + fine gold trim lines
  const stripeW = 32;
  for (let x = 0; x < size; x += stripeW * 2) {
    ctx.fillStyle = stripeHex;
    ctx.fillRect(x, 0, stripeW, size);
    ctx.fillStyle = 'rgba(246, 206, 112, 0.55)';
    ctx.fillRect(x - 2, 0, 2, size);
    ctx.fillRect(x + stripeW, 0, 2, size);
  }

  // Subtle woven linen thread texture
  ctx.fillStyle = 'rgba(20, 12, 6, 0.08)';
  for (let y = 0; y < size; y += 4) ctx.fillRect(0, y, size, 1);
  for (let x = 0; x < size; x += 4) ctx.fillRect(x, 0, 1, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.anisotropy = maxAnisotropy;
  return tex;
}
