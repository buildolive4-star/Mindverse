import * as THREE from 'three';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { buildProceduralFallback } from './AssetLoader';
import { AudioManager } from './AudioManager';
import { groundHeightAt } from './Materials';
import type { WorldColliders } from './WorldBuilder';

interface MixamoBoneRig {
  hips?: THREE.Bone;
  spine?: THREE.Bone;
  spine1?: THREE.Bone;
  spine2?: THREE.Bone;
  neck?: THREE.Bone;
  head?: THREE.Bone;
  leftUpLeg?: THREE.Bone;
  leftLeg?: THREE.Bone;
  leftFoot?: THREE.Bone;
  rightUpLeg?: THREE.Bone;
  rightLeg?: THREE.Bone;
  rightFoot?: THREE.Bone;
  leftArm?: THREE.Bone;
  leftForeArm?: THREE.Bone;
  rightArm?: THREE.Bone;
  rightForeArm?: THREE.Bone;
}

interface BoneRestData {
  restLocalQuat: THREE.Quaternion;
  restWorldQuat: THREE.Quaternion;
  restWorldInv: THREE.Quaternion;
}

const _euler = new THREE.Euler();
const _worldDelta = new THREE.Quaternion();
const _localDelta = new THREE.Quaternion();
const _targetQuat = new THREE.Quaternion();
const _moveDir = new THREE.Vector3();

export class HeroController {
  public readonly group = new THREE.Group();
  public readonly position = new THREE.Vector3(0, 0.2, 50);
  public readonly velocity = new THREE.Vector3();
  public yaw = Math.PI; // Facing North (-Z) toward Mandapa Square
  public isGrounded = true;

  private modelRoot: THREE.Group;
  private rig: MixamoBoneRig = {};
  private restMap = new Map<THREE.Bone, BoneRestData>();
  private isProceduralFallback = false;
  private stridePhase = 0;
  private animBlendSpeed = 0;
  private jumpCoyoteTimer = 0;
  private jumpBufferTimer = 0;
  private landingSquash = 0;
  private wasGrounded = true;
  private wasRunning = false;
  private readonly playerRadius = 0.48;
  private readonly gravity = -21.0;
  private readonly walkSpeed = 7.6;
  private readonly runSpeed = 13.2;

  constructor(heroTemplate: THREE.Group, initialPos: [number, number, number], initialYaw: number) {
    this.position.set(initialPos[0], initialPos[1], initialPos[2]);
    this.yaw = initialYaw;

    let cloned = SkeletonUtils.clone(heroTemplate) as THREE.Group;
    cloned.updateMatrixWorld(true);
    let meshCount = 0;
    cloned.traverse((obj) => {
      const m = obj as THREE.Mesh;
      if (m.isMesh) {
        meshCount++;
        m.castShadow = true;
        m.receiveShadow = true;
        m.frustumCulled = false;
        const sk = obj as THREE.SkinnedMesh;
        if (sk.isSkinnedMesh && sk.skeleton) {
          sk.skeleton.pose();
          sk.skeleton.update();
        }
      }
    });

    const checkBox = new THREE.Box3().setFromObject(cloned);
    const checkSize = new THREE.Vector3();
    checkBox.getSize(checkSize);
    if (meshCount === 0 || checkBox.isEmpty() || checkSize.y < 0.35 || checkSize.y > 6.0) {
      cloned = buildProceduralFallback('hero').scene;
      this.isProceduralFallback = true;
    }

    this.modelRoot = cloned;

    // Contact shadow disc grounded under Aryaveer
    const shadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.45, 16),
      new THREE.MeshBasicMaterial({ color: 0x050814, transparent: true, opacity: 0.42, depthWrite: false })
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.025;

    this.group.add(this.modelRoot, shadow);
    this.group.position.copy(this.position);
    this.group.rotation.y = this.yaw;

    this.inspectMixamoSkeleton();
  }

  private inspectMixamoSkeleton(): void {
    // Capture rest pose world quaternions with group temporarily at identity
    const savedPos = this.group.position.clone();
    const savedRot = this.group.rotation.clone();
    this.group.position.set(0, 0, 0);
    this.group.rotation.set(0, 0, 0);
    this.group.updateMatrixWorld(true);

    const bones: THREE.Bone[] = [];
    this.modelRoot.traverse((obj) => {
      if ((obj as THREE.Bone).isBone) {
        bones.push(obj as THREE.Bone);
      }
    });

    if (bones.length === 0) {
      this.isProceduralFallback = true;
    }

    const findBone = (patterns: string[]): THREE.Bone | undefined => {
      for (const p of patterns) {
        const match = bones.find((b) => {
          const n = b.name.toLowerCase();
          return n.endsWith(p) || n.includes(p);
        });
        if (match) return match;
      }
      return undefined;
    };

    this.rig = {
      hips: findBone(['hips']),
      spine: findBone(['spine']),
      spine1: findBone(['spine1']),
      spine2: findBone(['spine2']),
      neck: findBone(['neck']),
      head: findBone(['head']),
      leftUpLeg: findBone(['leftupleg', 'thigh_l', 'upleg_l']),
      leftLeg: findBone(['leftleg', 'calf_l', 'shin_l']),
      leftFoot: findBone(['leftfoot', 'foot_l']),
      rightUpLeg: findBone(['rightupleg', 'thigh_r', 'upleg_r']),
      rightLeg: findBone(['rightleg', 'calf_r', 'shin_r']),
      rightFoot: findBone(['rightfoot', 'foot_r']),
      leftArm: findBone(['leftarm', 'upperarm_l']),
      leftForeArm: findBone(['leftforearm', 'lowerarm_l']),
      rightArm: findBone(['rightarm', 'upperarm_r']),
      rightForeArm: findBone(['rightforearm', 'lowerarm_r']),
    };

    bones.forEach((b) => {
      const restLocalQuat = b.quaternion.clone();
      const restWorldQuat = new THREE.Quaternion();
      b.getWorldQuaternion(restWorldQuat);
      const restWorldInv = restWorldQuat.clone().invert();
      this.restMap.set(b, { restLocalQuat, restWorldQuat, restWorldInv });
    });

    this.group.position.copy(savedPos);
    this.group.rotation.copy(savedRot);
    this.group.updateMatrixWorld(true);
  }

  public requestJump(): void {
    this.jumpBufferTimer = 0.14;
  }

  /**
   * Applies an anatomical rotation (rx = pitch around character right/left X,
   * ry = yaw around up Y, rz = roll around forward Z) in CHARACTER SPACE so
   * limbs always bend biologically regardless of Mixamo local bone axis roll!
   * Note: Character faces +Z in rest space (+Y up, +X character's left).
   * - Pitching a downward limb (-Y) forward (+Z) is NEGATIVE rx.
   * - Bending knee backward (-Z) is POSITIVE rx (never negative!).
   * - Dropping Left Arm (+X) down toward -Y is NEGATIVE rz.
   * - Dropping Right Arm (-X) down toward -Y is POSITIVE rz.
   */
  private applyAnatomicalOffset(
    bone: THREE.Bone | undefined,
    rx: number,
    ry: number,
    rz: number,
    slerpAlpha: number
  ): void {
    if (!bone) return;
    const data = this.restMap.get(bone);
    if (!data) return;

    _euler.set(rx, ry, rz, 'YXZ');
    _worldDelta.setFromEuler(_euler);

    // deltaLocal = restWorldInv * worldDelta * restWorldQuat
    _localDelta.copy(data.restWorldInv).multiply(_worldDelta).multiply(data.restWorldQuat);
    // target = restLocalQuat * deltaLocal
    _targetQuat.copy(data.restLocalQuat).multiply(_localDelta);

    bone.quaternion.slerp(_targetQuat, slerpAlpha);
  }

  public update(
    dt: number,
    elapsed: number,
    inputX: number,
    inputY: number,
    cameraYaw: number,
    isSprintHeld: boolean,
    colliders: WorldColliders,
    missionComplete: boolean,
    audio: AudioManager
  ): void {
    const inputMag = Math.min(1, Math.hypot(inputX, inputY));

    // Convert camera-relative 2D input into world XZ direction
    const sinCam = Math.sin(cameraYaw);
    const cosCam = Math.cos(cameraYaw);
    const camForwardX = -sinCam;
    const camForwardZ = -cosCam;
    const camRightX = cosCam;
    const camRightZ = -sinCam;

    _moveDir.set(
      camRightX * inputX + camForwardX * inputY,
      0,
      camRightZ * inputX + camForwardZ * inputY
    );
    const hasMoveInput = _moveDir.lengthSq() > 0.002;
    if (hasMoveInput) {
      _moveDir.normalize();
    }

    const wantRun = isSprintHeld || inputMag > 0.78;
    const targetSpeed = hasMoveInput ? (wantRun ? this.runSpeed : this.walkSpeed) * Math.max(0.45, inputMag) : 0;
    this.wasRunning = wantRun && targetSpeed > 6.0;

    // Horizontal ground & air movement
    if (this.isGrounded) {
      this.jumpCoyoteTimer = 0.12;
      const accel = hasMoveInput ? 16.0 : 14.0;
      this.velocity.x = THREE.MathUtils.damp(this.velocity.x, _moveDir.x * targetSpeed, accel, dt);
      this.velocity.z = THREE.MathUtils.damp(this.velocity.z, _moveDir.z * targetSpeed, accel, dt);
    } else {
      this.jumpCoyoteTimer = Math.max(0, this.jumpCoyoteTimer - dt);
      if (hasMoveInput) {
        this.velocity.x = THREE.MathUtils.damp(this.velocity.x, _moveDir.x * Math.max(targetSpeed, 4.8), 2.8, dt);
        this.velocity.z = THREE.MathUtils.damp(this.velocity.z, _moveDir.z * Math.max(targetSpeed, 4.8), 2.8, dt);
      }
    }

    // Jump with guaranteed forward horizontal leap momentum (even from standstill)
    this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);
    if (this.jumpBufferTimer > 0 && this.jumpCoyoteTimer > 0) {
      this.jumpBufferTimer = 0;
      this.jumpCoyoteTimer = 0;
      this.isGrounded = false;
      this.velocity.y = 7.8;

      const horizSpeed = Math.hypot(this.velocity.x, this.velocity.z);
      const launchDirX = hasMoveInput ? _moveDir.x : Math.sin(this.yaw);
      const launchDirZ = hasMoveInput ? _moveDir.z : Math.cos(this.yaw);

      const minLeapSpeed = 5.0;
      if (horizSpeed < minLeapSpeed) {
        this.velocity.x = launchDirX * minLeapSpeed;
        this.velocity.z = launchDirZ * minLeapSpeed;
      } else {
        this.velocity.x *= 1.1;
        this.velocity.z *= 1.1;
      }
      audio.playJump();
    }

    // Gravity integration
    this.velocity.y += this.gravity * dt;
    this.position.x += this.velocity.x * dt;
    this.position.y += this.velocity.y * dt;
    this.position.z += this.velocity.z * dt;

    // Full 280m x 280m village perimeter clamp (freely explore everywhere; only North Gate doorway seals before Mission 05)
    const maxX = 129.5;
    const minZ = -129.5;
    const maxZ = 129.5;
    const r = this.playerRadius;

    for (let pass = 0; pass < 2; pass++) {
      // 1. Oriented Bounding Box (houses, temple plinth, market stalls, bastions)
      for (let i = 0; i < colliders.boxes.length; i++) {
        const b = colliders.boxes[i];
        const dx = this.position.x - b.x;
        const dz = this.position.z - b.z;
        if (Math.abs(dx) > 14 || Math.abs(dz) > 14) continue;
        const cosR = Math.cos(b.rotY);
        const sinR = Math.sin(b.rotY);
        // World -> local box coordinates (inverse Y rotation by -rotY)
        const lx = dx * cosR - dz * sinR;
        const lz = dx * sinR + dz * cosR;

        const cx = THREE.MathUtils.clamp(lx, -b.halfW, b.halfW);
        const cz = THREE.MathUtils.clamp(lz, -b.halfD, b.halfD);
        const ex = lx - cx;
        const ez = lz - cz;
        const dSq = ex * ex + ez * ez;

        let pushLx = 0;
        let pushLz = 0;
        if (dSq > 1e-8 && dSq < r * r) {
          const dist = Math.sqrt(dSq);
          const push = r - dist;
          pushLx = (ex / dist) * push;
          pushLz = (ez / dist) * push;
        } else if (dSq <= 1e-8) {
          // Center somehow inside box: push out along nearest face
          const penX = b.halfW - Math.abs(lx) + r;
          const penZ = b.halfD - Math.abs(lz) + r;
          if (penX < penZ) {
            pushLx = lx >= 0 ? penX : -penX;
          } else {
            pushLz = lz >= 0 ? penZ : -penZ;
          }
        }

        if (pushLx !== 0 || pushLz !== 0) {
          // Local -> world push vector (+rotY)
          this.position.x += pushLx * cosR + pushLz * sinR;
          this.position.z += -pushLx * sinR + pushLz * cosR;
        }
      }

      // 2. Circular colliders (trees, pillars, pond, carts, NPCs)
      for (let i = 0; i < colliders.circles.length; i++) {
        const c = colliders.circles[i];
        const dx = this.position.x - c.x;
        const dz = this.position.z - c.z;
        if (Math.abs(dx) > 6 || Math.abs(dz) > 6) continue;
        const minDist = c.radius + r;
        const distSq = dx * dx + dz * dz;
        if (distSq < minDist * minDist && distSq > 1e-6) {
          const dist = Math.sqrt(distSq);
          const push = minDist - dist;
          this.position.x += (dx / dist) * push;
          this.position.z += (dz / dist) * push;
        }
      }

      // Block only the sealed North Gate archway doorway itself until Mission 05 is done
      if (!missionComplete && Math.abs(this.position.x) < 3.4 && this.position.z < -122.2) {
        this.position.z = -122.2;
      }

      // Re-clamp perimeter after push-out so corners cannot push hero past boundary walls
      this.position.x = THREE.MathUtils.clamp(this.position.x, -maxX, maxX);
      this.position.z = THREE.MathUtils.clamp(this.position.z, minZ, maxZ);
    }

    // Ground snap & landing impact cushion
    const floorY = groundHeightAt(this.position.x, this.position.z);
    if (this.position.y <= floorY) {
      if (!this.wasGrounded && this.velocity.y < -3.0) {
        this.landingSquash = 0.22;
        audio.playFootstep(true, true);
      }
      this.position.y = floorY;
      this.velocity.y = 0;
      this.isGrounded = true;
    } else if (this.position.y > floorY + 0.08) {
      this.isGrounded = false;
    }
    this.wasGrounded = this.isGrounded;
    this.landingSquash = Math.max(0, this.landingSquash - dt);

    // Smooth character facing yaw toward movement direction
    const planarSpeed = Math.hypot(this.velocity.x, this.velocity.z);
    if (hasMoveInput && planarSpeed > 0.35) {
      const targetYaw = Math.atan2(_moveDir.x, _moveDir.z);
      let diff = targetYaw - this.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.yaw += diff * (1 - Math.exp(-14.5 * dt));
    }

    this.group.position.copy(this.position);
    this.group.rotation.y = this.yaw;

    // Footstep SFX
    if (this.isGrounded && planarSpeed > 1.2) {
      const onStone =
        Math.abs(this.position.x) < 3.8 ||
        Math.abs(this.position.z) < 3.8 ||
        Math.abs(Math.abs(this.position.x) - 78) < 3.4 ||
        Math.abs(Math.abs(this.position.z) - 78) < 3.4 ||
        Math.hypot(this.position.x, this.position.z) < 12.2 ||
        Math.hypot(this.position.x, this.position.z - 78) < 11.2;
      audio.playFootstep(onStone, this.wasRunning);
    }

    this.updateProceduralAnimation(dt, elapsed, planarSpeed);
  }

  private updateProceduralAnimation(dt: number, elapsed: number, planarSpeed: number): void {
    this.animBlendSpeed = THREE.MathUtils.damp(this.animBlendSpeed, planarSpeed, 10, dt);
    const normSpeed = THREE.MathUtils.clamp(this.animBlendSpeed / this.runSpeed, 0, 1);
    const alpha = 1 - Math.exp(-14 * dt);

    if (this.isProceduralFallback) {
      // Lightweight bounce & tilt for procedural fallback hero
      if (!this.isGrounded) {
        this.modelRoot.rotation.x = THREE.MathUtils.damp(this.modelRoot.rotation.x, 0.18, 10, dt);
      } else if (normSpeed > 0.05) {
        this.stridePhase += dt * THREE.MathUtils.lerp(7, 11, normSpeed);
        this.modelRoot.position.y = Math.abs(Math.sin(this.stridePhase)) * 0.08 * normSpeed;
        this.modelRoot.rotation.x = THREE.MathUtils.damp(this.modelRoot.rotation.x, 0.12 * normSpeed, 10, dt);
      } else {
        this.modelRoot.position.y = THREE.MathUtils.damp(this.modelRoot.position.y, 0, 10, dt);
        this.modelRoot.rotation.x = THREE.MathUtils.damp(this.modelRoot.rotation.x, 0, 10, dt);
      }
      return;
    }

    // Airborne leap pose (anatomically sound: knees tucked forward/bent back, arms swept cleanly)
    if (!this.isGrounded) {
      const up = this.velocity.y > 0;
      this.modelRoot.position.y = THREE.MathUtils.damp(this.modelRoot.position.y, 0, 10, dt);
      this.applyAnatomicalOffset(this.rig.spine, up ? 0.14 : 0.22, 0, 0, alpha);
      this.applyAnatomicalOffset(this.rig.head, up ? -0.1 : 0.05, 0, 0, alpha);
      // Lead knee tucked up (-rx), trail leg extended slightly back (+rx), knees bent backward (+rx)
      this.applyAnatomicalOffset(this.rig.leftUpLeg, -0.7, 0, 0.03, alpha);
      this.applyAnatomicalOffset(this.rig.leftLeg, 0.96, 0, 0, alpha);
      this.applyAnatomicalOffset(this.rig.rightUpLeg, 0.3, 0, -0.03, alpha);
      this.applyAnatomicalOffset(this.rig.rightLeg, 0.45, 0, 0, alpha);
      // Arms raised forward & out cleanly with elbows bent forward (-ry left, +ry right)
      this.applyAnatomicalOffset(this.rig.leftArm, -0.58, 0, -0.68, alpha);
      this.applyAnatomicalOffset(this.rig.rightArm, -0.58, 0, 0.68, alpha);
      this.applyAnatomicalOffset(this.rig.leftForeArm, 0, -0.65, 0, alpha);
      this.applyAnatomicalOffset(this.rig.rightForeArm, 0, 0.65, 0, alpha);
      return;
    }

    // Landing cushion recovery
    if (this.landingSquash > 0.01) {
      const sq = this.landingSquash / 0.22;
      this.modelRoot.position.y = -0.14 * sq;
      this.applyAnatomicalOffset(this.rig.spine, 0.22 * sq, 0, 0, alpha);
      this.applyAnatomicalOffset(this.rig.leftUpLeg, -0.35 * sq, 0, 0, alpha);
      this.applyAnatomicalOffset(this.rig.leftLeg, 0.65 * sq, 0, 0, alpha);
      this.applyAnatomicalOffset(this.rig.rightUpLeg, -0.35 * sq, 0, 0, alpha);
      this.applyAnatomicalOffset(this.rig.rightLeg, 0.65 * sq, 0, 0, alpha);
      this.applyAnatomicalOffset(this.rig.leftArm, -0.18 * sq, 0, -1.16, alpha);
      this.applyAnatomicalOffset(this.rig.rightArm, -0.18 * sq, 0, 1.16, alpha);
      this.applyAnatomicalOffset(this.rig.leftForeArm, 0, -0.45 * sq, 0, alpha);
      this.applyAnatomicalOffset(this.rig.rightForeArm, 0, 0.45 * sq, 0, alpha);
      return;
    }

    // Idle Breathing (arms relaxed naturally by sides, slight athletic stance)
    if (normSpeed < 0.05) {
      const breath = Math.sin(elapsed * 2.0);
      this.modelRoot.position.y = THREE.MathUtils.damp(this.modelRoot.position.y, 0, 10, dt);
      this.applyAnatomicalOffset(this.rig.hips, 0, 0, 0, alpha);
      this.applyAnatomicalOffset(this.rig.spine, breath * 0.02, 0, 0, alpha);
      this.applyAnatomicalOffset(this.rig.spine2, breath * 0.025, 0, 0, alpha);
      this.applyAnatomicalOffset(this.rig.head, Math.sin(elapsed * 0.9) * 0.025, Math.sin(elapsed * 0.5) * 0.05, 0, alpha);

      this.applyAnatomicalOffset(this.rig.leftUpLeg, 0, 0, 0.025, alpha);
      this.applyAnatomicalOffset(this.rig.leftLeg, 0.04, 0, 0, alpha);
      this.applyAnatomicalOffset(this.rig.rightUpLeg, 0, 0, -0.025, alpha);
      this.applyAnatomicalOffset(this.rig.rightLeg, 0.04, 0, 0, alpha);

      // Arms resting naturally down along sides (A-pose drop: leftArm -rz, rightArm +rz)
      this.applyAnatomicalOffset(this.rig.leftArm, -0.04, 0, -1.26 + breath * 0.02, alpha);
      this.applyAnatomicalOffset(this.rig.rightArm, -0.04, 0, 1.26 - breath * 0.02, alpha);
      this.applyAnatomicalOffset(this.rig.leftForeArm, 0, -0.22, 0, alpha);
      this.applyAnatomicalOffset(this.rig.rightForeArm, 0, 0.22, 0, alpha);
      return;
    }

    // Anatomically Accurate Walk / Run Cycle
    const freq = THREE.MathUtils.lerp(7.2, 11.8, normSpeed);
    this.stridePhase += dt * freq;
    const s = Math.sin(this.stridePhase);
    const c = Math.cos(this.stridePhase);

    const legSwing = THREE.MathUtils.lerp(0.46, 0.82, normSpeed);
    const armSwing = THREE.MathUtils.lerp(0.38, 0.78, normSpeed);
    const kneeFlexMax = THREE.MathUtils.lerp(0.65, 1.15, normSpeed);

    // Natural center-of-mass stride bob
    this.modelRoot.position.y = Math.abs(c) * 0.05 * normSpeed;

    // Slight forward athletic lean & counter-yaw hip/spine twist
    this.applyAnatomicalOffset(this.rig.hips, 0, s * 0.06 * normSpeed, 0, alpha);
    this.applyAnatomicalOffset(this.rig.spine, 0.08 + normSpeed * 0.14, -s * 0.08 * normSpeed, 0, alpha);
    this.applyAnatomicalOffset(this.rig.head, -(0.05 + normSpeed * 0.08), s * 0.04, 0, alpha);

    // Thighs swing forward (-rx) and back (+rx)
    this.applyAnatomicalOffset(this.rig.leftUpLeg, -s * legSwing, 0, 0.02, alpha);
    this.applyAnatomicalOffset(this.rig.rightUpLeg, s * legSwing, 0, -0.02, alpha);

    // Knees ONLY bend backward (+rx >= 0) during leg lift!
    const leftKnee = Math.max(0.05, Math.max(0, c) * kneeFlexMax + Math.max(0, s) * 0.28);
    const rightKnee = Math.max(0.05, Math.max(0, -c) * kneeFlexMax + Math.max(0, -s) * 0.28);
    this.applyAnatomicalOffset(this.rig.leftLeg, leftKnee, 0, 0, alpha);
    this.applyAnatomicalOffset(this.rig.rightLeg, rightKnee, 0, 0, alpha);

    // Feet flex slightly on push-off
    this.applyAnatomicalOffset(this.rig.leftFoot, -s * 0.18, 0, 0, alpha);
    this.applyAnatomicalOffset(this.rig.rightFoot, s * 0.18, 0, 0, alpha);

    // Arms hang down (-rz / +rz) and swing opposite to legs!
    // Left leg forward (s > 0) -> left arm back (+rx), right arm forward (-rx)
    this.applyAnatomicalOffset(this.rig.leftArm, s * armSwing, 0, -1.24, alpha);
    this.applyAnatomicalOffset(this.rig.rightArm, -s * armSwing, 0, 1.24, alpha);

    // Elbows bend strictly FORWARD (leftForeArm: -ry, rightForeArm: +ry), bending deeper on forward swing
    const leftElbowBend = 0.28 + Math.max(0, -s) * 0.65 * normSpeed;
    const rightElbowBend = 0.28 + Math.max(0, s) * 0.65 * normSpeed;
    this.applyAnatomicalOffset(this.rig.leftForeArm, 0, -leftElbowBend, 0, alpha);
    this.applyAnatomicalOffset(this.rig.rightForeArm, 0, rightElbowBend, 0, alpha);
  }
}
