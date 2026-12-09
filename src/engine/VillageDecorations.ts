import * as THREE from 'three';
import type { GraphicsQuality } from '../types/game';
import { createTimberTexture, createWovenClothTexture, groundHeightAt } from './Materials';
import type { BoxCollider, CircleCollider, WorldColliders } from './WorldBuilder';

export interface VillageDecorParams {
  scene: THREE.Scene;
  quality: GraphicsQuality;
  isSoftwareGl: boolean;
  maxAnisotropy: number;
  sandstoneMat: THREE.MeshStandardMaterial;
  darkStoneMat: THREE.MeshStandardMaterial;
  goldTrimMat: THREE.MeshStandardMaterial;
  bronzeMat: THREE.MeshStandardMaterial;
  crystalGlassMat: THREE.MeshPhysicalMaterial;
  flameMat: THREE.MeshStandardMaterial;
  colliders: WorldColliders;
  lanternCoords: [number, number][];
}

export interface VillageAtmosphereRefs {
  update: (elapsed: number, dt: number) => void;
  dispose: () => void;
}

interface BirdActor {
  root: THREE.Group;
  wingL: THREE.Mesh;
  wingR: THREE.Mesh;
  cx: number;
  cz: number;
  radius: number;
  altitude: number;
  speed: number;
  phase: number;
  flapSpeed: number;
}

interface ButterflyActor {
  root: THREE.Group;
  wingL: THREE.Mesh;
  wingR: THREE.Mesh;
  homeX: number;
  homeZ: number;
  baseY: number;
  orbitR: number;
  speed: number;
  phase: number;
}

interface KoiActor {
  root: THREE.Group;
  tail: THREE.Mesh;
  radiusX: number;
  radiusZ: number;
  speed: number;
  phase: number;
  depthY: number;
}

/**
 * Builds Unity/Godot-tier environmental storytelling, monumental architecture,
 * distant Himalayan mountain skyline, volumetric god-rays, fluttering silk Torana banners,
 * heritage wishing well, ornate apothecary wares, Ashram sanctuary props, and living wildlife.
 */
export function buildVillageDecorations(params: VillageDecorParams): VillageAtmosphereRefs {
  const {
    scene,
    quality,
    isSoftwareGl,
    maxAnisotropy,
    sandstoneMat,
    darkStoneMat,
    goldTrimMat,
    bronzeMat,
    crystalGlassMat,
    flameMat,
    colliders,
    lanternCoords,
  } = params;

  const disposables: { dispose: () => void }[] = [];
  const circleColliders: CircleCollider[] = colliders.circles;
  const boxColliders: BoxCollider[] = colliders.boxes;
  const isMobile = typeof window !== 'undefined' && (window.innerWidth < 900 || 'ontouchstart' in window);
  const allowShadows = !isSoftwareGl && (isMobile ? quality === 'high' : quality !== 'low');

  // Shared Procedural Materials
  const timberTex = createTimberTexture(maxAnisotropy);
  const timberMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: timberTex,
    roughness: 0.84,
    metalness: 0.04,
  });
  const saffronClothTex = createWovenClothTexture('#d97706', '#fef3c7', maxAnisotropy);
  const crimsonClothTex = createWovenClothTexture('#b91c1c', '#fde68a', maxAnisotropy);
  const terracottaMat = new THREE.MeshStandardMaterial({ color: 0xb8532f, roughness: 0.78, metalness: 0.04 });
  const clayMat = new THREE.MeshStandardMaterial({ color: 0x9c5634, roughness: 0.82, metalness: 0.02 });
  const ropeMat = new THREE.MeshStandardMaterial({ color: 0xc2a26b, roughness: 0.92, metalness: 0.0 });
  const amberBottleMat = new THREE.MeshPhysicalMaterial({
    color: 0xd97706,
    roughness: 0.14,
    metalness: 0.05,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    transparent: true,
    opacity: 0.86,
  });
  const lushFoliageMat = new THREE.MeshStandardMaterial({ color: 0x2f6f2c, roughness: 0.84, metalness: 0.0 });

  const saffronCanopyMat = new THREE.MeshStandardMaterial({
    map: saffronClothTex,
    roughness: 0.82,
    side: THREE.DoubleSide,
  });
  const crimsonCanopyMat = new THREE.MeshStandardMaterial({
    map: crimsonClothTex,
    roughness: 0.82,
    side: THREE.DoubleSide,
  });

  disposables.push(
    timberTex,
    timberMat,
    saffronClothTex,
    crimsonClothTex,
    terracottaMat,
    clayMat,
    ropeMat,
    amberBottleMat,
    lushFoliageMat,
    saffronCanopyMat,
    crimsonCanopyMat
  );

  // Clean open horizon outside the village (outer cone mountains & procedural pine trees removed per user feedback)

  // =========================================================================
  // 2. GRAND MANDAPA SQUARE PAVILION PILLARS, BENCHES, LOTUS URNS & RELIC RINGS
  // =========================================================================
  // Rotating Celestial Brass Armillary Rings hovering around Central Relic (0, 2.45, 0)
  const relicRingOuter = new THREE.Mesh(new THREE.TorusGeometry(0.86, 0.024, 8, 32), goldTrimMat);
  relicRingOuter.position.set(0, 2.45, 0);
  const relicRingInner = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.02, 8, 28), bronzeMat);
  relicRingInner.position.set(0, 2.45, 0);
  scene.add(relicRingOuter, relicRingInner);
  disposables.push(relicRingOuter.geometry, relicRingInner.geometry);

  // 4 Carved Sandstone Corner Lamp Pillars on Mandapa Square Diagonals
  const mPillarBaseGeo = new THREE.BoxGeometry(0.92, 0.42, 0.92);
  const mPillarShaftGeo = new THREE.CylinderGeometry(0.24, 0.3, 3.1, 10);
  const mPillarCapGeo = new THREE.CylinderGeometry(0.46, 0.26, 0.36, 10);
  const mBowlGeo = new THREE.CylinderGeometry(0.36, 0.2, 0.26, 10);
  const mFlameGeo = new THREE.ConeGeometry(0.13, 0.3, 7);
  disposables.push(mPillarBaseGeo, mPillarShaftGeo, mPillarCapGeo, mBowlGeo, mFlameGeo);

  const mandapaCorners: [number, number][] = [
    [-7.9, -7.9],
    [7.9, -7.9],
    [-7.9, 7.9],
    [7.9, 7.9],
  ];
  mandapaCorners.forEach(([px, pz]) => {
    const pg = new THREE.Group();
    const base = new THREE.Mesh(mPillarBaseGeo, darkStoneMat);
    base.position.y = 0.21;
    const shaft = new THREE.Mesh(mPillarShaftGeo, sandstoneMat);
    shaft.position.y = 1.95;
    shaft.castShadow = allowShadows;
    const cap = new THREE.Mesh(mPillarCapGeo, goldTrimMat);
    cap.position.y = 3.65;
    const bowl = new THREE.Mesh(mBowlGeo, bronzeMat);
    bowl.position.y = 3.92;
    const flame = new THREE.Mesh(mFlameGeo, flameMat);
    flame.position.y = 4.18;
    pg.add(base, shaft, cap, bowl, flame);
    pg.position.set(px, 0.18, pz);
    scene.add(pg);
    circleColliders.push({ x: px, z: pz, radius: 0.62 });
  });

  // 4 Carved Heritage Stone Benches on Mandapa Square facing the central Crystal Relic
  const benchSeatGeo = new THREE.BoxGeometry(2.1, 0.18, 0.62);
  const benchLegGeo = new THREE.BoxGeometry(0.24, 0.48, 0.56);
  disposables.push(benchSeatGeo, benchLegGeo);
  [
    { x: -5.4, z: 5.4, rot: Math.PI * 0.25 },
    { x: 5.4, z: 5.4, rot: -Math.PI * 0.25 },
    { x: -5.4, z: -5.4, rot: Math.PI * 0.75 },
    { x: 5.4, z: -5.4, rot: -Math.PI * 0.75 },
  ].forEach((b) => {
    const bg = new THREE.Group();
    const seat = new THREE.Mesh(benchSeatGeo, sandstoneMat);
    seat.position.y = 0.54;
    const legL = new THREE.Mesh(benchLegGeo, darkStoneMat);
    legL.position.set(-0.78, 0.24, 0);
    const legR = new THREE.Mesh(benchLegGeo, darkStoneMat);
    legR.position.set(0.78, 0.24, 0);
    bg.add(seat, legL, legR);
    bg.position.set(b.x, 0.18, b.z);
    bg.rotation.y = b.rot;
    scene.add(bg);
    boxColliders.push({ x: b.x, z: b.z, halfW: 1.15, halfD: 0.42, rotY: b.rot });
  });

  // 4 Ornate Marigold Stone Urn Planters flanking Mandapa Avenue entrances
  const urnGeo = new THREE.CylinderGeometry(0.46, 0.3, 0.72, 10);
  const urnRimGeo = new THREE.TorusGeometry(0.45, 0.06, 6, 14);
  const urnBushGeo = new THREE.DodecahedronGeometry(0.48, 1);
  const marigoldMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0x78350f,
    emissiveIntensity: 0.15,
    roughness: 0.68,
  });
  disposables.push(urnGeo, urnRimGeo, urnBushGeo, marigoldMat);
  [
    [-4.8, 10.2],
    [4.8, 10.2],
    [-4.8, -10.2],
    [4.8, -10.2],
  ].forEach(([ux, uz]) => {
    const ug = new THREE.Group();
    const body = new THREE.Mesh(urnGeo, terracottaMat);
    body.position.y = 0.36;
    const rim = new THREE.Mesh(urnRimGeo, goldTrimMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.72;
    const leaves = new THREE.Mesh(urnBushGeo, lushFoliageMat);
    leaves.position.y = 0.92;
    leaves.scale.set(1.05, 0.75, 1.05);
    const bloom1 = new THREE.Mesh(new THREE.SphereGeometry(0.14, 7, 6), marigoldMat);
    bloom1.position.set(0.18, 1.15, 0.12);
    const bloom2 = bloom1.clone();
    bloom2.position.set(-0.2, 1.12, -0.08);
    const bloom3 = bloom1.clone();
    bloom3.position.set(0.02, 1.24, -0.14);
    disposables.push(bloom1.geometry);
    ug.add(body, rim, leaves, bloom1, bloom2, bloom3);
    ug.position.set(ux, 0.04, uz);
    scene.add(ug);
    circleColliders.push({ x: ux, z: uz, radius: 0.56 });
  });

  // =========================================================================
  // 3. CEREMONIAL AVENUE TORANA ARCHES + GPU WIND-RIPPLED SILK BANNERS
  // =========================================================================
  const bannerUniforms = { uTime: { value: 0 } };
  const makeBannerMat = (hex: number) => {
    const m = new THREE.MeshStandardMaterial({
      color: hex,
      roughness: 0.72,
      metalness: 0.08,
      side: THREE.DoubleSide,
    });
    m.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = bannerUniforms.uTime;
      shader.vertexShader =
        'uniform float uTime;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `
          #include <begin_vertex>
          float hang = clamp(0.5 - position.y, 0.0, 1.0);
          transformed.z += sin(uTime * 3.1 + position.y * 4.2 + position.x * 2.0) * 0.14 * hang;
          transformed.x += cos(uTime * 2.3 + position.y * 3.0) * 0.05 * hang;
          `
        );
    };
    m.customProgramCacheKey = () => `mindverse-banner-${hex}`;
    disposables.push(m);
    return m;
  };
  const saffronBannerMat = makeBannerMat(0xea580c);
  const royalBannerMat = makeBannerMat(0x1d4ed8);
  const goldBannerMat = makeBannerMat(0xd97706);

  const toranaColGeo = new THREE.CylinderGeometry(0.26, 0.34, 5.2, 10);
  const toranaBaseGeo = new THREE.BoxGeometry(0.95, 0.55, 0.95);
  const toranaBeam1Geo = new THREE.BoxGeometry(10.6, 0.42, 0.62);
  const toranaBeam2Geo = new THREE.BoxGeometry(11.4, 0.32, 0.52);
  const bannerClothGeo = new THREE.PlaneGeometry(0.58, 1.85, 4, 10);
  const pennantGeo = new THREE.ConeGeometry(0.18, 0.44, 4);
  pennantGeo.rotateX(Math.PI);
  disposables.push(toranaColGeo, toranaBaseGeo, toranaBeam1Geo, toranaBeam2Geo, bannerClothGeo, pennantGeo);

  const toranaPlacements: { x: number; z: number; rotY: number }[] = [
    { x: 0, z: 98, rotY: 0 },
    { x: 0, z: 34, rotY: 0 },
    { x: 0, z: 15.5, rotY: 0 },
    { x: 0, z: -24, rotY: 0 },
    { x: 0, z: -86, rotY: 0 },
    { x: -48, z: 0, rotY: Math.PI / 2 },
    { x: 48, z: 0, rotY: Math.PI / 2 },
  ];
  const penMarigoldMats: THREE.Matrix4[] = [];
  const penRoyalMats: THREE.Matrix4[] = [];
  const penGoldMats: THREE.Matrix4[] = [];
  const penDummy = new THREE.Object3D();

  toranaPlacements.forEach((tp, idx) => {
    const tg = new THREE.Group();
    const cosR = Math.cos(tp.rotY);
    const sinR = Math.sin(tp.rotY);
    const baseY = groundHeightAt(tp.x, tp.z);
    [-4.55, 4.55].forEach((tx) => {
      const base = new THREE.Mesh(toranaBaseGeo, darkStoneMat);
      base.position.set(tx, 0.27, 0);
      const col = new THREE.Mesh(toranaColGeo, sandstoneMat);
      col.position.set(tx, 2.85, 0);
      col.castShadow = allowShadows;
      const finial = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), goldTrimMat);
      finial.position.set(tx, 5.85, 0);
      disposables.push(finial.geometry);
      tg.add(base, col, finial);
      circleColliders.push({
        x: tp.x + tx * cosR,
        z: tp.z - tx * sinR,
        radius: 0.55,
      });
    });

    const beam1 = new THREE.Mesh(toranaBeam1Geo, timberMat);
    beam1.position.set(0, 5.15, 0);
    const beam2 = new THREE.Mesh(toranaBeam2Geo, goldTrimMat);
    beam2.position.set(0, 5.65, 0);
    const crest = new THREE.Mesh(new THREE.OctahedronGeometry(0.36, 0), goldTrimMat);
    crest.position.set(0, 6.18, 0);
    disposables.push(crest.geometry);
    tg.add(beam1, beam2, crest);

    // Side hanging silk banners fluttering in breeze
    [-3.65, 3.65].forEach((bx) => {
      const bMesh = new THREE.Mesh(
        bannerClothGeo,
        idx % 2 === 0 ? saffronBannerMat : royalBannerMat
      );
      bMesh.position.set(bx, 4.05, 0.34);
      tg.add(bMesh);
    });

    // Collect overhead festive marigold & pennant garland transforms for GPU InstancedMesh batching
    for (let p = -5; p <= 5; p++) {
      const px = p * 0.62;
      const sag = Math.cos((p / 5) * (Math.PI * 0.45)) * 0.38;
      penDummy.position.set(tp.x + px * cosR, baseY + 4.82 - sag, tp.z - px * sinR);
      penDummy.rotation.set(0, tp.rotY, 0);
      penDummy.scale.setScalar(1);
      penDummy.updateMatrix();
      if (p % 2 === 0) penMarigoldMats.push(penDummy.matrix.clone());
      else if (p % 3 === 0) penRoyalMats.push(penDummy.matrix.clone());
      else penGoldMats.push(penDummy.matrix.clone());
    }

    tg.position.set(tp.x, baseY, tp.z);
    tg.rotation.y = tp.rotY;
    scene.add(tg);
  });

  // Batch all 77 Torana pennants into 3 InstancedMeshes (saves 74 draw calls per frame!)
  const addBatchedPennants = (mats: THREE.Matrix4[], mat: THREE.Material) => {
    if (mats.length === 0) return;
    const inst = new THREE.InstancedMesh(pennantGeo, mat, mats.length);
    for (let i = 0; i < mats.length; i++) inst.setMatrixAt(i, mats[i]);
    inst.instanceMatrix.needsUpdate = true;
    inst.computeBoundingSphere();
    scene.add(inst);
    disposables.push(inst);
  };
  addBatchedPennants(penMarigoldMats, marigoldMat);
  addBatchedPennants(penRoyalMats, royalBannerMat);
  addBatchedPennants(penGoldMats, goldBannerMat);

  // =========================================================================
  // 3B. 3 GRAND OUTER-DISTRICT LANDMARKS (SOUTH PLAZA, WEST PAVILION, EAST BAZAAR)
  // =========================================================================
  // (A) South Courtyard Fountain Plaza at (0, 0, 78)
  const southPlazaGroup = new THREE.Group();
  const spDisc1 = new THREE.Mesh(new THREE.CylinderGeometry(10.2, 10.6, 0.16, 32), darkStoneMat);
  spDisc1.position.y = 0.08;
  const spDisc2 = new THREE.Mesh(new THREE.CylinderGeometry(9.4, 9.6, 0.12, 32), sandstoneMat);
  spDisc2.position.y = 0.18;
  const ftnOuterRim = new THREE.Mesh(new THREE.TorusGeometry(3.2, 0.34, 8, 24), sandstoneMat);
  ftnOuterRim.rotation.x = Math.PI / 2;
  ftnOuterRim.position.y = 0.56;
  const ftnWater = new THREE.Mesh(
    new THREE.CircleGeometry(3.05, 24),
    new THREE.MeshStandardMaterial({ color: 0x1e88a8, roughness: 0.12, metalness: 0.2 })
  );
  ftnWater.rotation.x = -Math.PI / 2;
  ftnWater.position.y = 0.62;
  const ftnPedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.88, 1.85, 12), sandstoneMat);
  ftnPedestal.position.y = 1.15;
  const ftnMidBowl = new THREE.Mesh(new THREE.CylinderGeometry(1.42, 0.52, 0.42, 14), goldTrimMat);
  ftnMidBowl.position.y = 2.02;
  const ftnTopShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.36, 1.15, 10), sandstoneMat);
  ftnTopShaft.position.y = 2.7;
  const ftnFinial = new THREE.Mesh(new THREE.OctahedronGeometry(0.36, 0), goldTrimMat);
  ftnFinial.position.y = 3.52;
  southPlazaGroup.add(spDisc1, spDisc2, ftnOuterRim, ftnWater, ftnPedestal, ftnMidBowl, ftnTopShaft, ftnFinial);
  southPlazaGroup.position.set(0, groundHeightAt(0, 78), 78);
  scene.add(southPlazaGroup);
  circleColliders.push({ x: 0, z: 78, radius: 3.45 });
  disposables.push(
    spDisc1.geometry,
    spDisc2.geometry,
    ftnOuterRim.geometry,
    ftnWater.geometry,
    ftnWater.material as THREE.Material,
    ftnPedestal.geometry,
    ftnMidBowl.geometry,
    ftnTopShaft.geometry,
    ftnFinial.geometry
  );

  // (B) West Sakura Lotus Pavilion at (-86, 0, 0)
  const pavGroup = new THREE.Group();
  const pavBase = new THREE.Mesh(new THREE.CylinderGeometry(6.8, 7.4, 0.55, 8), darkStoneMat);
  pavBase.position.y = 0.27;
  const pavFloor = new THREE.Mesh(new THREE.CylinderGeometry(6.3, 6.5, 0.18, 8), sandstoneMat);
  pavFloor.position.y = 0.62;
  const pavColGeo = new THREE.CylinderGeometry(0.24, 0.3, 4.3, 10);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const col = new THREE.Mesh(pavColGeo, sandstoneMat);
    col.position.set(Math.cos(a) * 5.2, 2.85, Math.sin(a) * 5.2);
    pavGroup.add(col);
    circleColliders.push({ x: -86 + Math.cos(a) * 5.2, z: Math.sin(a) * 5.2, radius: 0.45 });
  }
  const pavRoof1 = new THREE.Mesh(new THREE.ConeGeometry(7.9, 2.3, 8), terracottaMat);
  pavRoof1.position.y = 6.0;
  const pavRoof2 = new THREE.Mesh(new THREE.ConeGeometry(5.1, 2.1, 8), terracottaMat);
  pavRoof2.position.y = 7.75;
  const pavKalasha = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), goldTrimMat);
  pavKalasha.position.y = 9.1;
  const pavLantern = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), flameMat);
  pavLantern.position.y = 4.4;
  pavGroup.add(pavBase, pavFloor, pavRoof1, pavRoof2, pavKalasha, pavLantern);
  pavGroup.position.set(-86, groundHeightAt(-86, 0), 0);
  scene.add(pavGroup);
  disposables.push(
    pavBase.geometry,
    pavFloor.geometry,
    pavColGeo,
    pavRoof1.geometry,
    pavRoof2.geometry,
    pavKalasha.geometry,
    pavLantern.geometry
  );

  // (C) East Artisan Bazaar Twin Pavilions & Golden Hay Bales at (86, 0, ±10)
  const hayMat = new THREE.MeshStandardMaterial({ color: 0xd4a442, roughness: 0.92, metalness: 0.0 });
  const hayGeo = new THREE.CylinderGeometry(0.72, 0.72, 1.3, 10);
  hayGeo.rotateZ(Math.PI / 2);
  disposables.push(hayMat, hayGeo);

  [
    { x: 86, z: -10, mat: saffronCanopyMat },
    { x: 86, z: 10, mat: crimsonCanopyMat },
  ].forEach((bz) => {
    const bg = new THREE.Group();
    const deck = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.24, 3.6), darkStoneMat);
    deck.position.y = 0.12;
    const table = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.82, 1.25), timberMat);
    table.position.set(0, 0.65, 0);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(3.5, 1.35, 4), bz.mat);
    roof.rotation.y = Math.PI / 4;
    roof.scale.set(1.18, 1, 0.85);
    roof.position.y = 3.55;
    [-2.2, 2.2].forEach((px) => {
      [-1.4, 1.4].forEach((pz) => {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, 3.1, 0.18), timberMat);
        post.position.set(px, 1.65, pz);
        bg.add(post);
      });
    });
    bg.add(deck, table, roof);
    bg.position.set(bz.x, groundHeightAt(bz.x, bz.z), bz.z);
    scene.add(bg);
    boxColliders.push({ x: bz.x, z: bz.z, halfW: 2.6, halfD: 1.8, rotY: 0 });
    disposables.push(deck.geometry, table.geometry, roof.geometry);
  });

  [
    [95, 8, 0.3],
    [96.6, 8.4, -0.4],
    [95.8, 7.1, 0.8],
    [99, 15, 0.5],
  ].forEach(([hx, hz, hr]) => {
    const hay = new THREE.Mesh(hayGeo, hayMat);
    hay.position.set(hx, groundHeightAt(hx, hz) + 0.7, hz);
    hay.rotation.y = hr;
    scene.add(hay);
    circleColliders.push({ x: hx, z: hz, radius: 0.95 });
  });

  // =========================================================================
  // 4. GRAND HERITAGE WISHING WELL (15.5, 0, 10.5) & CROSSROADS SIGNPOST
  // =========================================================================
  const wellGroup = new THREE.Group();
  const wellPlinth = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.4, 0.24, 16), darkStoneMat);
  wellPlinth.position.y = 0.12;
  const wellWall = new THREE.Mesh(new THREE.CylinderGeometry(1.42, 1.52, 1.05, 16, 1, true), sandstoneMat);
  wellWall.position.y = 0.72;
  const wellRim = new THREE.Mesh(new THREE.TorusGeometry(1.42, 0.18, 8, 20), darkStoneMat);
  wellRim.rotation.x = Math.PI / 2;
  wellRim.position.y = 1.24;
  const wellWater = new THREE.Mesh(
    new THREE.CircleGeometry(1.28, 16),
    new THREE.MeshStandardMaterial({ color: 0x165e7a, roughness: 0.12, metalness: 0.25 })
  );
  wellWater.rotation.x = -Math.PI / 2;
  wellWater.position.y = 0.78;

  [-1.35, 1.35].forEach((wx) => {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.7, 0.18), timberMat);
    post.position.set(wx, 1.95, 0);
    wellGroup.add(post);
  });
  const wellRoof = new THREE.Mesh(new THREE.ConeGeometry(2.35, 1.45, 4), terracottaMat);
  wellRoof.rotation.y = Math.PI / 4;
  wellRoof.position.y = 3.82;
  const wellFinial = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), goldTrimMat);
  wellFinial.position.y = 4.62;
  const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 2.65, 8), timberMat);
  axle.rotation.z = Math.PI / 2;
  axle.position.y = 2.45;
  const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.1, 6), ropeMat);
  rope.position.y = 1.9;
  const bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.19, 0.34, 10), timberMat);
  bucket.position.y = 1.32;
  const bucketBand = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.02, 6, 12), bronzeMat);
  bucketBand.rotation.x = Math.PI / 2;
  bucketBand.position.y = 1.38;

  wellGroup.add(wellPlinth, wellWall, wellRim, wellWater, wellRoof, wellFinial, axle, rope, bucket, bucketBand);
  wellGroup.position.set(15.5, groundHeightAt(15.5, 10.5), 10.5);
  scene.add(wellGroup);
  circleColliders.push({ x: 15.5, z: 10.5, radius: 2.35 });

  // Carved Timber Crossroads Signpost (5.3, 0, 14.5)
  const signGroup = new THREE.Group();
  const signPost = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 2.7, 8), timberMat);
  signPost.position.y = 1.35;
  const signCap = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.22, 6), bronzeMat);
  signCap.position.y = 2.78;
  const plank1 = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.24, 0.08), timberMat);
  plank1.position.set(-0.42, 2.25, 0);
  plank1.rotation.y = 0.25;
  const plank2 = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.24, 0.08), timberMat);
  plank2.position.set(0.38, 1.92, 0.06);
  plank2.rotation.y = -0.3;
  signGroup.add(signPost, signCap, plank1, plank2);
  signGroup.position.set(5.3, groundHeightAt(5.3, 14.5), 14.5);
  scene.add(signGroup);
  circleColliders.push({ x: 5.3, z: 14.5, radius: 0.42 });

  // =========================================================================
  // 5. APOTHECARY MARKET WARES, CANOPY UPGRADES & ASHRAM SANCTUARY PROPS
  // =========================================================================
  const crateGeo = new THREE.BoxGeometry(0.68, 0.62, 0.68);
  const amphoraGeo = new THREE.CylinderGeometry(0.18, 0.24, 0.64, 10);
  const bottleGeo = new THREE.CylinderGeometry(0.065, 0.075, 0.24, 8);
  const basketGeo = new THREE.CylinderGeometry(0.32, 0.24, 0.28, 10);
  disposables.push(crateGeo, amphoraGeo, bottleGeo, basketGeo);

  // Market Stalls striped pitched roofs & rich apothecary inventory
  const stallProps: { x: number; z: number; mat: THREE.MeshStandardMaterial }[] = [
    { x: 29, z: 12, mat: saffronCanopyMat },
    { x: 32, z: 4, mat: crimsonCanopyMat },
  ];
  stallProps.forEach((sp, idx) => {
    const mg = new THREE.Group();
    // Pitched woven striped awning layered cleanly atop existing market stall
    const pitched = new THREE.Mesh(new THREE.ConeGeometry(2.45, 0.92, 4), sp.mat);
    pitched.rotation.y = Math.PI / 4;
    pitched.scale.set(1.06, 1, 0.72);
    pitched.position.y = 2.98;
    mg.add(pitched);

    // Homeopathic Amber Glass Bottles & Clay Herb Jars on the table (y = 0.9)
    for (let b = 0; b < 5; b++) {
      const bot = new THREE.Mesh(bottleGeo, b % 2 === 0 ? amberBottleMat : crystalGlassMat);
      bot.position.set(-0.95 + b * 0.24, 1.02, 0.22 - (b % 2) * 0.26);
      mg.add(bot);
    }
    const basket1 = new THREE.Mesh(basketGeo, ropeMat);
    basket1.position.set(0.55, 1.04, 0.1);
    const spiceHeap = new THREE.Mesh(
      new THREE.SphereGeometry(0.25, 8, 6),
      idx === 0 ? marigoldMat : terracottaMat
    );
    spiceHeap.scale.set(1, 0.55, 1);
    spiceHeap.position.set(0.55, 1.18, 0.1);
    disposables.push(spiceHeap.geometry);
    mg.add(basket1, spiceHeap);

    // Stacked supply crates & terracotta amphorae flanking the stall
    const crate1 = new THREE.Mesh(crateGeo, timberMat);
    crate1.position.set(-1.95, 0.31, 0.25);
    crate1.rotation.y = 0.22;
    const crate2 = new THREE.Mesh(crateGeo, timberMat);
    crate2.position.set(-1.92, 0.92, 0.22);
    crate2.rotation.y = -0.18;
    const amp = new THREE.Mesh(amphoraGeo, clayMat);
    amp.position.set(1.85, 0.32, 0.35);
    mg.add(crate1, crate2, amp);

    mg.position.set(sp.x, 0, sp.z);
    scene.add(mg);
  });

  // Rishi Vedant Ashram: Sacred Tulsi Vrindavan Planter (-21.5, 0, -15.5) + Scroll Desk (-26.8, 0, -10.8)
  const tulsiGroup = new THREE.Group();
  const tBase = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.36, 1.18), darkStoneMat);
  tBase.position.y = 0.18;
  const tBody = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.72, 0.86), sandstoneMat);
  tBody.position.y = 0.72;
  const tCrown = new THREE.Mesh(new THREE.DodecahedronGeometry(0.52, 1), lushFoliageMat);
  tCrown.position.y = 1.38;
  const tDiya = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.18, 6), flameMat);
  tDiya.position.set(0, 0.86, 0.48);
  disposables.push(tBase.geometry, tBody.geometry, tCrown.geometry, tDiya.geometry);
  tulsiGroup.add(tBase, tBody, tCrown, tDiya);
  tulsiGroup.position.set(-21.5, 0, -15.5);
  scene.add(tulsiGroup);
  circleColliders.push({ x: -21.5, z: -15.5, radius: 0.78 });

  const deskGroup = new THREE.Group();
  const matMesh = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.04, 1.1), saffronCanopyMat);
  matMesh.position.y = 0.02;
  const lowTable = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.42, 0.62), timberMat);
  lowTable.position.set(0, 0.22, -0.35);
  const scrollProp = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.06, 0.48, 8),
    new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.55 })
  );
  scrollProp.rotation.z = Math.PI / 2;
  scrollProp.position.set(-0.15, 0.48, -0.32);
  disposables.push(matMesh.geometry, lowTable.geometry, scrollProp.geometry);
  deskGroup.add(matMesh, lowTable, scrollProp);
  deskGroup.position.set(-26.8, 0, -10.8);
  deskGroup.rotation.y = 0.55;
  scene.add(deskGroup);
  circleColliders.push({ x: -26.8, z: -10.8, radius: 0.85 });

  // =========================================================================
  // 6. SACRED KUND GHAT STEPS, CORNER LAMP PILLARS & 7 SWIMMING GOLDEN KOI FISH
  // =========================================================================
  const kundCenter = new THREE.Vector3(-13, 0, -44);
  [0, Math.PI / 2, Math.PI, -Math.PI / 2].forEach((rot) => {
    const ghat = new THREE.Group();
    for (let s = 0; s < 3; s++) {
      const step = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.16, 0.65), sandstoneMat);
      step.position.set(0, 0.06 - s * 0.12, 6.45 - s * 0.52);
      ghat.add(step);
    }
    ghat.position.copy(kundCenter);
    ghat.rotation.y = rot;
    scene.add(ghat);
  });

  // 4 Glowing Corner Temple Lamp Pillars around the Sacred Kund
  [
    [-18.2, -38.8],
    [-7.8, -38.8],
    [-18.2, -49.2],
    [-7.8, -49.2],
  ].forEach(([kx, kz]) => {
    const kPost = new THREE.Group();
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 1.8, 8), darkStoneMat);
    shaft.position.y = 0.9;
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), flameMat);
    lamp.position.y = 1.94;
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.24, 6), bronzeMat);
    cap.position.y = 2.22;
    kPost.add(shaft, lamp, cap);
    kPost.position.set(kx, groundHeightAt(kx, kz), kz);
    scene.add(kPost);
  });

  // 7 Graceful Swimming Golden & Vermilion Koi Fish inside Sacred Kund
  const koiActors: KoiActor[] = [];
  const koiBodyGeo = new THREE.SphereGeometry(0.14, 8, 6);
  koiBodyGeo.scale(0.55, 0.6, 1.85);
  const koiTailGeo = new THREE.ConeGeometry(0.09, 0.22, 4);
  koiTailGeo.rotateX(-Math.PI / 2);
  const koiGoldMat = new THREE.MeshStandardMaterial({
    color: 0xf97316,
    emissive: 0xc2410c,
    emissiveIntensity: 0.35,
    roughness: 0.25,
  });
  const koiWhiteMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xd97706,
    emissiveIntensity: 0.2,
    roughness: 0.28,
  });
  disposables.push(koiBodyGeo, koiTailGeo, koiGoldMat, koiWhiteMat);

  for (let i = 0; i < 7; i++) {
    const root = new THREE.Group();
    const mat = i % 3 === 0 ? koiWhiteMat : koiGoldMat;
    const body = new THREE.Mesh(koiBodyGeo, mat);
    const tail = new THREE.Mesh(koiTailGeo, mat);
    tail.position.z = -0.26;
    root.add(body, tail);
    scene.add(root);
    koiActors.push({
      root,
      tail,
      radiusX: 1.6 + (i % 4) * 0.95,
      radiusZ: 1.5 + ((i + 2) % 4) * 0.9,
      speed: (i % 2 === 0 ? 1 : -1) * (0.28 + (i % 3) * 0.08),
      phase: i * 1.15,
      depthY: -0.24 - (i % 3) * 0.04,
    });
  }

  // =========================================================================
  // 7. WARM LANTERN AURA HALOS (Clean open lawns without blocky bushes or yard fences)
  // =========================================================================

  // Warm Additive Glow Halos on all Street Lanterns (1 draw call via InstancedMesh/Points!)
  const haloCanvas = document.createElement('canvas');
  haloCanvas.width = 64;
  haloCanvas.height = 64;
  const hCtx = haloCanvas.getContext('2d')!;
  const hGrad = hCtx.createRadialGradient(32, 32, 2, 32, 32, 30);
  hGrad.addColorStop(0, 'rgba(255, 232, 150, 0.85)');
  hGrad.addColorStop(0.42, 'rgba(245, 166, 48, 0.34)');
  hGrad.addColorStop(1, 'rgba(245, 166, 48, 0.0)');
  hCtx.fillStyle = hGrad;
  hCtx.fillRect(0, 0, 64, 64);
  const haloTex = new THREE.CanvasTexture(haloCanvas);
  haloTex.colorSpace = THREE.SRGBColorSpace;

  const haloPts = new Float32Array((lanternCoords.length + 1) * 3);
  lanternCoords.forEach(([lx, lz], i) => {
    haloPts[i * 3] = lx;
    haloPts[i * 3 + 1] = groundHeightAt(lx, lz) + 2.52;
    haloPts[i * 3 + 2] = lz;
  });
  // Extra warm fire halo on Rishi Ashram Sacred Dhuni Altar
  haloPts[lanternCoords.length * 3] = -25;
  haloPts[lanternCoords.length * 3 + 1] = 0.82;
  haloPts[lanternCoords.length * 3 + 2] = -14;

  const haloGeo = new THREE.BufferGeometry();
  haloGeo.setAttribute('position', new THREE.BufferAttribute(haloPts, 3));
  const haloMat = new THREE.PointsMaterial({
    map: haloTex,
    size: 1.9,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    sizeAttenuation: true,
  });
  const lanternHalos = new THREE.Points(haloGeo, haloMat);
  scene.add(lanternHalos);
  disposables.push(haloTex, haloGeo, haloMat);

  // Accent PointLights only on desktop or mobile high (skipping on mobile low/medium cuts per-pixel shader cost significantly)
  let relicLight: THREE.PointLight | null = null;
  let dhuniLight: THREE.PointLight | null = null;
  if (!isMobile || quality === 'high') {
    relicLight = new THREE.PointLight(0x818cf8, 2.2, 14, 1.8);
    relicLight.position.set(0, 2.8, 0);
    dhuniLight = new THREE.PointLight(0xf97316, 2.8, 16, 1.8);
    dhuniLight.position.set(-25, 1.6, -14);
    scene.add(relicLight, dhuniLight);
  }

  // =========================================================================
  // 9. RISING CHIMNEY SMOKE & ASHRAM DHUNI EMBERS (1 GPU POINTS CALL)
  // =========================================================================
  const smokeUniforms = { uTime: { value: 0 } };
  const smokeSources: [number, number, number, number][] = [
    [-25, 0.85, -14, 1.0], // Ashram Dhuni sacred fire embers
    [19, 8.2, 20, 0.0], // East heritage house chimney
    [-23, 7.8, 21, 0.0], // West courtyard villa chimney
    [31, 8.2, -29, 0.0], // Knowledge House chimney
    [-37, 7.8, -19, 0.0], // Ashram residence chimney
  ];
  const puffsPerSrc = quality === 'low' ? 6 : 10;
  const totalPuffs = smokeSources.length * puffsPerSrc;
  const puffPos = new Float32Array(totalPuffs * 3);
  const puffSeed = new Float32Array(totalPuffs * 2);
  for (let s = 0; s < smokeSources.length; s++) {
    const [sx, sy, sz, kind] = smokeSources[s];
    for (let k = 0; k < puffsPerSrc; k++) {
      const idx = s * puffsPerSrc + k;
      puffPos[idx * 3] = sx;
      puffPos[idx * 3 + 1] = sy;
      puffPos[idx * 3 + 2] = sz;
      puffSeed[idx * 2] = k / puffsPerSrc + s * 0.17;
      puffSeed[idx * 2 + 1] = kind;
    }
  }
  const smokeGeo = new THREE.BufferGeometry();
  smokeGeo.setAttribute('position', new THREE.BufferAttribute(puffPos, 3));
  smokeGeo.setAttribute('aSeed', new THREE.BufferAttribute(puffSeed, 2));
  const smokeMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: smokeUniforms,
    vertexShader: `
      attribute vec2 aSeed;
      uniform float uTime;
      varying float vLife;
      varying float vKind;
      void main() {
        vKind = aSeed.y;
        float speed = mix(0.14, 0.36, vKind);
        float life = fract(aSeed.x + uTime * speed);
        vLife = life;
        vec3 p = position;
        float rise = mix(6.5, 2.8, vKind);
        p.y += life * rise;
        p.x += sin(uTime * 0.9 + aSeed.x * 12.0) * life * mix(1.4, 0.45, vKind) + life * mix(1.1, 0.0, vKind);
        p.z += cos(uTime * 0.7 + aSeed.x * 9.0) * life * mix(1.1, 0.45, vKind);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        float baseSize = mix(42.0, 14.0, vKind) * (0.45 + life * 0.9);
        gl_PointSize = clamp(baseSize / max(2.0, -mv.z), 2.5, 24.0);
      }
    `,
    fragmentShader: `
      varying float vLife;
      varying float vKind;
      void main() {
        float d = length(gl_PointCoord - vec2(0.5));
        if (d > 0.5) discard;
        float soft = smoothstep(0.5, 0.08, d);
        float alpha = sin(vLife * 3.14159) * mix(0.22, 0.85, vKind);
        vec3 smokeCol = vec3(0.92, 0.90, 0.86);
        vec3 emberCol = vec3(1.0, 0.62, 0.16);
        gl_FragColor = vec4(mix(smokeCol, emberCol, vKind), soft * alpha);
      }
    `,
  });
  const smokePoints = new THREE.Points(smokeGeo, smokeMat);
  smokePoints.frustumCulled = false;
  scene.add(smokePoints);
  disposables.push(smokeGeo, smokeMat);

  // =========================================================================
  // 10. LIVING WILDLIFE: 6 SOARING SKY BIRDS & 14 DANCING BUTTERFLIES
  // =========================================================================
  const birdActors: BirdActor[] = [];
  const birdBodyGeo = new THREE.ConeGeometry(0.11, 0.52, 5);
  birdBodyGeo.rotateX(Math.PI / 2);
  const birdWingGeo = new THREE.PlaneGeometry(0.62, 0.22);
  birdWingGeo.rotateX(-Math.PI / 2);
  birdWingGeo.translate(0.31, 0, 0);
  const birdWingGeoL = new THREE.PlaneGeometry(0.62, 0.22);
  birdWingGeoL.rotateX(-Math.PI / 2);
  birdWingGeoL.translate(-0.31, 0, 0);
  const birdMat = new THREE.MeshStandardMaterial({
    color: 0x292524,
    roughness: 0.7,
    side: THREE.DoubleSide,
  });
  disposables.push(birdBodyGeo, birdWingGeo, birdWingGeoL, birdMat);

  const birdCount = isMobile && quality !== 'high' ? 4 : 8;
  for (let i = 0; i < birdCount; i++) {
    const root = new THREE.Group();
    const body = new THREE.Mesh(birdBodyGeo, birdMat);
    const wingR = new THREE.Mesh(birdWingGeo, birdMat);
    const wingL = new THREE.Mesh(birdWingGeoL, birdMat);
    root.add(body, wingR, wingL);
    scene.add(root);
    birdActors.push({
      root,
      wingL,
      wingR,
      cx: ((i % 5) - 2) * 32,
      cz: (Math.floor(i / 5) - 0.5) * 56,
      radius: 34 + (i % 4) * 12,
      altitude: 20 + (i % 3) * 5.5,
      speed: 0.2 + (i % 3) * 0.04,
      phase: i * 1.18,
      flapSpeed: 5.5 + (i % 3) * 0.9,
    });
  }

  // 22 Fluttering Butterflies across Inner Village, West Sakura Pavilion, South Plaza & East Pond
  const butterflyActors: ButterflyActor[] = [];
  const bWingGeoR = new THREE.PlaneGeometry(0.14, 0.11);
  bWingGeoR.translate(0.07, 0, 0);
  const bWingGeoL = new THREE.PlaneGeometry(0.14, 0.11);
  bWingGeoL.translate(-0.07, 0, 0);
  const bMatGold = new THREE.MeshBasicMaterial({ color: 0xfbbf24, side: THREE.DoubleSide });
  const bMatAzure = new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide });
  const bMatPink = new THREE.MeshBasicMaterial({ color: 0xf472b6, side: THREE.DoubleSide });
  disposables.push(bWingGeoR, bWingGeoL, bMatGold, bMatAzure, bMatPink);

  const bZones: [number, number][] = [
    [-18, -28],
    [12, -8],
    [-13, -44],
    [-22, -13],
    [15, 11],
    [-10, 12],
    [10, -14],
    [0, 78],
    [-86, 0],
    [-92, -10],
    [28, -82],
    [86, 0],
  ];
  const butterflyCount = isMobile && quality !== 'high' ? 8 : 18;
  for (let i = 0; i < butterflyCount; i++) {
    const [hx, hz] = bZones[i % bZones.length];
    const mat = i % 3 === 0 ? bMatGold : i % 3 === 1 ? bMatAzure : bMatPink;
    const root = new THREE.Group();
    const wingR = new THREE.Mesh(bWingGeoR, mat);
    const wingL = new THREE.Mesh(bWingGeoL, mat);
    root.add(wingR, wingL);
    scene.add(root);
    butterflyActors.push({
      root,
      wingL,
      wingR,
      homeX: hx + ((i % 3) - 1) * 2.8,
      homeZ: hz + ((i % 2) - 0.5) * 3.0,
      baseY: groundHeightAt(hx, hz) + 1.2 + (i % 3) * 0.45,
      orbitR: 1.8 + (i % 4) * 0.75,
      speed: 0.9 + (i % 3) * 0.25,
      phase: i * 0.85,
    });
  }

  // =========================================================================
  // PER-FRAME ZERO-GC UPDATE LOOP
  // =========================================================================
  const update = (elapsed: number, dt: number) => {
    bannerUniforms.uTime.value = elapsed;
    smokeUniforms.uTime.value = elapsed;

    // Celestial Relic Armillary Rings
    relicRingOuter.rotation.x = elapsed * 0.55;
    relicRingOuter.rotation.y = elapsed * 0.35;
    relicRingInner.rotation.z = -elapsed * 0.72;
    relicRingInner.rotation.x = 0.75 + Math.sin(elapsed * 0.9) * 0.2;

    // Warm living firelight & crystal pulse
    if (relicLight) relicLight.intensity = 2.0 + Math.sin(elapsed * 2.6) * 0.45;
    if (dhuniLight) dhuniLight.intensity = 2.5 + Math.sin(elapsed * 7.8) * 0.45 + Math.cos(elapsed * 13.2) * 0.25;

    // Swimming Golden Koi Fish in Sacred Kund
    for (let i = 0; i < koiActors.length; i++) {
      const k = koiActors[i];
      const ang = elapsed * k.speed + k.phase;
      const kx = kundCenter.x + Math.cos(ang) * k.radiusX;
      const kz = kundCenter.z + Math.sin(ang) * k.radiusZ;
      const vx = -Math.sin(ang) * k.radiusX * k.speed;
      const vz = Math.cos(ang) * k.radiusZ * k.speed;
      k.root.position.set(kx, k.depthY + Math.sin(elapsed * 1.8 + k.phase) * 0.025, kz);
      k.root.rotation.y = Math.atan2(vx, vz);
      k.tail.rotation.y = Math.sin(elapsed * 9.5 + k.phase) * 0.42;
    }

    // Soaring Sky Birds
    for (let i = 0; i < birdActors.length; i++) {
      const b = birdActors[i];
      const ang = elapsed * b.speed + b.phase;
      const bx = b.cx + Math.cos(ang) * b.radius;
      const bz = b.cz + Math.sin(ang) * b.radius;
      const vx = -Math.sin(ang) * b.radius * b.speed;
      const vz = Math.cos(ang) * b.radius * b.speed;
      b.root.position.set(bx, b.altitude + Math.sin(elapsed * 0.8 + b.phase) * 1.4, bz);
      b.root.rotation.y = Math.atan2(vx, vz);
      const flap = Math.sin(elapsed * b.flapSpeed + b.phase) * 0.52;
      b.wingR.rotation.z = flap;
      b.wingL.rotation.z = -flap;
    }

    // Dancing Butterflies
    for (let i = 0; i < butterflyActors.length; i++) {
      const bf = butterflyActors[i];
      const t = elapsed * bf.speed + bf.phase;
      const bx = bf.homeX + Math.cos(t) * bf.orbitR;
      const bz = bf.homeZ + Math.sin(t * 1.3) * bf.orbitR;
      const by = bf.baseY + Math.sin(t * 2.4) * 0.35;
      bf.root.position.set(bx, by, bz);
      bf.root.rotation.y = Math.atan2(-Math.sin(t), Math.cos(t * 1.3) * 1.3);
      const flutter = Math.sin(elapsed * 16.5 + bf.phase) * 0.88;
      bf.wingR.rotation.y = flutter;
      bf.wingL.rotation.y = -flutter;
    }

    // Subtle rotation on well bucket in the breeze
    wellGroup.children[wellGroup.children.length - 2].rotation.y += dt * 0.12;
  };

  const dispose = () => {
    disposables.forEach((d) => d.dispose());
  };

  return { update, dispose };
}
