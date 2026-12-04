import * as THREE from 'three';
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js';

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

function label(text) {
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 80;
  const ctx = canvas.getContext('2d');
  ctx.font = 'bold 38px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fff';
  ctx.fillText(text, 630, 40);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({map: texture}));
  sprite.scale.set(9, 1.125, 1);
  return sprite;
}

/** Draws one lane per row. `onFrame` receives each car's progress (0..1). */
export function createRace(host, rows, durations, onFrame) {
  const renderer = new THREE.WebGLRenderer({antialias: true});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x14161d);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x333844, 2.2));
  const sun = new THREE.DirectionalLight(0xffffff, 1.5);
  sun.position.set(5, 12, 8);
  scene.add(sun);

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
    const name = label(row[0]);
    name.position.set(START - 6, 0.7, z);
    scene.add(mesh, name);
    return mesh;
  });

  const camera = new THREE.PerspectiveCamera(40, 2, 0.1, 200);
  const target = new THREE.Vector3(-3.25, 0, 0);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableZoom = false;
  controls.enablePan = false;
  controls.maxPolarAngle = Math.PI / 2.2;
  controls.target.copy(target);

  const resize = () => {
    const width = host.clientWidth;
    const height = Math.max(320, Math.round(width * 0.6));
    renderer.setSize(width, height);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    // Far enough for the labels and the finish line to fit at any width.
    const distance = 16.8 / (Math.tan((camera.fov * Math.PI) / 360) * camera.aspect);
    camera.position.copy(target).add(new THREE.Vector3(0, 0.8, 0.6).normalize().multiplyScalar(Math.max(distance + depth / 8, 20)));
    controls.update();
  };
  const observer = new ResizeObserver(resize);
  observer.observe(host);
  resize();

  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let start;
  renderer.setAnimationLoop((now) => {
    start ??= now;
    const elapsed = still ? Infinity : (now - start) / 1000;
    const progress = durations.map((seconds) => Math.min(elapsed / seconds, 1));
    cars.forEach((mesh, i) => {
      mesh.position.x = START + (FINISH - START) * progress[i];
      mesh.userData.wheels.forEach((wheel) => (wheel.rotation.z = -mesh.position.x / 0.3));
    });
    onFrame(progress);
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
