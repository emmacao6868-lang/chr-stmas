import { useEffect, useImperativeHandle, useRef, useState, forwardRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { TreePosition, WeatherMode } from '../types/scene';
import { SceneSnapshot } from '../utils/exportScene';
import { clamp, easeBack, smoothstep } from '../scene/math';
import { createGlowTexture } from '../scene/textures';
import { createSceneModels, SceneModels } from '../scene/models';
import { createWeatherSystem, MAX_CRYSTAL, MAX_RAIN, MAX_SNOW } from '../scene/weather';

export interface ChristmasStageHandle {
  replay: () => void;
  captureSnapshot: () => SceneSnapshot | null;
}

interface ChristmasStageProps {
  paused: boolean;
  weatherMode: WeatherMode;
  treePosition: TreePosition;
  signText: string;
  onUserInteract?: () => void;
  tintRef: React.RefObject<HTMLDivElement | null>;
}

const CAM_TARGET = new THREE.Vector3(0, 2.1, 0);
const HT = Math.tan((23 * Math.PI) / 180);

function detectSoftwareGl(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export const ChristmasStage = forwardRef<ChristmasStageHandle, ChristmasStageProps>(
  function ChristmasStage(
    { paused, weatherMode, treePosition, signText, onUserInteract, tintRef },
    ref,
  ) {
    const mountRef = useRef<HTMLDivElement | null>(null);
    const [contextLost, setContextLost] = useState(false);

    const pausedRef = useRef(paused);
    pausedRef.current = paused;

    const weatherModeRef = useRef<WeatherMode>(weatherMode);
    weatherModeRef.current = weatherMode;

    const treePositionRef = useRef<TreePosition>(treePosition);
    treePositionRef.current = treePosition;

    const signTextRef = useRef(signText);
    signTextRef.current = signText;

    const onInteractRef = useRef(onUserInteract);
    onInteractRef.current = onUserInteract;

    const modelsRef = useRef<SceneModels | null>(null);
    const replayFnRef = useRef<(() => void) | null>(null);
    const recalcLayoutRef = useRef<(() => void) | null>(null);
    const captureFnRef = useRef<(() => SceneSnapshot | null) | null>(null);

    useImperativeHandle(
      ref,
      () => ({
        replay: () => replayFnRef.current?.(),
        captureSnapshot: () => captureFnRef.current?.() ?? null,
      }),
      [],
    );

    useEffect(() => {
      modelsRef.current?.updateSignText(signText);
    }, [signText]);

    useEffect(() => {
      recalcLayoutRef.current?.();
    }, [treePosition]);

    useEffect(() => {
      const container = mountRef.current;
      if (!container) return;

      const isSoftwareGl = detectSoftwareGl();
      let renderer: THREE.WebGLRenderer;
      try {
        renderer = new THREE.WebGLRenderer({
          antialias: !isSoftwareGl,
          alpha: true,
          powerPreference: 'high-performance',
        });
      } catch {
        setContextLost(true);
        return;
      }

      renderer.setClearColor(0x000000, 0);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.05;
      renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
      renderer.shadowMap.enabled = !isSoftwareGl;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;

      const canvas = renderer.domElement;
      canvas.style.display = 'block';
      canvas.style.width = '100%';
      canvas.style.height = '100%';
      container.appendChild(canvas);

      const handleContextLost = (e: Event) => {
        e.preventDefault();
        setContextLost(true);
      };
      const handleContextRestored = () => {
        setContextLost(false);
      };
      canvas.addEventListener('webglcontextlost', handleContextLost);
      canvas.addEventListener('webglcontextrestored', handleContextRestored);

      const scene = new THREE.Scene();
      const fog = new THREE.FogExp2(0x8fa4c4, 0);
      scene.fog = fog;

      const camera = new THREE.PerspectiveCamera(46, 672 / 1495, 0.5, 120);

      // Studio environment reflections
      const pmremGenerator = new THREE.PMREMGenerator(renderer);
      const roomEnv = new RoomEnvironment();
      const envRT = pmremGenerator.fromScene(roomEnv, 0.04);
      scene.environment = envRT.texture;
      roomEnv.dispose();
      pmremGenerator.dispose();

      // Lighting rig
      const hemi = new THREE.HemisphereLight(0xdde8ff, 0x4a3a2c, 0.55);
      scene.add(hemi);

      const key = new THREE.DirectionalLight(0xfff0dd, 1.5);
      key.position.set(6, 11, 8);
      key.castShadow = !isSoftwareGl;
      key.shadow.mapSize.set(2048, 2048);
      Object.assign(key.shadow.camera, {
        left: -7,
        right: 7,
        top: 8,
        bottom: -4,
        near: 1,
        far: 40,
      });
      key.shadow.bias = -0.0006;
      key.shadow.normalBias = 0.03;
      scene.add(key);
      scene.add(key.target);

      const fill = new THREE.DirectionalLight(0xaec8ff, 0.35);
      fill.position.set(-7, 5, -4);
      scene.add(fill);

      const warm = new THREE.PointLight(0xffc477, 1.4, 9, 1.6);
      warm.position.set(0, 2.4, 0);
      scene.add(warm);

      const pinkL = new THREE.PointLight(0xff9ec8, 0.5, 6, 2);
      pinkL.position.set(1.6, 1.4, 1.6);
      scene.add(pinkL);

      const blueL = new THREE.PointLight(0x8ec5ff, 0.5, 6, 2);
      blueL.position.set(-1.8, 3.2, 1.2);
      scene.add(blueL);

      const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();
      const glowTex = createGlowTexture([
        [0, 'rgba(255,255,255,1)'],
        [0.18, 'rgba(255,255,255,0.7)'],
        [0.5, 'rgba(255,255,255,0.15)'],
        [1, 'rgba(255,255,255,0)'],
      ]);

      const world = new THREE.Group();
      scene.add(world);

      const models = createSceneModels(world, glowTex, true, maxAnisotropy, signTextRef.current);
      modelsRef.current = models;

      let viewW = 672;
      let viewH = 1495;
      let camDist = 24;
      let targetCamDist = 24;
      let targetOffsetX = 0;
      let targetOffsetY = 0;
      let currentOffsetX = 0;
      let currentOffsetY = 0;
      let hasInitializedOffset = false;

      let spx = 12;
      let snowN = 5200;
      let crN = 420;
      let rainN = 3600;

      const weather = createWeatherSystem(world, glowTex, maxAnisotropy, spx);

      const computeFraming = (snap: boolean) => {
        const w = Math.max(1, Math.floor(container.clientWidth || window.innerWidth));
        const h = Math.max(1, Math.floor(container.clientHeight || window.innerHeight));
        const a = w / h;
        const pos = treePositionRef.current;
        const isSide = pos !== 'center';

        const f = isSide
          ? a < 0.6
            ? 0.25
            : a < 1.2
              ? 0.31
              : 0.36
          : a < 0.6
            ? 0.3
            : a < 1.2
              ? 0.38
              : 0.46;

        const minWidthSpan = isSide ? 4.8 : 3.9;
        targetCamDist = Math.max(6.4 / (f * 2 * HT), minWidthSpan / (HT * a));

        const hShiftFrac = a < 0.6 ? 0.21 : a < 1.2 ? 0.25 : 0.28;
        targetOffsetX = pos === 'right' ? -w * hShiftFrac : pos === 'left' ? w * hShiftFrac : 0;
        const vCenterFrac = isSide ? 0.47 : 0.44;
        targetOffsetY = -h * (vCenterFrac - f / 2);

        viewW = w;
        viewH = h;

        if (snap || !hasInitializedOffset) {
          camDist = targetCamDist;
          currentOffsetX = targetOffsetX;
          currentOffsetY = targetOffsetY;
          hasInitializedOffset = true;
        }

        camera.aspect = a;
        camera.setViewOffset(w, h, currentOffsetX, currentOffsetY, w, h);
        camera.updateProjectionMatrix();

        // Cover full viewport horizontally even when camera frustum is shifted to the side
        spx = clamp((targetCamDist + 6) * HT * a * 1.5, 10, 26);
        const k = clamp((spx / 10) * (spx / 10), 0.75, 1.8);
        snowN = Math.min(MAX_SNOW, Math.floor(5200 * k));
        crN = Math.min(MAX_CRYSTAL, Math.floor(420 * k));
        rainN = Math.min(MAX_RAIN, Math.floor(3600 * k));
      };

      const fit = () => {
        const w = Math.max(1, Math.floor(container.clientWidth || window.innerWidth));
        const h = Math.max(1, Math.floor(container.clientHeight || window.innerHeight));
        renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
        renderer.setSize(w, h, false);
        computeFraming(true);
        weather.reseed(spx);
      };

      recalcLayoutRef.current = () => computeFraming(false);

      fit();
      window.addEventListener('resize', fit);

      if (!isSoftwareGl) {
        renderer.compile(scene, camera);
      }

      // Interactive gentle horizontal drag to inspect around the tree
      let dragActive = false;
      let dragStartX = 0;
      let dragAngleTarget = 0;
      let dragAngleCurrent = 0;

      const onPointerDown = (e: PointerEvent) => {
        dragActive = true;
        dragStartX = e.clientX;
        onInteractRef.current?.();
      };
      const onPointerMove = (e: PointerEvent) => {
        if (!dragActive) return;
        const dx = e.clientX - dragStartX;
        dragStartX = e.clientX;
        dragAngleTarget = clamp(dragAngleTarget - dx * 0.0045, -1.1, 1.1);
      };
      const onPointerUp = () => {
        dragActive = false;
      };

      canvas.addEventListener('pointerdown', onPointerDown);
      window.addEventListener('pointermove', onPointerMove);
      window.addEventListener('pointerup', onPointerUp);

      let t = 0;
      let last: number | null = null;
      let frameId = 0;
      let disposed = false;
      let lastSun = 0;
      let lastRain = 0;

      replayFnRef.current = () => {
        t = 0;
        dragAngleTarget = 0;
        weather.resetCycle();
      };

      captureFnRef.current = () => {
        if (disposed) return null;
        renderer.render(scene, camera);
        return { canvas: renderer.domElement, sun: lastSun, rain: lastRain };
      };

      const step = (dt: number, realDt: number) => {
        t += dt;
        const gT = smoothstep(0.15, 2.6, t);
        const lt = smoothstep(1.9, 3.4, t);
        const sr = easeBack((t - 2.6) / 1);

        const wx = weather.update(t, dt, weatherModeRef.current, { snowN, crN, rainN, spx });
        lastSun = wx.sun;
        lastRain = wx.rain;

        key.intensity = (0.9 + 1.2 * gT) * (1 - 0.45 * wx.rain) + wx.sun * 1.4;
        key.color.setRGB(1, 0.94 - 0.1 * wx.sun, 0.86 - 0.25 * wx.sun);
        hemi.intensity = 0.5 * (1 - 0.3 * wx.rain) + wx.sun * 0.25;
        warm.intensity = 1.4 * lt * (1 + 0.35 * wx.rain);
        warm.position.y = 2.4 + Math.sin(t * 1.7) * 0.12;
        pinkL.intensity = 0.5 * lt;
        blueL.intensity = 0.5 * lt;
        renderer.toneMappingExposure = 1.05 - 0.12 * wx.rain + 0.08 * wx.sun;
        fog.density = 0.02 * wx.rain;

        if (tintRef.current) {
          tintRef.current.style.background = wx.tintBackground;
        }

        models.update(t, dt, { gT, lt, sr });

        // Smoothly damp tree placement & camera distance
        const dampDt = realDt || 0.016;
        camDist = THREE.MathUtils.damp(camDist, targetCamDist, 7, dampDt);
        const nextOx = THREE.MathUtils.damp(currentOffsetX, targetOffsetX, 7, dampDt);
        const nextOy = THREE.MathUtils.damp(currentOffsetY, targetOffsetY, 7, dampDt);
        if (Math.abs(nextOx - currentOffsetX) > 0.2 || Math.abs(nextOy - currentOffsetY) > 0.2) {
          currentOffsetX = nextOx;
          currentOffsetY = nextOy;
          camera.setViewOffset(viewW, viewH, currentOffsetX, currentOffsetY, viewW, viewH);
          camera.updateProjectionMatrix();
        }

        // Smooth camera sway + user drag angle
        if (!dragActive) {
          dragAngleTarget = THREE.MathUtils.damp(dragAngleTarget, 0, 0.65, dampDt);
        }
        dragAngleCurrent = THREE.MathUtils.damp(dragAngleCurrent, dragAngleTarget, 6, dampDt);
        const orbitAngle = Math.sin(t * 0.22) * 0.03 + dragAngleCurrent;
        const radius = camDist * 0.98;
        camera.position.set(
          Math.sin(orbitAngle) * radius,
          CAM_TARGET.y + camDist * 0.19,
          Math.cos(orbitAngle) * radius,
        );
        camera.lookAt(CAM_TARGET.x + Math.sin(t * 0.22) * 0.1, CAM_TARGET.y, 0);
      };

      const afterDraw = (cb: () => void) => {
        const gl = renderer.getContext() as WebGL2RenderingContext;
        if (!gl || typeof gl.fenceSync !== 'function') {
          frameId = window.setTimeout(cb, 80);
          return;
        }
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) {
            if (sync) gl.deleteSync(sync);
            return;
          }
          const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      };

      const tick = (now = performance.now()) => {
        if (disposed) return;
        const realDt = last === null ? 0.016 : Math.min(0.05, (now - last) / 1000);
        const dt = last === null || pausedRef.current ? 0 : realDt;
        last = now;
        step(dt, realDt);
        renderer.render(scene, camera);
        if (isSoftwareGl) {
          afterDraw(() => tick(performance.now()));
        } else {
          frameId = requestAnimationFrame(tick);
        }
      };

      step(0, 0.016);
      renderer.render(scene, camera);
      if (isSoftwareGl) {
        afterDraw(() => tick(performance.now()));
      } else {
        frameId = requestAnimationFrame(tick);
      }

      return () => {
        disposed = true;
        cancelAnimationFrame(frameId);
        clearTimeout(frameId);
        window.removeEventListener('resize', fit);
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('pointerup', onPointerUp);
        canvas.removeEventListener('pointerdown', onPointerDown);
        canvas.removeEventListener('webglcontextlost', handleContextLost);
        canvas.removeEventListener('webglcontextrestored', handleContextRestored);

        scene.traverse((obj) => {
          const mesh = obj as THREE.Mesh;
          if (mesh.geometry) mesh.geometry.dispose();
          const mat = mesh.material;
          if (Array.isArray(mat)) {
            mat.forEach((m) => m.dispose());
          } else if (mat) {
            mat.dispose();
          }
        });
        envRT.dispose();
        glowTex.dispose();
        renderer.dispose();
        if (canvas.parentElement === container) {
          container.removeChild(canvas);
        }
        modelsRef.current = null;
        replayFnRef.current = null;
        recalcLayoutRef.current = null;
        captureFnRef.current = null;
      };
    }, [tintRef]);

    if (contextLost) {
      return (
        <div className="absolute inset-0 flex items-center justify-center p-6 text-center text-white/85">
          <div className="max-w-sm rounded-lg border border-white/15 bg-zinc-950/90 p-5">
            <p className="text-sm font-medium">Không thể khởi tạo đồ họa 3D WebGL trên trình duyệt này.</p>
          </div>
        </div>
      );
    }

    return <div ref={mountRef} className="absolute inset-0 h-full w-full cursor-grab active:cursor-grabbing" />;
  },
);
