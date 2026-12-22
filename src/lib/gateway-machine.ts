import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

// A shape sorter that stands for the LLM gateway: three request shapes drop
// through their own openings and leave as identical blocks. The whole scene is
// a pure function of time, so pausing, resuming and the still image
// (scripts/gen-gateway-still.mjs) all show exact frames of the same animation.

/** Seconds between two drops. Each lane repeats every three beats. */
const BEAT = 1.25;
const LOOP = BEAT * 3;
/** Moment in a lane's loop when its shape passes the opening. */
const IMPACT = 2.86;
/** The frame used for the still image and for the first live frame. */
export const STILL_TIME = 5.62;

/** Frames narrower than this shrink the machine instead of cropping it. */
export const FULL_ASPECT = 1.054;
/** Shift of the machine, as a share of its frame: beside the headline, or centred. */
export const PLACEMENT = { beside: { x: 0.172, y: -0.115 }, centred: { x: 0.02, y: 0 } };

const COLORS = { shell: 0xf6f7fb, ink: 0x1b2144, coral: 0xef5a3c, blue: 0x3a68dc, yellow: 0xf8c20d, shade: 0x6d4300 };
const TOP = 1.95;
const BELT_Y = 0.6;
const BLOCK = 0.64;

const clamp = (value: number) => Math.min(1, Math.max(0, value));
const easeInOut = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const easeOutBack = (x: number) => 1 + 2.2 * Math.pow(x - 1, 3) + 1.2 * Math.pow(x - 1, 2);
const mod = (value: number, by: number) => ((value % by) + by) % by;

function polygon(points: number[][]) {
  return points.map(([x, y]) => new THREE.Vector2(x, y));
}
const circle = (r: number) => Array.from({ length: 48 }, (_, i) => [Math.cos((i / 48) * Math.PI * 2) * r, Math.sin((i / 48) * Math.PI * 2) * r]);
// Shifted by r/4 so its bounds, not its centroid, sit on the lane.
const triangle = (r: number) => [90, 210, 330].map((deg) => [Math.cos((deg * Math.PI) / 180) * r, Math.sin((deg * Math.PI) / 180) * r - r / 4]);
const cross = (r: number) => {
  const a = r * 0.38;
  return [[a, r], [a, a], [r, a], [r, -a], [a, -a], [a, -r], [-a, -r], [-a, -a], [-r, -a], [-r, a], [-a, a], [-a, r]];
};

const LANES = [
  { outline: circle, size: 0.47, hole: 0.55, z: 1.3, color: COLORS.coral, tumble: [1.5, 0.4, -0.7], phase: 0 },
  { outline: triangle, size: 0.6, hole: 0.7, z: 0, color: COLORS.blue, tumble: [-1.1, 1.6, 0.8], phase: BEAT },
  { outline: cross, size: 0.52, hole: 0.6, z: -1.3, color: COLORS.ink, tumble: [0.9, -1.3, 1.2], phase: BEAT * 2 },
] as const;

export interface GatewayMachine {
  /** Draws the exact frame for a moment in seconds. */
  render(time: number): void;
  resize(width: number, height: number, ratio: number, placement: { x: number; y: number }): void;
  /** Pointer position from -1 to 1; turns the camera slightly. */
  pointer: { x: number; y: number };
  dispose(): void;
}

export function createGatewayMachine(canvas: HTMLCanvasElement): GatewayMachine {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.VSMShadowMap;
  renderer.toneMapping = THREE.NeutralToneMapping;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const environment = pmrem.fromScene(room, 0.04);
  scene.environment = environment.texture;
  scene.environmentIntensity = 0.5;
  pmrem.dispose();
  room.dispose();

  // Yellow light coming back up off the floor warms every shaded side.
  scene.add(new THREE.HemisphereLight(0xffffff, 0xffcf5c, 1.1));

  const sun = new THREE.DirectionalLight(0xfff4dc, 2.1);
  sun.position.set(-3.5, 9, 5);
  sun.target.position.set(1.5, 0, 0);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.radius = 5;
  sun.shadow.blurSamples = 16;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.02;
  Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 6, bottom: -6, near: 1, far: 22 });
  scene.add(sun, sun.target);

  const material = (color: number, roughness = 0.42) => new THREE.MeshStandardMaterial({ color, roughness });
  const shell = material(COLORS.shell, 0.36);
  const ink = material(COLORS.ink, 0.5);
  const add = (geometry: THREE.BufferGeometry, surface: THREE.Material, parent: THREE.Object3D, x = 0, y = 0, z = 0) => {
    const mesh = new THREE.Mesh(geometry, surface);
    mesh.position.set(x, y, z);
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };

  // The page's own yellow is the floor; only the shadow is drawn.
  const floor = add(new THREE.PlaneGeometry(60, 60), new THREE.ShadowMaterial({ color: COLORS.shade, opacity: 0.42 }), scene);
  floor.rotation.x = -Math.PI / 2;
  floor.castShadow = false;

  // Machine: a body, a dark well under the lid, and a lid with real openings.
  const machine = new THREE.Group();
  scene.add(machine);
  add(new RoundedBoxGeometry(2.1, 1.6, 4.5, 6, 0.16), shell, machine, 0, 0.8);
  add(new THREE.BoxGeometry(1.8, 0.1, 4.2), ink, machine, 0, 1.58);
  const lid = new THREE.Shape();
  const w = 1.05, l = 2.25, r = 0.3;
  lid.moveTo(-w + r, -l).lineTo(w - r, -l).quadraticCurveTo(w, -l, w, -l + r).lineTo(w, l - r)
    .quadraticCurveTo(w, l, w - r, l).lineTo(-w + r, l).quadraticCurveTo(-w, l, -w, l - r).lineTo(-w, -l + r).quadraticCurveTo(-w, -l, -w + r, -l);
  for (const lane of LANES) {
    lid.holes.push(new THREE.Path(polygon(lane.outline(lane.hole).map(([x, y]) => [x, y - lane.z]))));
  }
  const lidGeometry = new THREE.ExtrudeGeometry(lid, { depth: 0.24, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 5, curveSegments: 12 });
  lidGeometry.rotateX(-Math.PI / 2);
  add(lidGeometry, shell, machine, 0, 1.66);

  // Front: the outlet, a dial that ticks once per request, and a vent.
  add(new RoundedBoxGeometry(0.12, 0.98, 1.16, 4, 0.05), ink, machine, 1.03, 1.0);
  const dial = new THREE.Group();
  dial.position.set(1.07, 1.02, 1.42);
  machine.add(dial);
  const face = add(new THREE.CylinderGeometry(0.36, 0.38, 0.16, 48), ink, dial);
  face.rotation.z = -Math.PI / 2;
  add(new RoundedBoxGeometry(0.06, 0.26, 0.09, 3, 0.025), material(COLORS.yellow), dial, 0.09, 0.17);
  for (let i = 0; i < 4; i++) add(new RoundedBoxGeometry(0.06, 0.07, 0.72, 3, 0.03), ink, machine, 1.05, 0.72 + i * 0.2, -1.42);

  // Belt: runs out of the picture, so the blocks leave with it.
  const beltLength = 15;
  add(new RoundedBoxGeometry(beltLength, 0.3, 1.24, 5, 0.14), shell, scene, 0.9 + beltLength / 2, BELT_Y - 0.19);
  add(new THREE.BoxGeometry(beltLength, 0.05, 0.98), ink, scene, 0.9 + beltLength / 2, BELT_Y - 0.03);
  for (let i = 0; i < 4; i++) for (const z of [-0.45, 0.45]) add(new THREE.CylinderGeometry(0.07, 0.07, 0.4, 20), ink, scene, 2.6 + i * 3, 0.14, z);
  const ribs = Array.from({ length: 34 }, () => add(new THREE.BoxGeometry(0.05, 0.02, 0.98), material(0x39427a, 0.6), scene, 0, BELT_Y));

  const blockGeometry = new RoundedBoxGeometry(BLOCK, BLOCK, BLOCK, 5, 0.09);
  const blockSurface = material(COLORS.yellow, 0.38);
  const blocks = Array.from({ length: 10 }, () => add(blockGeometry, blockSurface, scene));

  const shapes = LANES.map((lane) => {
    const outline = new THREE.Shape(polygon(lane.outline(lane.size - 0.05)));
    const geometry = new THREE.ExtrudeGeometry(outline, { depth: 0.46, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 5 });
    geometry.translate(0, 0, -0.23).rotateX(-Math.PI / 2);
    return add(geometry, material(lane.color, 0.4), scene, 0, 0, lane.z);
  });

  const camera = new THREE.PerspectiveCamera(19, 1, 1, 80);
  const eye = new THREE.Vector3();
  const pointer = { x: 0, y: 0 };

  // homepage.css sizes the still image with the same rule, so the swap from
  // still to live does not move a pixel.
  function resize(width: number, height: number, ratio: number, placement: { x: number; y: number }) {
    renderer.setPixelRatio(ratio);
    renderer.setSize(width, height, false);
    const unit = Math.min(height, width / FULL_ASPECT);
    camera.aspect = width / height;
    camera.zoom = unit / height;
    camera.setViewOffset(width, height, -placement.x * unit, -placement.y * unit, width, height);
  }

  function render(time: number) {
    LANES.forEach((lane, index) => {
      const shape = shapes[index];
      const u = mod(time - lane.phase, LOOP);
      const fallStart = IMPACT - 0.42;
      const enter = clamp(u / 0.6);
      const align = easeInOut(clamp((u - 0.15) / 1.75));
      const lift = easeInOut(clamp((u - 2.0) / 0.4)) * 0.28;
      const fall = Math.max(0, u - fallStart);
      shape.visible = u < IMPACT + 0.12;
      shape.scale.setScalar(Math.max(0.001, easeOutBack(enter)));
      shape.position.y = TOP + 1.5 - align * 0.4 + lift - 0.5 * 17 * fall * fall;
      shape.rotation.set(lane.tumble[0] * (1 - align), lane.tumble[1] * (1 - align), lane.tumble[2] * (1 - align));
    });

    // One drop per beat. The body gives, rings and settles; the dial ticks on.
    const since = time - IMPACT;
    const tau = mod(since, BEAT);
    const give = Math.exp(-6.5 * tau) * Math.sin(21 * tau) * 0.05;
    machine.scale.set(1 + give * 0.45, 1 - give, 1 + give * 0.3);
    dial.rotation.x = (Math.floor(since / BEAT) + easeOutBack(clamp((tau - 0.05) / 0.5))) * (Math.PI / 3);

    const travel = mod(since - 0.3, BEAT);
    blocks.forEach((block, index) => {
      block.position.set(0.55 + (index * BEAT + travel) * 1.15, BELT_Y + BLOCK / 2, 0);
    });
    ribs.forEach((rib, index) => { rib.position.x = 1.1 + mod(index * 0.42 + time * 1.15, ribs.length * 0.42); });

    // The pointer turns the camera a few degrees around the machine.
    const yaw = 0.66 + pointer.x * 0.07;
    const pitch = 0.5 + pointer.y * 0.04;
    eye.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(25);
    camera.position.set(eye.x + 1.05, eye.y + 1.5, eye.z);
    camera.lookAt(1.05, 1.5, 0);
    renderer.render(scene, camera);
  }

  function dispose() {
    scene.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;
      object.geometry.dispose();
      (object.material as THREE.Material).dispose();
    });
    environment.dispose();
    renderer.dispose();
  }

  return { render, resize, pointer, dispose };
}
