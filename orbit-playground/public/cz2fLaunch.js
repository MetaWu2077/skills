import * as THREE from "three";

import { latLonToVector3 } from "./geo.js";

export const LAUNCH_DURATION_MS = 36000;
export const INSERTION_CAMERA_DISTANCE = 2.15;
export const INSERTION_LOOK_BLEND = 0.4;
export const INSERTION_Y_BIAS = 0.18;
export const LAUNCH_END_DISTANCE = INSERTION_CAMERA_DISTANCE;
export const LAUNCH_END_LOOK_BLEND = INSERTION_LOOK_BLEND;
export const LAUNCH_END_Y_BIAS = INSERTION_Y_BIAS;

export const LAUNCH_EVENTS = [
  {
    id: "liftoff",
    start: 0,
    end: 0.1,
    clock0: 0,
    clock1: 18,
    kicker: "长征二号F · 酒泉",
    title: "点火起飞",
    status: "火箭垂直离开发射台，地平线保持水平",
  },
  {
    id: "pitch",
    start: 0.1,
    end: 0.2,
    clock0: 25,
    clock1: 90,
    kicker: "长征二号F · 程序转弯",
    title: "程序转弯",
    status: "爬升后向东右转，持续低头直到二级关机",
  },
  {
    id: "boosters",
    start: 0.2,
    end: 0.34,
    clock0: 150,
    clock1: 158,
    kicker: "长征二号F · T+2 min 35 s",
    title: "助推器分离",
    status: "四枚助推器向外抛离，芯级继续爬升",
  },
  {
    id: "stage",
    start: 0.34,
    end: 0.48,
    clock0: 160,
    clock1: 172,
    kicker: "长征二号F · T+2 min 40 s",
    title: "一二级分离",
    status: "一级芯级脱落，二级点火继续加速",
  },
  {
    id: "fairing",
    start: 0.48,
    end: 0.62,
    clock0: 198,
    clock1: 214,
    kicker: "长征二号F · T+3 min 20 s",
    title: "整流罩抛离",
    status: "整流罩对开抛掉，露出收拢太阳翼的神舟24号",
  },
  {
    id: "cutoff",
    start: 0.62,
    end: 0.73,
    clock0: 470,
    clock1: 486,
    kicker: "长征二号F · T+7 min 50 s",
    title: "二级关机",
    status: "二级关机，箭体接近水平，太阳翼仍收拢",
  },
  {
    id: "sep",
    start: 0.73,
    end: 0.84,
    clock0: 490,
    clock1: 508,
    kicker: "长征二号F · T+8 min 10 s",
    title: "星箭分离",
    status: "神舟24号离开二级，太阳翼保持收拢",
  },
  {
    id: "coast",
    start: 0.84,
    end: 0.86,
    clock0: 508,
    clock1: 520,
    kicker: "长征二号F · T+8 min 28 s",
    title: "自由飞行",
    status: "飞船已离开火箭，太阳翼仍收拢",
  },
  {
    id: "arrays",
    start: 0.86,
    end: 1,
    clock0: 520,
    clock1: 560,
    kicker: "长征二号F · T+8 min 40 s",
    title: "太阳翼展开",
    status: "飞船自由飞行后太阳翼展开，接入在轨剖面",
  },
];

const WHITE = 0xf4f0e6;
const OFFWHITE = 0xe6e0d4;
const RED = 0xc41e1e;
const DARK = 0x2a2e34;
const NOZZLE = 0x14171c;
const METAL = 0x8d949c;
const GREEN = 0x4f6a45;
const PANEL_FRAME = 0xd4b24a;
const RETURN = 0xc5c1b8;
const ORBITAL = 0xeeeae3;
const FLAME_CORE = 0xfff2b0;
const FLAME_OUTER = 0xff6a1a;

const Y_UP = new THREE.Vector3(0, 1, 0);
const WORLD_UP = new THREE.Vector3(0, 1, 0);
const _slerpAxis = new THREE.Vector3();
const _basis = new THREE.Matrix4();
const _xAxis = new THREE.Vector3();
const _zAxis = new THREE.Vector3();

function mat(color, extra = {}) {
  return new THREE.MeshBasicMaterial({ color, ...extra });
}

function cyl(radiusTop, radiusBottom, height, color, segments = 24) {
  const mesh = new THREE.Mesh(
    new THREE.CylinderGeometry(radiusTop, radiusBottom, height, segments),
    mat(color)
  );
  mesh.castShadow = false;
  return mesh;
}

function canvasTexture(width, height, paint) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  paint(canvas.getContext("2d"));
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

function makeFlagTexture() {
  return canvasTexture(180, 120, (ctx) => {
    ctx.fillStyle = "#de2910";
    ctx.fillRect(0, 0, 180, 120);
    ctx.fillStyle = "#ffde00";
    const star = (x, y, r, rot = 0) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.beginPath();
      for (let i = 0; i < 5; i += 1) {
        const a = (i * 4 * Math.PI) / 5 - Math.PI / 2;
        const px = Math.cos(a) * r;
        const py = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    };
    star(36, 38, 16);
    star(68, 18, 6, 0.5);
    star(82, 34, 6, 0.2);
    star(82, 54, 6, -0.3);
    star(66, 68, 6, 0.4);
  });
}

function makeChinaTexture() {
  return canvasTexture(256, 72, (ctx) => {
    ctx.clearRect(0, 0, 256, 72);
    ctx.fillStyle = "#c41e1e";
    ctx.font = "700 52px 'Microsoft YaHei', 'PingFang SC', 'Noto Sans SC', sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("中国", 128, 38);
  });
}

function makePanelTexture() {
  return canvasTexture(256, 72, (ctx) => {
    ctx.fillStyle = "#1c3f96";
    ctx.fillRect(0, 0, 256, 72);
    ctx.fillStyle = "#2a4dad";
    for (let col = 0; col < 10; col += 1) {
      for (let row = 0; row < 2; row += 1) {
        ctx.fillRect(5 + col * 25, 6 + row * 32, 22, 28);
      }
    }
    ctx.strokeStyle = "#d7b24c";
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, 252, 68);
  });
}

function formatTPlus(seconds) {
  const clamped = Math.max(0, seconds);
  const minutes = Math.floor(clamped / 60);
  const rest = Math.floor(clamped % 60);
  return `T+${String(minutes).padStart(2, "0")}:${String(rest).padStart(2, "0")}`;
}

export function launchEventAt(progress) {
  const t = THREE.MathUtils.clamp(progress, 0, 1);
  return (
    LAUNCH_EVENTS.find((event) => t < event.end) ||
    LAUNCH_EVENTS[LAUNCH_EVENTS.length - 1]
  );
}

export function launchHud(progress) {
  const event = launchEventAt(progress);
  const local = THREE.MathUtils.clamp(
    (progress - event.start) / Math.max(0.0001, event.end - event.start),
    0,
    1
  );
  const clock = THREE.MathUtils.lerp(event.clock0, event.clock1, local);
  return {
    kicker: event.kicker,
    title: event.title,
    orbits: formatTPlus(clock),
    orbitsSuffix: event.id === "arrays" ? "接入在轨剖面" : "发射段 · 长征二号F",
    meta: event.status,
    status: event.status,
    progress: progress * 0.18,
    eventId: event.id,
  };
}

function eventLocal(progress, id) {
  const event = LAUNCH_EVENTS.find((item) => item.id === id);
  if (!event) {
    return 0;
  }
  return THREE.MathUtils.clamp(
    (progress - event.start) / Math.max(0.0001, event.end - event.start),
    0,
    1
  );
}

function sepAmount(local) {
  return THREE.MathUtils.smoothstep(local, 0.06, 0.58);
}

export function launchOrbitBlend(progress) {
  return THREE.MathUtils.smootherstep(THREE.MathUtils.clamp(progress, 0, 1), 0.82, 1);
}

function slerpDir(out, from, to, amount) {
  const t = THREE.MathUtils.clamp(amount, 0, 1);
  const angle = from.angleTo(to);
  if (angle < 1e-5) {
    return out.copy(from);
  }
  _slerpAxis.copy(from).cross(to);
  if (_slerpAxis.lengthSq() < 1e-10) {
    return out.copy(t < 0.5 ? from : to).normalize();
  }
  _slerpAxis.normalize();
  return out.copy(from).applyAxisAngle(_slerpAxis, angle * t).normalize();
}

function makeDecal(texture, width, height) {
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(width, height),
    new THREE.MeshBasicMaterial({
      map: texture,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  mesh.renderOrder = 8;
  return mesh;
}

export function createCz2fLaunch({
  padLatitude = 40.958,
  padLongitude = 100.291,
  insertionPoint,
  orbitRadius = 1.144,
} = {}) {
  const group = new THREE.Group();
  group.name = "CZ-2F launch";

  const u = 0.00415;
  const CORE_R = u;
  const BOOST_R = 0.67 * u;
  const Y_CORE0 = 1.15 * u;
  const CORE_H = 8.2 * u;
  const INTER_H = 0.75 * u;
  const Y_INTER = Y_CORE0 + CORE_H;
  const Y_SEC0 = Y_INTER + INTER_H;
  const SEC_H = 5.25 * u;
  const Y_FAIR0 = Y_SEC0 + SEC_H;
  const FAIR_H = 6.15 * u;
  const Y_TOWER0 = Y_FAIR0 + FAIR_H;
  const SR = 0.92 * u;
  const SHENZHOU_Y = Y_FAIR0 + 1.12 * SR;

  const pad = latLonToVector3(padLatitude, padLongitude, 1);
  const padNormal = pad.clone().normalize();
  const insertion =
    insertionPoint?.clone?.() ||
    latLonToVector3(padLatitude + 8, padLongitude + 6, orbitRadius);
  const insertDir = insertion.clone().normalize();
  const pitchDir = new THREE.Vector3().crossVectors(WORLD_UP, padNormal);
  if (pitchDir.lengthSq() < 1e-8) {
    pitchDir.set(1, 0, 0);
  }
  pitchDir.normalize();

  const profileSide = new THREE.Vector3().crossVectors(pitchDir, padNormal);
  if (profileSide.lengthSq() < 1e-8) {
    profileSide.set(0, 0, 1);
  }
  profileSide.normalize();

  const padDisc = new THREE.Mesh(
    new THREE.CircleGeometry(0.018, 40),
    new THREE.MeshBasicMaterial({
      color: 0x6a737c,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  padDisc.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), padNormal);
  padDisc.position.copy(padNormal).multiplyScalar(1.0015);
  padDisc.renderOrder = 6;
  group.add(padDisc);

  const flagTex = makeFlagTexture();
  const chinaTex = makeChinaTexture();
  const panelTex = makePanelTexture();
  const panelMat = new THREE.MeshBasicMaterial({
    map: panelTex,
    side: THREE.DoubleSide,
  });
  const panelBack = mat(0x1a2744);

  function addNozzle(parent, x, z, scale = 1) {
    const bell = cyl(0.22 * u * scale, 0.42 * u * scale, 1.05 * u * scale, NOZZLE, 14);
    bell.position.set(x, 0.52 * u * scale, z);
    parent.add(bell);
  }

  function makeBooster() {
    const booster = new THREE.Group();
    const body = cyl(BOOST_R * 0.96, BOOST_R, 7.1 * u, WHITE, 18);
    body.position.y = Y_CORE0 + 3.15 * u;
    const stripe = cyl(BOOST_R * 1.03, BOOST_R * 1.03, 0.42 * u, RED, 18);
    stripe.position.y = Y_CORE0 + 5.1 * u;
    const nose = new THREE.Mesh(
      new THREE.ConeGeometry(BOOST_R * 0.96, 1.35 * u, 16),
      mat(OFFWHITE)
    );
    nose.position.y = Y_CORE0 + 7.35 * u;
    const roll = cyl(BOOST_R * 1.01, BOOST_R * 1.01, 0.28 * u, DARK, 16);
    roll.position.y = Y_CORE0 + 0.55 * u;
    addNozzle(booster, 0, 0, 0.85);
    booster.add(body, stripe, nose, roll);
    return booster;
  }

  const core = new THREE.Group();
  core.name = "first-stage";
  const coreBody = cyl(CORE_R * 0.98, CORE_R, CORE_H, WHITE, 28);
  coreBody.position.y = Y_CORE0 + CORE_H * 0.5;
  const coreBand = cyl(CORE_R * 1.04, CORE_R * 1.04, 0.5 * u, RED, 28);
  coreBand.position.y = Y_CORE0 + CORE_H * 0.72;
  const interstage = cyl(CORE_R * 0.92, CORE_R * 0.98, INTER_H, DARK, 20);
  interstage.position.y = Y_INTER + INTER_H * 0.5;
  const coreNozzles = [
    [0.48 * u, 0.48 * u],
    [-0.48 * u, 0.48 * u],
    [0.48 * u, -0.48 * u],
    [-0.48 * u, -0.48 * u],
  ];
  coreNozzles.forEach(([x, z]) => addNozzle(core, x, z, 0.95));
  const china = makeDecal(chinaTex, 1.7 * u, 0.48 * u);
  china.position.set(0, Y_CORE0 + CORE_H * 0.42, CORE_R + 0.01 * u);
  const flag = makeDecal(flagTex, 0.7 * u, 0.46 * u);
  flag.position.set(0, Y_CORE0 + CORE_H * 0.58, CORE_R + 0.01 * u);
  core.add(coreBody, coreBand, interstage, china, flag);

  const boosters = [0, 1, 2, 3].map((index) => {
    const booster = makeBooster();
    const angle = (index * Math.PI) / 2;
    booster.position.set(
      Math.cos(angle) * (CORE_R + BOOST_R + 0.08 * u),
      0,
      Math.sin(angle) * (CORE_R + BOOST_R + 0.08 * u)
    );
    return booster;
  });

  const second = new THREE.Group();
  second.name = "second-stage";
  const secondBody = cyl(CORE_R * 0.94, CORE_R * 0.98, SEC_H, OFFWHITE, 26);
  secondBody.position.y = Y_SEC0 + SEC_H * 0.5;
  const secondBand = cyl(CORE_R * 1.01, CORE_R * 1.01, 0.28 * u, RED, 26);
  secondBand.position.y = Y_SEC0 + SEC_H * 0.78;
  const secondNozzle = cyl(0.28 * u, 0.46 * u, 0.9 * u, NOZZLE, 16);
  secondNozzle.position.y = Y_SEC0 - 0.15 * u;
  second.add(secondBody, secondBand, secondNozzle);

  const fairingPts = [
    new THREE.Vector2(CORE_R * 1.08, 0),
    new THREE.Vector2(CORE_R * 1.1, FAIR_H * 0.42),
    new THREE.Vector2(CORE_R * 0.92, FAIR_H * 0.68),
    new THREE.Vector2(CORE_R * 0.42, FAIR_H * 0.9),
    new THREE.Vector2(CORE_R * 0.08, FAIR_H),
  ];
  const fairingMat = new THREE.MeshBasicMaterial({
    color: WHITE,
    side: THREE.DoubleSide,
  });
  const fairingL = new THREE.Mesh(
    new THREE.LatheGeometry(fairingPts, 18, 0, Math.PI),
    fairingMat
  );
  const fairingR = new THREE.Mesh(
    new THREE.LatheGeometry(fairingPts, 18, Math.PI, Math.PI),
    fairingMat.clone()
  );
  fairingL.position.y = Y_FAIR0;
  fairingR.position.y = Y_FAIR0;
  const fairingCap = new THREE.Mesh(
    new THREE.SphereGeometry(CORE_R * 0.12, 10, 8),
    mat(WHITE)
  );
  fairingCap.position.y = Y_TOWER0;
  fairingCap.visible = false;

  const tower = new THREE.Group();
  tower.name = "escape-tower";
  const towerMast = cyl(0.16 * u, 0.28 * u, 3.1 * u, DARK, 10);
  towerMast.position.y = Y_TOWER0 + 1.55 * u;
  const towerTip = cyl(0.05 * u, 0.14 * u, 0.7 * u, METAL, 8);
  towerTip.position.y = Y_TOWER0 + 3.4 * u;
  const towerMotors = cyl(0.22 * u, 0.32 * u, 0.45 * u, RED, 10);
  towerMotors.position.y = Y_TOWER0 + 0.55 * u;
  tower.add(towerMast, towerTip, towerMotors);
  for (let index = 0; index < 4; index += 1) {
    const fin = new THREE.Mesh(
      new THREE.BoxGeometry(0.06 * u, 0.85 * u, 0.55 * u),
      mat(DARK)
    );
    const angle = (index * Math.PI) / 2;
    fin.position.set(
      Math.cos(angle) * 0.42 * u,
      Y_TOWER0 + 0.15 * u,
      Math.sin(angle) * 0.42 * u
    );
    tower.add(fin);
  }

  function makeWing() {
    const wing = new THREE.Group();
    const segW = 1.05 * SR;
    const segH = 1.55 * SR;
    for (let i = 0; i < 4; i += 1) {
      const face = new THREE.Mesh(
        new THREE.BoxGeometry(segW, 0.045 * SR, segH),
        panelMat
      );
      const back = new THREE.Mesh(
        new THREE.BoxGeometry(segW * 0.98, 0.02 * SR, segH * 0.98),
        panelBack
      );
      back.position.y = -0.03 * SR;
      const cell = new THREE.Group();
      cell.add(face, back);
      cell.position.x = -segW * (i + 0.5);
      const frame = new THREE.Mesh(
        new THREE.BoxGeometry(segW, 0.06 * SR, 0.06 * SR),
        mat(PANEL_FRAME)
      );
      frame.position.set(-segW * (i + 0.5), 0, segH * 0.5);
      wing.add(cell, frame);
    }
    return wing;
  }

  const shenzhouMini = new THREE.Group();
  shenzhouMini.name = "shenzhou-mini";

  const service = cyl(0.95 * SR, SR, 1.55 * SR, WHITE, 20);
  service.position.y = 0;
  const greenBand = cyl(SR * 1.04, SR * 1.04, 0.22 * SR, GREEN, 20);
  greenBand.position.y = 0.28 * SR;
  const radiator = cyl(SR * 1.02, SR * 1.02, 0.55 * SR, 0xd8d2c6, 20);
  radiator.position.y = -0.22 * SR;
  const serviceEngine = new THREE.Mesh(
    new THREE.ConeGeometry(0.42 * SR, 0.55 * SR, 12),
    mat(NOZZLE)
  );
  serviceEngine.position.y = -0.95 * SR;
  const dockRingBottom = cyl(0.35 * SR, 0.4 * SR, 0.12 * SR, METAL, 14);
  dockRingBottom.position.y = -0.82 * SR;

  const returnCap = new THREE.Mesh(
    new THREE.SphereGeometry(1.12 * SR, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.62),
    mat(RETURN)
  );
  returnCap.position.y = 1.15 * SR;
  const returnHat = new THREE.Mesh(
    new THREE.CylinderGeometry(0.55 * SR, 1.05 * SR, 0.35 * SR, 16),
    mat(0xb9b5ad)
  );
  returnHat.position.y = 0.72 * SR;
  const window1 = cyl(0.12 * SR, 0.12 * SR, 0.04 * SR, 0x1c242c, 10);
  window1.rotation.x = Math.PI / 2;
  window1.position.set(0, 1.25 * SR, 1.05 * SR);
  const window2 = window1.clone();
  window2.position.set(0.55 * SR, 1.12 * SR, 0.9 * SR);

  const orbital = cyl(0.92 * SR, 0.92 * SR, 1.55 * SR, ORBITAL, 20);
  orbital.position.y = 2.35 * SR;
  const orbFlag = makeDecal(flagTex, 0.42 * SR, 0.28 * SR);
  orbFlag.position.set(0, 2.45 * SR, 0.94 * SR);
  const dockCollar = cyl(0.42 * SR, 0.55 * SR, 0.22 * SR, METAL, 16);
  dockCollar.position.y = 3.22 * SR;
  const dockPetal = cyl(0.28 * SR, 0.38 * SR, 0.18 * SR, 0x9aa0a6, 16);
  dockPetal.position.y = 3.4 * SR;
  const probe = cyl(0.08 * SR, 0.05 * SR, 0.28 * SR, DARK, 8);
  probe.position.y = 3.58 * SR;

  const hingeL = new THREE.Group();
  const hingeR = new THREE.Group();
  hingeL.position.set(-SR * 1.02, 0.05 * SR, 0);
  hingeR.position.set(SR * 1.02, 0.05 * SR, 0);
  const panelL = makeWing();
  const panelR = makeWing();
  panelR.rotation.y = Math.PI;
  hingeL.add(panelL);
  hingeR.add(panelR);

  shenzhouMini.add(
    service,
    greenBand,
    radiator,
    serviceEngine,
    dockRingBottom,
    returnCap,
    returnHat,
    window1,
    window2,
    orbital,
    orbFlag,
    dockCollar,
    dockPetal,
    probe,
    hingeL,
    hingeR
  );
  shenzhouMini.position.set(0, SHENZHOU_Y, 0);
  shenzhouMini.traverse((child) => {
    if (child.isMesh) {
      child.renderOrder = 12;
    }
  });

  const flame1 = new THREE.Mesh(
    new THREE.ConeGeometry(0.7 * u, 2.1 * u, 12, 1, true),
    new THREE.MeshBasicMaterial({
      color: FLAME_OUTER,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  flame1.rotation.x = Math.PI;
  flame1.position.y = -0.4 * u;
  const flame1Core = new THREE.Mesh(
    new THREE.ConeGeometry(0.28 * u, 1.5 * u, 10, 1, true),
    new THREE.MeshBasicMaterial({
      color: FLAME_CORE,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  flame1Core.rotation.x = Math.PI;
  flame1Core.position.y = -0.15 * u;
  core.add(flame1, flame1Core);

  const flame2 = new THREE.Mesh(
    new THREE.ConeGeometry(0.38 * u, 1.2 * u, 10, 1, true),
    new THREE.MeshBasicMaterial({
      color: FLAME_OUTER,
      transparent: true,
      opacity: 0.8,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  flame2.rotation.x = Math.PI;
  flame2.position.y = Y_SEC0 - 0.7 * u;
  second.add(flame2);

  const vehicle = new THREE.Group();
  vehicle.name = "cz2f-vehicle";
  vehicle.add(core, second, fairingL, fairingR, fairingCap, tower, shenzhouMini, ...boosters);
  group.add(vehicle);

  const cameraLocal = {
    position: new THREE.Vector3(),
    target: new THREE.Vector3(),
    up: new THREE.Vector3(),
  };
  const axisDir = new THREE.Vector3();
  const vehiclePos = new THREE.Vector3();
  const radial = new THREE.Vector3();
  const downrange = new THREE.Vector3();
  const viewSide = new THREE.Vector3();
  const craftWorld = new THREE.Vector3();
  const insertPos = insertion.clone();
  const quat = new THREE.Quaternion();
  const invQuat = new THREE.Quaternion();
  let orbitBlend = 0;

  const rest = {
    core: core.position.clone(),
    second: second.position.clone(),
    fairingL: fairingL.position.clone(),
    fairingR: fairingR.position.clone(),
    fairingCap: fairingCap.position.clone(),
    tower: tower.position.clone(),
    shenzhou: shenzhouMini.position.clone(),
    boosters: boosters.map((booster) => booster.position.clone()),
  };

  const FOLD_ANGLE = 1.52;

  function setPanels(amount) {
    const open = THREE.MathUtils.clamp(amount, 0, 1);
    hingeL.rotation.z = THREE.MathUtils.lerp(FOLD_ANGLE, 0, open);
    hingeR.rotation.z = THREE.MathUtils.lerp(-FOLD_ANGLE, 0, open);
  }

  function resetPose() {
    core.position.copy(rest.core);
    core.rotation.set(0, 0, 0);
    second.position.copy(rest.second);
    second.rotation.set(0, 0, 0);
    fairingL.position.copy(rest.fairingL);
    fairingL.rotation.set(0, 0, 0);
    fairingR.position.copy(rest.fairingR);
    fairingR.rotation.set(0, 0, 0);
    fairingCap.position.copy(rest.fairingCap);
    fairingCap.rotation.set(0, 0, 0);
    tower.position.copy(rest.tower);
    tower.rotation.set(0, 0, 0);
    shenzhouMini.position.copy(rest.shenzhou);
    shenzhouMini.rotation.set(0, 0, 0);
    boosters.forEach((booster, index) => {
      booster.position.copy(rest.boosters[index]);
      booster.rotation.set(0, 0, 0);
      booster.visible = true;
    });
    core.visible = true;
    second.visible = true;
    fairingL.visible = true;
    fairingR.visible = true;
    fairingCap.visible = false;
    tower.visible = true;
    shenzhouMini.visible = true;
    flame1.visible = true;
    flame1Core.visible = true;
    flame2.visible = false;
    setPanels(0);
  }

  function update(progress) {
    const t = THREE.MathUtils.clamp(progress, 0, 1);
    resetPose();

    const climb = THREE.MathUtils.smoothstep(t, 0.018, 1);
    const altitude = THREE.MathUtils.lerp(1.0034, orbitRadius, climb ** 1.08);
    const pathT = THREE.MathUtils.smootherstep(t, 0.08, 0.98);
    slerpDir(radial, padNormal, insertDir, pathT);
    downrange.copy(pitchDir).addScaledVector(radial, -pitchDir.dot(radial));
    if (downrange.lengthSq() < 1e-8) {
      downrange.copy(pitchDir);
    }
    downrange.normalize();
    const pitchStart = 0.12;
    const pitchEnd = 0.7;
    const pitchT = THREE.MathUtils.clamp((t - pitchStart) / (pitchEnd - pitchStart), 0, 1);
    const gamma = pitchT * Math.PI * 0.48;
    axisDir
      .copy(radial)
      .multiplyScalar(Math.cos(gamma))
      .addScaledVector(downrange, Math.sin(gamma))
      .normalize();
    vehiclePos
      .copy(radial)
      .addScaledVector(downrange, Math.sin(gamma) * 0.03)
      .normalize()
      .multiplyScalar(altitude);
    _xAxis.copy(radial).addScaledVector(axisDir, -radial.dot(axisDir));
    if (_xAxis.lengthSq() < 1e-8) {
      _xAxis.copy(profileSide);
    }
    _xAxis.normalize();
    _zAxis.crossVectors(_xAxis, axisDir).normalize();
    _basis.makeBasis(_xAxis, axisDir, _zAxis);
    quat.setFromRotationMatrix(_basis);
    vehicle.position.copy(vehiclePos);
    vehicle.quaternion.copy(quat);

    const towerSep = THREE.MathUtils.smoothstep(t, 0.14, 0.2);
    const boosterSep = sepAmount(eventLocal(t, "boosters"));
    const stageSep = sepAmount(eventLocal(t, "stage"));
    const fairingSep = sepAmount(eventLocal(t, "fairing"));
    const cutoff = eventLocal(t, "cutoff");
    const craftSep = sepAmount(eventLocal(t, "sep"));
    const arrays = THREE.MathUtils.smoothstep(eventLocal(t, "arrays"), 0.02, 0.82);

    craftWorld.copy(vehiclePos).addScaledVector(axisDir, SHENZHOU_Y + craftSep * 2.4 * u);
    const merge = THREE.MathUtils.smootherstep(t, 0.73, 1);
    craftWorld.lerp(insertPos, merge);
    shenzhouMini.position
      .copy(craftWorld)
      .sub(vehiclePos)
      .applyQuaternion(invQuat.copy(quat).invert());

    tower.position.copy(rest.tower).add(new THREE.Vector3(0, towerSep * 2.4 * u, 0));
    tower.visible = eventLocal(t, "boosters") < 0.15;

    boosters.forEach((booster, index) => {
      const angle = (index * Math.PI) / 2;
      booster.position.copy(rest.boosters[index]).add(
        new THREE.Vector3(
          Math.cos(angle) * boosterSep * 1.8 * u,
          -boosterSep * 0.55 * u,
          Math.sin(angle) * boosterSep * 1.8 * u
        )
      );
      booster.rotation.z = Math.cos(angle) * boosterSep * 0.45;
      booster.visible = eventLocal(t, "stage") < 0.25;
    });

    core.position.copy(rest.core).add(new THREE.Vector3(0, -stageSep * 3.1 * u, 0.25 * u * stageSep));
    core.rotation.z = -stageSep * 0.55;
    core.rotation.x = stageSep * 0.18;
    flame1.visible = stageSep < 0.42;
    flame1Core.visible = flame1.visible;
    flame2.visible = stageSep > 0.18 && cutoff < 0.35;
    const flicker = 0.88 + Math.sin(t * 70) * 0.12;
    flame1.scale.set(flicker, 1 + (1 - flicker) * 0.4, flicker);
    flame2.scale.set(1, 0.85 + flicker * 0.3, 1);
    if (cutoff > 0.35) {
      flame2.visible = false;
    }

    fairingL.position.copy(rest.fairingL).add(new THREE.Vector3(-fairingSep * 2.2 * u, fairingSep * 0.4 * u, 0));
    fairingL.rotation.z = fairingSep * 1.25;
    fairingR.position.copy(rest.fairingR).add(new THREE.Vector3(fairingSep * 2.2 * u, fairingSep * 0.4 * u, 0));
    fairingR.rotation.z = -fairingSep * 1.25;
    const hideFairing = fairingSep > 0.72 || eventLocal(t, "cutoff") > 0.02;
    fairingL.visible = !hideFairing;
    fairingR.visible = !hideFairing;

    second.position.copy(rest.second).add(new THREE.Vector3(0.16 * u * craftSep, -craftSep * 2.1 * u, 0));
    second.rotation.z = craftSep * 0.4;
    if (eventLocal(t, "arrays") > 0.2) {
      core.visible = false;
      second.visible = false;
    }

    setPanels(arrays);
    shenzhouMini.visible = t < 0.97;

    padDisc.visible = t < 0.55;
    const hideStack = eventLocal(t, "arrays") > 0.55;
    if (hideStack) {
      core.visible = false;
      second.visible = false;
      tower.visible = false;
      boosters.forEach((booster) => {
        booster.visible = false;
      });
    }

    const follow = craftWorld.clone();
    viewSide.crossVectors(downrange, radial);
    if (viewSide.lengthSq() < 1e-8) {
      viewSide.copy(profileSide);
    }
    viewSide.normalize();
    const camDist = THREE.MathUtils.lerp(0.12, 0.2, THREE.MathUtils.clamp(t / 0.7, 0, 1));
    const closePos = follow.clone()
      .addScaledVector(viewSide, camDist)
      .addScaledVector(radial, 0.006);
    const chaseOffset = follow.clone();
    if (chaseOffset.lengthSq() < 1e-12) {
      chaseOffset.copy(padNormal);
    }
    chaseOffset.normalize();
    chaseOffset.y += INSERTION_Y_BIAS;
    chaseOffset.normalize();
    const chasePos = chaseOffset.multiplyScalar(INSERTION_CAMERA_DISTANCE);
    const chaseLook = follow.clone().multiplyScalar(INSERTION_LOOK_BLEND);
    orbitBlend = launchOrbitBlend(t);
    cameraLocal.position.copy(closePos).lerp(chasePos, orbitBlend);
    cameraLocal.target.copy(follow).lerp(chaseLook, orbitBlend);
    cameraLocal.up.copy(radial).lerp(WORLD_UP, orbitBlend).normalize();
  }

  resetPose();
  update(0);

  return {
    group,
    update,
    getFocusPoint() {
      return craftWorld.clone();
    },
    getCameraLocal() {
      return cameraLocal;
    },
    getOrbitBlend() {
      return orbitBlend;
    },
    setVisible(visible) {
      group.visible = Boolean(visible);
    },
  };
}
