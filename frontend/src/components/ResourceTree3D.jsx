import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ArrowRight, Eye, EyeOff, Pause, Play, RotateCcw } from 'lucide-react';

const TREE_APP_NODES = [
  {
    id: 'intake',
    shortLabel: 'inbound intake',
    title: '01 · Multi-Channel Intake',
    metric: 'WhatsApp · Web · Chatbot',
    workbenchTab: 'workflow',
    side: 'right',
    summary: 'Every WhatsApp message, field form, or quick chat entry lands in one deduplicated queue without spreadsheets.',
    position: [0.0, 0.2, 0.0],
  },
  {
    id: 'ai-triage',
    shortLabel: 'AI triage',
    title: '02 · Multilingual AI Extraction',
    metric: 'EN · HI · Hinglish · MR',
    workbenchTab: 'workflow',
    side: 'right',
    summary: 'Parses category, urgency (1–10), and people count from plain-text messages while never inventing unknown headcounts.',
    position: [-0.04, 0.72, 0.04],
  },
  {
    id: 'fallback',
    shortLabel: 'heuristic fallback',
    title: '03 · Deterministic Fallback',
    metric: '< 0.5 ms offline safe',
    workbenchTab: 'workflow',
    side: 'left',
    summary: 'A 6 s timeout and 60 s circuit breaker automatically switch to deterministic keyword rules if AI quota drops.',
    position: [-0.66, 1.22, 0.22],
  },
  {
    id: 'priority',
    shortLabel: 'priority score',
    title: '04 · Severity + Scale Scoring',
    metric: 'Score 1–100 normalized',
    workbenchTab: 'workflow',
    side: 'right',
    summary: 'Combines urgency weight with log10(people affected) so large acute needs surface immediately to coordinators.',
    position: [1.38, 1.72, 0.16],
  },
  {
    id: 'match',
    shortLabel: 'volunteer match',
    title: '05 · Weighted Volunteer Ranking',
    metric: '50% skill · 35% dist · 15% rel',
    workbenchTab: 'whatsapp',
    side: 'left',
    summary: 'Ranks free volunteers within 50 km by category skills, road proximity, and verified completion reliability.',
    position: [-1.18, 2.2, 0.18],
  },
  {
    id: 'offer',
    shortLabel: 'sequential offer',
    title: '06 · Atomic Task Offer Loop',
    metric: '15 min handover window',
    workbenchTab: 'whatsapp',
    side: 'right',
    summary: 'Concurrency guards prevent double-booking and automatically escalate unanswered offers to the next candidate.',
    position: [0.95, 2.7, 0.32],
  },
  {
    id: 'whatsapp',
    shortLabel: 'WhatsApp reply loop',
    title: '07 · Two-Way Field Replies',
    metric: 'YES / NO / DONE + photo',
    workbenchTab: 'whatsapp',
    side: 'left',
    summary: 'Field volunteers accept, decline, or close tasks directly over WhatsApp in English, Hindi, Hinglish, or Marathi.',
    position: [-0.88, 3.24, 0.28],
  },
  {
    id: 'proof',
    shortLabel: 'photo proof',
    title: '08 · Photo-Verified Closure',
    metric: 'JPEG / PNG / WebP · 5 MB',
    workbenchTab: 'proof',
    side: 'left',
    summary: 'Validates magic bytes, records completion notes and optional GPS, and increments reporter & volunteer reliability.',
    position: [-0.54, 3.82, 0.14],
  },
  {
    id: 'hotspots',
    shortLabel: '5 km hotspot map',
    title: '09 · Live Map & Risk Zones',
    metric: '0.05° spatial clustering',
    workbenchTab: 'map',
    side: 'right',
    summary: 'Visualizes open requests and computes emerging 5 km hotspot cells using open counts and average urgency.',
    position: [0.46, 4.32, 0.12],
  },
  {
    id: 'analytics',
    shortLabel: 'pilot CSV & medians',
    title: '10 · Anonymized Pilot Metrics',
    metric: 'Zero PII export',
    workbenchTab: 'proof',
    side: 'right',
    summary: 'Tracks exact medians from report to offer, acceptance, and closure with stripped-PII CSV downloads for NGO audits.',
    position: [0.06, 4.94, 0.04],
  },
];

// Volumetric foliage cloud definitions mirroring the asymmetrical organic silhouette
const FOLIAGE_CLUSTERS = [
  // Lower subtle sprouts flanking the curved stem
  { cx: -0.68, cy: 1.24, cz: 0.12, rx: 0.36, ry: 0.28, rz: 0.3, count: 140, tone: 'mid' },
  { cx: 0.36, cy: 1.04, cz: 0.1, rx: 0.26, ry: 0.22, rz: 0.24, count: 90, tone: 'deep' },
  // Sweeping left lower dusty-emerald bough
  { cx: -1.48, cy: 1.72, cz: -0.18, rx: 0.62, ry: 0.42, rz: 0.45, count: 290, tone: 'sage' },
  // Sweeping right cascading emerald bough
  { cx: 1.38, cy: 1.74, cz: 0.14, rx: 0.68, ry: 0.42, rz: 0.46, count: 340, tone: 'deep' },
  // Dense central body & overlapping lobes
  { cx: 0.0, cy: 2.15, cz: 0.05, rx: 0.98, ry: 0.72, rz: 0.76, count: 560, tone: 'bright' },
  { cx: -0.82, cy: 2.42, cz: 0.18, rx: 0.78, ry: 0.62, rz: 0.58, count: 440, tone: 'mid' },
  { cx: 0.84, cy: 2.48, cz: 0.22, rx: 0.72, ry: 0.58, rz: 0.56, count: 410, tone: 'bright' },
  { cx: 0.08, cy: 2.88, cz: -0.12, rx: 0.88, ry: 0.68, rz: 0.66, count: 490, tone: 'sunlit' },
  // Upper asymmetrical crown & spire
  { cx: -0.58, cy: 3.48, cz: 0.16, rx: 0.62, ry: 0.54, rz: 0.5, count: 330, tone: 'mid' },
  { cx: 0.48, cy: 3.42, cz: 0.14, rx: 0.54, ry: 0.48, rz: 0.44, count: 260, tone: 'bright' },
  { cx: -0.18, cy: 4.02, cz: 0.08, rx: 0.48, ry: 0.52, rz: 0.42, count: 250, tone: 'sunlit' },
  { cx: 0.22, cy: 4.38, cz: 0.06, rx: 0.36, ry: 0.44, rz: 0.34, count: 180, tone: 'sunlit' },
  { cx: 0.05, cy: 4.92, cz: 0.02, rx: 0.24, ry: 0.36, rz: 0.24, count: 140, tone: 'bright' },
];

// Reusable math temporaries outside animation loop
const _vec3 = new THREE.Vector3();
const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _euler = new THREE.Euler();
const _scale = new THREE.Vector3();
const _pos = new THREE.Vector3();
const _color = new THREE.Color();

function seeded(i) {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

function createBotanicalStippleTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 64, 64);

  // Slightly organic botanical droplet/disc so points resemble dense painted leaves rather than raw pixels
  ctx.beginPath();
  ctx.arc(32, 32, 26, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createLeafGeometry() {
  const shape = new THREE.Shape();
  shape.moveTo(0, -0.075);
  shape.quadraticCurveTo(0.055, -0.015, 0.044, 0.05);
  shape.quadraticCurveTo(0.02, 0.11, 0, 0.135);
  shape.quadraticCurveTo(-0.02, 0.11, -0.044, 0.05);
  shape.quadraticCurveTo(-0.055, -0.015, 0, -0.075);

  const geo = new THREE.ShapeGeometry(shape, 5);
  geo.center();
  return geo;
}

function createBarkTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#2f3e36';
  ctx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 90; i++) {
    const x = (i * 19) % 128;
    const y = (i * 37) % 128;
    const h = 14 + (i % 24);
    ctx.fillStyle = i % 2 === 0 ? 'rgba(20, 32, 26, 0.45)' : 'rgba(92, 122, 104, 0.28)';
    ctx.fillRect(x, y, 2, h);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 6);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createShadowDiscTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  grad.addColorStop(0, 'rgba(27, 36, 48, 0.24)');
  grad.addColorStop(0.55, 'rgba(27, 36, 48, 0.08)');
  grad.addColorStop(1, 'rgba(27, 36, 48, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export default function ResourceTree3D({ onSelectWorkbenchTab, isInView = true }) {
  const mountRef = useRef(null);
  const labelsRef = useRef([]);
  const [selectedId, setSelectedId] = useState('ai-triage');
  const [hoveredId, setHoveredId] = useState(null);
  const [paused, setPaused] = useState(false);
  const [userLocked, setUserLocked] = useState(false);
  const [showLabels, setShowLabels] = useState(true);

  const stateRef = useRef({
    selectedId: 'ai-triage',
    hoveredId: null,
    paused: false,
    userLocked: false,
    isInView: true,
    showLabels: true,
    resetCamera: null,
  });

  useEffect(() => {
    stateRef.current.selectedId = selectedId;
  }, [selectedId]);

  useEffect(() => {
    stateRef.current.hoveredId = hoveredId;
  }, [hoveredId]);

  useEffect(() => {
    stateRef.current.paused = paused;
  }, [paused]);

  useEffect(() => {
    stateRef.current.userLocked = userLocked;
  }, [userLocked]);

  useEffect(() => {
    stateRef.current.isInView = isInView;
  }, [isInView]);

  useEffect(() => {
    stateRef.current.showLabels = showLabels;
  }, [showLabels]);

  // Auto-cycle spotlighted tree nodes sequentially like a living walkthrough until user interacts
  useEffect(() => {
    if (paused || userLocked || !isInView) return undefined;
    const timer = window.setInterval(() => {
      setSelectedId((prev) => {
        const idx = TREE_APP_NODES.findIndex((n) => n.id === prev);
        return TREE_APP_NODES[(idx + 1) % TREE_APP_NODES.length].id;
      });
    }, 3400);
    return () => window.clearInterval(timer);
  }, [paused, userLocked, isInView]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return undefined;

    const width = Math.max(300, container.clientWidth);
    const height = Math.max(440, container.clientHeight);

    const isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) return true;
        const ext = probe.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
        const gpu = String(probe.getParameter(param) || '');
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
      alpha: true,
      preserveDrawingBuffer: true,
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.setClearColor(0x000000, 0);
    renderer.domElement.style.display = 'block';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envRT = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envRT.texture;
    roomEnv.dispose();
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(39, width / height, 0.1, 60);
    const defaultCamPos = new THREE.Vector3(0.14, 2.52, 9.75);
    const defaultTarget = new THREE.Vector3(0.04, 2.48, 0);
    camera.position.copy(defaultCamPos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.copy(defaultTarget);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.enablePan = false;
    controls.minDistance = 5.4;
    controls.maxDistance = 12.5;
    controls.minPolarAngle = Math.PI * 0.2;
    controls.maxPolarAngle = Math.PI * 0.56;
    controls.update();

    stateRef.current.resetCamera = () => {
      camera.position.copy(defaultCamPos);
      controls.target.copy(defaultTarget);
      controls.update();
    };

    // Studio PBR 3-point lighting rig (warm key + cool rim + hemisphere bounce)
    const hemiLight = new THREE.HemisphereLight(0xf8fafc, 0xdbe5de, 0.9);
    scene.add(hemiLight);
    const keyLight = new THREE.DirectionalLight(0xfff9f0, 1.45);
    keyLight.position.set(4.5, 9.5, 6.5);
    scene.add(keyLight);
    const rimLight = new THREE.DirectionalLight(0xdcece2, 0.55);
    rimLight.position.set(-5.0, 4.0, -5.0);
    scene.add(rimLight);

    const treeGroup = new THREE.Group();
    scene.add(treeGroup);

    const disposables = [envRT];

    // Grounded contact shadow disc beneath root anchor
    const shadowTex = createShadowDiscTexture();
    const shadowGeo = new THREE.PlaneGeometry(2.1, 2.1);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
    });
    const shadowDisc = new THREE.Mesh(shadowGeo, shadowMat);
    shadowDisc.rotation.x = -Math.PI / 2;
    shadowDisc.position.set(0, 0.02, 0);
    scene.add(shadowDisc);
    disposables.push(shadowTex, shadowGeo, shadowMat);

    // 1. Root Square Anchor [ • ] + architectural root collar
    const sqSize = 0.155;
    const rootBoxPts = [
      new THREE.Vector3(-sqSize, 0.2 - sqSize, 0),
      new THREE.Vector3(sqSize, 0.2 - sqSize, 0),
      new THREE.Vector3(sqSize, 0.2 + sqSize, 0),
      new THREE.Vector3(-sqSize, 0.2 + sqSize, 0),
    ];
    const rootSquareGeo = new THREE.BufferGeometry().setFromPoints(rootBoxPts);
    const rootSquareMat = new THREE.LineBasicMaterial({ color: 0x1b2430 });
    const rootSquare = new THREE.LineLoop(rootSquareGeo, rootSquareMat);
    treeGroup.add(rootSquare);
    disposables.push(rootSquareGeo, rootSquareMat);

    const collarGeo = new THREE.CylinderGeometry(0.052, 0.088, 0.18, 12);
    const barkTex = createBarkTexture();
    const stemMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: barkTex,
      roughness: 0.72,
      metalness: 0.06,
    });
    const collarMesh = new THREE.Mesh(collarGeo, stemMat);
    collarMesh.position.set(0, 0.11, 0);
    treeGroup.add(collarMesh);

    const rootDotGeo = new THREE.SphereGeometry(0.064, 16, 16);
    const rootDotMat = new THREE.MeshStandardMaterial({
      color: 0x2a5c45,
      roughness: 0.35,
      metalness: 0.08,
    });
    const rootDot = new THREE.Mesh(rootDotGeo, rootDotMat);
    rootDot.position.set(0, 0.2, 0);
    treeGroup.add(rootDot);
    disposables.push(collarGeo, barkTex, rootDotGeo, rootDotMat);

    // 2. Composite Organic S-Curved Stem & Structural Branch Limbs
    const mainStemCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.22, 0),
      new THREE.Vector3(-0.04, 0.72, 0.04),
      new THREE.Vector3(0.03, 1.45, 0.02),
      new THREE.Vector3(-0.07, 2.35, -0.02),
      new THREE.Vector3(0.05, 3.35, 0.04),
      new THREE.Vector3(-0.04, 4.25, 0.02),
      new THREE.Vector3(0.06, 5.18, 0.0),
    ]);
    const mainStemGeo = new THREE.TubeGeometry(mainStemCurve, 44, 0.028, 8, false);
    const mainStemMesh = new THREE.Mesh(mainStemGeo, stemMat);
    treeGroup.add(mainStemMesh);
    disposables.push(mainStemGeo, stemMat);

    const secondaryLimbs = [
      [new THREE.Vector3(0.01, 1.45, 0.02), new THREE.Vector3(-0.75, 1.72, -0.08), new THREE.Vector3(-1.35, 1.82, -0.14)],
      [new THREE.Vector3(-0.02, 1.62, 0.01), new THREE.Vector3(0.68, 1.78, 0.1), new THREE.Vector3(1.28, 1.86, 0.14)],
      [new THREE.Vector3(-0.05, 2.45, 0.0), new THREE.Vector3(-0.48, 2.95, 0.14), new THREE.Vector3(-0.84, 3.24, 0.22)],
      [new THREE.Vector3(0.02, 2.8, 0.02), new THREE.Vector3(0.42, 3.15, 0.12), new THREE.Vector3(0.75, 3.45, 0.16)],
    ];
    for (const pts of secondaryLimbs) {
      const limbCurve = new THREE.CatmullRomCurve3(pts);
      const limbGeo = new THREE.TubeGeometry(limbCurve, 18, 0.014, 6, false);
      const limbMesh = new THREE.Mesh(limbGeo, stemMat);
      treeGroup.add(limbMesh);
      disposables.push(limbGeo);
    }

    // Build 48 fine arching botanical tendrils sweeping into clusters + extending softly out past canopy
    const tendrilPositions = [];
    const tendrilCurves = [mainStemCurve];
    for (let i = 0; i < 48; i++) {
      const tStart = 0.14 + seeded(i * 3 + 1) * 0.78;
      const startPt = mainStemCurve.getPointAt(tStart);
      const cluster = FOLIAGE_CLUSTERS[i % FOLIAGE_CLUSTERS.length];
      const overshoot = 1.05 + seeded(i * 5 + 2) * 0.34;
      const dx = (cluster.cx - startPt.x) * overshoot + (seeded(i * 7 + 3) - 0.5) * 0.42;
      const dy = (cluster.cy - startPt.y) * overshoot + 0.15 + seeded(i * 9 + 4) * 0.35;
      const dz = (cluster.cz - startPt.z) * overshoot + (seeded(i * 11 + 5) - 0.5) * 0.38;

      const midPt = new THREE.Vector3(
        startPt.x + dx * 0.52,
        startPt.y + dy * 0.35 + 0.08,
        startPt.z + dz * 0.52
      );
      const endPt = new THREE.Vector3(startPt.x + dx, startPt.y + dy, startPt.z + dz);
      const curve = new THREE.QuadraticBezierCurve3(startPt.clone(), midPt, endPt);
      tendrilCurves.push(curve);

      const segs = 12;
      const pts = curve.getPoints(segs);
      for (let s = 0; s < pts.length - 1; s++) {
        tendrilPositions.push(pts[s].x, pts[s].y, pts[s].z, pts[s + 1].x, pts[s + 1].y, pts[s + 1].z);
      }
    }
    const tendrilGeo = new THREE.BufferGeometry();
    tendrilGeo.setAttribute('position', new THREE.Float32BufferAttribute(tendrilPositions, 3));
    const tendrilMat = new THREE.LineBasicMaterial({
      color: 0x7c8f83,
      transparent: true,
      opacity: 0.42,
    });
    const tendrilLines = new THREE.LineSegments(tendrilGeo, tendrilMat);
    treeGroup.add(tendrilLines);
    disposables.push(tendrilGeo, tendrilMat);

    // 3. Natural Botanical Forest & Sage Canopy Palette (harmonized with stippled meadow greens)
    const palettes = {
      deep: [0x173325, 0x1e4431, 0x26543d, 0x12291d],
      mid: [0x22523a, 0x2a6146, 0x347354, 0x1e4733],
      bright: [0x337353, 0x3f8763, 0x4e9973, 0x62ab85],
      sunlit: [0x58a37b, 0x6fb890, 0x88cba4, 0xa2d9b8],
      sage: [0x2c5c44, 0x397055, 0x4a8568, 0x60997c],
    };

    const pointPositions = [];
    const pointColors = [];
    const pointBasePositions = [];

    let seedIdx = 1;
    for (const c of FOLIAGE_CLUSTERS) {
      const toneList = palettes[c.tone] || palettes.mid;
      for (let j = 0; j < c.count; j++) {
        seedIdx++;
        // Gaussian-like spherical distribution so inner clusters feel dense and edges feel feathery
        const u = seeded(seedIdx * 3 + 1);
        const v = seeded(seedIdx * 3 + 2);
        const w = seeded(seedIdx * 3 + 3);
        const theta = u * Math.PI * 2;
        const phi = Math.acos(2 * v - 1);
        const rad = Math.pow(w, 0.48);

        const px = c.cx + rad * Math.sin(phi) * Math.cos(theta) * c.rx;
        const py = THREE.MathUtils.clamp(c.cy + rad * Math.cos(phi) * c.ry, 0.72, 5.45);
        const pz = c.cz + rad * Math.sin(phi) * Math.sin(theta) * c.rz;

        pointPositions.push(px, py, pz);
        pointBasePositions.push(px, py, pz);

        const hex = toneList[Math.floor(seeded(seedIdx * 7 + 5) * toneList.length)];
        _color.setHex(hex);
        pointColors.push(_color.r, _color.g, _color.b);
      }
    }

    const totalPoints = pointPositions.length / 3;
    const foliageGeo = new THREE.BufferGeometry();
    foliageGeo.setAttribute('position', new THREE.Float32BufferAttribute(pointPositions, 3));
    foliageGeo.setAttribute('color', new THREE.Float32BufferAttribute(pointColors, 3));
    const stippleTex = createBotanicalStippleTexture();
    const foliageMat = new THREE.PointsMaterial({
      size: 0.135,
      map: stippleTex,
      vertexColors: true,
      alphaTest: 0.35,
      transparent: true,
      opacity: 0.94,
      sizeAttenuation: true,
    });
    const foliagePoints = new THREE.Points(foliageGeo, foliageMat);
    treeGroup.add(foliagePoints);
    disposables.push(foliageGeo, foliageMat, stippleTex);

    // 4. Layered 3D Botanical Green Leaves on outer tips (InstancedMesh)
    const LEAF_COUNT = 220;
    const leafGeo = createLeafGeometry();
    const leafMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.48,
      metalness: 0.04,
      side: THREE.DoubleSide,
    });
    const leafInstanced = new THREE.InstancedMesh(leafGeo, leafMat, LEAF_COUNT);
    leafInstanced.frustumCulled = false;

    const leafColors = [0x1f4733, 0x2a6146, 0x387a59, 0x4e9973, 0x6fb890];
    const leafSeeds = [];
    for (let i = 0; i < LEAF_COUNT; i++) {
      const c = FOLIAGE_CLUSTERS[i % FOLIAGE_CLUSTERS.length];
      const ang = seeded(i * 13 + 1) * Math.PI * 2;
      const dist = 0.55 + seeded(i * 13 + 2) * 0.55;
      const x = c.cx + Math.cos(ang) * c.rx * dist;
      const y = THREE.MathUtils.clamp(c.cy + (seeded(i * 13 + 3) - 0.4) * c.ry * 1.4, 0.85, 5.4);
      const z = c.cz + Math.sin(ang) * c.rz * dist;
      const rx = (seeded(i * 17 + 1) - 0.5) * 1.4;
      const ry = seeded(i * 17 + 2) * Math.PI * 2;
      const rz = (seeded(i * 17 + 3) - 0.5) * 1.2;
      const sc = 0.7 + seeded(i * 19 + 4) * 0.7;

      leafSeeds.push({ x, y, z, rx, ry, rz, sc, phase: seeded(i * 23) * Math.PI * 2 });
      _pos.set(x, y, z);
      _euler.set(rx, ry, rz);
      _quat.setFromEuler(_euler);
      _scale.setScalar(sc);
      _mat4.compose(_pos, _quat, _scale);
      leafInstanced.setMatrixAt(i, _mat4);
      _color.setHex(leafColors[Math.floor(seeded(i * 29) * leafColors.length)]);
      leafInstanced.setColorAt(i, _color);
    }
    leafInstanced.instanceMatrix.needsUpdate = true;
    if (leafInstanced.instanceColor) leafInstanced.instanceColor.needsUpdate = true;
    leafInstanced.computeBoundingSphere();
    treeGroup.add(leafInstanced);
    disposables.push(leafGeo, leafMat);

    // 5. Climbing Signal Pulses along tendrils (muted pine & mineral slate)
    const PULSE_COUNT = 24;
    const pulseGeo = new THREE.SphereGeometry(0.026, 10, 10);
    const pulseMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const pulseInstanced = new THREE.InstancedMesh(pulseGeo, pulseMat, PULSE_COUNT);
    pulseInstanced.frustumCulled = false;
    const pulseSeeds = [];
    for (let i = 0; i < PULSE_COUNT; i++) {
      pulseSeeds.push({
        curveIdx: i % tendrilCurves.length,
        speed: 0.14 + seeded(i * 31) * 0.14,
        offset: seeded(i * 37),
      });
      _color.setHex(i % 3 === 0 ? 0x5aa37a : 0x2a6146);
      pulseInstanced.setColorAt(i, _color);
    }
    if (pulseInstanced.instanceColor) pulseInstanced.instanceColor.needsUpdate = true;
    treeGroup.add(pulseInstanced);
    disposables.push(pulseGeo, pulseMat);

    // 6. Interactive Square Frame Node Targets (matching Image 2 framed nodes, raycast layer 1)
    const nodeFrames = [];
    const nodeDots = [];
    const framePts = [
      new THREE.Vector3(-0.075, -0.075, 0),
      new THREE.Vector3(0.075, -0.075, 0),
      new THREE.Vector3(0.075, 0.075, 0),
      new THREE.Vector3(-0.075, 0.075, 0),
    ];
    const frameGeo = new THREE.BufferGeometry().setFromPoints(framePts);
    const dotGeo = new THREE.SphereGeometry(0.042, 10, 10);
    const hitGeo = new THREE.SphereGeometry(0.24, 8, 8);
    const hitMat = new THREE.MeshBasicMaterial({ visible: false });
    disposables.push(frameGeo, dotGeo, hitGeo, hitMat);

    for (const node of TREE_APP_NODES) {
      const fMat = new THREE.LineBasicMaterial({ color: 0x1b2430 });
      const dMat = new THREE.MeshBasicMaterial({ color: 0x2a6146 });

      const frame = new THREE.LineLoop(frameGeo, fMat);
      frame.position.set(...node.position);

      const dot = new THREE.Mesh(dotGeo, dMat);
      dot.position.set(...node.position);

      const hitbox = new THREE.Mesh(hitGeo, hitMat);
      hitbox.position.set(...node.position);
      hitbox.layers.set(1);
      hitbox.userData.nodeId = node.id;

      treeGroup.add(frame, dot, hitbox);
      nodeFrames.push(frame);
      nodeDots.push(dot);
      disposables.push(fMat, dMat);
    }

    // Raycaster & interaction
    const raycaster = new THREE.Raycaster();
    raycaster.layers.set(1);
    const pointer = new THREE.Vector2();
    let lastMove = 0;

    const updatePointer = (ev) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
    };

    const onPointerMove = (ev) => {
      const now = performance.now();
      if (now - lastMove < 40) return;
      lastMove = now;
      updatePointer(ev);
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(treeGroup.children, false);
      const hitId = hits.length > 0 ? hits[0].object.userData.nodeId : null;
      if (hitId !== stateRef.current.hoveredId) {
        setHoveredId(hitId);
      }
      renderer.domElement.style.cursor = hitId ? 'pointer' : 'grab';
    };

    const onClick = (ev) => {
      updatePointer(ev);
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(treeGroup.children, false);
      if (hits.length > 0 && hits[0].object.userData.nodeId) {
        setUserLocked(true);
        setSelectedId(hits[0].object.userData.nodeId);
      }
    };

    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('click', onClick);

    const resizeObserver = new ResizeObserver(() => {
      const w = Math.max(300, container.clientWidth);
      const h = Math.max(440, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    let lastFrameMs = performance.now();
    let animTime = 0;
    let bloomProgress = 1;
    let frameId = 0;
    let disposed = false;

    function afterDraw(cb) {
      try {
        const gl = renderer.getContext();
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
            frameId = window.setTimeout(cb, 85);
          }
        };
        frameId = window.setTimeout(poll, 5);
      } catch {
        frameId = window.setTimeout(cb, 85);
      }
    }

    function updateProjectedLabels(curW, curH) {
      if (!stateRef.current.showLabels) return;
      for (let i = 0; i < TREE_APP_NODES.length; i++) {
        const el = labelsRef.current[i];
        if (!el) continue;
        const node = TREE_APP_NODES[i];
        _vec3.set(...node.position);
        _vec3.applyMatrix4(treeGroup.matrixWorld);
        _vec3.project(camera);

        if (_vec3.z > 1 || _vec3.z < -1) {
          el.style.opacity = '0';
          el.style.pointerEvents = 'none';
          continue;
        }
        const px = ((_vec3.x + 1) / 2) * curW;
        const py = ((-_vec3.y + 1) / 2) * curH;
        const clampedY = Math.max(36, Math.min(curH - 54, py));

        // Extend callout cleanly left or right of the node frame like Image 2 leader lines
        if (node.side === 'left') {
          const clampedX = Math.max(122, Math.min(curW - 32, px));
          el.style.transform = `translate3d(${clampedX.toFixed(1)}px, ${clampedY.toFixed(1)}px, 0) translate(-100%, -50%)`;
        } else {
          const clampedX = Math.max(32, Math.min(curW - 122, px));
          el.style.transform = `translate3d(${clampedX.toFixed(1)}px, ${clampedY.toFixed(1)}px, 0) translate(0%, -50%)`;
        }
        el.style.opacity = '1';
        el.style.pointerEvents = 'auto';
      }
    }

    function tick() {
      if (disposed) return;
      const nowMs = performance.now();
      const delta = Math.min(Math.max((nowMs - lastFrameMs) / 1000, 0), 0.1);
      lastFrameMs = nowMs;

      if (!stateRef.current.paused) {
        animTime += delta;
        bloomProgress = Math.min(1, bloomProgress + delta * 0.72);
        treeGroup.rotation.y = Math.sin(animTime * 0.22) * 0.14;

        // Gentle organic sway across foliage stipples (skip heavy vertex loop in paused mode)
        const posAttr = foliageGeo.getAttribute('position');
        for (let i = 0; i < totalPoints; i++) {
          const bx = pointBasePositions[i * 3];
          const by = pointBasePositions[i * 3 + 1];
          const bz = pointBasePositions[i * 3 + 2];
          // Root-to-crown bloom reveal
          const hNorm = Math.min(1, by / 5.4);
          const reveal = THREE.MathUtils.clamp((bloomProgress - hNorm * 0.45) / 0.55, 0.12, 1);
          const swayX = Math.sin(animTime * 1.15 + by * 0.9 + bx) * 0.018 * reveal;
          const swayZ = Math.cos(animTime * 0.95 + bz * 1.2 + by) * 0.015 * reveal;
          posAttr.setXYZ(i, bx * reveal + swayX, by * (0.2 + 0.8 * reveal), bz * reveal + swayZ);
        }
        posAttr.needsUpdate = true;

        // Sway outer 3D green leaf cards
        for (let i = 0; i < LEAF_COUNT; i++) {
          const s = leafSeeds[i];
          const sway = Math.sin(animTime * 1.45 + s.phase) * 0.09;
          _pos.set(s.x * bloomProgress + sway * 0.15, s.y * (0.25 + 0.75 * bloomProgress), s.z * bloomProgress);
          _euler.set(s.rx + sway, s.ry, s.rz + sway * 0.6);
          _quat.setFromEuler(_euler);
          _scale.setScalar(s.sc * bloomProgress);
          _mat4.compose(_pos, _quat, _scale);
          leafInstanced.setMatrixAt(i, _mat4);
        }
        leafInstanced.instanceMatrix.needsUpdate = true;

        // Climbing signal pulses
        for (let i = 0; i < PULSE_COUNT; i++) {
          const ps = pulseSeeds[i];
          const t = (animTime * ps.speed + ps.offset) % 1;
          tendrilCurves[ps.curveIdx].getPointAt(t, _pos);
          const sc = Math.sin(t * Math.PI) * 1.1 * bloomProgress;
          _quat.identity();
          _scale.setScalar(Math.max(0.12, sc));
          _mat4.compose(_pos, _quat, _scale);
          pulseInstanced.setMatrixAt(i, _mat4);
        }
        pulseInstanced.instanceMatrix.needsUpdate = true;
      }

      // Billboard square frames toward camera and highlight active/hovered node
      const activeId = stateRef.current.hoveredId || stateRef.current.selectedId;
      for (let i = 0; i < TREE_APP_NODES.length; i++) {
        const node = TREE_APP_NODES[i];
        const isCurrent = node.id === activeId;
        const frame = nodeFrames[i];
        const dot = nodeDots[i];
        frame.quaternion.copy(camera.quaternion);
        const targetScale = isCurrent ? 1.55 : 1.0;
        const nextScale = THREE.MathUtils.damp(frame.scale.x, targetScale, 8, delta || 0.016);
        frame.scale.setScalar(nextScale);
        dot.scale.setScalar(nextScale);
        frame.material.color.setHex(isCurrent ? 0x14171a : 0x4b5668);
        dot.material.color.setHex(isCurrent ? 0x217a4b : 0x3f8763);
      }

      controls.update();
      treeGroup.updateMatrixWorld(true);
      renderer.render(scene, camera);

      const cw = container.clientWidth || width;
      const ch = container.clientHeight || height;
      updateProjectedLabels(cw, ch);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('click', onClick);
      controls.dispose();
      for (const item of disposables) {
        item.dispose?.();
      }
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  const activeNode = TREE_APP_NODES.find((n) => n.id === (hoveredId || selectedId)) || TREE_APP_NODES[0];

  return (
    <div className="relative select-none">
      {/* Transparent WebGL sculpture framed cleanly inside Hero stage */}
      <div className="relative h-[420px] sm:h-[465px] overflow-hidden">
        <div
          ref={mountRef}
          className="absolute inset-0 w-full h-full"
          aria-label="Interactive 3D application canopy tree"
        />

        {/* Whisper-quiet icon controls in top-right corner only */}
        <div className="absolute top-2 right-2 flex items-center gap-1.5 z-20">
          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            className="w-7 h-7 rounded-md bg-white/70 hover:bg-white border border-[#d6dad4] flex items-center justify-center text-[#565e68] hover:text-[#14171a] transition-colors cursor-pointer"
            aria-label={paused ? 'Play tree animation' : 'Pause tree animation'}
            title={paused ? 'Play' : 'Pause'}
          >
            {paused ? <Play size={11} /> : <Pause size={11} />}
          </button>
          <button
            type="button"
            onClick={() => setShowLabels((s) => !s)}
            className="w-7 h-7 rounded-md bg-white/70 hover:bg-white border border-[#d6dad4] flex items-center justify-center text-[#565e68] hover:text-[#14171a] transition-colors cursor-pointer"
            aria-label={showLabels ? 'Hide branch labels' : 'Show branch labels'}
            title={showLabels ? 'Hide labels' : 'Show labels'}
          >
            {showLabels ? <EyeOff size={11} /> : <Eye size={11} />}
          </button>
          <button
            type="button"
            onClick={() => {
              setUserLocked(false);
              stateRef.current.resetCamera?.();
            }}
            className="w-7 h-7 rounded-md bg-white/70 hover:bg-white border border-[#d6dad4] flex items-center justify-center text-[#565e68] hover:text-[#14171a] transition-colors cursor-pointer"
            title="Reset camera angle and resume tour"
            aria-label="Reset 3D camera"
          >
            <RotateCcw size={11} />
          </button>
        </div>

        {/* Projected architectural leader-line callouts (editorial minimal monospace) */}
        {showLabels && (
          <div className="absolute inset-0 pointer-events-none z-10 overflow-hidden">
            {TREE_APP_NODES.map((node, idx) => {
              const active = (hoveredId || selectedId) === node.id;
              const isLeft = node.side === 'left';
              return (
                <button
                  key={node.id}
                  ref={(el) => {
                    labelsRef.current[idx] = el;
                  }}
                  type="button"
                  onClick={() => {
                    setUserLocked(true);
                    setSelectedId(node.id);
                  }}
                  onMouseEnter={() => setHoveredId(node.id)}
                  onMouseLeave={() => setHoveredId(null)}
                  style={{ opacity: 0 }}
                  className={`absolute top-0 left-0 flex items-center group whitespace-nowrap cursor-pointer ${
                    isLeft ? 'flex-row-reverse pr-1.5' : 'flex-row pl-1.5'
                  }`}
                >
                  <span
                    className={`hidden sm:block w-5 h-px transition-colors ${
                      active ? 'bg-[#14171a]' : 'bg-[#88909a]/65 group-hover:bg-[#14171a]'
                    }`}
                    aria-hidden="true"
                  />
                  <span
                    className={`px-2 py-0.5 rounded border text-[10px] font-mono tracking-tight transition-colors duration-150 ${
                      active
                        ? 'bg-white text-[#14171a] border-[#14171a] font-semibold shadow-xs'
                        : 'bg-[#f6f7f5]/90 text-[#4b535e] border-[#e0e2dd]/80 group-hover:bg-white group-hover:text-[#14171a]'
                    }`}
                  >
                    {node.shortLabel}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Single quiet architectural caption hairline below the root */}
      <div className="mt-1 pt-2.5 border-t border-[#e0e2dd] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-[#14171a] font-medium">
            <span className="font-mono text-[11px] text-[#2a5c45] whitespace-nowrap shrink-0">{activeNode.title}</span>
            <span className="text-[#9aa0a6] shrink-0" aria-hidden="true">·</span>
            <span className="text-[11px] font-mono text-[#6a727c] truncate">{activeNode.metric}</span>
          </div>
          <p className="text-[11.5px] text-[#565e68] truncate mt-0.5">{activeNode.summary}</p>
        </div>
        {onSelectWorkbenchTab && (
          <button
            type="button"
            onClick={() => onSelectWorkbenchTab(activeNode.workbenchTab)}
            className="inline-flex items-center gap-1.5 text-[11px] font-mono font-medium text-[#14171a] hover:text-[#2a5c45] whitespace-nowrap shrink-0 transition-colors cursor-pointer"
          >
            <span>Inspect step</span>
            <ArrowRight size={12} />
          </button>
        )}
      </div>
    </div>
  );
}
