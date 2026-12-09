import * as THREE from 'three';
import * as BufferGeometryUtils from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { NPCS } from '../data/gameData';
import type { GraphicsQuality, NpcDef } from '../types/game';
import { AssetLoader } from './AssetLoader';
import {
  createCarvedSandstoneTexture,
  createCobblestoneTexture,
  createMandapaPlazaTexture,
  createOpticalCrystalGlassMaterial,
  createSacredWaterMaterial,
  createTerrainMaterial,
  groundHeightAt,
} from './Materials';
import { buildVillageDecorations, type VillageAtmosphereRefs } from './VillageDecorations';

export interface CircleCollider {
  x: number;
  z: number;
  radius: number;
}

export interface BoxCollider {
  x: number;
  z: number;
  halfW: number;
  halfD: number;
  rotY: number;
}

export interface WorldColliders {
  circles: CircleCollider[];
  boxes: BoxCollider[];
}

export interface NpcRuntime {
  def: NpcDef;
  group: THREE.Group;
  bodyGroup?: THREE.Group;
  headGroup?: THREE.Group;
  indicator: THREE.Mesh;
  baseY: number;
}

export interface LodEntry {
  obj: THREE.Object3D;
  x: number;
  z: number;
  maxDist: number;
}

export interface WindTreeEntry {
  group: THREE.Group;
  x: number;
  z: number;
  phase: number;
  amp: number;
}

export interface CharBoneRotator {
  bone: THREE.Object3D;
  qRest: THREE.Quaternion;
  ax: THREE.Vector3;
  ay: THREE.Vector3;
  az: THREE.Vector3;
}

export interface KnightRigRuntime {
  group: THREE.Group;
  hips?: CharBoneRotator;
  spine?: CharBoneRotator;
  spine2?: CharBoneRotator;
  neck?: CharBoneRotator;
  head?: CharBoneRotator;
  leftShoulder?: CharBoneRotator;
  leftArm?: CharBoneRotator;
  leftForeArm?: CharBoneRotator;
  rightShoulder?: CharBoneRotator;
  rightArm?: CharBoneRotator;
  rightForeArm?: CharBoneRotator;
  leftUpLeg?: CharBoneRotator;
  leftLeg?: CharBoneRotator;
  rightUpLeg?: CharBoneRotator;
  rightLeg?: CharBoneRotator;
}

export interface CowRigRuntime {
  lfHip?: CharBoneRotator;
  lfKnee?: CharBoneRotator;
  rfHip?: CharBoneRotator;
  rfKnee?: CharBoneRotator;
  lhHip?: CharBoneRotator;
  lhKnee?: CharBoneRotator;
  rhHip?: CharBoneRotator;
  rhKnee?: CharBoneRotator;
  neck?: CharBoneRotator;
  head?: CharBoneRotator;
  tail?: CharBoneRotator;
}

export interface WorldRefs {
  colliders: WorldColliders;
  npcs: NpcRuntime[];
  knightRig: KnightRigRuntime | null;
  skyMesh: THREE.Mesh;
  skyUniforms: { uTime: { value: number } };
  particleUniforms: { uTime: { value: number } };
  scrollGroup: THREE.Group;
  scrollCaseMesh: THREE.Mesh;
  scrollInnerMesh: THREE.Group;
  bellPivot: THREE.Group;
  bellAnchor: THREE.Vector3;
  northGateBarrier: THREE.Mesh;
  northGateBeacon: THREE.Mesh;
  relicCore: THREE.Mesh;
  waterUniforms: { uTime: { value: number } };
  grassUniforms: { uTime: { value: number } };
  lodEntries: LodEntry[];
  windTrees: WindTreeEntry[];
  cowMixers: { mixer: THREE.AnimationMixer; root: THREE.Object3D; isCartPuller: boolean }[];
  cowRig: CowRigRuntime | null;
  cartWheelsBone: THREE.Object3D | null;
  cartBodyBone: THREE.Object3D | null;
  cartCowGroup: THREE.Group;
  cartPullerGroup: THREE.Group;
  handCartGroup: THREE.Group;
  cowStopRequested: boolean;
  cowProgress: number;
  bellSwingAngle: number;
  bellSwingVel: number;
  questBeaconGroup: THREE.Group;
  questBeaconRing: THREE.Mesh;
  questBeaconCrystal: THREE.Mesh;
  villageAtmosphere: VillageAtmosphereRefs;
  dispose: () => void;
}

const _rotQ = new THREE.Quaternion();
const _tmpWorldQ = new THREE.Quaternion();
const _tmpWorldQInv = new THREE.Quaternion();

export function createCharBoneRotator(root: THREE.Object3D, boneName: string): CharBoneRotator | undefined {
  const bone = root.getObjectByName(boneName);
  if (!bone) return undefined;
  root.updateMatrixWorld(true);
  bone.getWorldQuaternion(_tmpWorldQ);
  _tmpWorldQInv.copy(_tmpWorldQ).invert();
  return {
    bone,
    qRest: bone.quaternion.clone(),
    ax: new THREE.Vector3(1, 0, 0).applyQuaternion(_tmpWorldQInv).normalize(),
    ay: new THREE.Vector3(0, 1, 0).applyQuaternion(_tmpWorldQInv).normalize(),
    az: new THREE.Vector3(0, 0, 1).applyQuaternion(_tmpWorldQInv).normalize(),
  };
}

export function applyCharRotation(
  rotator: CharBoneRotator | undefined,
  rx: number,
  ry: number,
  rz: number
): void {
  if (!rotator) return;
  rotator.bone.quaternion.copy(rotator.qRest);
  if (rz !== 0) {
    _rotQ.setFromAxisAngle(rotator.az, rz);
    rotator.bone.quaternion.multiply(_rotQ);
  }
  if (ry !== 0) {
    _rotQ.setFromAxisAngle(rotator.ay, ry);
    rotator.bone.quaternion.multiply(_rotQ);
  }
  if (rx !== 0) {
    _rotQ.setFromAxisAngle(rotator.ax, rx);
    rotator.bone.quaternion.multiply(_rotQ);
  }
}

function createInstancedFromTemplate(
  template: THREE.Group,
  matrices: THREE.Matrix4[],
  scene: THREE.Scene,
  disposables: { dispose: () => void }[],
  castShadow = false,
  lodEntries?: LodEntry[],
  maxLodDist = 140,
  chunkSize = 72
): void {
  if (matrices.length === 0) return;
  template.updateMatrixWorld(true);

  // Spatial chunking so Three.js frustum-culls off-screen chunks AND LOD distance-culls distant ones!
  const chunks = new Map<string, { mats: THREE.Matrix4[]; sumX: number; sumZ: number }>();
  if (chunkSize > 0 && matrices.length > 4) {
    for (let i = 0; i < matrices.length; i++) {
      const m = matrices[i];
      const px = m.elements[12];
      const pz = m.elements[14];
      const cx = Math.floor(px / chunkSize);
      const cz = Math.floor(pz / chunkSize);
      const key = `${cx}_${cz}`;
      let bucket = chunks.get(key);
      if (!bucket) {
        bucket = { mats: [], sumX: 0, sumZ: 0 };
        chunks.set(key, bucket);
      }
      bucket.mats.push(m);
      bucket.sumX += px;
      bucket.sumZ += pz;
    }
  } else {
    let sumX = 0;
    let sumZ = 0;
    for (let i = 0; i < matrices.length; i++) {
      sumX += matrices[i].elements[12];
      sumZ += matrices[i].elements[14];
    }
    chunks.set('all', { mats: matrices, sumX, sumZ });
  }

  const meshNodes: THREE.Mesh[] = [];
  template.traverse((obj) => {
    const m = obj as THREE.Mesh;
    if (m.isMesh && m.geometry && m.material) {
      meshNodes.push(m);
    }
  });

  const tmp = new THREE.Matrix4();
  chunks.forEach((bucket) => {
    const count = bucket.mats.length;
    const avgX = bucket.sumX / count;
    const avgZ = bucket.sumZ / count;
    const chunkGroup = lodEntries ? new THREE.Group() : null;

    for (let n = 0; n < meshNodes.length; n++) {
      const m = meshNodes[n];
      const mat = Array.isArray(m.material) ? m.material[0] : m.material;
      const inst = new THREE.InstancedMesh(m.geometry, mat, count);
      inst.castShadow = castShadow;
      inst.receiveShadow = true;
      inst.frustumCulled = true;
      const localMat = m.matrixWorld;
      for (let i = 0; i < count; i++) {
        tmp.copy(bucket.mats[i]).multiply(localMat);
        inst.setMatrixAt(i, tmp);
      }
      inst.instanceMatrix.needsUpdate = true;
      inst.computeBoundingSphere();
      if (chunkGroup) chunkGroup.add(inst);
      else scene.add(inst);
      disposables.push(inst);
    }

    if (chunkGroup && lodEntries) {
      scene.add(chunkGroup);
      lodEntries.push({ obj: chunkGroup, x: avgX, z: avgZ, maxDist: maxLodDist });
    }
  });
}

function cloneForWorld(template: THREE.Group, isRigged = false, castShadow = false): THREE.Group {
  const cloned = (isRigged ? SkeletonUtils.clone(template) : template.clone(true)) as THREE.Group;
  cloned.traverse((obj) => {
    const m = obj as THREE.Mesh;
    if (m.isMesh) {
      m.castShadow = castShadow;
      m.receiveShadow = true;
      m.frustumCulled = !isRigged;
    }
  });
  return cloned;
}

function buildArticulatedNpc(def: NpcDef): NpcRuntime {
  const g = new THREE.Group();
  const bodyGroup = new THREE.Group();
  g.add(bodyGroup);

  const robeColor = new THREE.Color(def.robeColor);
  const darkRobeColor = robeColor.clone().multiplyScalar(0.68);
  const lightTrimColor = new THREE.Color(def.accentColor);

  const robeMat = new THREE.MeshStandardMaterial({ color: robeColor, roughness: 0.82, metalness: 0.04 });
  const darkRobeMat = new THREE.MeshStandardMaterial({ color: darkRobeColor, roughness: 0.86, metalness: 0.04 });
  const creamDhotiMat = new THREE.MeshStandardMaterial({ color: 0xf4ead2, roughness: 0.85, metalness: 0.02 });
  const accentMat = new THREE.MeshStandardMaterial({ color: lightTrimColor, roughness: 0.42, metalness: 0.35 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xe6b84d, roughness: 0.28, metalness: 0.72 });
  const skinMat = new THREE.MeshStandardMaterial({ color: def.skinColor, roughness: 0.62, metalness: 0.02 });
  const hairMat = new THREE.MeshStandardMaterial({
    color: def.hasBeard ? 0xeaeef5 : 0x1c1917,
    roughness: 0.82,
  });
  const eyeWhiteMat = new THREE.MeshStandardMaterial({ color: 0xfafaf9, roughness: 0.3 });
  const irisMat = new THREE.MeshStandardMaterial({ color: 0x1f140d, roughness: 0.25 });
  const sandalMat = new THREE.MeshStandardMaterial({ color: 0x5c361d, roughness: 0.85 });

  // Sandals & subtle feet
  [-0.12, 0.12].forEach((fx) => {
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.06, 0.22), sandalMat);
    foot.position.set(fx, 0.03, 0.04);
    bodyGroup.add(foot);
  });

  // Layered flared lower dhoti / robe with golden border hem
  const lowerSkirt = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.34, 0.86, 16),
    def.hasBeard ? robeMat : creamDhotiMat
  );
  lowerSkirt.position.y = 0.48;
  lowerSkirt.castShadow = true;
  lowerSkirt.receiveShadow = true;
  bodyGroup.add(lowerSkirt);

  const hemTrim = new THREE.Mesh(new THREE.TorusGeometry(0.335, 0.022, 8, 20), goldMat);
  hemTrim.rotation.x = Math.PI / 2;
  hemTrim.position.y = 0.08;
  bodyGroup.add(hemTrim);

  // Draped front pleat panel
  const frontPleat = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.82, 0.07), darkRobeMat);
  frontPleat.position.set(0, 0.48, 0.24);
  bodyGroup.add(frontPleat);

  // Contoured upper kurta / chest
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.22, 0.56, 16), robeMat);
  torso.position.y = 1.18;
  torso.scale.set(1.06, 1, 0.84);
  torso.castShadow = true;
  torso.receiveShadow = true;
  bodyGroup.add(torso);

  // Waist kamarbandh sash + golden buckle clasp
  const waistSash = new THREE.Mesh(new THREE.CylinderGeometry(0.245, 0.255, 0.14, 16), accentMat);
  waistSash.position.y = 0.92;
  waistSash.scale.set(1.04, 1, 0.86);
  bodyGroup.add(waistSash);

  const clasp = new THREE.Mesh(new THREE.OctahedronGeometry(0.048, 0), goldMat);
  clasp.position.set(0, 0.92, 0.225);
  bodyGroup.add(clasp);

  // Diagonal Angavastram shawl draped gracefully over left shoulder
  const shawl = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.042, 8, 20), accentMat);
  shawl.position.set(0.01, 1.22, 0.01);
  shawl.rotation.set(0.36, 0.35, 0.82);
  shawl.scale.set(1.08, 1.15, 0.82);
  bodyGroup.add(shawl);

  // Broad shoulder pauldrons + articulated upper/lower arms & hands
  [-1, 1].forEach((side) => {
    const sh = new THREE.Mesh(new THREE.SphereGeometry(0.105, 12, 10), robeMat);
    sh.position.set(side * 0.3, 1.4, 0);
    bodyGroup.add(sh);

    const upperArm = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.058, 0.34, 10), robeMat);
    upperArm.position.set(side * 0.33, 1.22, 0.02);
    upperArm.rotation.z = side * -0.14;
    upperArm.castShadow = true;
    bodyGroup.add(upperArm);

    const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.056, 0.014, 6, 12), goldMat);
    cuff.rotation.x = Math.PI / 2;
    cuff.position.set(side * 0.355, 1.05, 0.05);
    bodyGroup.add(cuff);

    const foreArm = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.044, 0.26, 10), skinMat);
    foreArm.position.set(side * 0.36, 0.94, 0.08);
    foreArm.rotation.x = -0.35;
    bodyGroup.add(foreArm);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.048, 10, 8), skinMat);
    hand.position.set(side * 0.36, 0.82, 0.13);
    bodyGroup.add(hand);
  });

  // Neck + Collar
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.028, 8, 16), goldMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 1.47;
  bodyGroup.add(collar);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.084, 0.14, 12), skinMat);
  neck.position.y = 1.52;
  bodyGroup.add(neck);

  // Expressive Head Group
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.69, 0.01);
  bodyGroup.add(headGroup);

  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.155, 16, 14), skinMat);
  cranium.scale.set(0.94, 1.08, 0.98);
  cranium.castShadow = true;
  headGroup.add(cranium);

  // Ears
  [-0.145, 0.145].forEach((ex) => {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), skinMat);
    ear.position.set(ex, -0.01, -0.01);
    ear.scale.set(0.55, 1.1, 0.75);
    headGroup.add(ear);
  });

  // Eyes, pupils, eyebrows, nose & sacred tilak
  [-0.052, 0.052].forEach((ex) => {
    const eyeW = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), eyeWhiteMat);
    eyeW.position.set(ex, 0.02, 0.132);
    eyeW.scale.set(1.1, 0.75, 0.5);
    headGroup.add(eyeW);

    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.013, 8, 8), irisMat);
    iris.position.set(ex, 0.02, 0.141);
    headGroup.add(iris);

    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.012, 0.016), hairMat);
    brow.position.set(ex, 0.052, 0.138);
    brow.rotation.z = ex < 0 ? 0.08 : -0.08;
    headGroup.add(brow);
  });

  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.048, 6), skinMat);
  nose.position.set(0, -0.01, 0.152);
  nose.rotation.x = 0.25;
  headGroup.add(nose);

  const tilak = new THREE.Mesh(
    new THREE.BoxGeometry(0.014, 0.044, 0.01),
    new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xb45309, emissiveIntensity: 0.3, roughness: 0.4 })
  );
  tilak.position.set(0, 0.068, 0.145);
  headGroup.add(tilak);

  // Hair & Headwear (Sage Jata bun + beard for Rishi, ornate Pagri Turban for Villager/Guard)
  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.162, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56),
    hairMat
  );
  hairCap.position.y = 0.02;
  headGroup.add(hairCap);

  if (def.hasBeard) {
    // Rishi Vedant: Flowing sage beard, mustache & topknot jata bun
    const beardUpper = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), hairMat);
    beardUpper.position.set(0, -0.105, 0.088);
    beardUpper.scale.set(1.05, 0.95, 0.72);
    headGroup.add(beardUpper);

    const beardTip = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.2, 10), hairMat);
    beardTip.rotation.x = Math.PI;
    beardTip.position.set(0, -0.22, 0.09);
    headGroup.add(beardTip);

    const jataBun = new THREE.Mesh(new THREE.SphereGeometry(0.088, 12, 10), hairMat);
    jataBun.position.set(0, 0.205, -0.02);
    headGroup.add(jataBun);

    const rudrakshaBand = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.014, 6, 14), goldMat);
    rudrakshaBand.rotation.x = Math.PI / 2;
    rudrakshaBand.position.set(0, 0.175, -0.02);
    headGroup.add(rudrakshaBand);
  } else {
    // Sculpted layered Pagri Turban with golden Kalgi crest
    const turbanBase = new THREE.Mesh(new THREE.TorusGeometry(0.148, 0.055, 10, 20), accentMat);
    turbanBase.rotation.x = Math.PI / 2;
    turbanBase.position.y = 0.11;
    headGroup.add(turbanBase);

    const turbanTop = new THREE.Mesh(new THREE.SphereGeometry(0.142, 14, 10), accentMat);
    turbanTop.position.set(0, 0.135, -0.01);
    turbanTop.scale.set(1.06, 0.72, 1.06);
    headGroup.add(turbanTop);

    const kalgi = new THREE.Mesh(new THREE.OctahedronGeometry(0.036, 0), goldMat);
    kalgi.position.set(0, 0.155, 0.145);
    kalgi.scale.set(0.7, 1.4, 0.5);
    headGroup.add(kalgi);
  }

  // Props: Carved glowing staff OR Scholar Scroll Satchel
  if (def.hasStaff) {
    const staffMat = new THREE.MeshStandardMaterial({ color: 0x6b3a19, roughness: 0.72 });
    const staff = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.022, 1.98, 10), staffMat);
    staff.position.set(0.41, 0.99, 0.14);
    staff.castShadow = true;

    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.014, 8, 16), goldMat);
    ring.position.set(0.41, 1.96, 0.14);

    const orb = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.082, 0),
      new THREE.MeshStandardMaterial({
        color: 0xfef3c7,
        emissive: 0xe6b84d,
        emissiveIntensity: 0.85,
        roughness: 0.18,
      })
    );
    orb.position.set(0.41, 1.98, 0.14);
    bodyGroup.add(staff, ring, orb);
  } else {
    // Apothecary leather scroll pouch at hip
    const pouch = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.18, 0.08),
      new THREE.MeshStandardMaterial({ color: 0x7c4521, roughness: 0.78 })
    );
    pouch.position.set(-0.27, 0.84, 0.06);
    pouch.rotation.z = 0.18;
    bodyGroup.add(pouch);
  }

  // Contact shadow disc
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.52, 18),
    new THREE.MeshBasicMaterial({ color: 0x050814, transparent: true, opacity: 0.38, depthWrite: false })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.02;
  g.add(shadow);

  // Floating golden interaction diamond indicator
  const indicator = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.13, 0),
    new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xe6b84d,
      emissiveIntensity: 1.0,
      roughness: 0.2,
      metalness: 0.45,
    })
  );
  indicator.position.y = 2.38;
  g.add(indicator);

  const [nx, , nz] = def.position;
  const ny = groundHeightAt(nx, nz);
  g.position.set(nx, ny, nz);
  g.rotation.y = def.rotationY;

  return { def, group: g, bodyGroup, headGroup, indicator, baseY: ny };
}

function buildKnightNpc(
  def: NpcDef,
  template: THREE.Group,
  castShadow: boolean
): { npc: NpcRuntime; rig: KnightRigRuntime } {
  const g = new THREE.Group();
  const knightModel = cloneForWorld(template, true, castShadow);
  g.add(knightModel);

  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.55, 16),
    new THREE.MeshBasicMaterial({ color: 0x050814, transparent: true, opacity: 0.38, depthWrite: false })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.02;
  g.add(shadow);

  const indicator = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.14, 0),
    new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xe6b84d,
      emissiveIntensity: 0.95,
      roughness: 0.2,
      metalness: 0.4,
    })
  );
  indicator.position.y = 2.45;
  g.add(indicator);

  const [nx, , nz] = def.position;
  const ny = groundHeightAt(nx, nz);
  g.position.set(nx, ny, nz);
  g.rotation.y = def.rotationY;

  const rig: KnightRigRuntime = {
    group: g,
    hips: createCharBoneRotator(knightModel, 'mixamorigHips'),
    spine: createCharBoneRotator(knightModel, 'mixamorigSpine'),
    spine2: createCharBoneRotator(knightModel, 'mixamorigSpine2'),
    neck: createCharBoneRotator(knightModel, 'mixamorigNeck'),
    head: createCharBoneRotator(knightModel, 'mixamorigHead'),
    leftShoulder: createCharBoneRotator(knightModel, 'mixamorigLeftShoulder'),
    leftArm: createCharBoneRotator(knightModel, 'mixamorigLeftArm'),
    leftForeArm: createCharBoneRotator(knightModel, 'mixamorigLeftForeArm'),
    rightShoulder: createCharBoneRotator(knightModel, 'mixamorigRightShoulder'),
    rightArm: createCharBoneRotator(knightModel, 'mixamorigRightArm'),
    rightForeArm: createCharBoneRotator(knightModel, 'mixamorigRightForeArm'),
    leftUpLeg: createCharBoneRotator(knightModel, 'mixamorigLeftUpLeg'),
    leftLeg: createCharBoneRotator(knightModel, 'mixamorigLeftLeg'),
    rightUpLeg: createCharBoneRotator(knightModel, 'mixamorigRightUpLeg'),
    rightLeg: createCharBoneRotator(knightModel, 'mixamorigRightLeg'),
  };

  // Lower horizontal T-pose arms into noble knight idle stance right away
  applyCharRotation(rig.leftArm, 0.08, 0.08, -1.24);
  applyCharRotation(rig.leftForeArm, 0, -0.42, 0);
  applyCharRotation(rig.rightArm, 0.08, -0.08, 1.24);
  applyCharRotation(rig.rightForeArm, 0, 0.42, 0);

  return { npc: { def, group: g, indicator, baseY: ny }, rig };
}

export function buildAncientVillageWorld(
  scene: THREE.Scene,
  assetLoader: AssetLoader,
  quality: GraphicsQuality,
  isSoftwareGl: boolean,
  maxAnisotropy: number,
  initialScrollCollected: boolean,
  initialMissionComplete: boolean
): WorldRefs {
  const circleColliders: CircleCollider[] = [];
  const boxColliders: BoxCollider[] = [];
  const colliders: WorldColliders = { circles: circleColliders, boxes: boxColliders };
  const lodEntries: LodEntry[] = [];
  const windTrees: WindTreeEntry[] = [];
  const cowMixers: { mixer: THREE.AnimationMixer; root: THREE.Object3D; isCartPuller: boolean }[] = [];
  const disposables: { dispose: () => void }[] = [];

  const isMobile = typeof window !== 'undefined' && (window.innerWidth < 900 || 'ontouchstart' in window);
  const maxLodDist = isMobile
    ? quality === 'low'
      ? 95
      : quality === 'medium'
        ? 132
        : 175
    : quality === 'low'
      ? 115
      : quality === 'medium'
        ? 155
        : 210;

  // Crisp Natural Daylight Sky Dome with Glowing Sun Disc & Soft Drifting Cumulus Clouds
  const skyUniforms = { uTime: { value: 0 } };
  const skyGeo = new THREE.SphereGeometry(420, 28, 16);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      topColor: { value: new THREE.Color(0x2472de) },
      midColor: { value: new THREE.Color(0x74c0f7) },
      horizonColor: { value: new THREE.Color(0xd2e9fb) },
      sunDir: { value: new THREE.Vector3(28, 42, 24).normalize() },
      uTime: skyUniforms.uTime,
    },
    vertexShader: `
      varying vec3 vSkyLocalDir;
      void main() {
        vSkyLocalDir = normalize(position);
        vec4 wp = modelMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 midColor;
      uniform vec3 horizonColor;
      uniform vec3 sunDir;
      uniform float uTime;
      varying vec3 vSkyLocalDir;

      float hash2(vec2 p) {
        p = fract(p * vec2(127.1, 311.7));
        p += dot(p, p + 34.45);
        return fract(p.x * p.y);
      }
      float snoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash2(i), hash2(i + vec2(1.0, 0.0)), u.x),
          mix(hash2(i + vec2(0.0, 1.0)), hash2(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }
      float fbm(vec2 p) {
        return 0.64 * snoise(p) + 0.36 * snoise(p * 2.15 + 3.7);
      }

      void main() {
        vec3 dir = normalize(vSkyLocalDir);
        float h = max(dir.y, 0.0);
        vec3 col = mix(horizonColor, midColor, smoothstep(0.0, 0.24, h));
        col = mix(col, topColor, smoothstep(0.22, 0.78, h));

        // Sun disc & golden atmospheric corona
        float sunCos = max(dot(dir, sunDir), 0.0);
        float sunGlow = pow(sunCos, 10.0) * 0.32 + pow(sunCos, 96.0) * 0.55;
        float sunDisc = smoothstep(0.9965, 0.9988, sunCos);
        col += vec3(1.0, 0.88, 0.56) * sunGlow;
        col = mix(col, vec3(1.0, 0.98, 0.90), sunDisc);

        // Soft drifting sunlit cumulus clouds above horizon
        if (dir.y > 0.03) {
          vec2 cloudUv = dir.xz / (dir.y + 0.18) * 1.15 + vec2(uTime * 0.012, uTime * 0.006);
          float c = fbm(cloudUv);
          float cloudMask = smoothstep(0.50, 0.74, c) * smoothstep(0.03, 0.24, dir.y);
          vec3 cloudCol = mix(vec3(1.0, 0.94, 0.84), vec3(1.0, 1.0, 1.0), smoothstep(0.55, 0.8, c));
          cloudCol += vec3(0.2, 0.14, 0.05) * pow(sunCos, 4.0);
          col = mix(col, cloudCol, cloudMask * 0.68);
        }

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const skyMesh = new THREE.Mesh(skyGeo, skyMat);
  scene.add(skyMesh);
  disposables.push(skyGeo, skyMat);

  // Shared Architectural & Decorative Materials (Textured Carved Stone & Weathered Bronze — zero flat plastic!)
  const sandstoneTex = createCarvedSandstoneTexture(maxAnisotropy, false);
  const darkStoneTex = createCarvedSandstoneTexture(maxAnisotropy, true);
  const mandapaTex = createMandapaPlazaTexture(maxAnisotropy);
  const cobbleTex = createCobblestoneTexture(maxAnisotropy);

  const sandstoneMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: sandstoneTex.map,
    bumpMap: sandstoneTex.bumpMap,
    bumpScale: 0.055,
    roughness: 0.86,
    metalness: 0.04,
  });
  const darkStoneMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: darkStoneTex.map,
    bumpMap: darkStoneTex.bumpMap,
    bumpScale: 0.06,
    roughness: 0.88,
    metalness: 0.05,
  });
  const mandapaPlazaMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: mandapaTex.map,
    bumpMap: mandapaTex.bumpMap,
    bumpScale: 0.065,
    roughness: 0.84,
    metalness: 0.06,
  });
  const goldTrimMat = new THREE.MeshStandardMaterial({
    color: 0xd49b32,
    roughness: 0.34,
    metalness: 0.72,
  });
  const bronzeMat = new THREE.MeshStandardMaterial({
    color: 0xa26d2c,
    roughness: 0.34,
    metalness: 0.8,
  });
  const crystalGlassMat = createOpticalCrystalGlassMaterial(isSoftwareGl, 0xe8f7ff);
  const terrainMat = createTerrainMaterial(maxAnisotropy);
  const { material: waterMat, uniforms: waterUniforms } = createSacredWaterMaterial(isSoftwareGl);

  disposables.push(
    sandstoneTex.map,
    sandstoneTex.bumpMap,
    darkStoneTex.map,
    darkStoneTex.bumpMap,
    mandapaTex.map,
    mandapaTex.bumpMap,
    cobbleTex.map,
    cobbleTex.bumpMap,
    sandstoneMat,
    darkStoneMat,
    mandapaPlazaMat,
    goldTrimMat,
    bronzeMat,
    crystalGlassMat,
    terrainMat,
    waterMat
  );

  // =========================================================================
  // 1. MULTI-BIOME PROCEDURAL TERRAIN ("Jameen" 280m x 280m Village + Open Horizon Meadow)
  // =========================================================================
  const terrainSegs = isMobile
    ? quality === 'low'
      ? 60
      : quality === 'medium'
        ? 76
        : 96
    : quality === 'low'
      ? 88
      : 116;
  const terrainGeo = new THREE.PlaneGeometry(480, 480, terrainSegs, terrainSegs);
  terrainGeo.rotateX(-Math.PI / 2);
  const posAttr = terrainGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < posAttr.count; i++) {
    const vx = posAttr.getX(i);
    const vz = posAttr.getZ(i);
    posAttr.setY(i, groundHeightAt(vx, vz));
  }
  terrainGeo.computeVertexNormals();
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  scene.add(terrainMesh);
  disposables.push(terrainGeo);

  // =========================================================================
  // 2. SANDSTONE COBBLESTONE ROADS & CARVED STONE CURBS + MANDAPA SQUARE
  // =========================================================================
  const makeRoad = (w: number, len: number, x: number, z: number, rotY = 0) => {
    const repX = Math.max(1, w / 3.0);
    const repY = Math.max(1, len / 3.0);
    const mapTex = cobbleTex.map.clone();
    mapTex.repeat.set(repX, repY);
    mapTex.needsUpdate = true;
    const bumpTex = cobbleTex.bumpMap.clone();
    bumpTex.repeat.set(repX, repY);
    bumpTex.needsUpdate = true;

    const roadMat = new THREE.MeshStandardMaterial({
      map: mapTex,
      bumpMap: bumpTex,
      bumpScale: 0.11,
      roughness: 0.9,
      metalness: 0.02,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const roadGeo = new THREE.PlaneGeometry(w, len);
    roadGeo.rotateX(-Math.PI / 2);
    const road = new THREE.Mesh(roadGeo, roadMat);
    road.position.set(x, 0.03, z);
    road.rotation.y = rotY;
    road.receiveShadow = true;
    scene.add(road);

    // Chiseled heritage stone curb borders (no bright plastic yellow lines!)
    const curbGeo = new THREE.BoxGeometry(0.32, 0.14, len);
    const curbL = new THREE.Mesh(curbGeo, darkStoneMat);
    const curbR = new THREE.Mesh(curbGeo, darkStoneMat);
    curbL.receiveShadow = true;
    curbR.receiveShadow = true;
    const group = new THREE.Group();
    group.position.set(x, 0.06, z);
    group.rotation.y = rotY;
    curbL.position.x = -w / 2 - 0.15;
    curbR.position.x = w / 2 + 0.15;
    group.add(curbL, curbR);
    scene.add(group);
    disposables.push(mapTex, bumpTex, roadMat, roadGeo, curbGeo);
  };

  // Main Royal North-South Avenue (South Gate z=+116 to North Mystery Gate z=-124)
  makeRoad(6.8, 246, 0, -4);
  // Grand East-West Avenue (West Sakura Pavilion x=-116 to East Artisan Bazaar x=+116)
  makeRoad(6.2, 232, 0, 0, Math.PI / 2);
  // Outer Ring Scenic Boulevard (connects all 4 outer village districts seamlessly!)
  makeRoad(5.0, 156, -78, 0);
  makeRoad(5.0, 156, 78, 0);
  makeRoad(5.0, 156, 0, 78, Math.PI / 2);
  makeRoad(5.0, 156, 0, -78, Math.PI / 2);
  // Branch road to Rishi Vedant Ashram (-28, -14)
  makeRoad(3.6, 16, -24, -7, -0.35);
  // Branch road to Knowledge House (24, -24)
  makeRoad(3.6, 22, 16, -15, 0.72);

  // Central Mandapa Square (0, 0) — Carved Sandstone Plinth + Radial Mandala Mosaic Courtyard
  const squareOuterGeo = new THREE.CylinderGeometry(11.6, 12.15, 0.18, 36);
  const squareOuter = new THREE.Mesh(squareOuterGeo, darkStoneMat);
  squareOuter.position.set(0, 0.09, 0);
  squareOuter.receiveShadow = true;
  scene.add(squareOuter);

  const squareTopGeo = new THREE.CircleGeometry(11.58, 48);
  squareTopGeo.rotateX(-Math.PI / 2);
  const squareTop = new THREE.Mesh(squareTopGeo, mandapaPlazaMat);
  squareTop.position.set(0, 0.186, 0);
  squareTop.receiveShadow = true;
  scene.add(squareTop);
  disposables.push(squareOuterGeo, squareTopGeo);

  // Central Crystal Relic Pedestal + Optical Crystal Dome (IOR 1.52)
  const pedestalGroup = new THREE.Group();
  const pedBase = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 2.1, 0.55, 12), darkStoneMat);
  pedBase.position.y = 0.45;
  pedBase.castShadow = true;
  pedBase.receiveShadow = true;
  const pedCol = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.35, 1.1, 12), sandstoneMat);
  pedCol.position.y = 1.25;
  pedCol.castShadow = true;
  pedCol.receiveShadow = true;
  const pedRim = new THREE.Mesh(new THREE.TorusGeometry(1.2, 0.08, 10, 24), goldTrimMat);
  pedRim.rotation.x = Math.PI / 2;
  pedRim.position.y = 1.82;

  const relicCore = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.45, 0),
    new THREE.MeshStandardMaterial({
      color: 0x6366f1,
      emissive: 0x4f46e5,
      emissiveIntensity: 1.25,
      roughness: 0.15,
      metalness: 0.35,
    })
  );
  relicCore.position.y = 2.45;

  const relicDome = new THREE.Mesh(new THREE.SphereGeometry(1.08, 28, 20, 0, Math.PI * 2, 0, Math.PI * 0.62), crystalGlassMat);
  relicDome.position.y = 1.84;
  relicDome.renderOrder = 6;

  pedestalGroup.add(pedBase, pedCol, pedRim, relicCore, relicDome);
  scene.add(pedestalGroup);
  circleColliders.push({ x: 0, z: 0, radius: 2.2 });

  // =========================================================================
  // 3. LANTERN HOUSINGS WITH OPTICAL CRYSTAL GLASS (CENTRAL + OUTER BOULEVARDS)
  // =========================================================================
  const lanternCoords: [number, number][] = [
    [-4.2, 12],
    [4.2, 12],
    [-4.2, -12],
    [4.2, -12],
    [-10, 0],
    [10, 0],
    [-20, -10],
    [18, -16],
    [-4.5, -34],
    [4.5, -34],
    // Extended South & North Royal Avenue Lanterns
    [-4.5, 58],
    [4.5, 58],
    [-4.5, 96],
    [4.5, 96],
    [-4.5, -66],
    [4.5, -66],
    [-4.5, -102],
    [4.5, -102],
    // Outer East-West & Ring Boulevard Lanterns
    [-52, -4.4],
    [-52, 4.4],
    [52, -4.4],
    [52, 4.4],
    [-74, 42],
    [74, 42],
    [-74, -42],
    [74, -42],
  ];
  const postGeo = new THREE.CylinderGeometry(0.08, 0.12, 2.3, 8);
  const capGeo = new THREE.ConeGeometry(0.32, 0.28, 6);
  const glassHousingGeo = new THREE.CylinderGeometry(0.2, 0.18, 0.42, 8);
  const flameGeo = new THREE.SphereGeometry(0.09, 8, 8);
  const flameMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.8,
    roughness: 0.2,
  });
  const lanternGlassMat = new THREE.MeshStandardMaterial({
    color: 0xfff7dc,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.35,
    roughness: 0.14,
    metalness: 0.1,
    transparent: true,
    opacity: 0.46,
    depthWrite: false,
  });
  disposables.push(postGeo, capGeo, glassHousingGeo, flameGeo, flameMat, lanternGlassMat);

  // Batch all 26 street lanterns into just 4 GPU InstancedMesh draw calls (was 104 meshes + 26 physical glass passes!)
  const lPostInst = new THREE.InstancedMesh(postGeo, darkStoneMat, lanternCoords.length);
  const lFlameInst = new THREE.InstancedMesh(flameGeo, flameMat, lanternCoords.length);
  const lGlassInst = new THREE.InstancedMesh(glassHousingGeo, lanternGlassMat, lanternCoords.length);
  const lCapInst = new THREE.InstancedMesh(capGeo, bronzeMat, lanternCoords.length);
  const lDummy = new THREE.Object3D();
  lanternCoords.forEach(([lx, lz], i) => {
    const ly = groundHeightAt(lx, lz);
    lDummy.rotation.set(0, 0, 0);
    lDummy.scale.setScalar(1);
    lDummy.position.set(lx, ly + 1.15, lz);
    lDummy.updateMatrix();
    lPostInst.setMatrixAt(i, lDummy.matrix);
    lDummy.position.set(lx, ly + 2.52, lz);
    lDummy.updateMatrix();
    lFlameInst.setMatrixAt(i, lDummy.matrix);
    lGlassInst.setMatrixAt(i, lDummy.matrix);
    lDummy.position.set(lx, ly + 2.86, lz);
    lDummy.updateMatrix();
    lCapInst.setMatrixAt(i, lDummy.matrix);
    circleColliders.push({ x: lx, z: lz, radius: 0.28 });
  });
  [lPostInst, lFlameInst, lGlassInst, lCapInst].forEach((inst) => {
    inst.instanceMatrix.needsUpdate = true;
    inst.computeBoundingSphere();
    scene.add(inst);
    disposables.push(inst);
  });

  // =========================================================================
  // 4. MASSIVE 24-HOUSE VILLAGE (SPATIALLY CHUNKED & FRUSTUM-CULLED FOR 60 FPS!)
  // =========================================================================
  const housePlacements: {
    key: string;
    x: number;
    z: number;
    rotY: number;
    scale: number;
    ySink?: number;
  }[] = [
    // --- INNER CORE VILLAGE (Original 11 landmark houses preserved) ---
    { key: 'house_tripo', x: -37, z: -19, rotY: Math.PI / 2, scale: 0.92, ySink: 0.1 },
    { key: 'house_minka', x: 31, z: -29, rotY: -Math.PI * 0.5, scale: 1.0 },
    { key: 'house_old', x: 19, z: 20, rotY: -Math.PI * 0.55, scale: 1.08 },
    { key: 'house_tripo', x: -23, z: 21, rotY: Math.PI * 0.5, scale: 0.92, ySink: 0.1 },
    { key: 'house_modern', x: 45, z: 16, rotY: -Math.PI / 2, scale: 0.78, ySink: 0.1 },
    { key: 'house_old', x: 41, z: -11, rotY: -Math.PI * 0.65, scale: 1.08 },
    { key: 'house_minka', x: -42, z: 16, rotY: 0, scale: 1.05 },
    { key: 'house_abandoned', x: -33, z: 44, rotY: Math.PI * 0.2, scale: 0.8 },
    { key: 'house_abandoned', x: 33, z: 44, rotY: -Math.PI * 0.2, scale: 0.8 },
    { key: 'house_modern', x: -44, z: -40, rotY: Math.PI * 0.35, scale: 0.78, ySink: 0.1 },
    { key: 'house_modern', x: 44, z: -44, rotY: -Math.PI * 0.75, scale: 0.78, ySink: 0.1 },

    // --- SOUTH HERITAGE RESIDENTIAL QUARTER ---
    { key: 'house_tripo', x: -24, z: 62, rotY: Math.PI * 0.5, scale: 0.96, ySink: 0.1 },
    { key: 'house_old', x: 24, z: 62, rotY: -Math.PI * 0.5, scale: 1.06 },
    { key: 'house_minka', x: -34, z: 98, rotY: 0, scale: 1.05 },
    { key: 'house_tripo', x: 34, z: 98, rotY: Math.PI, scale: 0.94, ySink: 0.1 },

    // --- WEST BOTANICAL ORCHARD & SAKURA DISTRICT ---
    { key: 'house_minka', x: -62, z: -26, rotY: Math.PI * 0.5, scale: 1.02 },
    { key: 'house_old', x: -102, z: 26, rotY: Math.PI * 0.45, scale: 1.06 },
    { key: 'house_tripo', x: -100, z: -64, rotY: Math.PI * 0.35, scale: 0.92, ySink: 0.1 },

    // --- EAST ARTISAN BAZAAR & FARMSTEAD QUARTER ---
    { key: 'house_old', x: 62, z: 34, rotY: -Math.PI * 0.5, scale: 1.05 },
    { key: 'house_modern', x: 104, z: -28, rotY: -Math.PI * 0.5, scale: 0.8, ySink: 0.1 },
    { key: 'house_minka', x: 106, z: 38, rotY: -Math.PI * 0.6, scale: 1.05 },

    // --- NORTH TEMPLE FOREST SANCTUARY ESTATES ---
    { key: 'house_minka', x: -34, z: -98, rotY: Math.PI, scale: 1.04 },
    { key: 'house_tripo', x: -62, z: -98, rotY: Math.PI * 0.88, scale: 0.94, ySink: 0.1 },
    { key: 'house_modern', x: 60, z: -98, rotY: -Math.PI * 0.88, scale: 0.8, ySink: 0.1 },
  ];

  const enableEnvShadows = !isSoftwareGl && quality !== 'low';
  const castHouseRealShadows = enableEnvShadows && (!isMobile || quality === 'high');
  const tmpHouseBox = new THREE.Box3();
  const tmpHouseSize = new THREE.Vector3();
  const houseMatricesByKey: Record<string, THREE.Matrix4[]> = {};
  const houseShadowMatrices: THREE.Matrix4[] = [];
  const matDummy = new THREE.Object3D();

  housePlacements.forEach((hp) => {
    const template = assetLoader.getAsset(hp.key);
    template.scene.updateMatrixWorld(true);
    tmpHouseBox.setFromObject(template.scene);
    tmpHouseBox.getSize(tmpHouseSize);
    const hy = groundHeightAt(hp.x, hp.z);

    matDummy.position.set(hp.x, hy - (hp.ySink ?? 0.06), hp.z);
    matDummy.rotation.set(0, hp.rotY, 0);
    matDummy.scale.setScalar(hp.scale);
    matDummy.updateMatrix();
    if (!houseMatricesByKey[hp.key]) houseMatricesByKey[hp.key] = [];
    houseMatricesByKey[hp.key].push(matDummy.matrix.clone());

    // Soft ambient-occlusion ground shadow pad matching exact house footprint (1 draw call total)
    matDummy.position.set(hp.x, hy + 0.04, hp.z);
    matDummy.rotation.set(0, hp.rotY, 0);
    matDummy.scale.set(
      Math.max(4.4, tmpHouseSize.x * hp.scale * 1.18),
      1,
      Math.max(4.4, tmpHouseSize.z * hp.scale * 1.18)
    );
    matDummy.updateMatrix();
    houseShadowMatrices.push(matDummy.matrix.clone());

    // Snug Oriented Bounding Box (OBB) matching true house walls so player glides cleanly past eaves!
    const halfW = Math.max(2.1, tmpHouseSize.x * 0.46 * hp.scale);
    const halfD = Math.max(2.1, tmpHouseSize.z * 0.46 * hp.scale);
    boxColliders.push({ x: hp.x, z: hp.z, halfW, halfD, rotY: hp.rotY });
  });

  // 1-draw-call InstancedMesh of baked ambient-occlusion contact shadows under all village houses
  if (houseShadowMatrices.length > 0 && typeof document !== 'undefined') {
    const aoCanvas = document.createElement('canvas');
    aoCanvas.width = 64;
    aoCanvas.height = 64;
    const aoCtx = aoCanvas.getContext('2d');
    if (aoCtx) {
      const grad = aoCtx.createRadialGradient(32, 32, 4, 32, 32, 31);
      grad.addColorStop(0.0, 'rgba(14, 22, 13, 0.56)');
      grad.addColorStop(0.58, 'rgba(14, 22, 13, 0.34)');
      grad.addColorStop(0.84, 'rgba(14, 22, 13, 0.12)');
      grad.addColorStop(1.0, 'rgba(14, 22, 13, 0.0)');
      aoCtx.fillStyle = grad;
      aoCtx.fillRect(0, 0, 64, 64);
    }
    const aoTex = new THREE.CanvasTexture(aoCanvas);
    aoTex.colorSpace = THREE.SRGBColorSpace;
    const aoGeo = new THREE.PlaneGeometry(1, 1);
    aoGeo.rotateX(-Math.PI / 2);
    const aoMat = new THREE.MeshBasicMaterial({
      map: aoTex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const aoInst = new THREE.InstancedMesh(aoGeo, aoMat, houseShadowMatrices.length);
    for (let i = 0; i < houseShadowMatrices.length; i++) {
      aoInst.setMatrixAt(i, houseShadowMatrices[i]);
    }
    aoInst.instanceMatrix.needsUpdate = true;
    aoInst.frustumCulled = false;
    aoInst.renderOrder = 1;
    scene.add(aoInst);
    disposables.push(aoTex, aoGeo, aoMat);
  }

  Object.entries(houseMatricesByKey).forEach(([key, mats]) => {
    createInstancedFromTemplate(
      assetLoader.getAsset(key).scene,
      mats,
      scene,
      disposables,
      castHouseRealShadows && key !== 'house_tripo',
      lodEntries,
      maxLodDist + 40,
      72
    );
  });

  // =========================================================================
  // 5. LANDMARKS: GLB VILLAGE GATES, ASHRAM ALTAR, MARKET, KNOWLEDGE SCROLL, TEMPLE & KUNDS
  // =========================================================================
  // South Main Village Gate (0, +116) & North Exit Gate (0, -124) using Tripo Stone Archway GLB (Instanced)
  const gateTemplate = assetLoader.getAsset('village_gate').scene;
  const gateMatrices: THREE.Matrix4[] = [];
  [
    { x: 0, z: 116, rotY: 0 },
    { x: 0, z: -124, rotY: Math.PI },
  ].forEach((gp) => {
    matDummy.position.set(gp.x, groundHeightAt(gp.x, gp.z) - 0.1, gp.z);
    matDummy.rotation.set(0, gp.rotY, 0);
    matDummy.scale.set(1.38, 1.05, 1.18);
    matDummy.updateMatrix();
    gateMatrices.push(matDummy.matrix.clone());
    // Solid left & right stone towers leaving wide ~3.8m center archway open to walk through
    boxColliders.push(
      { x: gp.x - 3.75, z: gp.z, halfW: 1.85, halfD: 1.55, rotY: 0 },
      { x: gp.x + 3.75, z: gp.z, halfW: 1.85, halfD: 1.55, rotY: 0 }
    );
  });
  createInstancedFromTemplate(gateTemplate, gateMatrices, scene, disposables, false);

  // Rishi Vedant Ashram Sacred Fire Altar (Dhuni)
  const ashramAltar = new THREE.Group();
  const altarStone = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.35, 0.45, 8), darkStoneMat);
  altarStone.position.y = 0.22;
  const ember = new THREE.Mesh(
    new THREE.ConeGeometry(0.45, 0.75, 7),
    new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0xea580c, emissiveIntensity: 1.5 })
  );
  ember.position.y = 0.65;
  ashramAltar.add(altarStone, ember);
  ashramAltar.position.set(-25, 0, -14);
  scene.add(ashramAltar);
  circleColliders.push({ x: -25, z: -14, radius: 1.3 });

  // Village Market Canopy Stalls (30, 8)
  const stallPositions: [number, number, number][] = [
    [29, 12, 0xf59e0b],
    [32, 4, 0xdc2626],
  ];
  stallPositions.forEach(([sx, sz, canopyCol]) => {
    const stall = new THREE.Group();
    const table = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.9, 1.4), darkStoneMat);
    table.position.y = 0.45;
    const canopy = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 0.18, 1.9),
      new THREE.MeshStandardMaterial({ color: canopyCol, roughness: 0.75 })
    );
    canopy.position.y = 2.45;
    [[-1.3, -0.6], [1.3, -0.6], [-1.3, 0.6], [1.3, 0.6]].forEach(([px, pz]) => {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.4, 6), bronzeMat);
      pole.position.set(px, 1.2, pz);
      stall.add(pole);
    });
    stall.add(table, canopy);
    stall.position.set(sx, 0, sz);
    scene.add(stall);
    boxColliders.push({ x: sx, z: sz, halfW: 1.75, halfD: 1.05, rotY: 0 });
  });

  // Knowledge Scroll #01 in Optical Crystal Glass Case (21, 0, -20)
  const scrollGroup = new THREE.Group();
  const scrollLectern = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.72, 1.15, 8), darkStoneMat);
  scrollLectern.position.y = 0.58;
  const scrollTray = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.14, 0.85), goldTrimMat);
  scrollTray.position.y = 1.2;

  const scrollInnerMesh = new THREE.Group();
  const parchmentRoll = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.11, 0.62, 12),
    new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: 0xd97706,
      emissiveIntensity: 0.35,
      roughness: 0.45,
    })
  );
  parchmentRoll.rotation.z = Math.PI / 2;
  const ribbonSeal = new THREE.Mesh(
    new THREE.TorusGeometry(0.125, 0.025, 8, 14),
    new THREE.MeshStandardMaterial({ color: 0x4f46e5, emissive: 0x6366f1, emissiveIntensity: 0.9 })
  );
  ribbonSeal.rotation.y = Math.PI / 2;
  scrollInnerMesh.add(parchmentRoll, ribbonSeal);
  scrollInnerMesh.position.y = 1.62;
  scrollInnerMesh.visible = !initialScrollCollected;

  const scrollCaseMesh = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.76, 0.68), crystalGlassMat);
  scrollCaseMesh.position.y = 1.64;
  scrollCaseMesh.renderOrder = 7;

  scrollGroup.add(scrollLectern, scrollTray, scrollInnerMesh, scrollCaseMesh);
  scrollGroup.position.set(21, 0, -20);
  scene.add(scrollGroup);
  circleColliders.push({ x: 21, z: -20, radius: 1.0 });

  // Ancient Nagara-Style Multi-Tiered Temple (0, -44) + Stepped Plinth + Corner Spires + Temple Bell
  const templeGroup = new THREE.Group();
  const plinthLower = new THREE.Mesh(new THREE.BoxGeometry(12.2, 0.48, 10.2), darkStoneMat);
  plinthLower.position.y = 0.24;
  plinthLower.receiveShadow = true;
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(11.1, 0.42, 9.1), sandstoneMat);
  plinth.position.y = 0.68;
  plinth.receiveShadow = true;
  const sanctum = new THREE.Mesh(new THREE.BoxGeometry(7.2, 4.3, 6.2), sandstoneMat);
  sanctum.position.set(0, 3.05, -1.2);
  sanctum.castShadow = enableEnvShadows;
  sanctum.receiveShadow = true;

  // Carved Corner Pilasters & Cornice Moldings on Sanctum
  [
    [-3.55, 1.85],
    [3.55, 1.85],
    [-3.55, -4.25],
    [3.55, -4.25],
  ].forEach(([px, pz]) => {
    const pilaster = new THREE.Mesh(new THREE.BoxGeometry(0.55, 4.45, 0.55), darkStoneMat);
    pilaster.position.set(px, 3.05, pz);
    templeGroup.add(pilaster);
  });
  const cornice = new THREE.Mesh(new THREE.BoxGeometry(7.9, 0.36, 6.9), darkStoneMat);
  cornice.position.set(0, 5.25, -1.2);

  // Recessed Sanctum Arch Portal with Golden Torana Lintel & Glowing Inner Lamp
  const doorwayFrame = new THREE.Mesh(new THREE.BoxGeometry(2.35, 3.15, 0.42), darkStoneMat);
  doorwayFrame.position.set(0, 2.48, 1.92);
  const doorwayRecess = new THREE.Mesh(
    new THREE.BoxGeometry(1.65, 2.6, 0.3),
    new THREE.MeshStandardMaterial({ color: 0x1a120b, roughness: 0.95 })
  );
  doorwayRecess.position.set(0, 2.25, 2.02);
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(2.75, 0.28, 0.52), goldTrimMat);
  lintel.position.set(0, 4.1, 1.98);
  const innerLamp = new THREE.Mesh(flameGeo, flameMat);
  innerLamp.position.set(0, 1.62, 2.08);

  // Multi-Tiered Nagara Shikhara + 4 Corner Urushringa Mini-Spires + Amalaka Disc + Golden Kalasha
  const shikharaBase = new THREE.Mesh(new THREE.BoxGeometry(5.9, 1.15, 5.2), sandstoneMat);
  shikharaBase.position.set(0, 5.95, -1.2);
  const shikhara1 = new THREE.Mesh(new THREE.ConeGeometry(4.2, 3.4, 4), sandstoneMat);
  shikhara1.rotation.y = Math.PI / 4;
  shikhara1.position.set(0, 8.05, -1.2);
  const shikhara2 = new THREE.Mesh(new THREE.ConeGeometry(2.6, 2.3, 4), goldTrimMat);
  shikhara2.rotation.y = Math.PI / 4;
  shikhara2.position.set(0, 9.9, -1.2);
  const amalaka = new THREE.Mesh(new THREE.TorusGeometry(0.88, 0.22, 8, 16), goldTrimMat);
  amalaka.rotation.x = Math.PI / 2;
  amalaka.position.set(0, 10.95, -1.2);
  const kalasha = new THREE.Mesh(new THREE.SphereGeometry(0.46, 12, 12), goldTrimMat);
  kalasha.position.set(0, 11.45, -1.2);

  // 4 Corner Urushringa Mini-Spires flanking the central Shikhara
  [
    [-2.6, -3.5],
    [2.6, -3.5],
    [-2.6, 1.1],
    [2.6, 1.1],
  ].forEach(([ux, uz]) => {
    const miniSpire = new THREE.Mesh(new THREE.ConeGeometry(1.1, 2.2, 4), sandstoneMat);
    miniSpire.rotation.y = Math.PI / 4;
    miniSpire.position.set(ux, 6.6, uz);
    const miniTip = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), goldTrimMat);
    miniTip.position.set(ux, 7.82, uz);
    templeGroup.add(miniSpire, miniTip);
  });

  // Carved stone steps & flanking temple diyas at front entrance
  const step1 = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.28, 1.4), darkStoneMat);
  step1.position.set(0, 0.14, 5.4);
  const step2 = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.56, 0.95), sandstoneMat);
  step2.position.set(0, 0.28, 4.95);
  [-2.8, 2.8].forEach((dx) => {
    const diyaBase = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.38, 0.95, 8), darkStoneMat);
    diyaBase.position.set(dx, 0.48, 5.2);
    const diyaBowl = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.2, 0.22, 8), bronzeMat);
    diyaBowl.position.set(dx, 1.02, 5.2);
    const diyaFlame = new THREE.Mesh(flameGeo, flameMat);
    diyaFlame.position.set(dx, 1.24, 5.2);
    templeGroup.add(diyaBase, diyaBowl, diyaFlame);
  });

  // Front Mandapa Bell Pavilion with Stepped Pyramid Roof at z = +3.2 local (world 0, -40.8)
  const bellPillarGeo = new THREE.CylinderGeometry(0.22, 0.28, 3.6, 10);
  const bpL = new THREE.Mesh(bellPillarGeo, sandstoneMat);
  bpL.position.set(-2.1, 2.65, 3.2);
  const bpR = new THREE.Mesh(bellPillarGeo, sandstoneMat);
  bpR.position.set(2.1, 2.65, 3.2);
  const bellBeam = new THREE.Mesh(new THREE.BoxGeometry(5.0, 0.36, 0.72), goldTrimMat);
  bellBeam.position.set(0, 4.48, 3.2);
  const mandapaCanopy = new THREE.Mesh(new THREE.ConeGeometry(3.5, 1.45, 4), sandstoneMat);
  mandapaCanopy.rotation.y = Math.PI / 4;
  mandapaCanopy.scale.set(1.1, 1, 0.65);
  mandapaCanopy.position.set(0, 5.35, 3.2);
  const mandapaTip = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 8), goldTrimMat);
  mandapaTip.position.set(0, 6.18, 3.2);

  const bellPivot = new THREE.Group();
  bellPivot.position.set(0, 4.25, 3.2);
  const bellChain = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.9, 6), bronzeMat);
  bellChain.position.y = -0.45;
  const bellBody = new THREE.Mesh(new THREE.ConeGeometry(0.48, 0.72, 14, 1, true), bronzeMat);
  bellBody.position.y = -1.15;
  const bellCrown = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 10), bronzeMat);
  bellCrown.position.y = -0.82;
  const bellClapper = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 10), goldTrimMat);
  bellClapper.position.y = -1.48;
  bellPivot.add(bellChain, bellBody, bellCrown, bellClapper);

  templeGroup.add(
    plinthLower,
    plinth,
    sanctum,
    cornice,
    doorwayFrame,
    doorwayRecess,
    lintel,
    innerLamp,
    shikharaBase,
    shikhara1,
    shikhara2,
    amalaka,
    kalasha,
    step1,
    step2,
    bpL,
    bpR,
    bellBeam,
    mandapaCanopy,
    mandapaTip,
    bellPivot
  );
  templeGroup.position.set(0, 0, -44);
  scene.add(templeGroup);
  boxColliders.push({ x: 0, z: -44, halfW: 6.1, halfD: 5.1, rotY: 0 });
  circleColliders.push({ x: -2.1, z: -40.8, radius: 0.45 }, { x: 2.1, z: -40.8, radius: 0.45 });

  // Sacred Water Pond (Kund) beside Ancient Temple (-13, 0, -44) + Floating Lotus Blossoms
  const kundGroup = new THREE.Group();
  const ghatRim = new THREE.Mesh(new THREE.TorusGeometry(6.8, 0.55, 8, 28), sandstoneMat);
  ghatRim.rotation.x = Math.PI / 2;
  ghatRim.position.y = 0.05;
  const waterDiscGeo = new THREE.CircleGeometry(6.5, 36);
  waterDiscGeo.rotateX(-Math.PI / 2);
  const waterDisc = new THREE.Mesh(waterDiscGeo, waterMat);
  waterDisc.position.y = -0.14;
  kundGroup.add(ghatRim, waterDisc);

  const lotusPadMat = new THREE.MeshStandardMaterial({ color: 0x2f7a38, roughness: 0.7 });
  const lotusBloomMat = new THREE.MeshStandardMaterial({
    color: 0xf9a8d4,
    emissive: 0x9d174d,
    emissiveIntensity: 0.25,
    roughness: 0.45,
  });
  const lotusPadGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.04, 10);
  const lotusBloomGeo = new THREE.SphereGeometry(0.16, 8, 6);
  [
    [-2.4, -1.8],
    [2.1, -2.5],
    [-1.6, 2.7],
    [2.9, 1.6],
    [0.2, 0.6],
  ].forEach(([lx, lz]) => {
    const pad = new THREE.Mesh(lotusPadGeo, lotusPadMat);
    pad.position.set(lx, -0.11, lz);
    const bloom = new THREE.Mesh(lotusBloomGeo, lotusBloomMat);
    bloom.scale.set(1, 0.72, 1);
    bloom.position.set(lx, -0.02, lz);
    kundGroup.add(pad, bloom);
  });
  disposables.push(lotusPadGeo, lotusPadMat, lotusBloomGeo, lotusBloomMat);

  kundGroup.position.set(-13, 0, -44);
  scene.add(kundGroup);
  circleColliders.push({ x: -13, z: -44, radius: 6.6 });
  disposables.push(waterDiscGeo);

  // Second Scenic Pond: East Sanctuary Mirror Pond (28, 0, -82)
  const eastPondGroup = new THREE.Group();
  const eRim = new THREE.Mesh(new THREE.TorusGeometry(7.5, 0.58, 8, 30), sandstoneMat);
  eRim.rotation.x = Math.PI / 2;
  eRim.position.y = 0.05;
  const eWaterGeo = new THREE.CircleGeometry(7.2, 36);
  eWaterGeo.rotateX(-Math.PI / 2);
  const eWater = new THREE.Mesh(eWaterGeo, waterMat);
  eWater.position.y = -0.14;
  eastPondGroup.add(eRim, eWater);
  [
    [-2.8, -1.6],
    [2.6, -2.2],
    [-1.4, 3.1],
    [3.1, 1.8],
    [0.0, -0.4],
  ].forEach(([lx, lz]) => {
    const pad = new THREE.Mesh(lotusPadGeo, lotusPadMat);
    pad.position.set(lx, -0.11, lz);
    const bloom = new THREE.Mesh(lotusBloomGeo, lotusBloomMat);
    bloom.scale.set(1.05, 0.72, 1.05);
    bloom.position.set(lx, -0.02, lz);
    eastPondGroup.add(pad, bloom);
  });
  eastPondGroup.position.set(28, 0, -82);
  scene.add(eastPondGroup);
  circleColliders.push({ x: 28, z: -82, radius: 7.3 });
  disposables.push(eWaterGeo);

  // Far North: Zone 02 Mystery Forest Exit Gate Magical Seal (0, -124)
  const northGateBarrier = new THREE.Mesh(
    new THREE.PlaneGeometry(3.9, 5.3),
    new THREE.MeshStandardMaterial({
      color: initialMissionComplete ? 0x10b981 : 0xef4444,
      emissive: initialMissionComplete ? 0x059669 : 0xdc2626,
      emissiveIntensity: 0.85,
      transparent: true,
      opacity: initialMissionComplete ? 0.22 : 0.48,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  northGateBarrier.position.set(0, 2.65, -124);
  scene.add(northGateBarrier);

  const northGateBeacon = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.62, 0),
    new THREE.MeshStandardMaterial({
      color: initialMissionComplete ? 0x34d399 : 0xf87171,
      emissive: initialMissionComplete ? 0x10b981 : 0xef4444,
      emissiveIntensity: 1.2,
    })
  );
  northGateBeacon.position.set(0, 8.2, -124);
  scene.add(northGateBeacon);

  // =========================================================================
  // 6. SEAMLESS MASSIVE VILLAGE BOUNDARY WALL (268m x 268m — ±134m!)
  // =========================================================================
  const rockWallTemplate = assetLoader.getAsset('rock_wall').scene;
  const wallBox = new THREE.Box3().setFromObject(rockWallTemplate);
  const wallSize = new THREE.Vector3();
  wallBox.getSize(wallSize);
  const safeSpan = Number.isFinite(wallSize.x) && Number.isFinite(wallSize.z)
    ? Math.max(wallSize.x, wallSize.z, 3.2)
    : 6.0;
  const wallScale = 1.68;
  const wallSpacing = Math.max(8.8, Math.min(18.5, safeSpan * wallScale * 0.78));
  const halfBound = 134;
  const wallRotOffset = (wallSize.z > wallSize.x ? Math.PI / 2 : 0) + Math.PI;

  // Low stone plinth beneath rock wall segments so terrain slopes never leave gaps
  const addWallBase = (len: number, x: number, z: number, rotY: number) => {
    const baseGeo = new THREE.BoxGeometry(len, 1.25, 2.2);
    const baseMesh = new THREE.Mesh(baseGeo, sandstoneMat);
    baseMesh.position.set(x, 0.55, z);
    baseMesh.rotation.y = rotY;
    baseMesh.receiveShadow = true;
    scene.add(baseMesh);
    disposables.push(baseGeo);
  };
  addWallBase(270, -halfBound, 0, Math.PI / 2);
  addWallBase(270, halfBound, 0, Math.PI / 2);
  addWallBase(126, -71, -halfBound, 0);
  addWallBase(126, 71, -halfBound, 0);
  addWallBase(126, -71, halfBound, 0);
  addWallBase(126, 71, halfBound, 0);

  // 4 Corner Stone Bastions
  const bastionGeo = new THREE.BoxGeometry(5.2, 6.4, 5.2);
  const bastionCapGeo = new THREE.ConeGeometry(4.1, 2.2, 4);
  disposables.push(bastionGeo, bastionCapGeo);
  [
    [-halfBound, -halfBound],
    [halfBound, -halfBound],
    [-halfBound, halfBound],
    [halfBound, halfBound],
  ].forEach(([bx, bz]) => {
    const bg = new THREE.Group();
    const tower = new THREE.Mesh(bastionGeo, darkStoneMat);
    tower.position.y = 3.2;
    const cap = new THREE.Mesh(bastionCapGeo, sandstoneMat);
    cap.rotation.y = Math.PI / 4;
    cap.position.y = 7.4;
    bg.add(tower, cap);
    bg.position.set(bx, 0, bz);
    scene.add(bg);
    boxColliders.push({ x: bx, z: bz, halfW: 2.75, halfD: 2.75, rotY: 0 });
  });

  const wallMatrices: THREE.Matrix4[] = [];
  const pushWallMatrix = (wx: number, wz: number, rotY: number) => {
    const randScale = 0.98 + Math.abs(Math.sin(wx * 0.31 + wz * 0.17)) * 0.14;
    const randHeight = 0.94 + Math.abs(Math.cos(wx * 0.23 - wz * 0.19)) * 0.26;
    matDummy.position.set(wx, groundHeightAt(wx, wz) - 0.14, wz);
    matDummy.rotation.set(0, rotY + wallRotOffset + Math.sin(wx + wz) * 0.03, 0);
    matDummy.scale.set(wallScale * randScale, wallScale * randHeight, wallScale * randScale);
    matDummy.updateMatrix();
    wallMatrices.push(matDummy.matrix.clone());
  };

  for (let t = -halfBound + 4; t <= halfBound - 4; t += wallSpacing) {
    if (Math.abs(t) > 8.2) pushWallMatrix(t, -halfBound, 0);
    if (Math.abs(t) > 8.2) pushWallMatrix(t, halfBound, Math.PI);
    pushWallMatrix(-halfBound, t, Math.PI / 2);
    pushWallMatrix(halfBound, t, -Math.PI / 2);
  }
  createInstancedFromTemplate(
    rockWallTemplate,
    wallMatrices,
    scene,
    disposables,
    false,
    lodEntries,
    maxLodDist + 55,
    68
  );

  // =========================================================================
  // 7. ROADSIDE PICTISH SYMBOL STONES (INSTANCED ACROSS FULL VILLAGE)
  // =========================================================================
  const stoneTemplate = assetLoader.getAsset('symbol_stone').scene;
  const stoneCoords: [number, number, number][] = [
    [-5.8, 42, 0.3],
    [5.8, 42, -0.3],
    [-5.8, 22, 0.2],
    [5.8, 22, -0.2],
    [-5.8, -20, 0.15],
    [5.8, -20, -0.15],
    [-16, -5.2, 1.5],
    [16, 5.2, -1.5],
    // Outer grand avenue & boulevard stones
    [-5.8, 92, 0.25],
    [5.8, 92, -0.25],
    [-5.8, -88, 0.2],
    [5.8, -88, -0.2],
    [-64, -5.2, 1.4],
    [64, 5.2, -1.4],
    [-74, -58, 0.4],
    [74, 58, -0.4],
  ];
  const stoneMatrices: THREE.Matrix4[] = [];
  stoneCoords.forEach(([sx, sz, rot]) => {
    matDummy.position.set(sx, groundHeightAt(sx, sz), sz);
    matDummy.rotation.set(0, rot, 0);
    matDummy.scale.setScalar(1);
    matDummy.updateMatrix();
    stoneMatrices.push(matDummy.matrix.clone());
    circleColliders.push({ x: sx, z: sz, radius: 0.72 });
  });
  createInstancedFromTemplate(
    stoneTemplate,
    stoneMatrices,
    scene,
    disposables,
    false,
    lodEntries,
    maxLodDist,
    72
  );

  // =========================================================================
  // 7B. SCATTERED GROUND ROCK PILES & SACRED PINK CRYSTALS (SPATIALLY CHUNKED)
  // =========================================================================
  const rockPileCoords: [number, number, number, number][] = [
    [-7.4, 52, 0.3, 1.15],
    [7.4, 52, -0.4, 1.05],
    [-21, -48, 0.7, 1.25],
    [-19, -36, -0.5, 0.95],
    [-7.5, -62, 1.1, 1.15],
    [7.5, -62, -0.8, 1.1],
    [-16, -15, 0.4, 0.9],
    [-31, -8, 1.6, 1.05],
    [16, -27, -0.9, 0.95],
    [25, -14, 0.2, 0.85],
    [-14, 16, 2.1, 1.0],
    [14, 29, -1.2, 1.05],
    [-46, 6, 0.6, 1.2],
    [47, -2, -0.7, 1.15],
    [-12, 108, 0.5, 1.3],
    [12, 108, -0.5, 1.25],
    [-88, 86, 1.1, 1.35],
    [88, 86, -1.1, 1.35],
    [-88, -86, 0.8, 1.4],
    [88, -86, -0.8, 1.35],
    [38, -86, 0.3, 1.15],
    [-12, -116, 0.9, 1.3],
    [12, -116, -0.9, 1.3],
  ];
  const rockMatrices: THREE.Matrix4[] = [];
  rockPileCoords.forEach(([rx, rz, rot, sc]) => {
    matDummy.position.set(rx, groundHeightAt(rx, rz) - 0.06, rz);
    matDummy.rotation.set(0, rot, 0);
    matDummy.scale.setScalar(sc);
    matDummy.updateMatrix();
    rockMatrices.push(matDummy.matrix.clone());
    circleColliders.push({ x: rx, z: rz, radius: 0.62 * sc });
  });
  createInstancedFromTemplate(
    assetLoader.getAsset('rock_pile').scene,
    rockMatrices,
    scene,
    disposables,
    false,
    lodEntries,
    maxLodDist,
    72
  );

  const pinkCrystalCoords: [number, number, number, number][] = [
    [-20.2, -41.5, 0.4, 1.15],
    [-6.8, -50.5, -0.6, 1.05],
    [7.2, -47.5, 0.9, 1.1],
    [-7.2, -37.5, -0.3, 0.95],
    [23.5, -21.5, 0.5, 1.0],
    [-27.5, -16.5, -0.8, 1.05],
    [-14.5, -28.0, 1.2, 1.15],
    [13.5, -10.5, -0.4, 0.9],
    [-12.8, 35.5, 0.7, 1.1],
    [13.2, 35.5, -0.7, 1.1],
    [-95, -8, 0.4, 1.25],
    [-95, 10, -0.5, 1.2],
    [22, -74, 0.6, 1.15],
    [36, -74, -0.8, 1.2],
    [-14, -110, 0.3, 1.25],
    [14, -110, -0.3, 1.25],
    [-46, 86, 1.1, 1.2],
    [46, 86, -1.1, 1.2],
  ];
  const crystalMatrices: THREE.Matrix4[] = [];
  pinkCrystalCoords.forEach(([cx, cz, rot, sc]) => {
    matDummy.position.set(cx, groundHeightAt(cx, cz) - 0.05, cz);
    matDummy.rotation.set(0, rot, 0);
    matDummy.scale.setScalar(sc);
    matDummy.updateMatrix();
    crystalMatrices.push(matDummy.matrix.clone());
    circleColliders.push({ x: cx, z: cz, radius: 0.56 * sc });
  });
  createInstancedFromTemplate(
    assetLoader.getAsset('pink_crystal').scene,
    crystalMatrices,
    scene,
    disposables,
    false,
    lodEntries,
    maxLodDist,
    72
  );

  // =========================================================================
  // 8. MEDIEVAL WOODEN CARTS (INSTANCED) & ANIMATED COW + HAND CART LOOP
  // =========================================================================
  const woodenCartTemplate = assetLoader.getAsset('wooden_cart').scene;
  const parkedCarts: [number, number, number][] = [
    [25, 14, -0.8],
    [-21, -20, 0.6],
    [11, 10, 2.2],
    [82, 14, -0.5],
    [90, -14, 1.1],
    [-16, 86, 0.3],
    [-76, 16, -1.2],
    [20, -74, 2.4],
  ];
  const cartMatrices: THREE.Matrix4[] = [];
  parkedCarts.forEach(([cx, cz, rot]) => {
    matDummy.position.set(cx, groundHeightAt(cx, cz), cz);
    matDummy.rotation.set(0, rot, 0);
    matDummy.scale.setScalar(1);
    matDummy.updateMatrix();
    cartMatrices.push(matDummy.matrix.clone());
    circleColliders.push({ x: cx, z: cz, radius: 1.12 });
  });
  createInstancedFromTemplate(
    woodenCartTemplate,
    cartMatrices,
    scene,
    disposables,
    false,
    lodEntries,
    maxLodDist,
    72
  );

  // Moving Cow pulling Animated Hand Cart on closed village road loop
  const cowAsset = assetLoader.getAsset('cow');
  const handCartAsset = assetLoader.getAsset('hand_cart');
  const cartCowGroup = new THREE.Group();
  const cowPullerGroup = cloneForWorld(cowAsset.scene, true, false);
  const handCartGroup = cloneForWorld(handCartAsset.scene, true, false);
  handCartGroup.scale.setScalar(1.05);
  handCartGroup.rotation.y = Math.PI; // Face cart pull-handles forward (+Z) toward cow's flanks/shoulders
  handCartGroup.position.set(0, 0, -2.55);

  // Wooden hitch shafts connecting cow shoulders cleanly into hand-cart frame
  const shaftGeo = new THREE.CylinderGeometry(0.032, 0.032, 1.55, 6);
  shaftGeo.rotateX(Math.PI / 2);
  const shaftMat = new THREE.MeshStandardMaterial({ color: 0x6b3e1b, roughness: 0.85 });
  [-0.32, 0.32].forEach((sx) => {
    const shaft = new THREE.Mesh(shaftGeo, shaftMat);
    shaft.position.set(sx, 0.78, -0.78);
    cartCowGroup.add(shaft);
  });
  disposables.push(shaftGeo, shaftMat);

  cartCowGroup.add(cowPullerGroup, handCartGroup);
  cartCowGroup.position.set(8.5, 0, 28);
  scene.add(cartCowGroup);

  // Articulated 4-legged walking cow rig (instead of stationary chewing clip!)
  const cowRig: CowRigRuntime = {
    lfHip: createCharBoneRotator(cowPullerGroup, 'Cow_l_FrontLeg_HipSHJnt_5'),
    lfKnee: createCharBoneRotator(cowPullerGroup, 'Cow_l_FrontLeg_Knee1SHJnt_4'),
    rfHip: createCharBoneRotator(cowPullerGroup, 'Cow_r_FrontLeg_HipSHJnt_12'),
    rfKnee: createCharBoneRotator(cowPullerGroup, 'Cow_r_FrontLeg_Knee1SHJnt_11'),
    lhHip: createCharBoneRotator(cowPullerGroup, 'Cow_l_HindLeg_HipSHJnt_34'),
    lhKnee: createCharBoneRotator(cowPullerGroup, 'Cow_l_HindLeg_Knee1SHJnt_33'),
    rhHip: createCharBoneRotator(cowPullerGroup, 'Cow_r_HindLeg_HipSHJnt_40'),
    rhKnee: createCharBoneRotator(cowPullerGroup, 'Cow_r_HindLeg_Knee1SHJnt_39'),
    neck: createCharBoneRotator(cowPullerGroup, 'Cow_Neck_01SHJnt_23'),
    head: createCharBoneRotator(cowPullerGroup, 'Cow_Neck_TopSHJnt_19'),
    tail: createCharBoneRotator(cowPullerGroup, 'Cow_Tail_01_01SHJnt_46'),
  };

  if (handCartAsset.animations.length > 0) {
    const mixer = new THREE.AnimationMixer(handCartGroup);
    const clip =
      THREE.AnimationClip.findByName(handCartAsset.animations, 'Cart_Pull') ?? handCartAsset.animations[0];
    if (clip) {
      const action = mixer.clipAction(clip);
      action.timeScale = 1.45;
      action.play();
    }
    cowMixers.push({ mixer, root: handCartGroup, isCartPuller: true });
  }
  const cartWheelsBone = null;
  const cartBodyBone = null;

  // Grazing Cows peacefully near Ashram & East Artisan Farmstead Pasture
  const grazingCowSpots: [number, number, number, number][] = [
    [-28, -22, 0.9, 0.55],
    [96, 18, -1.2, 0.52],
    [103, 12, 2.1, 0.48],
  ];
  grazingCowSpots.forEach(([gx, gz, gRot, gSpeed]) => {
    const gCow = cloneForWorld(cowAsset.scene, true, false);
    gCow.position.set(gx, groundHeightAt(gx, gz), gz);
    gCow.rotation.y = gRot;
    scene.add(gCow);
    circleColliders.push({ x: gx, z: gz, radius: 1.15 });
    if (cowAsset.animations.length > 0) {
      const mixer = new THREE.AnimationMixer(gCow);
      const clip =
        THREE.AnimationClip.findByName(cowAsset.animations, 'Animation') ?? cowAsset.animations[0];
      const act = mixer.clipAction(clip);
      act.timeScale = gSpeed;
      act.play();
      cowMixers.push({ mixer, root: gCow, isCartPuller: false });
    }
  });

  // =========================================================================
  // 9. TREES (46 SPATIALLY CHUNKED & FRUSTUM-CULLED TREES) & LUSH YARD GRASS
  // =========================================================================
  const treeSpots: { key: string; x: number; z: number; scale: number }[] = [
    // Inner Mandapa, Ashram, Kund & Courtyard
    { key: 'tree_pink', x: -18, z: -28, scale: 1.12 },
    { key: 'tree_ancient', x: -23, z: -44, scale: 1.15 },
    { key: 'tree_emerald', x: 16, z: -40, scale: 1.08 },
    { key: 'tree_pink', x: 12, z: -8, scale: 1.04 },
    { key: 'tree_emerald', x: -12, z: 33, scale: 1.1 },
    { key: 'tree_aspen', x: 12, z: 33, scale: 1.1 },
    { key: 'tree_ancient', x: -51, z: -20, scale: 1.18 },
    { key: 'tree_pink', x: 51, z: -26, scale: 1.18 },
    { key: 'tree_emerald', x: -52, z: 28, scale: 1.15 },
    { key: 'tree_aspen', x: 52, z: 28, scale: 1.2 },
    { key: 'tree_emerald', x: -22, z: -58, scale: 1.18 },
    { key: 'tree_pink', x: 22, z: -58, scale: 1.2 },
    { key: 'tree_ancient', x: -58, z: -56, scale: 1.22 },
    { key: 'tree_emerald', x: 58, z: -56, scale: 1.18 },
    { key: 'tree_emerald', x: -34, z: 5, scale: 1.08 },
    { key: 'tree_aspen', x: 38, z: -38, scale: 1.15 },

    // South Heritage Residential Quarter & Fountain Plaza
    { key: 'tree_emerald', x: -16, z: 68, scale: 1.16 },
    { key: 'tree_pink', x: 16, z: 68, scale: 1.16 },
    { key: 'tree_aspen', x: -15, z: 96, scale: 1.2 },
    { key: 'tree_emerald', x: 15, z: 96, scale: 1.2 },
    { key: 'tree_ancient', x: -46, z: 98, scale: 1.24 },
    { key: 'tree_ancient', x: 46, z: 98, scale: 1.24 },
    { key: 'tree_pink', x: -84, z: 102, scale: 1.22 },
    { key: 'tree_emerald', x: 84, z: 102, scale: 1.22 },

    // West Sakura Botanical Grove & Lotus Pavilion
    { key: 'tree_pink', x: -96, z: -14, scale: 1.24 },
    { key: 'tree_pink', x: -96, z: 14, scale: 1.24 },
    { key: 'tree_pink', x: -74, z: -18, scale: 1.18 },
    { key: 'tree_pink', x: -74, z: 18, scale: 1.18 },
    { key: 'tree_ancient', x: -110, z: -36, scale: 1.28 },
    { key: 'tree_pink', x: -110, z: 36, scale: 1.25 },
    { key: 'tree_emerald', x: -116, z: 0, scale: 1.22 },

    // East Artisan Bazaar, Orchard & Farmstead Pasture
    { key: 'tree_aspen', x: 70, z: -22, scale: 1.18 },
    { key: 'tree_emerald', x: 70, z: 22, scale: 1.18 },
    { key: 'tree_ancient', x: 108, z: -32, scale: 1.26 },
    { key: 'tree_emerald', x: 108, z: 32, scale: 1.24 },
    { key: 'tree_aspen', x: 118, z: -6, scale: 1.22 },
    { key: 'tree_pink', x: 96, z: -64, scale: 1.22 },
    { key: 'tree_aspen', x: 96, z: 64, scale: 1.22 },

    // North Temple Forest Sanctuary & East Sanctuary Mirror Pond
    { key: 'tree_ancient', x: -18, z: -88, scale: 1.25 },
    { key: 'tree_pink', x: 14, z: -92, scale: 1.22 },
    { key: 'tree_emerald', x: 44, z: -84, scale: 1.22 },
    { key: 'tree_ancient', x: -48, z: -96, scale: 1.28 },
    { key: 'tree_pink', x: -18, z: -114, scale: 1.22 },
    { key: 'tree_emerald', x: 18, z: -114, scale: 1.22 },
    { key: 'tree_ancient', x: -92, z: -102, scale: 1.28 },
    { key: 'tree_emerald', x: 92, z: -102, scale: 1.26 },
  ];

  const treeMatricesByKey: Record<string, THREE.Matrix4[]> = {};
  const treeShadowGeo = new THREE.CircleGeometry(2.6, 14);
  treeShadowGeo.rotateX(-Math.PI / 2);
  const treeShadowMat = new THREE.MeshBasicMaterial({
    color: 0x09160a,
    transparent: true,
    opacity: 0.26,
    depthWrite: false,
  });
  const treeShadowInst = new THREE.InstancedMesh(treeShadowGeo, treeShadowMat, treeSpots.length);

  treeSpots.forEach((ts, idx) => {
    const ty = groundHeightAt(ts.x, ts.z);
    matDummy.position.set(ts.x, ty - 0.05, ts.z);
    matDummy.rotation.set(0, idx * 1.1, 0);
    matDummy.scale.setScalar(ts.scale);
    matDummy.updateMatrix();
    if (!treeMatricesByKey[ts.key]) treeMatricesByKey[ts.key] = [];
    treeMatricesByKey[ts.key].push(matDummy.matrix.clone());

    matDummy.position.set(ts.x, ty + 0.03, ts.z);
    matDummy.rotation.set(0, 0, 0);
    matDummy.scale.setScalar(ts.scale);
    matDummy.updateMatrix();
    treeShadowInst.setMatrixAt(idx, matDummy.matrix);

    const colRadius =
      ts.key === 'tree_ancient'
        ? 0.78
        : ts.key === 'tree_emerald' || ts.key === 'tree_pink'
          ? 0.66
          : 0.56;
    circleColliders.push({ x: ts.x, z: ts.z, radius: colRadius });
  });
  treeShadowInst.instanceMatrix.needsUpdate = true;
  treeShadowInst.computeBoundingSphere();
  scene.add(treeShadowInst);
  disposables.push(treeShadowGeo, treeShadowMat, treeShadowInst);

  Object.entries(treeMatricesByKey).forEach(([key, mats]) => {
    createInstancedFromTemplate(
      assetLoader.getAsset(key).scene,
      mats,
      scene,
      disposables,
      false,
      lodEntries,
      maxLodDist + 30,
      72
    );
  });

  // Instanced Real Textured 3D GLB Yard Grass Clumps with subtle GPU wind sway
  const grassUniforms = { uTime: { value: 0 } };
  const grassTemplate = assetLoader.getAsset('yard_grass').scene;
  grassTemplate.updateMatrixWorld(true);
  let grassGeo: THREE.BufferGeometry | null = null;
  let grassMat: THREE.Material | null = null;
  grassTemplate.traverse((obj) => {
    const m = obj as THREE.Mesh;
    if (!grassGeo && m.isMesh && m.geometry) {
      grassGeo = m.geometry.clone();
      grassGeo.applyMatrix4(m.matrixWorld);
      grassGeo.computeBoundingSphere();
      const origMat = Array.isArray(m.material) ? m.material[0] : m.material;
      grassMat = origMat.clone();
    }
  });
  if (!grassGeo || !grassMat) {
    grassGeo = new THREE.ConeGeometry(0.14, 0.55, 4);
    grassGeo.translate(0, 0.27, 0);
    grassMat = new THREE.MeshStandardMaterial({ color: 0x4c9632, roughness: 0.86 });
  }
  (grassMat as THREE.MeshStandardMaterial).onBeforeCompile = (shader) => {
    shader.uniforms.uTime = grassUniforms.uTime;
    shader.vertexShader =
      'uniform float uTime;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
        #include <begin_vertex>
        float instSeed = 0.0;
        #ifdef USE_INSTANCING
          instSeed = instanceMatrix[3][0] * 0.7 + instanceMatrix[3][2] * 0.9;
        #endif
        float sway = sin(uTime * 2.1 + instSeed) * clamp(position.y, 0.0, 1.0) * 0.12;
        transformed.x += sway;
        `
      );
  };
  grassMat.customProgramCacheKey = () => 'mindverse-grass-sway-v4';

  const isClearRoadOrWater = (px: number, pz: number): boolean => {
    if (Math.abs(px) < 5.6 || Math.abs(pz) < 5.6) return true;
    if (Math.abs(Math.abs(px) - 78) < 4.8 && Math.abs(pz) < 84) return true;
    if (Math.abs(Math.abs(pz) - 78) < 4.8 && Math.abs(px) < 84) return true;
    if (Math.hypot(px, pz) < 13.8) return true;
    if (Math.hypot(px, pz - 78) < 12.2) return true; // South Fountain Plaza
    if (Math.hypot(px + 86, pz) < 10.5) return true; // West Sakura Pavilion
    if (Math.hypot(px - 86, pz) < 10.5) return true; // East Artisan Bazaar
    if (Math.hypot(px + 13, pz + 44) < 8.6) return true; // Sacred Kund
    if (Math.hypot(px - 28, pz + 82) < 9.5) return true; // East Sanctuary Mirror Pond
    return false;
  };

  const grassCount = isMobile
    ? quality === 'low'
      ? 90
      : quality === 'medium'
        ? 150
        : 240
    : quality === 'low'
      ? 180
      : quality === 'medium'
        ? 290
        : 420;
  const grassInst = new THREE.InstancedMesh(grassGeo, grassMat, grassCount);
  grassInst.receiveShadow = false;
  const dummy = new THREE.Object3D();
  const colorTmp = new THREE.Color();
  let placedGrass = 0;
  let attempt = 0;
  while (placedGrass < grassCount && attempt < grassCount * 6) {
    attempt++;
    const gx = (Math.sin(attempt * 12.9898) * 0.5 + (Math.random() - 0.5) * 0.5) * 244;
    const gz = (Math.cos(attempt * 78.233) * 0.5 + (Math.random() - 0.5) * 0.5) * 244;
    if (isClearRoadOrWater(gx, gz)) continue;

    dummy.position.set(gx, groundHeightAt(gx, gz), gz);
    dummy.rotation.set(0, Math.random() * Math.PI * 2, 0);
    const sc = 0.55 + Math.random() * 0.38;
    dummy.scale.set(sc, sc * (0.85 + Math.random() * 0.3), sc);
    dummy.updateMatrix();
    grassInst.setMatrixAt(placedGrass, dummy.matrix);
    colorTmp.setHSL(0.25 + (Math.random() - 0.5) * 0.04, 0.46, 0.78 + Math.random() * 0.16);
    grassInst.setColorAt(placedGrass, colorTmp);
    placedGrass++;
  }
  grassInst.count = placedGrass;
  grassInst.instanceMatrix.needsUpdate = true;
  if (grassInst.instanceColor) grassInst.instanceColor.needsUpdate = true;
  grassInst.computeBoundingSphere();
  scene.add(grassInst);
  disposables.push(grassGeo, grassMat, grassInst);

  // Botanical Multi-Floret Aconitum Napellus (Monkshood) Stalk Clusters
  const stalkParts: THREE.BufferGeometry[] = [];
  const mainStem = new THREE.CylinderGeometry(0.012, 0.018, 0.44, 5).toNonIndexed();
  mainStem.translate(0, 0.22, 0);
  stalkParts.push(mainStem);
  for (let leaf = 0; leaf < 3; leaf++) {
    const lf = new THREE.ConeGeometry(0.045, 0.11, 4).toNonIndexed();
    lf.rotateZ(leaf % 2 === 0 ? 1.15 : -1.15);
    lf.rotateY((leaf * Math.PI * 2) / 3);
    lf.translate(Math.cos(leaf * 2.1) * 0.04, 0.1 + leaf * 0.06, Math.sin(leaf * 2.1) * 0.04);
    stalkParts.push(lf);
  }
  const stemGeo = BufferGeometryUtils.mergeGeometries(stalkParts, false);
  stalkParts.forEach((g) => g.dispose());
  const stemMat = new THREE.MeshStandardMaterial({ color: 0x2d6a27, roughness: 0.8 });

  const blossomParts: THREE.BufferGeometry[] = [];
  for (let b = 0; b < 4; b++) {
    const ang = (b * Math.PI * 2) / 4 + 0.3;
    const hood = new THREE.SphereGeometry(0.036, 6, 5).toNonIndexed();
    hood.scale(0.85, 1.25, 1.05);
    hood.translate(Math.cos(ang) * 0.028, 0.3 + b * 0.038, Math.sin(ang) * 0.028);
    blossomParts.push(hood);
  }
  const flowerGeo = BufferGeometryUtils.mergeGeometries(blossomParts, false);
  blossomParts.forEach((g) => g.dispose());
  const flowerMat = new THREE.MeshStandardMaterial({
    color: 0x5b5ce6,
    emissive: 0x26237a,
    emissiveIntensity: 0.25,
    roughness: 0.42,
  });

  const flowerCount = isMobile
    ? quality === 'low'
      ? 45
      : quality === 'medium'
        ? 85
        : 140
    : quality === 'low'
      ? 90
      : quality === 'medium'
        ? 150
        : 220;
  const stemInst = new THREE.InstancedMesh(stemGeo, stemMat, flowerCount);
  const flowerInst = new THREE.InstancedMesh(flowerGeo, flowerMat, flowerCount);
  let placedFlowers = 0;
  for (let i = 0; i < flowerCount * 5 && placedFlowers < flowerCount; i++) {
    const fx = (Math.random() - 0.5) * 240;
    const fz = (Math.random() - 0.5) * 240;
    if (isClearRoadOrWater(fx, fz)) continue;
    dummy.position.set(fx, groundHeightAt(fx, fz), fz);
    dummy.rotation.set(0, Math.random() * Math.PI * 2, 0);
    const s = 0.72 + Math.random() * 0.48;
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    stemInst.setMatrixAt(placedFlowers, dummy.matrix);
    flowerInst.setMatrixAt(placedFlowers, dummy.matrix);
    colorTmp.setHSL(0.67 + (Math.random() - 0.5) * 0.05, 0.72, 0.52 + Math.random() * 0.14);
    flowerInst.setColorAt(placedFlowers, colorTmp);
    placedFlowers++;
  }
  stemInst.count = placedFlowers;
  flowerInst.count = placedFlowers;
  stemInst.instanceMatrix.needsUpdate = true;
  flowerInst.instanceMatrix.needsUpdate = true;
  if (flowerInst.instanceColor) flowerInst.instanceColor.needsUpdate = true;
  stemInst.computeBoundingSphere();
  flowerInst.computeBoundingSphere();
  scene.add(stemInst, flowerInst);
  disposables.push(stemGeo, stemMat, stemInst, flowerGeo, flowerMat, flowerInst);

  // Instanced River Pebbles around BOTH Sacred Kund (-13, -44) & East Mirror Pond (28, -82)
  const pebbleCount = 130;
  const pebbleGeo = new THREE.DodecahedronGeometry(0.24, 0);
  const pebbleMat = new THREE.MeshStandardMaterial({ color: 0x9ca3af, roughness: 0.75 });
  const pebbleInst = new THREE.InstancedMesh(pebbleGeo, pebbleMat, pebbleCount);
  for (let i = 0; i < pebbleCount; i++) {
    const isEastPond = i >= 70;
    const localIdx = isEastPond ? i - 70 : i;
    const localTotal = isEastPond ? 60 : 70;
    const ang = (localIdx / localTotal) * Math.PI * 2 + Math.random() * 0.2;
    const rad = (isEastPond ? 7.6 : 6.9) + Math.random() * 1.4;
    const cx = isEastPond ? 28 : -13;
    const cz = isEastPond ? -82 : -44;
    const px = cx + Math.cos(ang) * rad;
    const pz = cz + Math.sin(ang) * rad;
    dummy.position.set(px, groundHeightAt(px, pz) + 0.04, pz);
    dummy.rotation.set(Math.random(), Math.random(), Math.random());
    dummy.scale.set(0.8 + Math.random() * 0.8, 0.45 + Math.random() * 0.3, 0.8 + Math.random() * 0.8);
    dummy.updateMatrix();
    pebbleInst.setMatrixAt(i, dummy.matrix);
    colorTmp.setScalar(0.55 + Math.random() * 0.35);
    pebbleInst.setColorAt(i, colorTmp);
  }
  pebbleInst.instanceMatrix.needsUpdate = true;
  if (pebbleInst.instanceColor) pebbleInst.instanceColor.needsUpdate = true;
  pebbleInst.computeBoundingSphere();
  scene.add(pebbleInst);
  disposables.push(pebbleGeo, pebbleMat);

  // =========================================================================
  // 10. ATMOSPHERIC GOLDEN POLLEN & SAKURA PETAL MOTES (1 GPU DRAW CALL)
  // =========================================================================
  const particleUniforms = { uTime: { value: 0 } };
  const moteCount = isMobile
    ? quality === 'low'
      ? 55
      : quality === 'medium'
        ? 95
        : 150
    : quality === 'low'
      ? 100
      : quality === 'medium'
        ? 160
        : 220;
  const motePositions = new Float32Array(moteCount * 3);
  const moteSeeds = new Float32Array(moteCount * 2);
  for (let i = 0; i < moteCount; i++) {
    motePositions[i * 3] = (Math.random() - 0.5) * 240;
    motePositions[i * 3 + 1] = 1.2 + Math.random() * 5.6;
    motePositions[i * 3 + 2] = (Math.random() - 0.5) * 240;
    moteSeeds[i * 2] = Math.random() * Math.PI * 2;
    moteSeeds[i * 2 + 1] = i % 3 === 0 ? 1.0 : 0.0; // Mix of sakura pink & sunlit gold motes
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));
  moteGeo.setAttribute('aSeed', new THREE.BufferAttribute(moteSeeds, 2));
  const moteMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: particleUniforms,
    vertexShader: `
      attribute vec2 aSeed;
      uniform float uTime;
      varying float vKind;
      varying float vAlpha;
      void main() {
        vKind = aSeed.y;
        vec3 p = position;
        p.x += sin(uTime * 0.55 + aSeed.x) * 1.4;
        p.y += sin(uTime * 0.8 + aSeed.x * 1.7) * 0.65;
        p.z += cos(uTime * 0.45 + aSeed.x * 1.3) * 1.4;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp(24.0 / max(1.0, -mv.z), 2.5, 7.5);
        vAlpha = smoothstep(75.0, 20.0, -mv.z) * 0.72;
      }
    `,
    fragmentShader: `
      varying float vKind;
      varying float vAlpha;
      void main() {
        float d = length(gl_PointCoord - vec2(0.5));
        if (d > 0.5) discard;
        float soft = smoothstep(0.5, 0.1, d);
        vec3 col = mix(vec3(1.0, 0.86, 0.44), vec3(1.0, 0.68, 0.82), vKind);
        gl_FragColor = vec4(col, soft * vAlpha);
      }
    `,
  });
  const motePoints = new THREE.Points(moteGeo, moteMat);
  motePoints.frustumCulled = false;
  scene.add(motePoints);
  disposables.push(moteGeo, moteMat);

  // =========================================================================
  // 11. 4 VILLAGE NPCS (MAHARAJ RUDRASEN USES RIGGED MEDIEVAL KNIGHT GLB)
  // =========================================================================
  let knightRig: KnightRigRuntime | null = null;
  const knightTemplate = assetLoader.getAsset('npc_knight').scene;
  const npcs: NpcRuntime[] = NPCS.map((def) => {
    if (def.id === 'maharaj_rudrasen') {
      const built = buildKnightNpc(def, knightTemplate, false);
      knightRig = built.rig;
      scene.add(built.npc.group);
      circleColliders.push({ x: def.position[0], z: def.position[2], radius: 0.78 });
      return built.npc;
    }
    const npc = buildArticulatedNpc(def);
    scene.add(npc.group);
    circleColliders.push({ x: def.position[0], z: def.position[2], radius: 0.7 });
    return npc;
  });

  // =========================================================================
  // 12. 3D GOLDEN QUEST WAYPOINT BEACON (GUIDES PLAYER TO ACTIVE OBJECTIVE)
  // =========================================================================
  const questBeaconGroup = new THREE.Group();
  const beamGeo = new THREE.CylinderGeometry(0.28, 0.92, 22, 16, 1, true);
  const beamMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      void main() {
        float fade = pow(1.0 - vUv.y, 1.65) * smoothstep(0.0, 0.08, vUv.y);
        vec3 col = mix(vec3(0.95, 0.72, 0.22), vec3(1.0, 0.95, 0.68), 1.0 - vUv.y);
        gl_FragColor = vec4(col, fade * 0.34);
      }
    `,
  });
  const beaconBeam = new THREE.Mesh(beamGeo, beamMat);
  beaconBeam.position.y = 11;
  questBeaconGroup.add(beaconBeam);

  const ringGeo = new THREE.RingGeometry(1.15, 1.48, 32);
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xf6c953,
    transparent: true,
    opacity: 0.58,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const questBeaconRing = new THREE.Mesh(ringGeo, ringMat);
  questBeaconRing.rotation.x = -Math.PI / 2;
  questBeaconRing.position.y = 0.09;
  questBeaconGroup.add(questBeaconRing);

  const crystalGeo = new THREE.OctahedronGeometry(0.32, 0);
  const crystalMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.25,
    roughness: 0.15,
    metalness: 0.5,
  });
  const questBeaconCrystal = new THREE.Mesh(crystalGeo, crystalMat);
  questBeaconCrystal.position.y = 4.6;
  questBeaconGroup.add(questBeaconCrystal);

  questBeaconGroup.position.set(0, groundHeightAt(0, 0), 0);
  scene.add(questBeaconGroup);
  disposables.push(beamGeo, beamMat, ringGeo, ringMat, crystalGeo, crystalMat);

  // =========================================================================
  // 13. AAA VILLAGE ARCHITECTURE, MOUNTAIN SKYLINE, GOD-RAYS & LIVING WILDLIFE
  // =========================================================================
  const villageAtmosphere = buildVillageDecorations({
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
  });

  // Free temporary GLB template caches now that scene instantiation is complete!
  assetLoader.disposeTemplates();

  return {
    colliders,
    npcs,
    knightRig,
    skyMesh,
    skyUniforms,
    particleUniforms,
    scrollGroup,
    scrollCaseMesh,
    scrollInnerMesh,
    bellPivot,
    bellAnchor: new THREE.Vector3(0, 0, -40.8),
    northGateBarrier,
    northGateBeacon,
    relicCore,
    waterUniforms,
    grassUniforms,
    lodEntries,
    windTrees,
    cowMixers,
    cowRig,
    cartWheelsBone,
    cartBodyBone,
    cartCowGroup,
    cartPullerGroup: cowPullerGroup,
    handCartGroup,
    cowStopRequested: false,
    cowProgress: 0,
    bellSwingAngle: 0,
    bellSwingVel: 0,
    questBeaconGroup,
    questBeaconRing,
    questBeaconCrystal,
    villageAtmosphere,
    dispose: () => {
      villageAtmosphere.dispose();
      disposables.forEach((d) => d.dispose());
    },
  };
}
