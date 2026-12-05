// بيتزا تاليا — 3D stage (Three.js r160)
// Assets: 100% procedural geometry + canvas-generated textures. No third-party models or
// images are used, so there is no external asset licence to record (CC0-only rule satisfied).
import * as THREE from 'https://unpkg.com/three@0.160.0/build/three.module.js';

const canvas = document.getElementById('c3d');
const app = document.getElementById('app');
if (!canvas || !app) throw new Error('no canvas');

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xf6d7ac);
scene.fog = new THREE.Fog(0xf6d7ac, 9, 17);

const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 60);
camera.position.set(0, 2.35, 5.6);
camera.lookAt(0, 1.05, 0.2);

/* ---------- lights ---------- */
scene.add(new THREE.HemisphereLight(0xfff3dd, 0xc98b52, 0.95));
const sun = new THREE.DirectionalLight(0xfff0d0, 1.5);
sun.position.set(-4, 7, 5);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
sun.shadow.camera.left = -7; sun.shadow.camera.right = 7;
sun.shadow.camera.top = 7; sun.shadow.camera.bottom = -7;
scene.add(sun);
const warm = new THREE.PointLight(0xffb060, 0.8, 9, 2);
warm.position.set(2.2, 2.2, 2.4);
scene.add(warm);

/* ---------- procedural textures ---------- */
function tex(draw, w = 256, h = 256, rx = 1, ry = 1) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const woodTex = tex((g, w, h) => {
  g.fillStyle = '#c98a4f'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 22; i++) {
    g.strokeStyle = `rgba(${120 + Math.random() * 60 | 0},${70 + Math.random() * 40 | 0},30,.35)`;
    g.lineWidth = 1 + Math.random() * 2; g.beginPath();
    const y = Math.random() * h; g.moveTo(0, y);
    g.bezierCurveTo(w * .3, y + 8, w * .6, y - 8, w, y + 3); g.stroke();
  }
}, 256, 256, 4, 3);
const tileTex = tex((g, w, h) => {
  g.fillStyle = '#fdf1de'; g.fillRect(0, 0, w, h);
  g.strokeStyle = '#e3c6a2'; g.lineWidth = 6;
  for (let i = 0; i <= 4; i++) {
    g.beginPath(); g.moveTo(i * w / 4, 0); g.lineTo(i * w / 4, h); g.stroke();
    g.beginPath(); g.moveTo(0, i * h / 4); g.lineTo(w, i * h / 4); g.stroke();
  }
}, 256, 256, 3, 2);
const crustTex = tex((g, w, h) => {
  const grd = g.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, w / 2);
  grd.addColorStop(0, '#f3d49a'); grd.addColorStop(.72, '#e8c184'); grd.addColorStop(.88, '#d9a761'); grd.addColorStop(1, '#c08c48');
  g.fillStyle = grd; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 160; i++) {
    g.fillStyle = `rgba(150,100,50,${Math.random() * .25})`;
    g.beginPath(); g.arc(Math.random() * w, Math.random() * h, Math.random() * 4, 0, 7); g.fill();
  }
}, 256, 256);

/* ---------- room ---------- */
const floor = new THREE.Mesh(new THREE.PlaneGeometry(18, 14), new THREE.MeshStandardMaterial({ map: woodTex, roughness: .85 }));
floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);

const wall = new THREE.Mesh(new THREE.PlaneGeometry(18, 8), new THREE.MeshStandardMaterial({ map: tileTex, roughness: .95 }));
wall.position.set(0, 3.2, -2.6); wall.receiveShadow = true; scene.add(wall);

const counterMat = new THREE.MeshStandardMaterial({ color: 0xd9a05f, roughness: .7 });
const counter = new THREE.Mesh(new THREE.BoxGeometry(7.4, .22, 2.3), counterMat);
counter.position.set(0, 1.0, .35); counter.castShadow = counter.receiveShadow = true; scene.add(counter);
const counterBase = new THREE.Mesh(new THREE.BoxGeometry(7.4, 1.0, 2.3), new THREE.MeshStandardMaterial({ color: 0x8d4f28, roughness: .8 }));
counterBase.position.set(0, .45, .35); counterBase.castShadow = true; scene.add(counterBase);

// shelf + jars
const shelf = new THREE.Mesh(new THREE.BoxGeometry(4.2, .1, .6), counterMat);
shelf.position.set(-.4, 2.5, -2.2); shelf.castShadow = true; scene.add(shelf);
[0xe4573a, 0xf2c14e, 0x6fae4a, 0xd9d3c3].forEach((c, i) => {
  const jar = new THREE.Mesh(new THREE.CylinderGeometry(.13, .13, .34, 16), new THREE.MeshStandardMaterial({ color: c, roughness: .35 }));
  jar.position.set(-2 + i * .55, 2.72, -2.2); jar.castShadow = true; scene.add(jar);
});

/* ---------- oven ---------- */
const oven = new THREE.Group();
const ovenBody = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.35, 1.25), new THREE.MeshStandardMaterial({ color: 0x4a4a52, roughness: .5, metalness: .35 }));
ovenBody.position.y = .78; ovenBody.castShadow = true; oven.add(ovenBody);
const ovenWindow = new THREE.Mesh(new THREE.PlaneGeometry(1.15, .62), new THREE.MeshStandardMaterial({ color: 0x221a12, emissive: 0xff5a1e, emissiveIntensity: .2, roughness: .3 }));
ovenWindow.position.set(0, .86, .631); oven.add(ovenWindow);
const ovenHandle = new THREE.Mesh(new THREE.CylinderGeometry(.035, .035, 1.25, 12), new THREE.MeshStandardMaterial({ color: 0xc9c9d1, metalness: .8, roughness: .3 }));
ovenHandle.rotation.z = Math.PI / 2; ovenHandle.position.set(0, 1.2, .66); oven.add(ovenHandle);
oven.position.set(2.75, 0, -1.15);
scene.add(oven);

/* ---------- pizza ---------- */
const pizza = new THREE.Group();
pizza.position.set(0, 1.13, .45);
scene.add(pizza);

const dough = new THREE.Mesh(new THREE.CylinderGeometry(.78, .74, .07, 48), new THREE.MeshStandardMaterial({ map: crustTex, roughness: .9 }));
dough.castShadow = dough.receiveShadow = true;
const sauce = new THREE.Mesh(new THREE.CylinderGeometry(.62, .62, .035, 40), new THREE.MeshStandardMaterial({ color: 0xc0341c, roughness: .55 }));
sauce.position.y = .05;
const cheese = new THREE.Group(); cheese.position.y = .075;
pizza.add(dough, sauce, cheese);

const CHEESE_N = 9;
for (let i = 0; i < CHEESE_N; i++) {
  const b = new THREE.Mesh(new THREE.SphereGeometry(.13, 12, 10), new THREE.MeshStandardMaterial({ color: 0xf7d98a, roughness: .5 }));
  const a = (i / CHEESE_N) * Math.PI * 2, r = .12 + Math.random() * .34;
  b.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
  b.scale.set(1, .42, 1); b.castShadow = true; cheese.add(b);
}

const TOP = { tomato: 0xe23b25, olive: 0x2f2b23, pepper: 0x3f9a3f };
const topGroups = {};
Object.keys(TOP).forEach(k => { const g = new THREE.Group(); g.position.y = .09; pizza.add(g); topGroups[k] = g; });

function makeTop(kind, i) {
  let m;
  if (kind === 'tomato') m = new THREE.Mesh(new THREE.CylinderGeometry(.11, .11, .03, 18), new THREE.MeshStandardMaterial({ color: TOP.tomato, roughness: .5 }));
  else if (kind === 'olive') m = new THREE.Mesh(new THREE.TorusGeometry(.055, .026, 8, 14), new THREE.MeshStandardMaterial({ color: TOP.olive, roughness: .6 }));
  else m = new THREE.Mesh(new THREE.BoxGeometry(.13, .03, .075), new THREE.MeshStandardMaterial({ color: TOP.pepper, roughness: .55 }));
  const a = i * 2.399, r = .16 + ((i * 0.17) % 0.42);
  m.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
  m.rotation.y = a * 1.7;
  m.castShadow = true;
  m.userData.grow = 0;
  return m;
}

/* ---------- تاليا (ثعلبة شيف) ---------- */
const fox = new THREE.Group();
const orange = new THREE.MeshStandardMaterial({ color: 0xef7d2e, roughness: .65 });
const white = new THREE.MeshStandardMaterial({ color: 0xfff6ea, roughness: .7 });
const dark = new THREE.MeshStandardMaterial({ color: 0x3a2418, roughness: .6 });

const fbody = new THREE.Mesh(new THREE.SphereGeometry(.46, 24, 18), orange);
fbody.position.y = .62; fbody.scale.set(1, 1.12, .9); fbody.castShadow = true;
const fhead = new THREE.Mesh(new THREE.SphereGeometry(.36, 24, 18), orange);
fhead.position.y = 1.24; fhead.castShadow = true;
const fmuzzle = new THREE.Mesh(new THREE.SphereGeometry(.19, 18, 14), white);
fmuzzle.position.set(0, 1.15, .26); fmuzzle.scale.set(1, .8, .9);
const fnose = new THREE.Mesh(new THREE.SphereGeometry(.055, 12, 10), dark);
fnose.position.set(0, 1.19, .43);
const earGeo = new THREE.ConeGeometry(.16, .34, 4);
const earL = new THREE.Mesh(earGeo, orange); earL.position.set(-.2, 1.56, 0); earL.rotation.z = .22;
const earR = new THREE.Mesh(earGeo, orange); earR.position.set(.2, 1.56, 0); earR.rotation.z = -.22;
const eyeGeo = new THREE.SphereGeometry(.045, 10, 8);
const eyeL = new THREE.Mesh(eyeGeo, dark); eyeL.position.set(-.13, 1.29, .3);
const eyeR = new THREE.Mesh(eyeGeo, dark); eyeR.position.set(.13, 1.29, .3);
const apron = new THREE.Mesh(new THREE.BoxGeometry(.5, .52, .06), white);
apron.position.set(0, .56, .38);
const hatBand = new THREE.Mesh(new THREE.CylinderGeometry(.26, .26, .12, 20), white);
hatBand.position.set(0, 1.55, 0);
const hatTop = new THREE.Mesh(new THREE.SphereGeometry(.24, 18, 14), white);
hatTop.position.set(0, 1.7, 0); hatTop.scale.set(1, .8, 1);
const armL = new THREE.Mesh(new THREE.CapsuleGeometry(.1, .34, 6, 12), orange);
armL.position.set(-.42, .78, .1); armL.rotation.z = .5;
const armR = new THREE.Mesh(new THREE.CapsuleGeometry(.1, .34, 6, 12), orange);
armR.position.set(.42, .78, .1); armR.rotation.z = -.5;
[apron, hatBand, hatTop, armL, armR, fmuzzle, fnose, earL, earR, eyeL, eyeR].forEach(o => { o.castShadow = true; });
fox.add(fbody, fhead, fmuzzle, fnose, earL, earR, eyeL, eyeR, apron, hatBand, hatTop, armL, armR);
fox.position.set(-2.35, 1.11, .55);
fox.rotation.y = .28;
scene.add(fox);

/* ---------- state sync ---------- */
let S = null, t0 = performance.now();
function sync(now) {
  const t = (now - t0) / 1000;
  if (!S && window.__dbg) S = window.__dbg.S;
  dough.visible = !!(S && S.dough);
  sauce.visible = !!(S && S.sauce);
  cheese.visible = !!(S && S.cheese);

  const placed = (S && S.placed) || {};
  Object.keys(topGroups).forEach(k => {
    const want = Math.min(placed[k] || 0, 8);
    const g = topGroups[k];
    while (g.children.length < want) g.add(makeTop(k, g.children.length));
    while (g.children.length > want) g.remove(g.children[g.children.length - 1]);
    g.children.forEach(c => {
      c.userData.grow = Math.min(1, (c.userData.grow || 0) + .12);
      c.scale.setScalar(c.userData.grow);
    });
  });

  // cooking: pizza goes into the oven and the window glows with bake progress
  const baking = !!(S && S.baking);
  const bakeT = Math.min(1, (S && S.bakeT) || 0);
  const target = baking
    ? new THREE.Vector3(2.75, 1.05, -.62)
    : new THREE.Vector3(0, 1.13, .45);
  pizza.position.lerp(target, .07);
  pizza.scale.setScalar(baking ? 0.72 : 1);
  ovenWindow.material.emissiveIntensity = baking ? .35 + bakeT * 2.4 : .2 + Math.sin(t * 2) * .05;

  const burn = (S && S.baked) ? bakeT : 0;
  dough.material.color.setRGB(1 - burn * .45, 1 - burn * .55, 1 - burn * .62);

  pizza.rotation.y = baking ? 0 : Math.sin(t * .35) * .06;
  fox.position.y = 1.11 + Math.sin(t * 2) * .012;
  fhead.rotation.z = Math.sin(t * 1.4) * .05;
  armR.rotation.z = -.5 + Math.sin(t * 3.1) * .16;

  renderer.render(scene, camera);
  requestAnimationFrame(sync);
}

function resize() {
  const r = app.getBoundingClientRect();
  const w = Math.max(1, r.width), h = Math.max(1, r.height);
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
resize();
addEventListener('resize', resize);
document.body.classList.add('stage3d');
requestAnimationFrame(sync);
