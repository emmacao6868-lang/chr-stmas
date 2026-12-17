import * as THREE from 'three';
import { BASE_Y, TREE_H, TAU, easeBack, profileR, rand, randRange, smoothstep } from './math';
import {
  createBarkTexture,
  createFrondTexture,
  createGroundAlphaTexture,
  createGroundBumpTexture,
  createPaperTexture,
  drawSignCanvas,
  makeCanvas,
  toColorTexture,
} from './textures';

interface FrondDatum {
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  roll: number;
  sx: number;
  sz: number;
  s: number;
  u0: number;
}

interface BulbItem {
  b: THREE.Mesh;
  sp: THREE.Sprite;
  ph: number;
  sp0: number;
}

interface ReindeerLeg {
  hip: THREE.Group;
  knee: THREE.Group;
  ph: number;
}

interface PrincessUserData {
  arms: Array<{ sh: THREE.Group; sd: number }>;
  legs: Array<{ hp: THREE.Group; sd: number }>;
  cape: THREE.Mesh;
  base: Float32Array;
  skirt: THREE.Mesh;
  braid: THREE.Mesh[];
}

export interface SceneModels {
  world: THREE.Group;
  signMesh: THREE.Mesh;
  updateSignText: (text: string) => void;
  update: (
    t: number,
    dt: number,
    growth: { gT: number; lt: number; sr: number },
  ) => void;
}

const _dummy = new THREE.Object3D();
const _color = new THREE.Color();

export function createSceneModels(
  world: THREE.Group,
  glowTex: THREE.CanvasTexture,
  hasEnv: boolean,
  maxAnisotropy: number,
  initialSignText: string,
): SceneModels {
  const shiny = (opts: THREE.MeshPhysicalMaterialParameters) => {
    const o: THREE.MeshPhysicalMaterialParameters = { ...opts };
    if (!hasEnv) {
      o.metalness = Math.min(o.metalness ?? 0, 0.2);
      o.roughness = Math.max(o.roughness ?? 0.3, 0.3);
    }
    const m = new THREE.MeshPhysicalMaterial(o);
    if (hasEnv) {
      m.envMapIntensity = opts.envMapIntensity ?? 1.3;
    }
    return m;
  };

  const std = (color: THREE.ColorRepresentation, opts: THREE.MeshStandardMaterialParameters = {}) =>
    new THREE.MeshStandardMaterial({ color, roughness: 0.75, metalness: 0, ...opts });

  // Ground & snow mound
  {
    const bump = createGroundBumpTexture();
    const alphaMap = createGroundAlphaTexture();
    const ground = new THREE.Mesh(
      new THREE.CircleGeometry(7, 64),
      new THREE.MeshStandardMaterial({
        color: 0xdde4f0,
        roughness: 0.95,
        alphaMap,
        transparent: true,
        bumpMap: bump,
        bumpScale: 1.2,
      }),
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    world.add(ground);

    const mound = new THREE.Mesh(
      new THREE.SphereGeometry(1, 32, 12),
      std(0xf6f8ff, { roughness: 0.95 }),
    );
    mound.scale.set(2.4, 0.22, 2.4);
    mound.position.y = 0.02;
    mound.receiveShadow = true;
    world.add(mound);
  }

  // Pine tree
  const treeG = new THREE.Group();
  world.add(treeG);
  const frondTex = createFrondTexture(maxAnisotropy);
  const frondGeo = new THREE.PlaneGeometry(1, 1, 1, 5);
  frondGeo.translate(0, 0.5, 0);
  frondGeo.rotateX(-Math.PI / 2);
  {
    const pos = frondGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const l = -pos.getZ(i);
      pos.setY(i, pos.getY(i) - 0.36 * l * l);
    }
    frondGeo.computeVertexNormals();
  }
  const frondMat = new THREE.MeshStandardMaterial({
    map: frondTex,
    alphaTest: 0.42,
    side: THREE.DoubleSide,
    roughness: 0.85,
    metalness: 0,
  });

  const FR: FrondDatum[] = [];
  for (let k = 0; k < 15; k++) {
    const u0 = k / 15;
    const ty = BASE_Y + u0 * TREE_H * 0.95;
    const R0 = profileR(ty);
    const nb = Math.round(16 + R0 * 17);
    for (let layer = 0; layer < (u0 < 0.8 ? 2 : 1); layer++) {
      const nbl = layer ? Math.round(nb * 0.8) : nb;
      for (let b = 0; b < nbl; b++) {
        const a = ((b + randRange(-0.3, 0.3)) / nbl) * TAU + k * 0.7 + layer * 0.5;
        const L = R0 * randRange(0.9, 1.08) + 0.15;
        const y0 = ty + randRange(-0.06, 0.06) - layer * 0.17;
        const droop = 0.1 + (1 - u0) * 0.2;
        const nf = Math.max(4, Math.round(L * 3.3));
        for (let f = 0; f < nf; f++) {
          const s = (f + 0.5) / nf;
          const r = 0.1 + s * L;
          const sides = f % 2 ? [0, -0.55, 0.55] : [0, 0.6, -0.6];
          for (const side of sides) {
            const aa = a + side * (0.42 / Math.max(0.5, r));
            const len = (0.62 + (1 - s) * 0.42) * (0.75 + 0.3 * (1 - u0));
            FR.push({
              x: r * Math.cos(a),
              y: y0 - droop * s * 0.5,
              z: r * Math.sin(a),
              yaw: Math.atan2(-Math.cos(aa), -Math.sin(aa)),
              pitch: -(droop + s * 0.12) + randRange(-0.14, 0.14),
              roll: randRange(-0.5, 0.5),
              sx: randRange(0.6, 1.0) * (0.9 + (1 - u0) * 0.3),
              sz: len * randRange(0.9, 1.15),
              s,
              u0,
            });
          }
        }
      }
    }
  }
  for (let i = 0; i < 26; i++) {
    const a = randRange(0, TAU);
    const r = randRange(0.02, 0.08);
    FR.push({
      x: r * Math.cos(a),
      y: BASE_Y + TREE_H * 0.93 + randRange(0, 0.15),
      z: r * Math.sin(a),
      yaw: Math.atan2(-Math.cos(a), -Math.sin(a)),
      pitch: randRange(0.55, 1.25),
      roll: randRange(-0.5, 0.5),
      sx: randRange(0.3, 0.45),
      sz: randRange(0.35, 0.6),
      s: 0.9,
      u0: 0.97,
    });
  }

  const fronds = new THREE.InstancedMesh(frondGeo, frondMat, FR.length);
  fronds.castShadow = true;
  fronds.receiveShadow = true;
  fronds.customDepthMaterial = new THREE.MeshDepthMaterial({
    depthPacking: THREE.RGBADepthPacking,
    map: frondTex,
    alphaTest: 0.42,
  });

  FR.forEach((f, i) => {
    _dummy.position.set(f.x, f.y, f.z);
    _dummy.rotation.set(f.pitch, f.yaw, f.roll, 'YXZ');
    _dummy.scale.set(f.sx, 1, f.sz);
    _dummy.updateMatrix();
    fronds.setMatrixAt(i, _dummy.matrix);
    const br = (0.45 + 0.55 * f.s) * (0.8 + 0.2 * f.u0) * randRange(0.85, 1.05);
    _color.setRGB(br * randRange(0.9, 1.05), br, br * randRange(0.8, 1));
    fronds.setColorAt(i, _color);
  });
  fronds.instanceMatrix.needsUpdate = true;
  if (fronds.instanceColor) fronds.instanceColor.needsUpdate = true;
  fronds.computeBoundingSphere();

  const puffs = FR.filter((f) => f.u0 > 0.15 && f.s > 0.45 && rand() < 0.05);
  const puffMesh = new THREE.InstancedMesh(
    new THREE.SphereGeometry(1, 10, 6),
    std(0xffffff, { roughness: 0.95, emissive: 0x222a3a }),
    puffs.length,
  );
  puffMesh.castShadow = false;
  puffs.forEach((f, i) => {
    const dx = -Math.cos(f.pitch) * Math.sin(f.yaw);
    const dz = -Math.cos(f.pitch) * Math.cos(f.yaw);
    const l = f.sz * 0.55;
    _dummy.position.set(
      f.x + dx * l,
      f.y + Math.sin(f.pitch) * l + 0.05 - 0.36 * 0.3 * 0.3,
      f.z + dz * l,
    );
    _dummy.rotation.set(0, f.yaw, 0);
    _dummy.scale.set(0.1 * f.sx + 0.03, 0.035, 0.14 * f.sz + 0.03);
    _dummy.updateMatrix();
    puffMesh.setMatrixAt(i, _dummy.matrix);
  });
  puffMesh.instanceMatrix.needsUpdate = true;
  puffMesh.computeBoundingSphere();
  treeG.add(puffMesh);
  treeG.add(fronds);

  const inner = new THREE.Mesh(
    new THREE.ConeGeometry(1.5, 4.3, 28, 1, true),
    std(0x081a0e, { side: THREE.DoubleSide, roughness: 1 }),
  );
  inner.position.y = BASE_Y + 2.1;
  treeG.add(inner);

  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.3, 1.4, 16),
    std(0xffffff, { map: createBarkTexture(maxAnisotropy), roughness: 0.95 }),
  );
  trunk.position.y = 0.5;
  trunk.castShadow = true;
  treeG.add(trunk);

  // Ornaments & bead garland
  const decor = new THREE.Group();
  world.add(decor);
  const tipOf = (f: FrondDatum) => {
    const dx = -Math.cos(f.pitch) * Math.sin(f.yaw);
    const dz = -Math.cos(f.pitch) * Math.cos(f.yaw);
    const dy = Math.sin(f.pitch);
    const l = f.sz;
    return new THREE.Vector3(f.x + dx * l, f.y + dy * l - 0.3, f.z + dz * l);
  };
  {
    const cand = FR.filter((f) => f.s > 0.55 && f.u0 > 0.04 && f.u0 < 0.9);
    const pal = [0xd2202e, 0xf0c24a, 0xdfe6f2, 0x3f78e0, 0xe0407f, 0x35a36a];
    const groups: Array<Array<{ p: THREE.Vector3; r: number }>> = pal.map(() => []);
    for (let i = 0; i < 96; i++) {
      const f = cand[Math.floor(rand() * cand.length)];
      groups[i % pal.length].push({ p: tipOf(f), r: randRange(0.12, 0.2) * (1 - f.u0 * 0.35) });
    }
    const sphereGeo = new THREE.SphereGeometry(1, 28, 20);
    const capGeo = new THREE.CylinderGeometry(0.25, 0.3, 0.5, 10);
    const capMat = shiny({ color: 0xe8c46a, metalness: 1, roughness: 0.25 });

    groups.forEach((arr, gi) => {
      const mat = shiny({
        color: pal[gi],
        roughness: gi === 2 ? 0.12 : 0.18,
        metalness: gi === 1 || gi === 2 ? 1 : 0.55,
        clearcoat: 1,
        clearcoatRoughness: 0.08,
      });
      const im = new THREE.InstancedMesh(sphereGeo, mat, arr.length);
      im.castShadow = true;
      arr.forEach((o, i) => {
        _dummy.position.copy(o.p);
        _dummy.position.y -= o.r * 0.95;
        _dummy.rotation.set(0, 0, 0);
        _dummy.scale.setScalar(o.r);
        _dummy.updateMatrix();
        im.setMatrixAt(i, _dummy.matrix);
      });
      im.instanceMatrix.needsUpdate = true;
      im.computeBoundingSphere();
      decor.add(im);

      const cap = new THREE.InstancedMesh(capGeo, capMat, arr.length);
      arr.forEach((o, i) => {
        _dummy.position.copy(o.p);
        _dummy.position.y += o.r * 0.08;
        _dummy.rotation.set(0, 0, 0);
        _dummy.scale.setScalar(o.r * 0.42);
        _dummy.updateMatrix();
        cap.setMatrixAt(i, _dummy.matrix);
      });
      cap.instanceMatrix.needsUpdate = true;
      cap.computeBoundingSphere();
      decor.add(cap);
    });

    const beadN = 380;
    const beads = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.05, 12, 8),
      shiny({ color: 0xf3d27a, metalness: 1, roughness: 0.2 }),
      beadN,
    );
    for (let i = 0; i < beadN; i++) {
      const u = i / beadN;
      const y = BASE_Y + 0.5 + u * TREE_H * 0.88;
      const r = profileR(y) * 0.9 + 0.15;
      const a = u * TAU * 6.5 + 0.6;
      _dummy.position.set(r * Math.cos(a), y - 0.05 * Math.sin(i), r * Math.sin(a));
      _dummy.scale.setScalar(1);
      _dummy.rotation.set(0, 0, 0);
      _dummy.updateMatrix();
      beads.setMatrixAt(i, _dummy.matrix);
    }
    beads.instanceMatrix.needsUpdate = true;
    beads.computeBoundingSphere();
    decor.add(beads);
  }

  // Twinkling lights & wire
  const lightsG = new THREE.Group();
  world.add(lightsG);
  const bulbs: BulbItem[] = [];
  {
    const pts: THREE.Vector3[] = [];
    const N = 150;
    const cols = [0xfff1c9, 0xfff1c9, 0xfff1c9, 0xff4a4a, 0xffc65a, 0x6fb4ff, 0xff8ad0];
    const bulbGeo = new THREE.SphereGeometry(0.065, 12, 8);
    const spriteMatTemplate = new THREE.SpriteMaterial({
      map: glowTex,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      transparent: true,
    });
    for (let i = 0; i < N; i++) {
      const u = i / (N - 1);
      const y = BASE_Y + 0.3 + u * TREE_H * 0.9;
      const r = profileR(y) * 1.05 + 0.28;
      const a = u * TAU * 8.5;
      const p = new THREE.Vector3(r * Math.cos(a), y - 0.05 * Math.sin(u * 80), r * Math.sin(a));
      pts.push(p);

      const c = cols[Math.floor(rand() * cols.length)];
      const b = new THREE.Mesh(bulbGeo, new THREE.MeshBasicMaterial({ color: c, toneMapped: false }));
      b.position.copy(p);
      lightsG.add(b);

      const sp = new THREE.Sprite(spriteMatTemplate.clone());
      sp.material.color.setHex(c);
      sp.position.copy(p);
      sp.scale.setScalar(0.8);
      lightsG.add(sp);
      bulbs.push({ b, sp, ph: randRange(0, TAU), sp0: randRange(2.2, 4.2) });
    }
    const wire = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 500, 0.012, 5),
      std(0x0e2a14, { roughness: 0.6 }),
    );
    lightsG.add(wire);
  }

  // Beveled gold star
  const starG = new THREE.Group();
  starG.position.set(0, BASE_Y + TREE_H + 0.32, 0);
  world.add(starG);
  let starHalo: THREE.Sprite;
  {
    const sh = new THREE.Shape();
    const R1 = 0.42;
    const R2 = 0.18;
    for (let i = 0; i < 10; i++) {
      const a = Math.PI / 2 + (i * Math.PI) / 5;
      const r = i % 2 ? R2 : R1;
      if (i) sh.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      else sh.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    sh.closePath();

    const geo = new THREE.ExtrudeGeometry(sh, {
      depth: 0.12,
      bevelEnabled: true,
      bevelThickness: 0.04,
      bevelSize: 0.04,
      bevelSegments: 3,
    });
    geo.translate(0, 0, -0.06);
    const star = new THREE.Mesh(
      geo,
      shiny({
        color: 0xffd76a,
        metalness: 1,
        roughness: 0.22,
        emissive: 0x8a5a10,
        emissiveIntensity: 0.8,
      }),
    );
    star.castShadow = true;
    starG.add(star);

    starHalo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowTex,
        color: 0xffe6a0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        transparent: true,
      }),
    );
    starHalo.scale.setScalar(3);
    starG.add(starHalo);

    const starLight = new THREE.PointLight(0xffd98a, 1.2, 6, 1.8);
    starLight.position.set(0, 0, 0.5);
    starG.add(starLight);
  }

  // Floating neon cursive sign
  let currentSignText = initialSignText;
  const signCanvas = makeCanvas(1024, 256);
  const signTex = toColorTexture(signCanvas, maxAnisotropy);
  const redrawSign = (text: string) => {
    currentSignText = text;
    drawSignCanvas(signCanvas, text);
    signTex.needsUpdate = true;
  };
  redrawSign(currentSignText);
  if (document.fonts && document.fonts.load) {
    document.fonts
      .load("700 100px 'Dancing Script'", currentSignText || 'Merry Christmas')
      .then(() => redrawSign(currentSignText))
      .catch(() => {});
  }
  const signMat = new THREE.MeshBasicMaterial({
    map: signTex,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
  });
  const signMesh = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 0.75), signMat);
  signMesh.position.set(0, 2.35, profileR(2.35) + 0.55);
  world.add(signMesh);

  // Gift boxes
  const giftsG = new THREE.Group();
  world.add(giftsG);
  const giftSpecs: Array<[number, number, [number, number, number], number, string, number, string, number]> = [
    [200, 2.45, [0.62, 0.5, 0.55], 25, '#f4b6c8', 0, '#fff1d6', 0xf6e3b4],
    [250, 2.4, [0.5, 0.66, 0.5], -15, '#b9d6f4', 1, '#ffffff', 0xe0b44a],
    [320, 2.5, [0.7, 0.46, 0.58], 40, '#d9c4f2', 2, '#ffffff', 0xffffff],
    [10, 2.4, [0.5, 0.4, 0.5], 10, '#ffd9bd', 0, '#e88aa8', 0xe46f98],
    [80, 2.5, [0.56, 0.5, 0.56], -30, '#bfe6d8', 1, '#ffffff', 0xf6e3b4],
    [140, 2.4, [0.42, 0.34, 0.42], 20, '#f9d1dc', 2, '#ffffff', 0xe0b44a],
  ];
  giftSpecs.forEach(([deg, dist, sz, yaw, base, kind, acc, rib]) => {
    const g = new THREE.Group();
    const a = (deg * Math.PI) / 180;
    const h0 = sz[1] / 2;
    g.position.set(Math.cos(a) * dist, h0, Math.sin(a) * dist);
    g.rotation.y = (yaw * Math.PI) / 180;
    g.userData.h0 = h0;

    const box = new THREE.Mesh(
      new THREE.BoxGeometry(sz[0], sz[1], sz[2]),
      std(0xffffff, { map: createPaperTexture(base, kind, acc, maxAnisotropy), roughness: 0.42 }),
    );
    box.castShadow = true;
    box.receiveShadow = true;
    g.add(box);

    const rm = shiny({ color: rib, roughness: 0.3, metalness: 0.4, envMapIntensity: 0.9 });
    const w = 0.075;
    const bands: Array<[number, number, number]> = [
      [sz[0] + 0.012, sz[1] + 0.012, w],
      [w, sz[1] + 0.012, sz[2] + 0.012],
      [sz[0] + 0.012, w, sz[2] + 0.012],
    ];
    for (const [bx, by, bz] of bands) {
      const r = new THREE.Mesh(new THREE.BoxGeometry(bx, by, bz), rm);
      r.castShadow = true;
      g.add(r);
    }
    for (const sg of [-1, 1]) {
      const loop = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.032, 10, 20), rm);
      loop.position.set(sg * 0.1, sz[1] / 2 + 0.05, 0);
      loop.rotation.set(0, 0, sg * 0.9);
      loop.scale.set(1, 1.3, 1);
      loop.castShadow = true;
      g.add(loop);
    }
    const knot = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 10), rm);
    knot.position.y = sz[1] / 2 + 0.05;
    g.add(knot);
    giftsG.add(g);
  });

  // Shared primitive geometries for characters
  const SPH = new THREE.SphereGeometry(1, 24, 16);
  const CYL = new THREE.CylinderGeometry(1, 1, 1, 16);
  const CON = new THREE.ConeGeometry(1, 1, 16);

  const part = (
    parent: THREE.Object3D,
    geo: THREE.BufferGeometry,
    m: THREE.Material,
    x: number,
    y: number,
    z: number,
    sx = 1,
    sy = 1,
    sz = 1,
  ) => {
    const o = new THREE.Mesh(geo, m);
    o.position.set(x, y, z);
    o.scale.set(sx, sy, sz);
    o.castShadow = true;
    parent.add(o);
    return o;
  };

  const tube = (
    parent: THREE.Object3D,
    pts: Array<[number, number, number]>,
    r: number,
    m: THREE.Material,
  ) => {
    const o = new THREE.Mesh(
      new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[0], p[1], p[2]))),
        16,
        r,
        6,
      ),
      m,
    );
    o.castShadow = true;
    parent.add(o);
    return o;
  };

  // Reindeer
  const reindeer = new THREE.Group();
  const reindeerLegs: ReindeerLeg[] = [];
  {
    const fur = std(0x8a5a34, { roughness: 0.96 });
    const cream = std(0xecd8b6, { roughness: 0.96 });
    const dark = std(0x2a1a12);
    part(reindeer, SPH, fur, 0, 0.66, 0, 0.56, 0.28, 0.25);
    part(reindeer, SPH, cream, 0.3, 0.6, 0, 0.24, 0.22, 0.2);
    part(reindeer, SPH, fur, -0.32, 0.68, 0, 0.26, 0.26, 0.24);
    const neck = part(reindeer, CYL, fur, 0.52, 0.9, 0, 0.1, 0.5, 0.1);
    neck.rotation.z = -0.65;
    part(reindeer, SPH, fur, 0.74, 1.12, 0, 0.19, 0.14, 0.12);
    part(reindeer, SPH, cream, 0.9, 1.07, 0, 0.13, 0.085, 0.085);
    part(
      reindeer,
      SPH,
      new THREE.MeshBasicMaterial({ color: 0xff2a2a, toneMapped: false }),
      1.0,
      1.08,
      0,
      0.05,
      0.05,
      0.05,
    );
    const ng = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowTex,
        color: 0xff3030,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        transparent: true,
      }),
    );
    ng.position.set(1.0, 1.08, 0);
    ng.scale.setScalar(0.5);
    reindeer.add(ng);
    const nl = new THREE.PointLight(0xff3a3a, 0.6, 2.5, 2);
    nl.position.set(1.05, 1.08, 0);
    reindeer.add(nl);

    const antlerMat = std(0xcdb08a, { roughness: 0.8 });
    for (const sd of [-1, 1]) {
      part(reindeer, SPH, dark, 0.8, 1.16, sd * 0.07, 0.025, 0.025, 0.02);
      const ear = part(reindeer, CON, fur, 0.68, 1.25, sd * 0.12, 0.05, 0.14, 0.03);
      ear.rotation.x = sd * 0.7;
      tube(
        reindeer,
        [
          [0.7, 1.22, sd * 0.06],
          [0.62, 1.5, sd * 0.16],
          [0.52, 1.78, sd * 0.14],
          [0.5, 2.0, sd * 0.2],
        ],
        0.018,
        antlerMat,
      );
      tube(
        reindeer,
        [
          [0.62, 1.5, sd * 0.16],
          [0.78, 1.62, sd * 0.22],
          [0.86, 1.78, sd * 0.25],
        ],
        0.013,
        antlerMat,
      );
      tube(
        reindeer,
        [
          [0.54, 1.74, sd * 0.14],
          [0.34, 1.86, sd * 0.2],
          [0.26, 2.0, sd * 0.22],
        ],
        0.013,
        antlerMat,
      );
    }

    const legConfigs: Array<[number, number, number]> = [
      [0.34, 0.13, 0],
      [0.34, -0.13, Math.PI],
      [-0.36, 0.13, Math.PI * 0.5],
      [-0.36, -0.13, Math.PI * 1.5],
    ];
    for (const [x, z, ph] of legConfigs) {
      const hip = new THREE.Group();
      hip.position.set(x, 0.55, z);
      reindeer.add(hip);
      part(hip, CYL, fur, 0, -0.17, 0, 0.055, 0.34, 0.055);
      const knee = new THREE.Group();
      knee.position.y = -0.34;
      hip.add(knee);
      part(knee, CYL, fur, 0, -0.17, 0, 0.04, 0.34, 0.04);
      part(knee, SPH, dark, 0.01, -0.35, 0, 0.06, 0.04, 0.05);
      reindeerLegs.push({ hip, knee, ph });
    }

    part(reindeer, SPH, cream, -0.6, 0.78, 0, 0.07, 0.07, 0.07);
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.025, 8, 28), std(0xb3121f));
    band.rotation.y = Math.PI / 2;
    band.position.set(0.12, 0.64, 0);
    band.scale.set(1, 1.02, 0.95);
    reindeer.add(band);
    const gold = shiny({ color: 0xe8c46a, metalness: 1, roughness: 0.25 });
    for (let i = -2; i <= 2; i++) {
      part(reindeer, SPH, gold, 0.12, 0.64 - 0.27 * Math.cos(i * 0.3), i * 0.07, 0.035, 0.035, 0.035);
    }
  }

  // Santa Claus
  const santa = new THREE.Group();
  {
    const red = std(0xc8161f, { roughness: 0.65 });
    const fur = std(0xfafafa, { roughness: 1 });
    const skin = std(0xf2b79a, { roughness: 0.6 });
    const blush = std(0xf29a96);
    const blk = std(0x15110f, { roughness: 0.5 });

    part(santa, SPH, red, 0, 0.26, 0, 0.24, 0.3, 0.21);
    part(santa, CYL, blk, 0, 0.2, 0, 0.245, 0.045, 0.215);
    part(
      santa,
      new THREE.BoxGeometry(1, 1, 1),
      shiny({ color: 0xe8c46a, metalness: 1, roughness: 0.3 }),
      0.0,
      0.2,
      0.215,
      0.07,
      0.06,
      0.02,
    );
    part(santa, CYL, fur, 0, 0.08, 0, 0.235, 0.05, 0.205);
    part(santa, CYL, fur, 0, 0.3, 0.2, 0.04, 0.55, 0.03);
    part(santa, SPH, skin, 0.04, 0.62, 0, 0.11, 0.11, 0.1);
    part(santa, SPH, fur, 0.09, 0.55, 0, 0.1, 0.09, 0.085);
    part(santa, SPH, fur, 0.12, 0.57, 0.0, 0.06, 0.025, 0.12);
    part(santa, SPH, skin, 0.14, 0.63, 0, 0.02, 0.02, 0.02);

    for (const sd of [-1, 1]) {
      part(santa, SPH, blk, 0.13, 0.66, sd * 0.04, 0.012, 0.012, 0.012);
      part(santa, SPH, fur, 0.12, 0.69, sd * 0.045, 0.03, 0.012, 0.03);
      part(santa, SPH, blush, 0.12, 0.6, sd * 0.06, 0.022, 0.022, 0.02);
    }

    const hat = part(santa, CON, red, -0.02, 0.82, 0, 0.12, 0.34, 0.12);
    hat.rotation.z = 0.5;
    const brim = part(santa, new THREE.TorusGeometry(1, 0.3, 8, 20), fur, 0.04, 0.71, 0, 0.115, 0.115, 0.115);
    brim.rotation.x = Math.PI / 2;
    part(santa, SPH, fur, -0.17, 0.9, 0, 0.045, 0.045, 0.045);

    for (const sd of [-1, 1]) {
      const arm = part(santa, CYL, red, 0.12, 0.38, sd * 0.2, 0.06, 0.3, 0.06);
      arm.rotation.z = -1.0;
      part(santa, SPH, fur, 0.24, 0.3, sd * 0.2, 0.06, 0.06, 0.06);
      const leg = part(santa, CYL, red, 0.05, 0.05, sd * 0.15, 0.07, 0.3, 0.07);
      leg.rotation.z = 0.2;
      part(santa, SPH, blk, 0.1, -0.12, sd * 0.15, 0.12, 0.07, 0.075);
    }

    part(santa, SPH, std(0x8a6a44, { roughness: 1 }), -0.33, 0.34, 0, 0.19, 0.22, 0.18);
    const giftColors = [0xe74c5a, 0x4aa3df, 0xf0c24a, 0x7bc47f];
    for (let i = 0; i < 4; i++) {
      part(
        santa,
        new THREE.BoxGeometry(1, 1, 1),
        std(giftColors[i]),
        -0.3 - 0.05 * i,
        0.5 + 0.02 * i,
        (i - 1.5) * 0.07,
        0.07,
        0.07,
        0.07,
      );
    }
  }
  santa.position.set(-0.04, 0.84, 0);
  reindeer.add(santa);

  // Ice Princess
  const princess = new THREE.Group();
  let princessData: PrincessUserData;
  {
    const skin = std(0xffdcc6, { roughness: 0.55 });
    const hair = std(0xf4f0e2, { roughness: 0.4, metalness: 0.1 });
    const ice = shiny({
      color: 0xa6daff,
      roughness: 0.2,
      metalness: 0.15,
      clearcoat: 1,
      clearcoatRoughness: 0.12,
      emissive: 0x2a74c8,
      emissiveIntensity: 0.3,
      transparent: true,
      opacity: 0.93,
      side: THREE.DoubleSide,
      envMapIntensity: 1.2,
    });

    const sp: THREE.Vector2[] = [];
    for (let i = 0; i <= 16; i++) {
      const u = i / 16;
      sp.push(
        new THREE.Vector2(
          0.07 + Math.pow(1 - u, 1.5) * 0.36 + Math.sin(u * 34) * 0.012 * (1 - u),
          0.2 + u * 0.52,
        ),
      );
    }
    const skirt = new THREE.Mesh(new THREE.LatheGeometry(sp, 48), ice);
    skirt.castShadow = true;
    princess.add(skirt);

    const hem = new THREE.Mesh(
      new THREE.TorusGeometry(0.43, 0.012, 8, 48),
      new THREE.MeshBasicMaterial({ color: 0xdff4ff, toneMapped: false }),
    );
    hem.rotation.x = Math.PI / 2;
    hem.position.y = 0.205;
    princess.add(hem);

    part(
      princess,
      SPH,
      std(0x69b0ee, { roughness: 0.35, metalness: 0.2, emissive: 0x1a4a90, emissiveIntensity: 0.3 }),
      0,
      0.82,
      0,
      0.095,
      0.14,
      0.085,
    );
    part(princess, SPH, skin, 0, 0.97, 0, 0.045, 0.04, 0.05);
    part(princess, SPH, skin, 0.012, 1.07, 0, 0.1, 0.105, 0.092);
    part(princess, SPH, hair, -0.03, 1.09, 0, 0.105, 0.11, 0.1);
    part(princess, SPH, hair, -0.07, 1.0, 0, 0.07, 0.13, 0.09);

    for (const sd of [-1, 1]) {
      part(princess, SPH, std(0x2a3c6a), 0.1, 1.08, sd * 0.04, 0.012, 0.014, 0.012);
    }

    const crownMat = new THREE.MeshPhysicalMaterial({
      color: 0xcdeeff,
      emissive: 0x7fcfff,
      emissiveIntensity: 0.8,
      roughness: 0.05,
      transparent: true,
      opacity: 0.9,
    });
    const crownGeo = new THREE.OctahedronGeometry(1);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU;
      part(
        princess,
        crownGeo,
        crownMat,
        Math.cos(a) * 0.05,
        1.2 + (i % 2) * 0.02,
        Math.sin(a) * 0.05,
        0.014,
        0.04,
        0.014,
      );
    }

    const braid: THREE.Mesh[] = [];
    for (let i = 0; i < 9; i++) {
      const m = part(
        princess,
        SPH,
        hair,
        -0.1 - i * 0.03,
        1.0 - i * 0.065,
        0.09,
        0.032 - 0.0014 * i,
        0.032 - 0.0014 * i,
        0.032 - 0.0014 * i,
      );
      braid.push(m);
    }
    part(princess, SPH, std(0x69b0ee), -0.37, 0.46, 0.09, 0.03, 0.03, 0.03);

    const arms: Array<{ sh: THREE.Group; sd: number }> = [];
    const legs: Array<{ hp: THREE.Group; sd: number }> = [];
    const sleeveMat = std(0x8cc6f5, { transparent: true, opacity: 0.9 });
    const shoeMat = std(0xcfe9ff, { roughness: 0.3, metalness: 0.4 });
    for (const sd of [-1, 1]) {
      const sh = new THREE.Group();
      sh.position.set(0, 0.9, sd * 0.115);
      princess.add(sh);
      part(sh, CYL, sleeveMat, 0, -0.12, 0, 0.032, 0.24, 0.032);
      part(sh, SPH, skin, 0, -0.26, 0, 0.034, 0.034, 0.034);
      arms.push({ sh, sd });

      const hp = new THREE.Group();
      hp.position.set(0, 0.22, sd * 0.055);
      princess.add(hp);
      part(hp, CYL, skin, 0, -0.11, 0, 0.03, 0.22, 0.03);
      part(hp, SPH, shoeMat, 0.03, -0.24, 0, 0.06, 0.035, 0.04);
      legs.push({ hp, sd });
    }

    const cg = new THREE.PlaneGeometry(0.6, 0.85, 6, 10);
    cg.translate(0, -0.425, 0);
    cg.rotateY(Math.PI / 2);
    const cape = new THREE.Mesh(
      cg,
      new THREE.MeshPhysicalMaterial({
        color: 0xbfe3ff,
        emissive: 0x4a90d9,
        emissiveIntensity: 0.25,
        roughness: 0.3,
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
        clearcoat: 1,
      }),
    );
    cape.position.set(-0.06, 0.93, 0);
    cape.castShadow = true;
    princess.add(cape);
    const base = Float32Array.from(cg.attributes.position.array as Float32Array);

    princessData = { arms, legs, cape, base, skirt, braid };
  }

  const chars = new THREE.Group();
  world.add(chars);
  const santaG = new THREE.Group();
  santaG.add(reindeer);
  santaG.scale.setScalar(0.95);
  chars.add(santaG);

  const princG = new THREE.Group();
  princG.add(princess);
  princG.scale.setScalar(1.35);
  chars.add(princG);

  const pLight = new THREE.PointLight(0x9fd4ff, 0.8, 3.5, 2);
  pLight.position.set(0, 0.8, 0);
  princG.add(pLight);

  // Ice princess trail
  const trailN = 46;
  const trailPos = new Float32Array(trailN * 3);
  const trailG = new THREE.BufferGeometry();
  trailG.setAttribute('position', new THREE.BufferAttribute(trailPos, 3));
  const trailMat = new THREE.PointsMaterial({
    map: glowTex,
    color: 0xcfeaff,
    size: 0.2,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const trail = new THREE.Points(trailG, trailMat);
  trail.frustumCulled = false;
  world.add(trail);
  const trailData = Array.from({ length: trailN }, () => ({
    o: randRange(0, 0.35),
    dy: randRange(0.05, 1.5),
    dl: randRange(-0.2, 0.2),
  }));

  // Tree sparkles
  const sparkleLayers = [0, 1].map((g) => {
    const n = 230;
    const pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const y = randRange(BASE_Y + 0.2, BASE_Y + TREE_H * 0.95);
      const r = profileR(y) * randRange(0.7, 1.02) + 0.05;
      const a = randRange(0, TAU);
      pos.set([r * Math.cos(a), y, r * Math.sin(a)], i * 3);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const p = new THREE.Points(
      geo,
      new THREE.PointsMaterial({
        map: glowTex,
        color: g ? 0xffd1e6 : 0xfff1c9,
        size: 0.2,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        opacity: 0,
      }),
    );
    world.add(p);
    return p;
  });

  // Fireflies
  const FN = 160;
  const fPos = new Float32Array(FN * 3);
  const fData = Array.from({ length: FN }, () => ({
    a: randRange(0, TAU),
    r: randRange(0.6, 3),
    y: randRange(0.2, 6),
    v: randRange(0.08, 0.3),
    ph: randRange(0, TAU),
  }));
  const fGeo = new THREE.BufferGeometry();
  fGeo.setAttribute('position', new THREE.BufferAttribute(fPos, 3));
  const fireMat = new THREE.PointsMaterial({
    map: glowTex,
    color: 0xffe2a8,
    size: 0.17,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    opacity: 0,
  });
  const fire = new THREE.Points(fGeo, fireMat);
  fire.frustumCulled = false;
  world.add(fire);

  const place = (obj: THREE.Object3D, r: number, phi: number, dir: number, y: number) => {
    obj.position.set(r * Math.cos(phi), y, r * Math.sin(phi));
    obj.rotation.y = Math.atan2(-Math.cos(phi) * dir, -Math.sin(phi) * dir);
  };

  return {
    world,
    signMesh,
    updateSignText: redrawSign,
    update(t, dt, { lt, sr }) {
      const tr = 1 - Math.pow(1 - Math.min(1, Math.max(0, (t - 0.15) / 2.3)), 3);
      treeG.scale.set(0.35 + 0.65 * tr, tr + 0.001, 0.35 + 0.65 * tr);
      treeG.visible = t > 0.12;

      const dr = smoothstep(1.6, 3.1, t);
      decor.scale.setScalar(Math.max(0.001, dr));
      decor.visible = dr > 0;

      lightsG.visible = lt > 0;
      starG.scale.setScalar(Math.max(0.001, sr));

      signMat.opacity = smoothstep(3.0, 3.8, t);
      signMesh.position.y = 2.35 + Math.sin(t * 1.3) * 0.04;

      const gg = Math.min(1, Math.max(0, (t - 2.3) / 1.1));
      giftsG.children.forEach((g, i) => {
        const k = Math.min(1, Math.max(0, gg * 1.4 - i * 0.08));
        const h0 = g.userData.h0 as number;
        g.position.y = h0 + (1 - easeBack(k)) * 6 * (k < 1 ? 1 : 0);
      });
      giftsG.rotation.y = t * 0.12;
      giftsG.visible = t > 2.3;

      for (const b of bulbs) {
        const f = 0.7 + 0.3 * Math.sin(t * b.sp0 + b.ph);
        b.sp.material.opacity = Math.min(1, f * 1.15) * lt;
        b.sp.scale.setScalar(0.55 + 0.45 * f);
        b.b.visible = lt > 0.05;
      }

      const spPulse = Math.sin(t * 2.6) * 0.5 + 0.5;
      starHalo.material.opacity = (0.6 + 0.4 * spPulse) * sr;
      starHalo.scale.setScalar(2.6 + 1.2 * spPulse);
      starG.rotation.y = Math.sin(t * 0.6) * 0.5;

      sparkleLayers.forEach((p, g) => {
        (p.material as THREE.PointsMaterial).opacity =
          lt * (0.15 + 0.85 * Math.max(0, Math.sin(t * 2.6 + g * Math.PI)));
      });

      const sPhi = Math.PI / 2 + t * 0.55;
      const sa = easeBack((t - 3.0) / 0.8);
      santaG.visible = sa > 0.01;
      santaG.scale.setScalar(1.15 * Math.max(0.001, sa));
      place(santaG, 3.0, sPhi, 1, Math.abs(Math.sin(t * 5)) * 0.06);

      const ph = t * 5;
      for (const l of reindeerLegs) {
        l.hip.rotation.z = Math.sin(ph + l.ph) * 0.75;
        l.knee.rotation.z = -Math.max(0, Math.sin(ph + l.ph + 1.2)) * 0.9;
      }

      const pPhi = Math.PI / 2 - t * 0.45 + 0.9;
      const pa = easeBack((t - 3.3) / 0.8);
      princG.visible = pa > 0.01;
      princG.scale.setScalar(1.6 * Math.max(0.001, pa));
      place(princG, 3.35, pPhi, -1, Math.abs(Math.sin(t * 4.5)) * 0.05);

      {
        const w = t * 4.5;
        for (const l of princessData.legs) {
          l.hp.rotation.z = Math.sin(w + (l.sd > 0 ? 0 : Math.PI)) * 0.6;
        }
        for (const a of princessData.arms) {
          a.sh.rotation.z = -Math.sin(w + (a.sd > 0 ? Math.PI : 0)) * 0.6;
        }
        princessData.skirt.scale.set(1 + Math.sin(w * 2) * 0.03, 1, 1 + Math.sin(w * 2 + 1) * 0.03);
        princessData.braid.forEach((b, i) => {
          b.position.z = 0.09 + Math.sin(w - i * 0.6) * 0.012 * (i + 1);
        });
        const pos = princessData.cape.geometry.attributes.position;
        const base = princessData.base;
        for (let i = 0; i < pos.count; i++) {
          const v = -base[i * 3 + 1] / 0.85;
          pos.setX(i, -v * (0.12 + 0.08 * Math.sin(w * 1.5 - v * 4)) - v * v * 0.3);
          pos.setZ(i, base[i * 3 + 2] * (1 + 0.1 * v) + Math.sin(w * 2 - v * 5) * 0.03 * v);
        }
        pos.needsUpdate = true;
        princessData.cape.geometry.computeVertexNormals();
      }

      {
        const tp = trailG.attributes.position.array as Float32Array;
        trailData.forEach((q, i) => {
          const b = pPhi + (q.o + i * 0.012);
          const r = 3.35 + q.dl;
          tp[i * 3] = r * Math.cos(b);
          tp[i * 3 + 1] = q.dy * (0.3 + 0.7 * Math.abs(Math.sin(t * 3 + i)));
          tp[i * 3 + 2] = r * Math.sin(b);
        });
        trailG.attributes.position.needsUpdate = true;
        trail.visible = pa > 0.5;
        trailMat.opacity = 0.9;
      }

      {
        const fp = fGeo.attributes.position.array as Float32Array;
        fData.forEach((f, i) => {
          f.y += f.v * dt;
          if (f.y > 6.5) f.y = 0.2;
          const r = f.r + Math.sin(t * 0.5 + f.ph) * 0.2;
          const a = f.a + t * 0.05;
          fp[i * 3] = r * Math.cos(a);
          fp[i * 3 + 1] = f.y;
          fp[i * 3 + 2] = r * Math.sin(a);
        });
        fGeo.attributes.position.needsUpdate = true;
        fireMat.opacity = 0.85 * smoothstep(3, 4, t);
      }
    },
  };
}
