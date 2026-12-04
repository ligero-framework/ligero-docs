import * as THREE from 'three';
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js';
import {siSpring} from 'simple-icons';
import {REQUESTS_PER_BALL} from './data';

const COLORS = [0x8d8b84, 0x6da7ec, 0xff7a1a];
const START = -11;
const FINISH = 11;
const LANE = 2;

function box(w, h, d, color, x, y, z) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({color}));
  mesh.position.set(x, y, z);
  return mesh;
}

function car(color) {
  const group = new THREE.Group();
  group.add(box(2, 0.4, 1, color, 0, 0.5, 0), box(0.9, 0.4, 0.85, color, -0.2, 0.9, 0));
  group.add(box(0.05, 0.28, 0.75, 0x1d2330, 0.27, 0.9, 0));
  const tyre = new THREE.CylinderGeometry(0.3, 0.3, 0.2, 20).rotateX(Math.PI / 2);
  const rubber = new THREE.MeshStandardMaterial({color: 0x15161a});
  group.userData.wheels = [[0.65, 0.55], [0.65, -0.55], [-0.65, 0.55], [-0.65, -0.55]].map(([x, z]) => {
    const wheel = new THREE.Mesh(tyre, rubber);
    wheel.position.set(x, 0.3, z);
    wheel.add(box(0.36, 0.07, 0.22, 0xcfd2d8, 0, 0, 0));
    group.add(wheel);
    return wheel;
  });
  return group;
}

function sprite(canvas, width, height) {
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const result = new THREE.Sprite(new THREE.SpriteMaterial({map: texture}));
  result.scale.set(width, height, 1);
  return result;
}

function label(lines, align, width) {
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 60 * lines.length;
  const ctx = canvas.getContext('2d');
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fff';
  lines.forEach((line, i) => ctx.fillText(line, align === 'right' ? 630 : 320, 30 + i * 60));
  return sprite(canvas, width, (width * canvas.height) / canvas.width);
}

function springLogo(size) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(64, 64, 62, 0, Math.PI * 2);
  ctx.fill();
  ctx.translate(16, 16);
  ctx.scale(4, 4); // the icon path is drawn on a 24×24 grid
  ctx.fillStyle = `#${siSpring.hex}`;
  ctx.fill(new Path2D(siSpring.path));
  return sprite(canvas, size, size);
}

const isSpring = (row) => row[0].startsWith('Spring');

// Startup: one lane and one car per row.
function lanes(scene, rows, durations) {
  const depth = rows.length * LANE;
  scene.add(box(FINISH - START + 4, 0.1, depth, 0x2a2d37, 0, -0.05, 0));
  for (let i = 0; i <= rows.length; i++) {
    scene.add(box(FINISH - START + 4, 0.02, 0.06, 0x6b6f7d, 0, 0.01, i * LANE - depth / 2));
  }
  for (let i = 0; i < depth * 2; i++) {
    for (let j = 0; j < 2; j++) {
      scene.add(box(0.5, 0.03, 0.5, (i + j) % 2 ? 0x111111 : 0xffffff, FINISH + 1.2 + j * 0.5, 0.02, i * 0.5 - depth / 2 + 0.25));
    }
  }

  const cars = rows.map((row, i) => {
    const z = i * LANE - depth / 2 + LANE / 2;
    const mesh = car(COLORS[row[1]]);
    mesh.position.set(START, 0, z);
    if (isSpring(row)) {
      const logo = springLogo(1.3);
      logo.position.set(-0.2, 1.7, 0);
      mesh.add(logo);
    }
    const name = label([row[0]], 'right', 9);
    name.position.set(START - 6, 0.7, z);
    scene.add(mesh, name);
    return mesh;
  });

  return {
    target: new THREE.Vector3(-3.25, 0, 0),
    direction: new THREE.Vector3(0, 0.8, 0.6),
    halfWidth: 16.8,
    update(elapsed) {
      return cars.map((mesh, i) => {
        const progress = Math.min(elapsed / durations[i], 1);
        mesh.position.x = START + (FINISH - START) * progress;
        mesh.userData.wheels.forEach((wheel) => (wheel.rotation.z = -mesh.position.x / 0.3));
        return progress;
      });
    },
  };
}

const RADIUS = 0.19;
const SIDE = 5; // balls per side in each layer
const SLOT = 3.1;
const DROP = 10;
const FALL = 0.55; // seconds a ball takes to land

// Requests per second: one container per row, filling with balls at the measured rate.
function containers(scene, rows, durations) {
  const size = SIDE * RADIUS * 2 + 0.1;
  const geometry = new THREE.SphereGeometry(RADIUS, 16, 12);
  const glass = new THREE.MeshStandardMaterial({color: 0xbfd7ff, transparent: true, opacity: 0.1, depthWrite: false});
  const most = Math.ceil((Math.max(...rows.map((row) => row[2])) * durations[0]) / REQUESTS_PER_BALL);
  const height = Math.ceil(most / (SIDE * SIDE)) * RADIUS * 2 + 0.3;
  const dummy = new THREE.Object3D();

  const bins = rows.map((row, i) => {
    const x = (i - (rows.length - 1) / 2) * SLOT;
    const walls = new THREE.Mesh(new THREE.BoxGeometry(size, height, size), glass);
    walls.position.set(x, height / 2, 0);
    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(walls.geometry), new THREE.LineBasicMaterial({color: 0x8b93a7}));
    edges.position.copy(walls.position);
    scene.add(walls, edges, box(size, 0.15, size, COLORS[row[1]], x, -0.08, 0));

    const total = Math.round((row[2] * durations[i]) / REQUESTS_PER_BALL);
    const balls = new THREE.InstancedMesh(geometry, new THREE.MeshStandardMaterial({color: COLORS[row[1]], roughness: 0.35}), total);
    balls.frustumCulled = false;
    balls.count = 0;
    scene.add(balls);

    // Names alternate between two heights so neighbours do not overlap.
    const name = label(row[0].replace(' (', '\n(').split('\n'), 'center', 5.6);
    name.position.set(x, i % 2 ? -2.7 : -1.1, size / 2);
    scene.add(name);
    if (isSpring(row)) {
      const logo = springLogo(1.8);
      logo.position.set(x, height + 1.3, 0);
      scene.add(logo);
    }
    return {x, balls, rate: row[2] / REQUESTS_PER_BALL};
  });

  return {
    target: new THREE.Vector3(0, height / 2 - 0.8, 0),
    direction: new THREE.Vector3(0, 0.28, 1),
    halfWidth: (rows.length * SLOT) / 2 + 1.2,
    update(elapsed) {
      return bins.map(({x, balls, rate}, i) => {
        const time = Math.min(elapsed, durations[i] + FALL);
        balls.count = Math.min(Math.floor(time * rate), balls.instanceMatrix.count);
        for (let n = 0; n < balls.count; n++) {
          const age = Math.min((time - (n + 1) / rate) / FALL, 1);
          const rest = RADIUS + Math.floor(n / (SIDE * SIDE)) * RADIUS * 2;
          dummy.position.set(
            x + ((n % SIDE) - (SIDE - 1) / 2) * RADIUS * 2,
            DROP + (rest - DROP) * age * age,
            ((Math.floor(n / SIDE) % SIDE) - (SIDE - 1) / 2) * RADIUS * 2,
          );
          dummy.updateMatrix();
          balls.setMatrixAt(n, dummy.matrix);
        }
        balls.instanceMatrix.needsUpdate = true;
        return Math.min(elapsed / durations[i], 1);
      });
    },
  };
}

/** Draws the chosen mode. `onFrame` receives each row's progress (0..1). */
export function createRace(host, mode, rows, durations, onFrame) {
  const renderer = new THREE.WebGLRenderer({antialias: true});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x14161d);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x333844, 2.2));
  const sun = new THREE.DirectionalLight(0xffffff, 1.5);
  sun.position.set(5, 12, 8);
  scene.add(sun);

  const view = (mode === 'startup' ? lanes : containers)(scene, rows, durations);

  const camera = new THREE.PerspectiveCamera(40, 2, 0.1, 300);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableZoom = false;
  controls.enablePan = false;
  controls.maxPolarAngle = Math.PI / 2;
  controls.target.copy(view.target);

  const resize = () => {
    const width = host.clientWidth;
    const height = Math.max(320, Math.round(width * 0.6));
    renderer.setSize(width, height);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    // Far enough for the whole scene to fit at any width.
    const distance = view.halfWidth / (Math.tan((camera.fov * Math.PI) / 360) * camera.aspect);
    camera.position.copy(view.target).add(view.direction.clone().normalize().multiplyScalar(Math.max(distance + 3, 20)));
    controls.update();
  };
  const observer = new ResizeObserver(resize);
  observer.observe(host);
  resize();

  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let start;
  renderer.setAnimationLoop((now) => {
    start ??= now;
    onFrame(view.update(still ? 1000 : (now - start) / 1000));
    controls.update();
    renderer.render(scene, camera);
  });

  return {
    replay: () => (start = undefined),
    dispose() {
      renderer.setAnimationLoop(null);
      observer.disconnect();
      controls.dispose();
      scene.traverse((object) => {
        object.geometry?.dispose();
        object.material?.map?.dispose();
        object.material?.dispose();
      });
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    },
  };
}
