import * as THREE from 'three';

const labModels = import.meta.env?.DEV ?? true;

// Character geometry, materials, colours and expressions from the supplied Cliff Sumo source.
export const CHARACTER_STYLES = [
  {
    id: 'mochi',
    fighterA: {
      label: 'PINK',
      bodyColor: '#ff9bb3',
      accentColor: '#ffe082',
      cheekColor: '#ff6b8b',
      winColor: '#ff7096',
      variant: 0,
    },
    fighterB: {
      label: 'BLUE',
      bodyColor: '#84ccff',
      accentColor: '#ff9bb3',
      cheekColor: '#ff8da6',
      winColor: '#48aee8',
      variant: 1,
    },
  },
  ...(labModels ? [
    {
      id: 'penguin',
      fighterA: {
        label: 'NAVY',
        bodyColor: '#5279ad',
        accentColor: '#ff9f43',
        cheekColor: '#ff8fa3',
        winColor: '#45699c',
        variant: 0,
      },
      fighterB: {
        label: 'BERRY',
        bodyColor: '#b86b9e',
        accentColor: '#ffd166',
        cheekColor: '#ff9ebb',
        winColor: '#a6548a',
        variant: 1,
      },
    },
    {
      id: 'pup',
      fighterA: {
        label: 'SHIBA',
        bodyColor: '#f3a35e',
        accentColor: '#ef5b5b',
        cheekColor: '#ff7b89',
        winColor: '#e58838',
        variant: 0,
      },
      fighterB: {
        label: 'TARO',
        bodyColor: '#7b748a',
        accentColor: '#66d2b8',
        cheekColor: '#ff94b2',
        winColor: '#686078',
        variant: 1,
      },
    },
    {
      id: 'bot',
      fighterA: {
        label: 'MINT',
        bodyColor: '#62dbb3',
        accentColor: '#7df9ff',
        cheekColor: '#ff9ebb',
        winColor: '#3bc296',
        variant: 0,
      },
      fighterB: {
        label: 'PEACH',
        bodyColor: '#ff9776',
        accentColor: '#ffe66d',
        cheekColor: '#ff708d',
        winColor: '#f27852',
        variant: 1,
      },
    },
  ] : []),
  {
    id: 'onigiri',
    fighterA: {
      label: 'SUSHI RED',
      bodyColor: '#fcfaf5',
      accentColor: '#ff5972',
      cheekColor: '#ff8da6',
      winColor: '#f04b67',
      variant: 0,
    },
    fighterB: {
      label: 'SUSHI BLUE',
      bodyColor: '#fcfaf5',
      accentColor: '#428bde',
      cheekColor: '#ff99ac',
      winColor: '#2589e1',
      variant: 1,
    },
  },
  {
    id: 'cat',
    fighterA: {
      label: 'CAT RED',
      bodyColor: '#fff6ec',
      accentColor: '#ee2f4f',
      cheekColor: '#ee2f4f',
      winColor: '#ee2f4f',
      variant: 0,
    },
    fighterB: {
      label: 'CAT BLUE',
      bodyColor: '#fff6ec',
      accentColor: '#1f7ae6',
      cheekColor: '#1f7ae6',
      winColor: '#1f7ae6',
      variant: 1,
    },
  },
];


function createToyMaterial(color, roughness = 0.52, sheen = 0.45, clearcoat = 0) {
  return new THREE.MeshPhysicalMaterial({
    color,
    roughness,
    metalness: 0.0,
    sheen,
    sheenRoughness: 0.65,
    sheenColor: '#ffffff',
    clearcoat,
    clearcoatRoughness: 0.18,
  });
}


function createOnigiriGeometry() {
  const shape = new THREE.Shape();
  // Smooth rounded triangle path
  shape.moveTo(0, 0.36);
  shape.quadraticCurveTo(0.08, 0.36, 0.32, -0.14);
  shape.quadraticCurveTo(0.38, -0.28, 0.22, -0.28);
  shape.lineTo(-0.22, -0.28);
  shape.quadraticCurveTo(-0.38, -0.28, -0.32, -0.14);
  shape.quadraticCurveTo(-0.08, 0.36, 0, 0.36);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.22,
    bevelEnabled: true,
    bevelThickness: 0.24,
    bevelSize: 0.20,
    bevelSegments: 14,
    curveSegments: 20,
  });
  geo.center();
  return geo;
}
const sharedOnigiriGeo = createOnigiriGeometry();

// Pear-mochi LatheGeometry
function createMochiBodyGeometry() {
  const pts = [];
  const steps = 28;
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * Math.PI;
    const sinT = Math.sin(t);
    const cosT = -Math.cos(t);
    const pearFactor = 1.0 - 0.13 * cosT;
    const r = 0.58 * sinT * pearFactor;
    const y = 0.78 + cosT * 0.64;
    pts.push(new THREE.Vector2(Math.max(0, r), y));
  }
  return new THREE.LatheGeometry(pts, 40);
}
const sharedMochiGeo = createMochiBodyGeometry();

// Sitting cat: one round lathe body, wider at the base, flat underside.
function createCatBodyGeometry() {
  const pts = [new THREE.Vector2(0, 0.1)];
  const steps = 6;
  for (let i = 1; i <= steps; i++) {
    const t = (i / steps) * Math.PI;
    const cosT = -Math.cos(t);
    const baseFactor = 1.0 - 0.16 * cosT;
    const r = 0.62 * Math.sin(t) * baseFactor;
    const y = 0.74 + cosT * 0.62;
    pts.push(new THREE.Vector2(Math.max(0, r), Math.max(0.1, y)));
  }
  return new THREE.LatheGeometry(pts, 8);
}
const sharedCatBodyGeo = createCatBodyGeometry();

// Thick smooth tail: rises from the lower back and curls up behind the body (local -Z).
const catTailCurve = new THREE.CatmullRomCurve3([
  new THREE.Vector3(0, 0.3, -0.46),
  new THREE.Vector3(0, 0.2, -0.82),
  new THREE.Vector3(0, 0.38, -1.1),
  new THREE.Vector3(0, 0.8, -1.12),
  new THREE.Vector3(0, 1.12, -1.0),
  new THREE.Vector3(0, 1.3, -1.1),
  new THREE.Vector3(0, 1.3, -1.3),
]);
const CAT_TAIL_RADIUS = 0.145;
// Very low tessellation (1 Dec 2026: cats cut to about 10% of their polygons for RIOT MODE's 100 cats).
const CAT_TAIL_SEGMENTS = 7;
const CAT_TAIL_RADIAL = 4;
const catTailRest = catTailCurve.getSpacedPoints(9);
// Tail physics (client only, visual): verlet chain in world space, gravity sag,
// a pull back to the curl pose (stronger at the root, looser at the tip) so it whips on turns and dives.
const CAT_TAIL_DAMPING = 0.9;
const CAT_TAIL_GRAVITY = 9;
const CAT_TAIL_STICK_ROOT = 0.3;
const CAT_TAIL_STICK_TIP = 0.07;
const tailScratch = new THREE.Vector3();
const sharedCatTailCapGeo = new THREE.SphereGeometry(0.145, 4, 3);
const sharedCatEarGeo = new THREE.ConeGeometry(0.21, 0.36, 4);
const sharedCatInnerEarGeo = new THREE.ConeGeometry(0.14, 0.26, 3);

// UV markings sit flat on the fur and follow the tail as its tube bends.
function catMarkingMap(bodyColor, accentColor, diamonds) {
  const size = 128;
  const pixels = new Uint8Array(size * size * 4);
  const fur = new THREE.Color(bodyColor).getHex(THREE.SRGBColorSpace);
  const ink = new THREE.Color(accentColor).getHex(THREE.SRGBColorSpace);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = (x + 0.5) / size;
      const v = (y + 0.5) / size;
      const marked = diamonds.some(([cx, cy, width, height]) =>
        Math.abs(u - cx) / width + Math.abs(v - cy) / height <= 1);
      const color = marked ? ink : fur;
      const offset = (y * size + x) * 4;
      pixels[offset] = (color >> 16) & 255;
      pixels[offset + 1] = (color >> 8) & 255;
      pixels[offset + 2] = color & 255;
      pixels[offset + 3] = 255;
    }
  }
  const texture = new THREE.DataTexture(pixels, size, size);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

const catBackDiamonds = [[.5,.44,.026,.065],[.5,.59,.035,.075],[.5,.75,.028,.064]];
const catTailDiamonds = [.28,.47,.66,.84].flatMap(u =>
  [.25,.75].map(v => [u,v,.065,.16]));

const sharedGeometries = new Set([
  sharedOnigiriGeo,
  sharedMochiGeo,
  sharedCatBodyGeo,
  sharedCatTailCapGeo,
  sharedCatEarGeo,
  sharedCatInnerEarGeo,
]);

// ZOMBIE look: the whole cat goes plain dark green (no colour, no stripes or markings); cheeks a shade darker.
const ZOMBIE_BODY = new THREE.Color('#3b7d34');
const ZOMBIE_CHEEK = new THREE.Color('#25561f');

// Project the printed face onto the fighter so its centre stays visible from above.
function createZombieDecal(body, faceY) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 192;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#151215';
  for (const x of [37, 219]) {
    ctx.beginPath();
    ctx.arc(x, 32, 18, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillRect(36, 65, 184, 117);
  ctx.fillStyle = '#9f1d29';
  ctx.fillRect(43, 72, 170, 103);
  ctx.fillStyle = '#fff1d1';
  for (let i = 0; i < 5; i++) {
    const x = 43 + i * 34;
    for (const [edge, tip] of [[72, 106], [175, 144]]) {
      ctx.beginPath();
      ctx.moveTo(x, edge);
      ctx.lineTo(x + 34, edge);
      ctx.lineTo(x + 17, tip);
      ctx.closePath();
      ctx.fill();
    }
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const geometry = new THREE.PlaneGeometry(.61, .44, 8, 6);
  const points = geometry.attributes.position;
  // Project in model space, independently of the fighter's current arena pose.
  const surface = new THREE.Mesh(body.geometry, body.material);
  surface.position.copy(body.position);
  surface.scale.copy(body.scale);
  surface.quaternion.copy(body.quaternion);
  surface.updateMatrixWorld();
  const ray = new THREE.Raycaster();
  ray.ray.direction.set(0, 0, -1);
  for (let i = 0; i < points.count; i++) {
    const x = points.getX(i);
    const y = faceY - .08 + points.getY(i);
    ray.ray.origin.set(x, y, 2);
    const hit = ray.intersectObject(surface, false)[0];
    points.setXYZ(i, x, y, Math.max(hit?.point.z ?? 0, body.geometry === sharedOnigiriGeo ? .4 : 0) + .012);
  }
  return new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ map, alphaTest: .4 }));
}

export class CliffFighterModel {
  constructor(styleId, seat, colors) {
    this.root = new THREE.Group();
    this.visual = new THREE.Group();
    this.root.add(this.visual);
    this.currentFaceMode = 'normal';
    const style = CHARACTER_STYLES.find(item => item.id === styleId) ?? CHARACTER_STYLES[0];
    const original = seat === 0 ? style.fighterA : style.fighterB;
    this.applyStyle(style.id, { ...original, ...colors });
  }

  syncTransform() {}

  dispose() {
    const geometries = new Set();
    const materials = new Set();
    this.root.traverse(object => {
      if (!(object instanceof THREE.Mesh)) return;
      if (!sharedGeometries.has(object.geometry)) geometries.add(object.geometry);
      for (const material of [].concat(object.material)) materials.add(material);
    });
    for (const geometry of geometries) geometry.dispose();
    for (const material of materials) {
      material.map?.dispose();
      material.dispose();
    }
    if (this.chomp) {
      this.chomp.material.map?.dispose();
      this.chomp.material.dispose();
    }
  }

  applyStyle(styleId, fighterCfg) {
    this.label = fighterCfg.label;
    this.tail = undefined;
    this.bodyColor = fighterCfg.bodyColor;
    this.winColor = fighterCfg.winColor;

    // Dispose previous children materials/custom geometries
    while (this.visual.children.length > 0) {
      const child = this.visual.children[0];
      this.visual.remove(child);
    }

    const isBot = labModels && styleId === 'bot';
    const isCat = styleId === 'cat';
    const skinMat = createToyMaterial(
      fighterCfg.bodyColor,
      // Cats are matte: rough, no sheen, no clearcoat, so there is no glare.
      isBot ? 0.3 : isCat ? 0.88 : 0.45,
      isBot ? 0.2 : isCat ? 0 : 0.65,
      isBot ? 0.55 : 0
    );
    const accentMat = createToyMaterial(fighterCfg.accentColor, 0.45, 0.4);
    const creamMat = createToyMaterial('#fff9ed', 0.52, 0.3);
    const darkMat = createToyMaterial('#2b2836', 0.35, 0.25);
    const blushMat = createToyMaterial(fighterCfg.cheekColor, 0.6, 0.3);

    // Eye material (Bots get glowing LED eyes; creatures get glossy dark toy eyes)
    const eyeMat = isBot
      ? new THREE.MeshBasicMaterial({ color: fighterCfg.accentColor })
      : new THREE.MeshStandardMaterial({ color: '#221f2b', roughness: 0.08, metalness: 0.05 });

    let faceY = 1.02;
    let faceZ = 0.485;
    let cheekZ = 0.435;
    let footMat = skinMat;
    this.hasSmileMouth = true;

    // ----- BUILD SPECIFIC MODEL SILHOUETTE -----
    if (styleId === 'mochi') {
      this.bodyMesh = new THREE.Mesh(sharedMochiGeo, skinMat);
      this.bodyMesh.castShadow = true;
      this.bodyMesh.receiveShadow = true;
      this.visual.add(this.bodyMesh);

      const belt = new THREE.Mesh(new THREE.TorusGeometry(0.575, 0.095, 16, 40), creamMat);
      belt.rotation.x = Math.PI / 2;
      belt.position.y = 0.54;
      belt.castShadow = true;
      this.visual.add(belt);

      const knot = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.07, 10, 14), creamMat);
      knot.rotation.z = Math.PI / 2;
      knot.position.set(0, 0.54, 0.61);
      this.visual.add(knot);

      const tie = new THREE.Mesh(new THREE.TorusGeometry(0.10, 0.032, 12, 24), accentMat);
      tie.rotation.x = Math.PI / 2;
      tie.position.set(0, 1.43, -0.02);
      this.visual.add(tie);

      const bun = new THREE.Mesh(new THREE.SphereGeometry(0.145, 20, 20), darkMat);
      bun.scale.set(0.95, 0.85, 1.18);
      bun.position.set(0, 1.52, 0.01);
      bun.castShadow = true;
      this.visual.add(bun);

      if (fighterCfg.variant === 1) {
        const leaf = new THREE.Mesh(
          new THREE.SphereGeometry(0.075, 12, 12),
          createToyMaterial('#7be068', 0.45)
        );
        leaf.scale.set(1.3, 0.45, 0.8);
        leaf.position.set(0.14, 1.47, 0.02);
        leaf.rotation.z = 0.35;
        this.visual.add(leaf);
      }
    } else if (labModels && styleId === 'penguin') {
      // Plump Penguin Egg Body + White Belly + Cute Beak + Pom-Pom Beanie
      this.bodyMesh = new THREE.Mesh(new THREE.SphereGeometry(0.56, 32, 28), skinMat);
      this.bodyMesh.scale.set(0.98, 1.15, 0.94);
      this.bodyMesh.position.y = 0.78;
      this.bodyMesh.castShadow = true;
      this.bodyMesh.receiveShadow = true;
      this.visual.add(this.bodyMesh);

      const belly = new THREE.Mesh(new THREE.SphereGeometry(0.46, 26, 22), creamMat);
      belly.scale.set(0.88, 1.02, 0.52);
      belly.position.set(0, 0.68, 0.27);
      this.visual.add(belly);

      // Plump orange beak
      const beakMat = createToyMaterial('#ff9f43', 0.42);
      const beak = new THREE.Mesh(new THREE.ConeGeometry(0.088, 0.16, 18), beakMat);
      beak.rotation.x = Math.PI / 2;
      beak.scale.set(1.15, 1, 0.75);
      beak.position.set(0, 0.95, 0.56);
      beak.castShadow = true;
      this.visual.add(beak);

      // Cute winter pom-pom cap
      const cap = new THREE.Mesh(
        new THREE.SphereGeometry(0.28, 20, 16, 0, Math.PI * 2, 0, Math.PI * 0.55),
        accentMat
      );
      cap.position.set(0, 1.24, -0.02);
      cap.rotation.x = -0.15;
      this.visual.add(cap);

      const pom = new THREE.Mesh(new THREE.SphereGeometry(0.095, 14, 14), creamMat);
      pom.position.set(0, 1.54, -0.06);
      pom.castShadow = true;
      this.visual.add(pom);

      footMat = beakMat;
      this.hasSmileMouth = false; // Beak acts as cute mouth!
      faceY = 1.05;
      faceZ = 0.47;
      cheekZ = 0.425;
    } else if (labModels && styleId === 'pup') {
      // Chonky Shiba / Taro Pup with Perky Ears, Snout, Collar Bell & Curly Tail
      this.bodyMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.50, 0.34, 20, 32), skinMat);
      this.bodyMesh.scale.set(1.05, 0.96, 1.0);
      this.bodyMesh.position.y = 0.78;
      this.bodyMesh.castShadow = true;
      this.bodyMesh.receiveShadow = true;
      this.visual.add(this.bodyMesh);

      const chest = new THREE.Mesh(new THREE.SphereGeometry(0.42, 22, 20), creamMat);
      chest.scale.set(0.9, 0.85, 0.48);
      chest.position.set(0, 0.62, 0.34);
      this.visual.add(chest);

      // Collar + Golden Bell
      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.49, 0.055, 12, 32), accentMat);
      collar.rotation.x = Math.PI / 2;
      collar.position.y = 0.68;
      this.visual.add(collar);

      const bell = new THREE.Mesh(
        new THREE.SphereGeometry(0.075, 14, 14),
        createToyMaterial('#ffd166', 0.25, 0.2, 0.6)
      );
      bell.position.set(0, 0.65, 0.56);
      this.visual.add(bell);

      // Perky Doggy Ears
      const earGeo = new THREE.ConeGeometry(0.145, 0.28, 16);
      [-1, 1].forEach((side) => {
        const ear = new THREE.Mesh(earGeo, skinMat);
        ear.position.set(side * 0.27, 1.42, 0.02);
        ear.rotation.z = -side * 0.28;
        ear.castShadow = true;
        this.visual.add(ear);
      });

      // Cute cream snout + button nose
      const snout = new THREE.Mesh(new THREE.SphereGeometry(0.15, 16, 14), creamMat);
      snout.scale.set(1.15, 0.82, 0.72);
      snout.position.set(0, 0.95, 0.48);
      this.visual.add(snout);

      const nose = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 12), darkMat);
      nose.scale.set(1.2, 0.85, 0.85);
      nose.position.set(0, 0.99, 0.585);
      this.visual.add(nose);

      // Curly bun tail
      const tail = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.055, 12, 20), creamMat);
      tail.position.set(0, 0.58, -0.52);
      tail.rotation.y = Math.PI / 2;
      this.visual.add(tail);

      faceY = 1.07;
      faceZ = 0.475;
      cheekZ = 0.43;
    } else if (labModels && styleId === 'bot') {
      // Glossy Retro Toy Bot with Dark Visor & Glowing LED Antenna
      this.bodyMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.50, 0.32, 20, 32), skinMat);
      this.bodyMesh.scale.set(1.04, 0.96, 0.98);
      this.bodyMesh.position.y = 0.78;
      this.bodyMesh.castShadow = true;
      this.bodyMesh.receiveShadow = true;
      this.visual.add(this.bodyMesh);

      // Glossy dark visor screen
      const visorMat = new THREE.MeshPhysicalMaterial({
        color: '#1c202b',
        roughness: 0.12,
        clearcoat: 0.9,
      });
      const visor = new THREE.Mesh(new THREE.CapsuleGeometry(0.19, 0.30, 14, 24), visorMat);
      visor.rotation.z = Math.PI / 2;
      visor.scale.set(1, 1, 0.55);
      visor.position.set(0, 1.02, 0.41);
      this.visual.add(visor);

      // Cute ear bolts
      const boltGeo = new THREE.CylinderGeometry(0.09, 0.09, 0.12, 16);
      [-0.53, 0.53].forEach((bx) => {
        const bolt = new THREE.Mesh(boltGeo, creamMat);
        bolt.rotation.z = Math.PI / 2;
        bolt.position.set(bx, 1.02, 0);
        this.visual.add(bolt);
      });

      // Antenna + glowing orb
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.035, 0.22, 10), creamMat);
      stem.position.set(0, 1.46, 0);
      this.visual.add(stem);

      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.085, 16, 16), eyeMat);
      orb.position.set(0, 1.59, 0);
      this.visual.add(orb);

      // Bot waist trim
      const belt = new THREE.Mesh(new THREE.TorusGeometry(0.50, 0.045, 12, 36), creamMat);
      belt.rotation.x = Math.PI / 2;
      belt.position.y = 0.56;
      this.visual.add(belt);

      footMat = darkMat;
      faceY = 1.02;
      faceZ = 0.505;
      cheekZ = 0.46;
    } else if (styleId === 'onigiri') {
      // Plump Onigiri Rice Ball with Crisp Nori Seaweed Strip & Top Garnish
      this.bodyMesh = new THREE.Mesh(sharedOnigiriGeo, skinMat);
      this.bodyMesh.position.y = 0.76;
      this.bodyMesh.scale.set(1.12, 1.12, 1.08);
      this.bodyMesh.castShadow = true;
      this.bodyMesh.receiveShadow = true;
      this.visual.add(this.bodyMesh);

      // Crisp Nori seaweed wrap at the bottom center
      const noriMat = createToyMaterial('#253528', 0.82, 0.1);
      const nori = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.48, 0.80), noriMat);
      nori.position.set(0, 0.43, 0);
      nori.castShadow = true;
      this.visual.add(nori);

      if (fighterCfg.variant === 0) {
        // Glossy red pickled plum (Umeboshi) on top
        const plum = new THREE.Mesh(
          new THREE.SphereGeometry(0.145, 18, 18),
          createToyMaterial(fighterCfg.accentColor, 0.28, 0.3, 0.5)
        );
        plum.scale.set(1.1, 0.82, 1.0);
        plum.position.set(0, 1.36, 0);
        plum.castShadow = true;
        this.visual.add(plum);
      } else {
        // Blue garnish marks the second seat.
        [-1, 1].forEach((side) => {
          const fin = new THREE.Mesh(
            new THREE.ConeGeometry(0.09, 0.24, 14),
            accentMat
          );
          fin.position.set(side * 0.08, 1.40, 0);
          fin.rotation.z = -side * 0.42;
          fin.castShadow = true;
          this.visual.add(fin);
        });
      }

      footMat = noriMat;
      faceY = 0.88;
      faceZ = 0.385;
      cheekZ = 0.35;
    } else if (styleId === 'cat') {
      const markedFur = diamonds => {
        const material = skinMat.clone();
        material.color.set('#fff');
        material.map = catMarkingMap(fighterCfg.bodyColor, fighterCfg.accentColor, diamonds);
        return material;
      };
      this.bodyMesh = new THREE.Mesh(sharedCatBodyGeo, markedFur(catBackDiamonds));
      this.bodyMesh.castShadow = true;
      this.bodyMesh.receiveShadow = true;
      this.visual.add(this.bodyMesh);

      const markerMat = createToyMaterial(fighterCfg.accentColor, 0.88, 0, 0);

      [-1, 1].forEach((side) => {
        const ear = new THREE.Group();
        ear.position.set(side * 0.3, 1.38, 0.02);
        ear.rotation.set(-0.12, 0, -side * 0.38);
        const outer = new THREE.Mesh(sharedCatEarGeo, skinMat);
        outer.scale.set(1, 1, 0.62);
        outer.castShadow = true;
        ear.add(outer);
        const inner = new THREE.Mesh(sharedCatInnerEarGeo, markerMat);
        inner.scale.set(1, 1, 0.55);
        inner.position.set(0, -0.03, 0.065);
        ear.add(inner);
        this.visual.add(ear);
      });

      const local = catTailRest.map(point => point.clone());
      const curve = new THREE.CatmullRomCurve3(local);
      const tail = new THREE.Mesh(
        new THREE.TubeGeometry(curve, CAT_TAIL_SEGMENTS, CAT_TAIL_RADIUS, CAT_TAIL_RADIAL, false),
        markedFur(catTailDiamonds)
      );
      tail.castShadow = true;
      this.visual.add(tail);
      const tailRoot = new THREE.Mesh(sharedCatTailCapGeo, skinMat);
      tailRoot.position.copy(local[0]);
      this.visual.add(tailRoot);
      const tip = new THREE.Mesh(sharedCatTailCapGeo, skinMat);
      tip.position.copy(local[local.length - 1]);
      tip.castShadow = true;
      this.visual.add(tip);
      this.tail = {
        mesh: tail,
        tip,
        curve,
        local,
        pos: local.map(() => new THREE.Vector3()),
        prev: local.map(() => new THREE.Vector3()),
        target: local.map(() => new THREE.Vector3()),
        inverse: new THREE.Matrix4(),
        primed: false,
      };

      faceY = 0.98;
      faceZ = 0.51;
      cheekZ = 0.48;
    }

    this.bodyMesh.userData.npc = this;

    // ----- SHARED EXPRESSIVE KAWAII FACE RIG -----
    this.faceGroup = new THREE.Group();
    this.visual.add(this.faceGroup);

    // (A) Open Eyes
    this.openEyesGroup = new THREE.Group();
    // Face parts are tiny on screen, so they use few segments.
    const eyeGeo = new THREE.SphereGeometry(0.072, 5, 3);
    const bigHighlight = new THREE.SphereGeometry(0.025, 3, 2);
    const tinyHighlight = new THREE.SphereGeometry(0.012, 3, 2);
    const pureWhite = new THREE.MeshBasicMaterial({ color: '#ffffff' });

    [-0.19, 0.19].forEach((ex) => {
      const eyeHolder = new THREE.Group();
      eyeHolder.position.set(ex, faceY, faceZ);

      const eye = new THREE.Mesh(eyeGeo, eyeMat);
      eye.scale.set(0.95, 1.12, 0.55);
      eyeHolder.add(eye);

      if (!isBot) {
        const h1 = new THREE.Mesh(bigHighlight, pureWhite);
        h1.position.set(0.02, 0.026, 0.036);
        eyeHolder.add(h1);

        const h2 = new THREE.Mesh(tinyHighlight, pureWhite);
        h2.position.set(-0.018, -0.022, 0.037);
        eyeHolder.add(h2);
      }

      this.openEyesGroup.add(eyeHolder);
    });
    this.faceGroup.add(this.openEyesGroup);

    // (B) Bonked "> <" Eyes
    this.bonkEyesGroup = new THREE.Group();
    const lineEyeGeo = new THREE.BoxGeometry(0.042, 0.124, 0.042);
    [-1, 1].forEach((side) => {
      const chevron = new THREE.Group();
      chevron.position.set(side * 0.19, faceY, faceZ + 0.02);

      const upper = new THREE.Mesh(lineEyeGeo, eyeMat);
      upper.rotation.z = side * 1.05;
      upper.position.y = 0.023;
      chevron.add(upper);

      const lower = new THREE.Mesh(lineEyeGeo, eyeMat);
      lower.rotation.z = -side * 1.05;
      lower.position.y = -0.023;
      chevron.add(lower);

      this.bonkEyesGroup.add(chevron);
    });
    this.faceGroup.add(this.bonkEyesGroup);

    // (C) Happy "^ ^" Dodge Eyes
    this.happyEyesGroup = new THREE.Group();
    const happyArcGeo = new THREE.TorusGeometry(0.06, 0.018, 2, 4, Math.PI);
    [-0.19, 0.19].forEach((ex) => {
      const arc = new THREE.Mesh(happyArcGeo, eyeMat);
      arc.position.set(ex, faceY - 0.015, faceZ + 0.02);
      this.happyEyesGroup.add(arc);
    });
    this.faceGroup.add(this.happyEyesGroup);

    // (D) Shocked (BALL: a smack): big round wide-open eyes, and a wide boxy mouth with jagged teeth top and bottom.
    this.shockedGroup = new THREE.Group();
    const shockEyeGeo = new THREE.SphereGeometry(0.095, 8, 6);
    const pupilGeo = new THREE.SphereGeometry(0.04, 6, 4);
    const shockWhite = new THREE.MeshBasicMaterial({ color: '#ffffff' });
    const shockDark = new THREE.MeshBasicMaterial({ color: '#1a1014' });
    [-0.19, 0.19].forEach((ex) => {
      const holder = new THREE.Group();
      holder.position.set(ex, faceY, faceZ);
      const white = new THREE.Mesh(shockEyeGeo, shockWhite);
      white.scale.set(1, 1.1, 0.5);
      holder.add(white);
      const pupil = new THREE.Mesh(pupilGeo, shockDark);
      pupil.position.set(0, 0, 0.04);
      holder.add(pupil);
      this.shockedGroup.add(holder);
    });
    const mouthY = faceY - 0.1;
    const mouthBox = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.15, 0.03), shockDark);
    mouthBox.position.set(0, mouthY, faceZ + 0.03);
    this.shockedGroup.add(mouthBox);
    const toothGeo = new THREE.ConeGeometry(0.018, 0.04, 3);
    for (let i = 0; i < 4; i++) {
      const x = -0.075 + i * 0.05;
      const upper = new THREE.Mesh(toothGeo, shockWhite);
      upper.rotation.z = Math.PI;
      upper.position.set(x, mouthY + 0.055, faceZ + 0.045);
      this.shockedGroup.add(upper);
      const lower = new THREE.Mesh(toothGeo, shockWhite);
      lower.position.set(x, mouthY - 0.055, faceZ + 0.045);
      this.shockedGroup.add(lower);
    }
    this.faceGroup.add(this.shockedGroup);

    this.zombieDecal = undefined;
    this.faceY = faceY;

    // Mouths
    this.smileMouth = new THREE.Mesh(
      new THREE.TorusGeometry(0.045, 0.015, 2, 4, Math.PI),
      eyeMat
    );
    this.smileMouth.rotation.z = Math.PI;
    this.smileMouth.position.set(0, faceY - 0.055, faceZ + 0.03);
    this.faceGroup.add(this.smileMouth);

    this.ohMouth = new THREE.Mesh(
      new THREE.TorusGeometry(0.034, 0.015, 2, 5),
      eyeMat
    );
    this.ohMouth.position.set(0, faceY - 0.075, faceZ + 0.035);
    this.faceGroup.add(this.ohMouth);

    // Blush Cheeks
    if (!isBot) {
      const cheekGeo = new THREE.SphereGeometry(0.078, 4, 2);
      [-0.305, 0.305].forEach((cx) => {
        const cheek = new THREE.Mesh(cheekGeo, blushMat);
        cheek.position.set(cx, faceY - 0.085, cheekZ);
        cheek.scale.set(1.22, 0.65, 0.4);
        this.faceGroup.add(cheek);
      });
    }

    // Stubby Arms & Feet
    const armGeo = new THREE.CylinderGeometry(0.115, 0.115, 0.38, 5, 1);
    const armX = styleId === 'onigiri' ? 0.50 : 0.56;
    this.leftArm = new THREE.Mesh(armGeo, skinMat);
    this.leftArm.position.set(armX, 0.74, 0.05);
    this.leftArm.rotation.z = -0.55;
    this.leftArm.castShadow = true;
    this.visual.add(this.leftArm);

    this.rightArm = new THREE.Mesh(armGeo, skinMat);
    this.rightArm.position.set(-armX, 0.74, 0.05);
    this.rightArm.rotation.z = 0.55;
    this.rightArm.castShadow = true;
    this.visual.add(this.rightArm);

    const footGeo = new THREE.SphereGeometry(0.16, 4, 3);
    this.leftFoot = new THREE.Mesh(footGeo, footMat);
    this.leftFoot.scale.set(0.95, 0.65, 1.25);
    this.leftFoot.position.set(0.22, 0.11, 0.04);
    this.leftFoot.castShadow = true;
    this.visual.add(this.leftFoot);

    this.rightFoot = new THREE.Mesh(footGeo, footMat);
    this.rightFoot.scale.set(0.95, 0.65, 1.25);
    this.rightFoot.position.set(-0.22, 0.11, 0.04);
    this.rightFoot.castShadow = true;
    this.visual.add(this.rightFoot);

    // ZOMBIE tint targets: every material on the cat except the face (eyes, mouth), with its own colour
    // and marking texture to restore. Cheeks are tinted on their own, a shade darker.
    const faceMaterials = new Set();
    this.faceGroup.traverse(node => { if (node.material) faceMaterials.add(node.material); });
    const bodyMaterials = new Set();
    this.visual.traverse(node => {
      if (node.isMesh && node.material && !faceMaterials.has(node.material) && node.material !== blushMat && node.material.color) bodyMaterials.add(node.material);
    });
    this.tintEntries = [...bodyMaterials].map(material => ({ material, base: material.color.clone(), map: material.map ?? null }));
    this.cheekEntries = [{ material: blushMat, base: blushMat.color.clone() }];
    const tint = this.zombieTint ?? 0;
    this.zombieTint = undefined;
    this.setZombieTint(tint);
    // GHOST CATS: materials were rebuilt, so the ghost look is recorded again and re-applied if it was on.
    const ghostWas = this.ghostOn === true;
    this.ghostEntries = undefined;
    this.ghostOn = undefined;
    if (ghostWas) this.setGhost(true);

    this.setFaceMode(this.currentFaceMode);
    this.syncTransform();
  }

  // k=0 keeps the cat's own colours, k=1 is the zombie look. Re-applied after applyStyle.
  setZombieTint(k) {
    if (this.zombieTint === k) return;
    this.zombieTint = k;
    for (const entry of this.tintEntries) {
      const { material, base, map } = entry;
      // A zombie drops its stripes and diamonds: the marking texture comes off, the colour goes dark green.
      const nextMap = k > 0 ? null : map;
      if (material.map !== nextMap) { material.map = nextMap; material.needsUpdate = true; }
      material.color.copy(base).lerp(ZOMBIE_BODY, k);
    }
    for (const { material, base } of this.cheekEntries) material.color.copy(base).lerp(ZOMBIE_CHEEK, k);
  }

  // GHOST CATS: every material fades to 45% opacity and stops writing depth; shadows off while ghosted.
  // setGhost(false) restores each material exactly as it was.
  setGhost(on) {
    const ghost = Boolean(on);
    if (!this.ghostEntries) {
      this.ghostEntries = [];
      this.ghostCasters = [];
      const seen = new Set();
      this.root.traverse(node => {
        if (!node.isMesh) return;
        if (node.castShadow) this.ghostCasters.push(node);
        for (const material of [].concat(node.material ?? [])) {
          if (!material || seen.has(material)) continue;
          seen.add(material);
          this.ghostEntries.push({ material, transparent: material.transparent, opacity: material.opacity, depthWrite: material.depthWrite });
        }
      });
    }
    if (this.ghostOn === ghost) return;
    this.ghostOn = ghost;
    for (const { material, transparent, opacity, depthWrite } of this.ghostEntries) {
      material.transparent = ghost ? true : transparent;
      material.opacity = ghost ? 0.45 : opacity;
      material.depthWrite = ghost ? false : depthWrite;
      material.needsUpdate = true;
    }
    for (const node of this.ghostCasters) node.castShadow = !ghost;
  }

  // ZOMBIE: a "CHOMP!" pop above the head. The sprite is made once per cat and reused on every bite.
  popChomp(now) {
    if (!this.chomp) {
      const canvas = document.createElement('canvas');
      canvas.width = 256;
      canvas.height = 96;
      const ctx = canvas.getContext('2d');
      ctx.font = '900 62px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 12;
      ctx.lineJoin = 'round';
      ctx.strokeStyle = '#ffffff';
      ctx.strokeText('CHOMP!', 128, 50);
      ctx.fillStyle = '#3f8a4f';
      ctx.fillText('CHOMP!', 128, 50);
      const texture = new THREE.CanvasTexture(canvas);
      const material = new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false });
      this.chomp = new THREE.Sprite(material);
      this.chomp.position.set(0, 1.7, 0);
      this.chomp.renderOrder = 10;
      this.chomp.visible = false;
      this.root.add(this.chomp);
    }
    this.chompStart = now;
  }

  updateChomp(now) {
    if (this.chompStart === undefined || !this.chomp) return;
    const age = now - this.chompStart;
    if (age >= 0.8) {
      this.chomp.visible = false;
      this.chompStart = undefined;
      return;
    }
    const pop = Math.min(1, age / 0.12);
    this.chomp.visible = true;
    this.chomp.scale.set(1.1 * (0.6 + 0.4 * pop), 0.41 * (0.6 + 0.4 * pop), 1);
    this.chomp.position.y = 1.7 + Math.min(0.25, age * 0.4);
    this.chomp.material.opacity = age < 0.5 ? 1 : 1 - (age - 0.5) / 0.3;
  }

  // Steps the cat tail chain. Call once per rendered frame after the pose is set.
  updateTail(dt) {
    const tail = this.tail;
    if (!tail || !(dt > 0)) return;
    this.visual.updateWorldMatrix(true, false);
    const world = this.visual.matrixWorld;
    const { pos, prev, target, local } = tail;
    const last = local.length - 1;
    for (let i = 0; i <= last; i++) target[i].copy(catTailRest[i]).applyMatrix4(world);
    if (!tail.primed) {
      for (let i = 0; i <= last; i++) { pos[i].copy(target[i]); prev[i].copy(target[i]); }
      tail.primed = true;
    }
    const step = Math.min(dt, 1 / 30);
    const frames = step * 60;
    pos[0].copy(target[0]);
    prev[0].copy(target[0]);
    for (let i = 1; i <= last; i++) {
      const p = pos[i];
      tailScratch.subVectors(p, prev[i]).multiplyScalar(Math.pow(CAT_TAIL_DAMPING, frames));
      prev[i].copy(p);
      p.add(tailScratch);
      p.y -= CAT_TAIL_GRAVITY * step * step;
      const stick = THREE.MathUtils.lerp(CAT_TAIL_STICK_ROOT, CAT_TAIL_STICK_TIP, (i - 1) / (last - 1));
      p.lerp(target[i], 1 - Math.pow(1 - stick, frames));
    }
    for (let pass = 0; pass < 3; pass++) {
      for (let i = 1; i <= last; i++) {
        const length = target[i].distanceTo(target[i - 1]);
        tailScratch.subVectors(pos[i], pos[i - 1]);
        const current = tailScratch.length() || 1;
        pos[i].copy(pos[i - 1]).addScaledVector(tailScratch, length / current);
      }
    }
    tail.inverse.copy(world).invert();
    for (let i = 0; i <= last; i++) local[i].copy(pos[i]).applyMatrix4(tail.inverse);
    const next = new THREE.TubeGeometry(tail.curve, CAT_TAIL_SEGMENTS, CAT_TAIL_RADIUS, CAT_TAIL_RADIAL, false);
    const geometry = tail.mesh.geometry;
    geometry.attributes.position.array.set(next.attributes.position.array);
    geometry.attributes.normal.array.set(next.attributes.normal.array);
    geometry.attributes.position.needsUpdate = true;
    geometry.attributes.normal.needsUpdate = true;
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    next.dispose();
    tail.tip.position.copy(local[last]);
  }

  // Modes: normal, whiff_surprised, bonked, happy_dodge, zombie, shocked (BALL smack: wide eyes, jagged-teeth mouth).
  setFaceMode(mode) {
    this.currentFaceMode = mode;
    this.shockedGroup.visible = mode === 'shocked';
    this.openEyesGroup.visible = mode === 'normal' || mode === 'whiff_surprised';
    this.bonkEyesGroup.visible = mode === 'bonked';
    this.happyEyesGroup.visible = mode === 'happy_dodge';
    if (mode === 'zombie' && !this.zombieDecal) {
      this.zombieDecal = createZombieDecal(this.bodyMesh, this.faceY);
      this.faceGroup.add(this.zombieDecal);
    }
    if (this.zombieDecal) this.zombieDecal.visible = mode === 'zombie';

    this.smileMouth.visible =
      this.hasSmileMouth && (mode === 'normal' || mode === 'happy_dodge');
    this.ohMouth.visible =
      this.hasSmileMouth && (mode === 'bonked' || mode === 'whiff_surprised');
  }
}
