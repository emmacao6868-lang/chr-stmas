import * as THREE from 'three';
import { WeatherMix, WeatherMode } from '../types/scene';
import { TAU, rand, randRange, smoothstep } from './math';
import { createFlakeTexture, createRainbowTexture, createSunRayTexture } from './textures';

export const MAX_SNOW = 9000;
export const MAX_CRYSTAL = 900;
export const MAX_RAIN = 8000;
const RIPPLE_COUNT = 60;

const AUTO_WEATHER_POOL: Array<[WeatherMix, number]> = [
  [{ snow: 1, rain: 0, sun: 0 }, 0.4],
  [{ snow: 0.15, rain: 1, sun: 0 }, 0.22],
  [{ snow: 0, rain: 0, sun: 1 }, 0.2],
  [{ snow: 0, rain: 0.6, sun: 1 }, 0.18],
];

function pickAutoWeather(): WeatherMix {
  const r = rand();
  let acc = 0;
  for (const [mix, weight] of AUTO_WEATHER_POOL) {
    acc += weight;
    if (r <= acc) return { ...mix };
  }
  return { ...AUTO_WEATHER_POOL[0][0] };
}

function getManualTarget(mode: Exclude<WeatherMode, 'auto'>): WeatherMix {
  switch (mode) {
    case 'snow':
      return { snow: 1, rain: 0, sun: 0 };
    case 'rain':
      return { snow: 0.12, rain: 1, sun: 0 };
    case 'sun':
      return { snow: 0, rain: 0, sun: 1 };
    case 'rainbow':
      return { snow: 0, rain: 0.6, sun: 1 };
  }
}

export interface WeatherSystem {
  reseed: (spx: number) => void;
  resetCycle: () => void;
  update: (
    t: number,
    dt: number,
    mode: WeatherMode,
    counts: { snowN: number; crN: number; rainN: number; spx: number },
  ) => { snow: number; rain: number; sun: number; tintBackground: string };
}

const _ripDummy = new THREE.Object3D();
const _ripColor = new THREE.Color();

export function createWeatherSystem(
  world: THREE.Group,
  glowTex: THREE.CanvasTexture,
  maxAnisotropy: number,
  initialSpx: number,
): WeatherSystem {
  let spxCurrent = initialSpx;

  // Snow points
  const snowPos = new Float32Array(MAX_SNOW * 3);
  const snowV = new Float32Array(MAX_SNOW);
  const snowP = new Float32Array(MAX_SNOW);
  for (let i = 0; i < MAX_SNOW; i++) {
    snowPos[i * 3] = randRange(-spxCurrent, spxCurrent);
    snowPos[i * 3 + 1] = randRange(0, 15);
    snowPos[i * 3 + 2] = randRange(-9, 9);
    snowV[i] = randRange(0.5, 1.5);
    snowP[i] = randRange(0, TAU);
  }
  const snowGeo = new THREE.BufferGeometry();
  snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
  const snowPts = new THREE.Points(
    snowGeo,
    new THREE.PointsMaterial({
      map: createFlakeTexture(false),
      size: 0.17,
      transparent: true,
      depthWrite: false,
      opacity: 0.95,
      color: 0xffffff,
    }),
  );
  snowPts.frustumCulled = false;
  world.add(snowPts);

  // Crystal flakes
  const crPos = new Float32Array(MAX_CRYSTAL * 3);
  const crV = new Float32Array(MAX_CRYSTAL);
  const crP = new Float32Array(MAX_CRYSTAL);
  for (let i = 0; i < MAX_CRYSTAL; i++) {
    crPos[i * 3] = randRange(-spxCurrent, spxCurrent);
    crPos[i * 3 + 1] = randRange(0, 15);
    crPos[i * 3 + 2] = randRange(-8, 8);
    crV[i] = randRange(0.4, 1);
    crP[i] = randRange(0, TAU);
  }
  const crGeo = new THREE.BufferGeometry();
  crGeo.setAttribute('position', new THREE.BufferAttribute(crPos, 3));
  const crPts = new THREE.Points(
    crGeo,
    new THREE.PointsMaterial({
      map: createFlakeTexture(true),
      size: 0.42,
      transparent: true,
      depthWrite: false,
      opacity: 0.9,
    }),
  );
  crPts.frustumCulled = false;
  world.add(crPts);

  // Rain streaks & ripples
  const rainPos = new Float32Array(MAX_RAIN * 6);
  const rainV = new Float32Array(MAX_RAIN);
  for (let i = 0; i < MAX_RAIN; i++) {
    const x = randRange(-spxCurrent, spxCurrent);
    const y = randRange(0, 15);
    const z = randRange(-9, 9);
    rainPos.set([x, y, z, x, y + 1, z], i * 6);
    rainV[i] = randRange(20, 28);
  }
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
  const rainMat = new THREE.LineBasicMaterial({
    color: 0xc4d6f0,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const rainLines = new THREE.LineSegments(rainGeo, rainMat);
  rainLines.frustumCulled = false;
  world.add(rainLines);

  const ripMesh = new THREE.InstancedMesh(
    new THREE.RingGeometry(0.06, 0.085, 20).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
    RIPPLE_COUNT,
  );
  ripMesh.frustumCulled = false;
  world.add(ripMesh);
  const ripples = Array.from({ length: RIPPLE_COUNT }, () => ({ x: 0, z: 0, a: 1 }));

  // Sun, light rays, and rainbow
  const sunMat = new THREE.SpriteMaterial({
    map: glowTex,
    color: 0xffe3a0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    transparent: true,
    opacity: 0,
  });
  const sunSprite = new THREE.Sprite(sunMat);
  sunSprite.position.set(6.5, 13, -4);
  sunSprite.scale.setScalar(13);
  world.add(sunSprite);

  const rays = new THREE.Group();
  world.add(rays);
  const rayTex = createSunRayTexture();
  for (let i = 0; i < 9; i++) {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(0.9 + rand() * 0.9, 22),
      new THREE.MeshBasicMaterial({
        map: rayTex,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    m.position.set(6.5, 13, -4);
    m.userData = { a: -0.5 + i * 0.1, ph: randRange(0, TAU) };
    rays.add(m);
  }

  const rainbowMat = new THREE.MeshBasicMaterial({
    map: createRainbowTexture(maxAnisotropy),
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
  const rainbow = new THREE.Mesh(new THREE.PlaneGeometry(26, 13), rainbowMat);
  rainbow.position.set(0, -0.4, -12);
  world.add(rainbow);

  const wx: WeatherMix = { snow: 1, rain: 0, sun: 0 };
  let wxTarget: WeatherMix = { snow: 1, rain: 0, sun: 0 };
  let wxNext = 5;

  return {
    reseed(spx: number) {
      spxCurrent = spx;
      for (let i = 0; i < MAX_SNOW; i++) snowPos[i * 3] = randRange(-spx, spx);
      for (let i = 0; i < MAX_CRYSTAL; i++) crPos[i * 3] = randRange(-spx, spx);
      for (let i = 0; i < MAX_RAIN; i++) {
        const x = randRange(-spx, spx);
        rainPos[i * 6] = x;
        rainPos[i * 6 + 3] = x;
      }
    },
    resetCycle() {
      wxTarget = { snow: 1, rain: 0, sun: 0 };
      wxNext = 5;
    },
    update(t, dt, mode, { snowN, crN, rainN, spx }) {
      spxCurrent = spx;
      if (mode === 'auto') {
        if (t >= wxNext) {
          wxTarget = pickAutoWeather();
          wxNext = t + randRange(4, 8);
        }
      } else {
        wxTarget = getManualTarget(mode);
      }

      const blend = Math.min(1, dt * 1.2);
      wx.snow += (wxTarget.snow - wx.snow) * blend;
      wx.rain += (wxTarget.rain - wx.rain) * blend;
      wx.sun += (wxTarget.sun - wx.sun) * blend;

      const rain = wx.rain * smoothstep(3, 4, t);
      const sun = wx.sun * (0.88 + 0.12 * Math.sin(t * 4.3) * Math.sin(t * 1.3)) * smoothstep(3, 4, t);
      const snow = wx.snow * smoothstep(1, 3, t);
      const gust = Math.sin(t * 0.7) * 0.6 + Math.sin(t * 1.9) * 0.4;

      // Snow particles
      {
        const n = Math.floor(snowN * snow);
        for (let i = 0; i < n; i++) {
          const k = i * 3;
          snowPos[k + 1] -= snowV[i] * dt * 1.4;
          snowPos[k] += (gust * 0.7 + Math.sin(t * 0.8 + snowP[i]) * 0.3) * dt;
          snowPos[k + 2] += Math.cos(t * 0.6 + snowP[i]) * 0.15 * dt;
          if (snowPos[k + 1] < 0) {
            snowPos[k + 1] = 15;
            snowPos[k] = randRange(-spx, spx);
            snowPos[k + 2] = randRange(-9, 9);
          }
          if (snowPos[k] > spx) snowPos[k] = -spx;
          if (snowPos[k] < -spx) snowPos[k] = spx;
        }
        snowGeo.setDrawRange(0, n);
        snowGeo.attributes.position.needsUpdate = true;
        snowPts.visible = n > 0;

        const m = Math.floor(crN * snow);
        for (let i = 0; i < m; i++) {
          const k = i * 3;
          crPos[k + 1] -= crV[i] * dt;
          crPos[k] += (gust * 0.5 + Math.sin(t * 0.7 + crP[i]) * 0.35) * dt;
          if (crPos[k + 1] < 0) {
            crPos[k + 1] = 15;
            crPos[k] = randRange(-spx, spx);
            crPos[k + 2] = randRange(-8, 8);
          }
        }
        crGeo.setDrawRange(0, m);
        crGeo.attributes.position.needsUpdate = true;
        crPts.visible = m > 0;
      }

      // Rain & ripples
      {
        const n = Math.floor(rainN * rain);
        const sl = 0.22 + gust * 0.12;
        rainMat.opacity = 0.3 * Math.min(1, rain * 1.5);
        for (let i = 0; i < n; i++) {
          const k = i * 6;
          const dy = rainV[i] * dt;
          rainPos[k + 1] -= dy;
          rainPos[k] -= sl * dy;
          if (rainPos[k + 1] < 0) {
            if (rand() < 0.04) {
              const r = ripples[Math.floor(rand() * RIPPLE_COUNT)];
              r.x = rainPos[k];
              r.z = rainPos[k + 2];
              r.a = 0;
            }
            rainPos[k + 1] = 15;
            rainPos[k] = randRange(-spx, spx);
            rainPos[k + 2] = randRange(-9, 9);
          }
          rainPos[k + 3] = rainPos[k] + sl * 1.1;
          rainPos[k + 4] = rainPos[k + 1] + 1.1;
          rainPos[k + 5] = rainPos[k + 2];
        }
        rainGeo.setDrawRange(0, n * 2);
        rainGeo.attributes.position.needsUpdate = true;
        rainLines.visible = n > 0;

        ripples.forEach((r, i) => {
          r.a = Math.min(1, r.a + dt * 1.6);
          const s = 0.4 + r.a * 3.2;
          const al = Math.max(0, 1 - r.a) * Math.min(1, rain * 2);
          _ripDummy.position.set(r.x, 0.03, r.z);
          _ripDummy.rotation.set(0, 0, 0);
          _ripDummy.scale.setScalar(rain > 0.02 ? s : 0.001);
          _ripDummy.updateMatrix();
          ripMesh.setMatrixAt(i, _ripDummy.matrix);
          _ripColor.setScalar(al * 0.7);
          ripMesh.setColorAt(i, _ripColor);
        });
        ripMesh.instanceMatrix.needsUpdate = true;
        if (ripMesh.instanceColor) ripMesh.instanceColor.needsUpdate = true;
      }

      // Sun, rays, rainbow
      sunMat.opacity = 0.75 * sun;
      sunSprite.visible = sun > 0.01;
      rays.visible = sun > 0.02;
      rays.children.forEach((obj) => {
        const mesh = obj as THREE.Mesh;
        const a = (mesh.userData.a as number) + Math.sin(t * 0.4 + (mesh.userData.ph as number)) * 0.04;
        mesh.rotation.z = a;
        mesh.position.set(6.5, 13, -4);
        mesh.translateY(-11);
        (mesh.material as THREE.MeshBasicMaterial).opacity =
          0.16 * sun * (0.7 + 0.3 * Math.sin(t * 0.9 + (mesh.userData.ph as number)));
      });
      rainbowMat.opacity = Math.min(sun, rain * 1.6) * 0.55;
      rainbow.visible = rainbowMat.opacity > 0.01;

      const tintBackground = `radial-gradient(ellipse at 90% 0%,rgba(255,222,150,${(0.5 * sun).toFixed(3)}),rgba(255,222,150,0) 70%),rgba(60,80,120,${(0.28 * rain).toFixed(3)})`;
      return { snow, rain, sun, tintBackground };
    },
  };
}
