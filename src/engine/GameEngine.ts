import * as THREE from 'three';
import type {
  GraphicsQuality,
  InteractionTarget,
  PlayerHudState,
  SaveData,
} from '../types/game';
import { computeLevelFromXp, LANDMARKS, NPCS } from '../data/gameData';
import { AssetLoader } from './AssetLoader';
import { AudioManager } from './AudioManager';
import { HeroController } from './HeroController';
import { createStudioEnvironment, detectSoftwareGl, groundHeightAt } from './Materials';
import { applyCharRotation, buildAncientVillageWorld, type WorldRefs } from './WorldBuilder';

export interface EngineCallbacks {
  onHudUpdate: (hud: PlayerHudState) => void;
  onInteractionTargetChange: (target: InteractionTarget | null) => void;
  onTaskCompleted: (taskId: number) => void;
  onMissionChallenge: (taskId: number) => void;
  onNpcDialogue: (npcId: string) => void;
  onScrollCollected: () => void;
  onBellRung: () => void;
  onToast: (message: string) => void;
  onGateLockedFeedback: () => void;
  onIntroComplete?: () => void;
}

const _camTarget = new THREE.Vector3();
const _desiredCamPos = new THREE.Vector3();
const _cowPos = new THREE.Vector3();
const _cowNext = new THREE.Vector3();
const _cowForward = new THREE.Vector3();
const _toPlayer = new THREE.Vector3();
const _toPlayerDir = new THREE.Vector3();

// Closed rectangular road loop around Mandapa Square for the Cow + Animated Hand Cart
const COW_LOOP_POINTS: [number, number][] = [
  [8.5, 34],
  [8.5, -30],
  [-8.5, -30],
  [-8.5, 34],
];

export class GameEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private audio: AudioManager;
  private quality: GraphicsQuality;
  private isSoftwareGl: boolean;
  private isMobileDevice: boolean;
  private dynamicDpr = 1;
  private targetDprCap = 1.15;
  private fpsAccumTime = 0;
  private fpsFrames = 0;
  private lastHudSignature = '';

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private sunLight: THREE.DirectionalLight;
  private envTex: THREE.Texture | null = null;
  private world: WorldRefs;
  private hero: HeroController;

  private clock = new THREE.Clock();
  private elapsed = 0;
  private frameId = 0;
  private isDisposed = false;
  private isPaused = false;
  private isModalOpen = false;
  private frameCounter = 0;

  // Input state
  private keys = new Set<string>();
  private joyX = 0;
  private joyY = 0;
  private sprintToggle = false;

  // Camera third-person state
  private cameraYaw = Math.PI;
  private cameraPitch = 0.28;
  private cameraDist = 6.2;
  private baseFov = 58;
  private currentFov = 58;
  private manualOrbitGrace = 0;
  private smoothCamPos = new THREE.Vector3();
  private smoothLookAt = new THREE.Vector3();

  // Cinematic 3D Village Arrival Intro camera sweep
  private introActive = true;
  private introElapsed = 0;
  private readonly introDuration = 2.6;

  // Game progress mirror
  private completedTaskIds = new Set<number>();
  private promptedTaskIds = new Set<number>();
  private scrollCollected = false;
  private bellRung = false;
  private missionComplete = false;
  private xp = 0;
  private hp = 100;
  private coins = 0;
  private lastCowbellTime = 0;
  private cowSpeedFactor = 1;
  private cowWalkPhase = 0;
  private cartWheelAngle = 0;
  private knightSalute = 0;
  private currentTarget: InteractionTarget | null = null;
  private lastHudEmit = 0;
  private lastSavePosTime = 0;

  private resizeObserver: ResizeObserver | null = null;
  private onContextLostBound: (e: Event) => void;
  private onContextRestoredBound: () => void;

  // Bound event listeners
  private onResizeBound: () => void;
  private onKeyDownBound: (e: KeyboardEvent) => void;
  private onKeyUpBound: (e: KeyboardEvent) => void;
  private onVisibilityBound: () => void;
  private onBlurBound: () => void;
  private onFocusBound: () => void;

  constructor(
    container: HTMLElement,
    assetLoader: AssetLoader,
    audio: AudioManager,
    saveData: SaveData,
    callbacks: EngineCallbacks
  ) {
    this.container = container;
    this.callbacks = callbacks;
    this.audio = audio;
    this.quality = saveData.quality;
    this.isSoftwareGl = detectSoftwareGl();

    saveData.completedTaskIds.forEach((id) => this.completedTaskIds.add(id));
    this.scrollCollected = saveData.scrollCollected;
    this.bellRung = saveData.bellRung;
    this.missionComplete = this.completedTaskIds.size >= 5;
    this.xp = saveData.xp;
    this.hp = saveData.hp;
    this.coins = saveData.coins ?? 0;

    const cw = Math.max(1, container.clientWidth || window.innerWidth);
    const ch = Math.max(1, container.clientHeight || window.innerHeight);
    const isMobile = cw < 900 || 'ontouchstart' in window;
    this.isMobileDevice = isMobile;

    // Renderer setup: avoid costly 4x MSAA on mobile low/medium so Android WebView runs silky smooth
    const useAntialias =
      !this.isSoftwareGl && (this.quality === 'high' || (!isMobile && this.quality !== 'low'));
    this.renderer = new THREE.WebGLRenderer({
      antialias: useAntialias,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    this.applyQualityToRenderer();
    this.renderer.setSize(cw, ch);

    container.innerHTML = '';
    container.appendChild(this.renderer.domElement);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';

    // Scene & Crisp Daylight Horizon Mist (seamless open sky fade with zero ugly outer hills)
    this.scene = new THREE.Scene();
    const skyColor = new THREE.Color(0xd2e9fb);
    this.scene.background = skyColor;
    this.scene.fog = new THREE.Fog(0xcde5fa, 138, 330);

    this.envTex = createStudioEnvironment(this.renderer, this.scene);
    this.scene.environmentIntensity = 0.54;

    // Camera (wider vertical FOV in portrait so village & hero frame naturally)
    const aspect = cw / ch;
    this.baseFov = aspect < 1 ? 64 : 54;
    this.currentFov = this.baseFov;
    this.camera = new THREE.PerspectiveCamera(this.baseFov, aspect, 0.25, 620);

    // High-Contrast Natural Daylight PBR Rig (deep crisp shadows, rich textures, zero flat haze)
    const ambient = new THREE.AmbientLight(0xf6f9ff, 0.18);
    this.scene.add(ambient);

    const hemi = new THREE.HemisphereLight(0xb8e0ff, 0x4d6b3c, 0.72);
    this.scene.add(hemi);

    // Primary Crisp Sun (real-time shadows on medium & high; half-rate 30Hz shadow updates on mobile cut GPU cost 50% with zero quality loss!)
    const enableShadows = !this.isSoftwareGl && this.quality !== 'low';
    this.sunLight = new THREE.DirectionalLight(0xfff6e5, 2.02);
    this.sunLight.position.set(32, 46, 26);
    this.sunLight.castShadow = enableShadows;
    const shadowSize = isMobile ? 1024 : this.quality === 'high' ? 2048 : 1024;
    this.sunLight.shadow.mapSize.set(shadowSize, shadowSize);
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 110;
    const d = isMobile ? 18 : 26;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0004;
    this.sunLight.shadow.normalBias = 0.025;
    this.sunLight.shadow.radius = isMobile ? 1.5 : 2.0;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    // Subtle Cool North-West Sky Fill (keeps shaded house faces textured & detailed without going black)
    const fillNW = new THREE.DirectionalLight(0xc2e2ff, 0.4);
    fillNW.position.set(-34, 32, -30);
    this.scene.add(fillNW);

    // Instantiate Hero & World
    const heroEntry = assetLoader.getAsset('hero');
    this.hero = new HeroController(heroEntry.scene, saveData.playerPos, saveData.playerYaw);
    this.scene.add(this.hero.group);

    this.world = buildAncientVillageWorld(
      this.scene,
      assetLoader,
      this.quality,
      this.isSoftwareGl,
      this.renderer.capabilities.getMaxAnisotropy(),
      this.scrollCollected,
      this.missionComplete
    );

    // Initialize camera at elevated golden-hour aerial vista for the 3D Village Intro sweep
    this.cameraYaw = this.hero.yaw + Math.PI;
    const startYaw = this.cameraYaw + 0.62;
    this.smoothLookAt.set(
      this.hero.position.x,
      this.hero.position.y + 2.8,
      this.hero.position.z - 5.2
    );
    this.smoothCamPos.set(
      this.hero.position.x + Math.sin(startYaw) * 15.5,
      this.hero.position.y + 9.6,
      this.hero.position.z + Math.cos(startYaw) * 15.5
    );
    this.camera.position.copy(this.smoothCamPos);
    this.camera.lookAt(this.smoothLookAt);
    this.world.skyMesh.position.copy(this.camera.position);

    try {
      if (!this.isSoftwareGl) {
        this.renderer.compile(this.scene, this.camera);
      }
    } catch (compileErr) {
      console.warn('Non-fatal shader pre-compile warning:', compileErr);
    }

    // Bind lifecycle, ResizeObserver, WebGL context-loss & input handlers
    this.onResizeBound = () => this.handleResize();
    this.onKeyDownBound = (e: KeyboardEvent) => this.handleKeyDown(e);
    this.onKeyUpBound = (e: KeyboardEvent) => this.handleKeyUp(e);
    this.onVisibilityBound = () => {
      if (document.hidden) this.onAndroidPause();
      else this.onAndroidResume();
    };
    this.onBlurBound = () => {
      this.keys.clear();
      this.joyX = 0;
      this.joyY = 0;
      this.onAndroidPause();
    };
    this.onFocusBound = () => this.onAndroidResume();
    this.onContextLostBound = (e: Event) => {
      e.preventDefault();
      this.onAndroidPause();
      this.callbacks.onToast('Graphics context paused—restoring village...');
    };
    this.onContextRestoredBound = () => {
      this.onAndroidResume();
      this.callbacks.onToast('Graphics restored.');
    };

    this.renderer.domElement.addEventListener('webglcontextlost', this.onContextLostBound);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.onContextRestoredBound);

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.handleResize());
      this.resizeObserver.observe(container);
    }

    window.addEventListener('resize', this.onResizeBound);
    window.addEventListener('keydown', this.onKeyDownBound);
    window.addEventListener('keyup', this.onKeyUpBound);
    document.addEventListener('visibilitychange', this.onVisibilityBound);
    window.addEventListener('pagehide', this.onBlurBound);
    window.addEventListener('blur', this.onBlurBound);
    window.addEventListener('focus', this.onFocusBound);

    this.emitHudSnapshot();
    this.scheduleNextFrame();
  }

  private applyQualityToRenderer(): void {
    const isMobile = window.innerWidth < 900 || 'ontouchstart' in window;
    this.isMobileDevice = isMobile;
    const dprCap = isMobile
      ? this.quality === 'low'
        ? 1.0
        : this.quality === 'medium'
          ? 1.35
          : 1.65
      : this.quality === 'low'
        ? 1.3
        : this.quality === 'medium'
          ? 1.75
          : 2.0;
    const nativeDpr = window.devicePixelRatio || 1;
    this.targetDprCap = this.isSoftwareGl ? 1 : Math.min(nativeDpr, dprCap);
    this.dynamicDpr = this.targetDprCap;
    this.renderer.setPixelRatio(this.dynamicDpr);
    const enableShadows = !this.isSoftwareGl && this.quality !== 'low';
    this.renderer.shadowMap.enabled = enableShadows;
    this.renderer.shadowMap.autoUpdate = !isMobile;
    this.renderer.shadowMap.needsUpdate = enableShadows;
    this.renderer.shadowMap.type = isMobile ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
  }

  public setGraphicsQuality(quality: GraphicsQuality): void {
    this.quality = quality;
    this.applyQualityToRenderer();
    this.sunLight.castShadow = !this.isSoftwareGl && quality !== 'low';
    if (this.sunLight.castShadow) {
      this.renderer.shadowMap.needsUpdate = true;
    }
  }

  public setModalOpen(open: boolean): void {
    this.isModalOpen = open;
    if (open) {
      this.keys.clear();
      this.joyX = 0;
      this.joyY = 0;
    }
  }

  public setJoystickVector(x: number, y: number): void {
    this.joyX = x;
    this.joyY = y;
  }

  public setSprintToggle(active: boolean): void {
    this.sprintToggle = active;
  }

  public skipIntro(): void {
    if (!this.introActive) return;
    this.introActive = false;
    this.introElapsed = this.introDuration;
    this.callbacks.onIntroComplete?.();
  }

  public triggerJump(): void {
    if (this.introActive || this.isModalOpen || this.isPaused) return;
    this.audio.init();
    this.hero.requestJump();
  }

  public addCameraOrbitDelta(dx: number, dy: number): void {
    this.cameraYaw -= dx * 0.0055;
    // Allow full -0.62 upward sky gaze up to +0.94 downward tactical overview
    this.cameraPitch = THREE.MathUtils.clamp(this.cameraPitch + dy * 0.0046, -0.62, 0.94);
    this.manualOrbitGrace = 2.0; // 2-second grace delay before gentle auto-follow resumes
  }

  public zoomCamera(delta: number): void {
    this.cameraDist = THREE.MathUtils.clamp(this.cameraDist + delta, 4.2, 11.5);
  }

  public teleportTo(x: number, z: number): void {
    const safeX = THREE.MathUtils.clamp(x, -126, 126);
    const safeZ = THREE.MathUtils.clamp(z, this.missionComplete ? -128 : -118, 126);
    const gy = groundHeightAt(safeX, safeZ);
    this.hero.position.set(safeX, gy, safeZ);
    this.hero.group.position.copy(this.hero.position);
    this.hero.velocity.set(0, 0, 0);
    this.hero.isGrounded = true;
    this.introActive = false;

    const horizDist = Math.cos(this.cameraPitch) * this.cameraDist;
    const camY = gy + 1.35 + Math.sin(this.cameraPitch) * this.cameraDist + 1.15;
    this.smoothLookAt.set(safeX, gy + 1.35, safeZ);
    this.smoothCamPos.set(
      safeX + Math.sin(this.cameraYaw) * horizDist,
      camY,
      safeZ + Math.cos(this.cameraYaw) * horizDist
    );
    this.camera.position.copy(this.smoothCamPos);
    this.camera.lookAt(this.smoothLookAt);
    this.audio.playInteract();
    this.emitHudSnapshot();
  }

  public triggerInteract(): void {
    if (this.isModalOpen || this.isPaused) return;
    this.audio.init();
    if (!this.currentTarget) return;

    const target = this.currentTarget;
    if (target.type === 'npc') {
      this.audio.playInteract();
      // Face player politely
      const npc = this.world.npcs.find((n) => n.def.id === target.id);
      if (npc) {
        const dx = this.hero.position.x - npc.group.position.x;
        const dz = this.hero.position.z - npc.group.position.z;
        npc.group.rotation.y = Math.atan2(dx, dz);
      }
      if (target.id === 'rishi_vedant') {
        if (!this.completedTaskIds.has(1)) {
          this.callbacks.onToast('First explore Mandapa Square (Mission 01) to unlock Slide 01!');
        }
      }
      this.callbacks.onNpcDialogue(target.id);
    } else if (target.type === 'scroll' && !this.scrollCollected) {
      if (!this.completedTaskIds.has(3)) {
        this.audio.playInteract();
        this.callbacks.onToast('Complete Missions 01–03 (speak with Rishi Vedant) before unlocking Scroll #01!');
        return;
      }
      this.audio.playInteract();
      this.callbacks.onMissionChallenge(4);
    } else if (target.type === 'bell') {
      this.world.bellSwingVel = 7.2;
      this.audio.playTempleBell();
      if (!this.completedTaskIds.has(4)) {
        this.callbacks.onToast('The Bell chimes! Complete Mission 04 (Knowledge Scroll) to unlock the Final Trial.');
      } else if (!this.completedTaskIds.has(5)) {
        this.callbacks.onMissionChallenge(5);
      } else {
        this.callbacks.onToast('The Sacred Bronze Bell echoes serenely across Ancient Knowledge Village.');
      }
    } else if (target.type === 'gate') {
      this.audio.playInteract();
      if (this.missionComplete) {
        this.callbacks.onToast('Northern Gate is UNSEALED! Chapter 01: Ammonium Carbonicum mastered!');
      } else {
        this.callbacks.onGateLockedFeedback();
      }
    }
  }

  public syncSaveProgress(save: SaveData): void {
    this.completedTaskIds.clear();
    save.completedTaskIds.forEach((id) => this.completedTaskIds.add(id));
    if (save.completedTaskIds.length === 0) {
      this.promptedTaskIds.clear();
    }
    this.xp = save.xp;
    this.hp = save.hp;
    this.coins = save.coins ?? 0;
    this.scrollCollected = save.scrollCollected;
    this.bellRung = save.bellRung;
    this.missionComplete = this.completedTaskIds.size >= 5;
    this.world.scrollInnerMesh.visible = !this.scrollCollected;
    this.updateNorthGateVisuals();
    this.emitHudSnapshot();
  }

  public getPlayerPositionTuple(): [number, number, number] {
    return [
      Number(this.hero.position.x.toFixed(2)),
      Number(this.hero.position.y.toFixed(2)),
      Number(this.hero.position.z.toFixed(2)),
    ];
  }

  public getPlayerYaw(): number {
    return Number(this.hero.yaw.toFixed(3));
  }

  private completeTask(taskId: number): void {
    if (this.completedTaskIds.has(taskId)) return;
    this.completedTaskIds.add(taskId);
    this.callbacks.onTaskCompleted(taskId);
    if (this.completedTaskIds.size >= 5) {
      this.missionComplete = true;
      this.updateNorthGateVisuals();
    }
  }

  private updateNorthGateVisuals(): void {
    const barrierMat = this.world.northGateBarrier.material as THREE.MeshStandardMaterial;
    const beaconMat = this.world.northGateBeacon.material as THREE.MeshStandardMaterial;
    if (this.missionComplete) {
      barrierMat.color.setHex(0x10b981);
      barrierMat.emissive.setHex(0x059669);
      barrierMat.opacity = 0.2;
      beaconMat.color.setHex(0x34d399);
      beaconMat.emissive.setHex(0x10b981);
    } else {
      barrierMat.color.setHex(0xef4444);
      barrierMat.emissive.setHex(0xdc2626);
      barrierMat.opacity = 0.48;
      beaconMat.color.setHex(0xf87171);
      beaconMat.emissive.setHex(0xef4444);
    }
  }

  private handleResize(): void {
    const w = this.container.clientWidth || window.innerWidth;
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    const aspect = w / h;
    this.baseFov = aspect < 1 ? 65 : 55;
    this.camera.fov = this.currentFov;
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.applyQualityToRenderer();
  }

  private handleKeyDown(e: KeyboardEvent): void {
    if (this.isModalOpen) return;
    this.keys.add(e.code);
    if (e.code === 'Space') {
      e.preventDefault();
      this.triggerJump();
    } else if (e.code === 'KeyE' || e.code === 'Enter') {
      this.triggerInteract();
    }
  }

  private handleKeyUp(e: KeyboardEvent): void {
    this.keys.delete(e.code);
  }

  private onAndroidPause(): void {
    this.isPaused = true;
    this.audio.onPause();
    this.cancelScheduledFrame();
  }

  private onAndroidResume(): void {
    if (this.isDisposed) return;
    this.isPaused = false;
    this.clock.getDelta(); // flush stale delta so there is no jump after tab switch
    this.audio.onResume();
    this.scheduleNextFrame();
  }

  private cancelScheduledFrame(): void {
    if (this.frameId) {
      cancelAnimationFrame(this.frameId);
      clearTimeout(this.frameId);
      this.frameId = 0;
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
    gl.flush();
    if (!sync) {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const poll = () => {
      if (this.isDisposed || this.isPaused) {
        gl.deleteSync(sync);
        return;
      }
      const state = gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private scheduleNextFrame(): void {
    if (this.isDisposed || this.isPaused) return;
    this.cancelScheduledFrame();
    if (this.isSoftwareGl) {
      this.afterDraw(() => this.tick());
    } else {
      this.frameId = requestAnimationFrame(() => this.tick());
    }
  }

  private tick(): void {
    if (this.isDisposed || this.isPaused) return;

    const rawDt = this.clock.getDelta();
    const dt = Math.min(rawDt, 0.05);
    this.elapsed += dt;
    this.frameCounter++;

    // Advance Cinematic 3D Village Intro timer
    if (this.introActive) {
      this.introElapsed += dt;
      if (this.introElapsed >= this.introDuration) {
        this.introActive = false;
        this.callbacks.onIntroComplete?.();
      }
    }

    // Combine Virtual Joystick + Keyboard WASD/Arrows
    let inX = this.joyX;
    let inY = this.joyY;
    if (!this.isModalOpen && !this.introActive) {
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) inY += 1;
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) inY -= 1;
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) inX += 1;
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) inX -= 1;
    } else {
      inX = 0;
      inY = 0;
    }
    const len = Math.hypot(inX, inY);
    if (len > 1) {
      inX /= len;
      inY /= len;
    }

    const isSprint = !this.introActive && (this.sprintToggle || this.keys.has('ShiftLeft') || this.keys.has('ShiftRight'));

    // Update Hero
    this.hero.update(
      dt,
      this.elapsed,
      inX,
      inY,
      this.cameraYaw,
      isSprint,
      this.world.colliders,
      this.missionComplete,
      this.audio
    );

    // Dynamic Auto-FPS Governor: keeps crisp HD resolution and only eases gently (min 0.95) if FPS < 45
    if (!this.isSoftwareGl && !this.isModalOpen && rawDt > 0 && rawDt < 0.25) {
      this.fpsAccumTime += rawDt;
      this.fpsFrames++;
      if (this.fpsAccumTime >= 1.5) {
        const avgFps = this.fpsFrames / this.fpsAccumTime;
        this.fpsAccumTime = 0;
        this.fpsFrames = 0;
        const minDpr = this.isMobileDevice ? 0.95 : 1.05;
        if (avgFps < 45 && this.dynamicDpr > minDpr + 0.01) {
          this.dynamicDpr = Math.max(minDpr, Number((this.dynamicDpr - 0.08).toFixed(2)));
          this.renderer.setPixelRatio(this.dynamicDpr);
        } else if (avgFps > 55 && this.dynamicDpr < this.targetDprCap - 0.01) {
          this.dynamicDpr = Math.min(this.targetDprCap, Number((this.dynamicDpr + 0.05).toFixed(2)));
          this.renderer.setPixelRatio(this.dynamicDpr);
        }
      }
    }

    // Update Sun Shadow Target on a 2m snapped grid; refresh shadow map every 2nd frame on mobile (50% GPU shadow savings!)
    if (this.sunLight.castShadow) {
      const snapX = Math.round(this.hero.position.x * 0.5) * 2;
      const snapZ = Math.round(this.hero.position.z * 0.5) * 2;
      this.sunLight.position.set(snapX + 28, 42, snapZ + 24);
      this.sunLight.target.position.set(snapX, 0, snapZ);
      if (this.isMobileDevice && this.frameCounter % 2 === 0) {
        this.renderer.shadowMap.needsUpdate = true;
      }
    }

    // Update Third-Person Camera (slow gentle auto-follow + dynamic sprint FOV kick)
    const isMoving = Math.hypot(inX, inY) > 0.15;
    this.updateCamera(dt, isMoving, isSprint && isMoving);

    // Update World Shaders, Cow+Cart Loop, Temple Bell, Relic, Quest Beacon, NPCs & LOD Culling
    this.updateWorld(dt);

    // Check Landmark Mission Triggers & Proximity Interactables
    this.checkTriggersAndInteractions();

    // Emit HUD state smoothly (~5Hz with dirty check so React never causes touch/joystick stutter)
    if (this.elapsed - this.lastHudEmit > 0.2) {
      this.lastHudEmit = this.elapsed;
      this.emitHudSnapshot();
    }

    // Render
    this.renderer.render(this.scene, this.camera);

    // Next frame
    if (this.isSoftwareGl) {
      this.afterDraw(() => this.tick());
    } else {
      this.frameId = requestAnimationFrame(() => this.tick());
    }
  }

  private updateCamera(dt: number, isMoving: boolean, isSprinting: boolean): void {
    // Cinematic Aerial Arrival Sweep right when entering Ancient Knowledge Village
    if (this.introActive) {
      const p = THREE.MathUtils.clamp(this.introElapsed / this.introDuration, 0, 1);
      const ease = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
      const playHoriz = Math.cos(this.cameraPitch) * this.cameraDist;
      const playCamY = this.hero.position.y + 1.35 + Math.sin(this.cameraPitch) * this.cameraDist + 1.15;

      const sweepYaw = this.cameraYaw + THREE.MathUtils.lerp(0.62, 0, ease);
      const sweepDist = THREE.MathUtils.lerp(15.5, playHoriz, ease);
      const sweepY = THREE.MathUtils.lerp(this.hero.position.y + 9.6, playCamY, ease);

      _camTarget.set(
        this.hero.position.x,
        this.hero.position.y + THREE.MathUtils.lerp(2.8, 1.35, ease),
        this.hero.position.z - THREE.MathUtils.lerp(5.2, 0, ease)
      );
      _desiredCamPos.set(
        this.hero.position.x + Math.sin(sweepYaw) * sweepDist,
        sweepY,
        this.hero.position.z + Math.cos(sweepYaw) * sweepDist
      );
      const floorY = groundHeightAt(_desiredCamPos.x, _desiredCamPos.z) + 0.85;
      if (_desiredCamPos.y < floorY) _desiredCamPos.y = floorY;

      this.smoothCamPos.lerp(_desiredCamPos, 1 - Math.exp(-7.5 * dt));
      this.smoothLookAt.lerp(_camTarget, 1 - Math.exp(-8.5 * dt));
      this.camera.position.copy(this.smoothCamPos);
      this.camera.lookAt(this.smoothLookAt);
      return;
    }

    // Dynamic sprint FOV widening for tactile speed feel
    const desiredFov = this.baseFov + (isSprinting ? 3.8 : 0);
    const nextFov = THREE.MathUtils.damp(this.currentFov, desiredFov, 6.5, dt);
    if (Math.abs(nextFov - this.currentFov) > 0.02) {
      this.currentFov = nextFov;
      this.camera.fov = this.currentFov;
      this.camera.updateProjectionMatrix();
    }

    if (this.manualOrbitGrace > 0) {
      this.manualOrbitGrace = Math.max(0, this.manualOrbitGrace - dt);
    } else if (isMoving) {
      // Gentle auto-follow behind Aryaveer (target cameraYaw = hero.yaw + PI)
      const desiredYaw = this.hero.yaw + Math.PI;
      let diff = desiredYaw - this.cameraYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      // Very smooth damping (lambda 1.35) -> zero sudden snapping or whipping
      this.cameraYaw += diff * (1 - Math.exp(-1.35 * dt));
    }

    const horizDist = Math.cos(this.cameraPitch) * this.cameraDist;
    let targetY = this.hero.position.y + 1.35;
    let camY: number;

    if (this.cameraPitch < 0.08) {
      // Smoothly transition into low-angle sky gaze (+45 deg upward at -0.62) without ground clipping
      const upT = THREE.MathUtils.clamp((0.08 - this.cameraPitch) / 0.7, 0, 1);
      targetY = this.hero.position.y + 1.35 + upT * 4.6;
      camY = this.hero.position.y + THREE.MathUtils.lerp(3.0, 0.9, upT);
    } else {
      camY = targetY + Math.sin(this.cameraPitch) * this.cameraDist + 1.15;
    }

    _camTarget.set(this.hero.position.x, targetY, this.hero.position.z);
    _desiredCamPos.set(
      _camTarget.x + Math.sin(this.cameraYaw) * horizDist,
      camY,
      _camTarget.z + Math.cos(this.cameraYaw) * horizDist
    );

    // Push camera outside house/temple OBB colliders & village boundary so it never clips indoors
    const camPad = 0.55;
    const boxes = this.world.colliders.boxes;
    for (let i = 0; i < boxes.length; i++) {
      const b = boxes[i];
      const dx = _desiredCamPos.x - b.x;
      const dz = _desiredCamPos.z - b.z;
      const cosR = Math.cos(b.rotY);
      const sinR = Math.sin(b.rotY);
      const lx = dx * cosR - dz * sinR;
      const lz = dx * sinR + dz * cosR;
      const cx = THREE.MathUtils.clamp(lx, -b.halfW, b.halfW);
      const cz = THREE.MathUtils.clamp(lz, -b.halfD, b.halfD);
      const ex = lx - cx;
      const ez = lz - cz;
      const dSq = ex * ex + ez * ez;
      let pushLx = 0;
      let pushLz = 0;
      if (dSq > 1e-8 && dSq < camPad * camPad) {
        const dist = Math.sqrt(dSq);
        pushLx = (ex / dist) * (camPad - dist);
        pushLz = (ez / dist) * (camPad - dist);
      } else if (dSq <= 1e-8) {
        const penX = b.halfW - Math.abs(lx) + camPad;
        const penZ = b.halfD - Math.abs(lz) + camPad;
        if (penX < penZ) pushLx = lx >= 0 ? penX : -penX;
        else pushLz = lz >= 0 ? penZ : -penZ;
      }
      if (pushLx !== 0 || pushLz !== 0) {
        _desiredCamPos.x += pushLx * cosR + pushLz * sinR;
        _desiredCamPos.z += -pushLx * sinR + pushLz * cosR;
      }
    }
    _desiredCamPos.x = THREE.MathUtils.clamp(_desiredCamPos.x, -131.5, 131.5);
    _desiredCamPos.z = THREE.MathUtils.clamp(_desiredCamPos.z, -131.5, 131.5);

    // Keep camera safely above ground
    const camFloor = groundHeightAt(_desiredCamPos.x, _desiredCamPos.z) + 0.58;
    if (_desiredCamPos.y < camFloor) _desiredCamPos.y = camFloor;

    const camAlpha = 1 - Math.exp(-9.5 * dt);
    this.smoothCamPos.lerp(_desiredCamPos, camAlpha);
    this.smoothLookAt.lerp(_camTarget, 1 - Math.exp(-12 * dt));

    this.camera.position.copy(this.smoothCamPos);
    this.camera.lookAt(this.smoothLookAt);
  }

  private updateWorld(dt: number): void {
    this.world.skyMesh.position.copy(this.camera.position);
    this.world.skyUniforms.uTime.value = this.elapsed;
    this.world.particleUniforms.uTime.value = this.elapsed;
    this.world.waterUniforms.uTime.value = this.elapsed;
    this.world.grassUniforms.uTime.value = this.elapsed;
    this.world.villageAtmosphere.update(this.elapsed, dt);

    // Central Crystal Relic levitation & rotation
    this.world.relicCore.rotation.y += dt * 0.9;
    this.world.relicCore.position.y = 2.45 + Math.sin(this.elapsed * 2.2) * 0.1;

    // Knowledge Scroll gentle float inside crystal glass case
    if (this.world.scrollInnerMesh.visible) {
      this.world.scrollInnerMesh.rotation.y += dt * 0.7;
      this.world.scrollInnerMesh.position.y = 1.62 + Math.sin(this.elapsed * 2.5) * 0.05;
    }

    // North Gate Beacon spin
    this.world.northGateBeacon.rotation.y += dt * 1.1;

    // Temple Bell spring physics
    const springK = -22.0 * this.world.bellSwingAngle;
    const damp = -2.4 * this.world.bellSwingVel;
    this.world.bellSwingVel += (springK + damp) * dt;
    this.world.bellSwingAngle += this.world.bellSwingVel * dt;
    this.world.bellPivot.rotation.x = this.world.bellSwingAngle;

    // NPC floating diamond indicators + subtle living breathing/head-glance idle motion
    this.world.npcs.forEach((npc, idx) => {
      npc.indicator.rotation.y += dt * 1.4;
      npc.indicator.position.y = (npc.def.id === 'maharaj_rudrasen' ? 2.45 : 2.38) + Math.sin(this.elapsed * 2.5 + idx) * 0.08;
      if (npc.bodyGroup) {
        npc.bodyGroup.scale.y = 1 + Math.sin(this.elapsed * 2.1 + idx * 1.3) * 0.012;
      }
      if (npc.headGroup) {
        npc.headGroup.rotation.y = Math.sin(this.elapsed * 0.75 + idx * 2.1) * 0.14;
        npc.headGroup.rotation.x = Math.sin(this.elapsed * 1.1 + idx) * 0.04;
      }
    });

    // Dynamic 3D Golden Quest Beacon tracking the active mission landmark
    const activeTarget = this.getActiveQuestTarget();
    const by = groundHeightAt(activeTarget.x, activeTarget.z);
    this.world.questBeaconGroup.position.set(activeTarget.x, by, activeTarget.z);
    const beaconPulse = 1 + Math.sin(this.elapsed * 3.2) * 0.1;
    this.world.questBeaconRing.scale.set(beaconPulse, beaconPulse, 1);
    this.world.questBeaconRing.rotation.z += dt * 0.85;
    this.world.questBeaconCrystal.rotation.y += dt * 1.6;
    this.world.questBeaconCrystal.position.y = 4.5 + Math.sin(this.elapsed * 2.4) * 0.28;

    // Rigged Medieval Knight (Maharaj Rudrasen) dignified royal guard idle & smooth chest-salute
    if (this.world.knightRig) {
      const kr = this.world.knightRig;
      const distSq =
        (kr.group.position.x - this.hero.position.x) ** 2 +
        (kr.group.position.z - this.hero.position.z) ** 2;
      if (distSq <= 68 * 68) {
        const nearHero = distSq <= 5.6 * 5.6;
        this.knightSalute = THREE.MathUtils.damp(this.knightSalute, nearHero ? 1 : 0, 5.2, dt);
        const breathe = Math.sin(this.elapsed * 1.85);
        const sway = Math.sin(this.elapsed * 0.85);
        const sb = this.knightSalute;

        // Smooth upright royal posture with subtle breathing and attentive head nod
        applyCharRotation(kr.hips, 0, sway * 0.025 * (1 - sb), 0);
        applyCharRotation(kr.spine, 0.015 + breathe * 0.018 + sb * 0.03, sway * 0.02 * (1 - sb), 0);
        applyCharRotation(kr.spine2, 0.015 + breathe * 0.028 + sb * 0.035, 0, 0);
        applyCharRotation(kr.neck, sb * 0.07 + breathe * 0.01, Math.sin(this.elapsed * 0.55) * 0.07 * (1 - sb), 0);
        applyCharRotation(kr.head, sb * 0.08 + breathe * 0.015, Math.sin(this.elapsed * 0.55) * 0.12 * (1 - sb), 0);

        // Left arm rests naturally by armored side
        applyCharRotation(kr.leftArm, 0.04 + sway * 0.025, 0, -1.26 - breathe * 0.015);
        applyCharRotation(kr.leftForeArm, -0.24 - breathe * 0.02, 0, 0);

        // Right arm transitions cleanly from relaxed side stance to knightly gauntlet-over-heart salute
        applyCharRotation(
          kr.rightArm,
          THREE.MathUtils.lerp(0.04 - sway * 0.025, 0.1, sb),
          THREE.MathUtils.lerp(0, 0.4, sb),
          THREE.MathUtils.lerp(1.26 + breathe * 0.015, 1.25, sb)
        );
        applyCharRotation(
          kr.rightForeArm,
          THREE.MathUtils.lerp(-0.24 - breathe * 0.02, 0.4, sb),
          THREE.MathUtils.lerp(0, 2.0, sb),
          THREE.MathUtils.lerp(0, -0.5, sb)
        );

        // Heroic planted stance (straight legs, zero unnatural twist)
        applyCharRotation(kr.leftUpLeg, 0, 0, -0.02);
        applyCharRotation(kr.leftLeg, 0.02, 0, 0);
        applyCharRotation(kr.rightUpLeg, 0, 0, 0.02);
        applyCharRotation(kr.rightLeg, 0.02, 0, 0);
      }
    }

    // Distance-based LOD culling & animation pause beyond 65–75m (throttled every 3 frames)
    if (this.frameCounter % 3 === 0) {
      const px = this.hero.position.x;
      const pz = this.hero.position.z;

      for (let i = 0; i < this.world.lodEntries.length; i++) {
        const entry = this.world.lodEntries[i];
        const distSq = (entry.x - px) ** 2 + (entry.z - pz) ** 2;
        entry.obj.visible = distSq <= entry.maxDist * entry.maxDist;
      }

      for (let i = 0; i < this.world.windTrees.length; i++) {
        const wt = this.world.windTrees[i];
        const distSq = (wt.x - px) ** 2 + (wt.z - pz) ** 2;
        if (distSq <= 68 * 68) {
          wt.group.rotation.z = Math.sin(this.elapsed * 1.35 + wt.phase) * wt.amp;
          wt.group.rotation.x = Math.cos(this.elapsed * 1.05 + wt.phase) * wt.amp * 0.7;
        }
      }
    }

    // Update cow/handcart mixers (skip if > 68m away) BEFORE procedural bone overrides
    const px = this.hero.position.x;
    const pz = this.hero.position.z;
    for (let i = 0; i < this.world.cowMixers.length; i++) {
      const cm = this.world.cowMixers[i];
      cm.root.getWorldPosition(_cowPos);
      const distSq = (_cowPos.x - px) ** 2 + (_cowPos.z - pz) ** 2;
      if (distSq <= 68 * 68) {
        const speedScale = cm.isCartPuller ? this.cowSpeedFactor : 1;
        cm.mixer.update(dt * speedScale);
      }
    }

    // Moving Cow + Animated Hand Cart along village loop (applied after Cart_Pull mixer)
    this.updateCowAndHandCart(dt);
  }

  private updateCowAndHandCart(dt: number): void {
    const pts = COW_LOOP_POINTS;
    const segCount = pts.length;
    const totalProgress = this.world.cowProgress;
    const segIdx = Math.floor(totalProgress) % segCount;
    const nextIdx = (segIdx + 1) % segCount;
    const t = totalProgress - Math.floor(totalProgress);

    const x0 = pts[segIdx][0];
    const z0 = pts[segIdx][1];
    const x1 = pts[nextIdx][0];
    const z1 = pts[nextIdx][1];

    _cowPos.set(THREE.MathUtils.lerp(x0, x1, t), 0, THREE.MathUtils.lerp(z0, z1, t));
    _cowNext.set(x1, 0, z1);
    _cowForward.subVectors(_cowNext, _cowPos).normalize();

    // Check if Aryaveer is blocking the cow's path ahead
    _toPlayer.subVectors(this.hero.position, _cowPos);
    _toPlayer.y = 0;
    const distToPlayer = _toPlayer.length();
    const isInFront =
      distToPlayer < 4.8 &&
      distToPlayer > 0.1 &&
      _toPlayerDir.copy(_toPlayer).normalize().dot(_cowForward) > 0.45;

    if (isInFront) {
      this.cowSpeedFactor = THREE.MathUtils.damp(this.cowSpeedFactor, 0, 7, dt);
      if (this.elapsed - this.lastCowbellTime > 3.2) {
        this.lastCowbellTime = this.elapsed;
        this.audio.playCowbell();
        this.callbacks.onToast('Village Cow slows politely to let you pass.');
      }
    } else {
      this.cowSpeedFactor = THREE.MathUtils.damp(this.cowSpeedFactor, 1, 4, dt);
    }

    const segLen = Math.hypot(x1 - x0, z1 - z0);
    const metersPerSec = 2.6 * this.cowSpeedFactor;
    this.world.cowProgress = (this.world.cowProgress + (metersPerSec * dt) / Math.max(1, segLen)) % segCount;

    const groundY = groundHeightAt(_cowPos.x, _cowPos.z);
    this.world.cartCowGroup.position.set(_cowPos.x, groundY, _cowPos.z);
    const targetYaw = Math.atan2(_cowForward.x, _cowForward.z);
    let diff = targetYaw - this.world.cartCowGroup.rotation.y;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    this.world.cartCowGroup.rotation.y += diff * (1 - Math.exp(-6 * dt));

    // Articulated 4-beat quadruped walking gait + rolling cart wheels
    this.cowWalkPhase += dt * 4.5 * this.cowSpeedFactor;
    const cr = this.world.cowRig;
    if (cr) {
      const stride = 0.44 * this.cowSpeedFactor;
      const lf = Math.sin(this.cowWalkPhase);
      const rf = Math.sin(this.cowWalkPhase + Math.PI);
      const lh = Math.sin(this.cowWalkPhase + Math.PI + 0.35);
      const rh = Math.sin(this.cowWalkPhase + 0.35);

      applyCharRotation(cr.lfHip, -lf * stride, 0, 0);
      applyCharRotation(cr.lfKnee, Math.max(0, lf) * stride * 0.95, 0, 0);
      applyCharRotation(cr.rfHip, -rf * stride, 0, 0);
      applyCharRotation(cr.rfKnee, Math.max(0, rf) * stride * 0.95, 0, 0);
      applyCharRotation(cr.lhHip, -lh * stride * 0.9, 0, 0);
      applyCharRotation(cr.lhKnee, Math.max(0, lh) * stride * 0.85, 0, 0);
      applyCharRotation(cr.rhHip, -rh * stride * 0.9, 0, 0);
      applyCharRotation(cr.rhKnee, Math.max(0, rh) * stride * 0.85, 0, 0);

      applyCharRotation(
        cr.neck,
        0.04 + Math.sin(this.cowWalkPhase * 2) * 0.065 * this.cowSpeedFactor + Math.sin(this.elapsed * 1.4) * 0.025,
        0,
        0
      );
      applyCharRotation(cr.head, Math.sin(this.elapsed * 1.8) * 0.04, Math.sin(this.elapsed * 0.85) * 0.08, 0);
      applyCharRotation(cr.tail, 0, Math.sin(this.elapsed * 2.8) * 0.24, Math.cos(this.elapsed * 1.7) * 0.08);
      this.world.cartPullerGroup.position.y = Math.abs(Math.sin(this.cowWalkPhase)) * 0.032 * this.cowSpeedFactor;
    }

    // Gentle road suspension bounce on the hitched Hand Cart (wheels & cloth animate via Cart_Pull mixer)
    this.cartWheelAngle = (this.cartWheelAngle + dt * 4.2 * this.cowSpeedFactor) % (Math.PI * 2);
    this.world.handCartGroup.position.y = Math.abs(Math.sin(this.cowWalkPhase * 2)) * 0.018 * this.cowSpeedFactor;
  }

  private checkTriggersAndInteractions(): void {
    const px = this.hero.position.x;
    const pz = this.hero.position.z;

    // Task 1: Explore Ancient Village Square (0, 0) -> directly unlocks Slide 01 + 50 Coins
    if (!this.completedTaskIds.has(1)) {
      const sq = LANDMARKS.find((l) => l.id === 'square');
      if (sq && Math.hypot(px - sq.x, pz - sq.z) <= 11.5) {
        this.completeTask(1);
        this.audio.playCoinChime();
        this.callbacks.onToast('Mission 01 Complete! Slide 01 Unlocked · +50 Coins');
      }
    }

    // Task 2: Locate Rishi Vedant Ashram (-28, -14) -> triggers 5-MCQ Quiz on Slide 01 to unlock Slide 02!
    if (this.completedTaskIds.has(1) && !this.completedTaskIds.has(2) && !this.promptedTaskIds.has(2)) {
      const ash = LANDMARKS.find((l) => l.id === 'ashram');
      if (ash && Math.hypot(px - ash.x, pz - ash.z) <= 11.5) {
        this.promptedTaskIds.add(2);
        this.audio.playInteract();
        this.callbacks.onMissionChallenge(2);
      }
    }

    // Nearest interactable detection (NPCs, Scroll, Temple Bell, Exit Gate)
    let best: InteractionTarget | null = null;
    const consider = (cand: InteractionTarget, maxRange: number) => {
      if (cand.distance <= maxRange && (!best || cand.distance < best.distance)) {
        best = cand;
      }
    };

    for (const npc of NPCS) {
      const d = Math.hypot(px - npc.position[0], pz - npc.position[2]);
      consider({ type: 'npc', id: npc.id, label: `Talk: ${npc.name}`, distance: d }, 4.0);
    }

    if (!this.scrollCollected) {
      const dScroll = Math.hypot(px - 21, pz + 20);
      consider({ type: 'scroll', id: 'scroll_01', label: 'Collect Knowledge Scroll #01', distance: dScroll }, 3.8);
    }

    const dBell = Math.hypot(px - this.world.bellAnchor.x, pz - this.world.bellAnchor.z);
    consider(
      {
        type: 'bell',
        id: 'temple_bell',
        label: this.bellRung ? 'Ring Ancient Temple Bell' : 'Ring Temple Bell (Mission)',
        distance: dBell,
      },
      4.2
    );

    const dGate = Math.hypot(px - 0, pz + 124);
    consider(
      {
        type: 'gate',
        id: 'north_gate',
        label: this.missionComplete ? 'Enter Zone 02 Mystery Forest' : 'Inspect Sealed Forest Gate',
        distance: dGate,
      },
      5.2
    );

    const prevKey = this.currentTarget ? `${this.currentTarget.type}:${this.currentTarget.id}` : '';
    const nextKey = best ? `${(best as InteractionTarget).type}:${(best as InteractionTarget).id}` : '';
    this.currentTarget = best;
    if (prevKey !== nextKey) {
      this.callbacks.onInteractionTargetChange(best);
    }
  }

  private getActiveQuestTarget(): { name: string; x: number; z: number } {
    if (!this.completedTaskIds.has(1)) return { name: 'Mandapa Square', x: 0, z: 0 };
    if (!this.completedTaskIds.has(2)) return { name: 'Rishi Ashram', x: -28, z: -14 };
    if (!this.completedTaskIds.has(3)) return { name: 'Rishi Vedant', x: -23, z: -10 };
    if (!this.completedTaskIds.has(4)) return { name: 'Knowledge Scroll', x: 21, z: -20 };
    if (!this.completedTaskIds.has(5)) return { name: 'Temple Bell', x: 0, z: -40.8 };
    return { name: 'Forest Gate (Open)', x: 0, z: -124 };
  }

  private emitHudSnapshot(): void {
    const lvlInfo = computeLevelFromXp(this.xp);
    const qt = this.getActiveQuestTarget();
    const dx = qt.x - this.hero.position.x;
    const dz = qt.z - this.hero.position.z;
    const questTargetDist = Math.round(Math.hypot(dx, dz));
    // Bearing relative to camera forward direction (0 = straight ahead on screen)
    const worldBearing = Math.atan2(dx, dz);
    const camForwardYaw = this.cameraYaw + Math.PI;
    let relAngle = camForwardYaw - worldBearing;
    while (relAngle > Math.PI) relAngle -= Math.PI * 2;
    while (relAngle < -Math.PI) relAngle += Math.PI * 2;

    const sig = `${lvlInfo.level}|${this.hp}|${this.xp}|${this.coins}|${qt.name}|${questTargetDist}|${Math.round(relAngle * 14)}|${Math.round(this.hero.position.x * 2)}|${Math.round(this.hero.position.z * 2)}`;
    if (sig === this.lastHudSignature) return;
    this.lastHudSignature = sig;

    this.callbacks.onHudUpdate({
      name: 'Aryaveer',
      level: lvlInfo.level,
      hp: this.hp,
      maxHp: 100,
      xp: lvlInfo.currentXp,
      xpToNext: lvlInfo.nextLevelXp,
      coins: this.coins,
      posX: this.hero.position.x,
      posZ: this.hero.position.z,
      yaw: this.hero.yaw,
      questTargetName: qt.name,
      questTargetDist,
      questTargetAngle: relAngle,
    });
    if (this.elapsed - this.lastSavePosTime > 2.5) {
      this.lastSavePosTime = this.elapsed;
    }
  }

  public dispose(): void {
    this.isDisposed = true;
    this.cancelScheduledFrame();
    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
      this.resizeObserver = null;
    }
    this.renderer.domElement.removeEventListener('webglcontextlost', this.onContextLostBound);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.onContextRestoredBound);
    window.removeEventListener('resize', this.onResizeBound);
    window.removeEventListener('keydown', this.onKeyDownBound);
    window.removeEventListener('keyup', this.onKeyUpBound);
    document.removeEventListener('visibilitychange', this.onVisibilityBound);
    window.removeEventListener('pagehide', this.onBlurBound);
    window.removeEventListener('blur', this.onBlurBound);
    window.removeEventListener('focus', this.onFocusBound);

    this.world.dispose();
    if (this.envTex) this.envTex.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
