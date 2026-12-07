import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ChevronDown, ChevronUp, Eye, Layers, RotateCcw } from 'lucide-react';
import { STATE_VISUALS, SYSTEM_META } from '../engine/physiologyEngine';
import type { BodySystemId, TwinModelOutput } from '../types/bodyverse';

export type TwinViewMode = 'status' | 'anatomical' | 'xray';

interface HumanDigitalTwin3DProps {
  model: TwinModelOutput;
  selectedSystem: BodySystemId | null;
  highlightedSystems?: BodySystemId[];
  activeConnectionLabel?: string | null;
  onSelectSystem: (system: BodySystemId | null) => void;
  heightClass?: string;
}

const ANATOMICAL_COLORS: Record<BodySystemId, number> = {
  cardiovascular: 0xc81e32,
  respiratory: 0x2563eb,
  muscular: 0xb45309,
  skeletal: 0xe2e8f0,
  digestive: 0x0f766e,
  nervous: 0xc28a14,
};

const SYSTEM_IDS: BodySystemId[] = [
  'muscular',
  'cardiovascular',
  'respiratory',
  'digestive',
  'skeletal',
  'nervous',
];

const _targetCamPos = new THREE.Vector3();
const _targetControlsLook = new THREE.Vector3();
const _tempColor = new THREE.Color();

function createMuscleTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 6) {
    ctx.fillStyle = y % 12 === 0 ? 'rgba(15, 23, 42, 0.14)' : 'rgba(255, 255, 255, 0.08)';
    ctx.fillRect(0, y, 256, 3);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 4);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createCalibrationFloorTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 512, 512);

  const cx = 256;
  const cy = 256;
  ctx.strokeStyle = 'rgba(15, 27, 54, 0.12)';
  ctx.lineWidth = 2;
  [90, 145, 205, 240].forEach((r) => {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  });

  for (let i = 0; i < 36; i++) {
    const angle = (i / 36) * Math.PI * 2;
    const inner = i % 3 === 0 ? 196 : 202;
    const outer = 212;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(angle) * inner, cy + Math.sin(angle) * inner);
    ctx.lineTo(cx + Math.cos(angle) * outer, cy + Math.sin(angle) * outer);
    ctx.strokeStyle = i % 3 === 0 ? 'rgba(37, 99, 235, 0.35)' : 'rgba(15, 27, 54, 0.14)';
    ctx.lineWidth = i % 3 === 0 ? 2 : 1;
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(128, 128, 8, 128, 128, 122);
  grad.addColorStop(0, 'rgba(11, 27, 54, 0.34)');
  grad.addColorStop(0.5, 'rgba(11, 27, 54, 0.14)');
  grad.addColorStop(1, 'rgba(11, 27, 54, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export const HumanDigitalTwin3D: React.FC<HumanDigitalTwin3DProps> = ({
  model,
  selectedSystem,
  highlightedSystems = [],
  activeConnectionLabel,
  onSelectSystem,
  heightClass = 'h-[620px]',
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [viewMode, setViewMode] = useState<TwinViewMode>('anatomical');
  const [explodeLevel, setExplodeLevel] = useState(0);
  const [hoveredSystem, setHoveredSystem] = useState<BodySystemId | null>(null);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [cameraPreset, setCameraPreset] = useState<'full' | 'head' | 'thorax' | 'core'>('full');
  const [contextLost, setContextLost] = useState(false);

  const modelRef = useRef(model);
  modelRef.current = model;

  const selectedSystemRef = useRef(selectedSystem);
  selectedSystemRef.current = selectedSystem;

  const highlightedRef = useRef(highlightedSystems);
  highlightedRef.current = highlightedSystems;

  const viewModeRef = useRef(viewMode);
  viewModeRef.current = viewMode;

  const explodeTargetRef = useRef(explodeLevel);
  explodeTargetRef.current = explodeLevel;

  const onSelectRef = useRef(onSelectSystem);
  onSelectRef.current = onSelectSystem;

  const cameraPresetRef = useRef<{ pos: [number, number, number]; target: [number, number, number] } | null>(null);
  const cameraAnimatingRef = useRef(false);

  const applyCameraPreset = (preset: 'full' | 'head' | 'thorax' | 'core') => {
    setCameraPreset(preset);
    if (preset === 'full') {
      cameraPresetRef.current = { pos: [0, 1.18, 2.75], target: [0, 0.94, 0] };
    } else if (preset === 'head') {
      cameraPresetRef.current = { pos: [0.35, 1.62, 1.35], target: [0, 1.56, 0] };
    } else if (preset === 'thorax') {
      cameraPresetRef.current = { pos: [0.42, 1.3, 1.48], target: [0, 1.24, 0] };
    } else {
      cameraPresetRef.current = { pos: [-0.38, 1.0, 1.52], target: [0, 0.95, 0] };
    }
    cameraAnimatingRef.current = true;
  };

  useEffect(() => {
    if (!selectedSystem) {
      cameraPresetRef.current = { pos: [0, 1.18, 2.75], target: [0, 0.94, 0] };
      cameraAnimatingRef.current = true;
      return;
    }
    const meta = SYSTEM_META[selectedSystem];
    const angleX = selectedSystem === 'digestive' ? -0.35 : 0.35;
    cameraPresetRef.current = {
      pos: [angleX, meta.cameraFocusY + 0.06, meta.cameraDistance],
      target: [0, meta.cameraFocusY, 0],
    };
    cameraAnimatingRef.current = true;
  }, [selectedSystem]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.key.toLowerCase() === 'h' &&
        !(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement)
      ) {
        setDockCollapsed((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      try {
        const probeCanvas = document.createElement('canvas');
        const gl = probeCanvas.getContext('webgl2');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    const width = container.clientWidth || 720;
    const height = container.clientHeight || 600;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xf1f5f9);
    scene.fog = new THREE.Fog(0xf1f5f9, 7, 16);

    const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 40);
    camera.position.set(0, 1.18, 2.75);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    container.innerHTML = '';
    container.appendChild(renderer.domElement);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const handleContextRestored = () => setContextLost(false);
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTex = pmremGenerator.fromScene(roomEnv, 0.04).texture;
    scene.environment = envTex;
    roomEnv.dispose();
    pmremGenerator.dispose();

    const hemiLight = new THREE.HemisphereLight(0xdcebff, 0x94a3b8, 0.95);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff7ed, 2.1);
    keyLight.position.set(2.4, 3.6, 2.8);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.left = -1.6;
      keyLight.shadow.camera.right = 1.6;
      keyLight.shadow.camera.top = 2.2;
      keyLight.shadow.camera.bottom = -0.2;
      keyLight.shadow.camera.near = 0.5;
      keyLight.shadow.camera.far = 9;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x93c5fd, 1.05);
    rimLight.position.set(-2.2, 2.2, -2.5);
    scene.add(rimLight);

    const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();
    const disposables: { dispose: () => void }[] = [envTex];

    const contactTex = createContactShadowTexture();
    const floorRingTex = createCalibrationFloorTexture(maxAnisotropy);
    const muscleTex = createMuscleTexture(maxAnisotropy);
    disposables.push(contactTex, floorRingTex, muscleTex);

    const contactGeo = new THREE.PlaneGeometry(1.4, 1.4);
    const contactMat = new THREE.MeshBasicMaterial({
      map: contactTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.75,
    });
    const contactPlane = new THREE.Mesh(contactGeo, contactMat);
    contactPlane.rotation.x = -Math.PI / 2;
    contactPlane.position.y = 0.004;
    scene.add(contactPlane);
    disposables.push(contactGeo, contactMat);

    const ringGeo = new THREE.PlaneGeometry(1.55, 1.55);
    const ringMat = new THREE.MeshBasicMaterial({
      map: floorRingTex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const ringPlane = new THREE.Mesh(ringGeo, ringMat);
    ringPlane.rotation.x = -Math.PI / 2;
    ringPlane.position.y = 0.01;
    scene.add(ringPlane);
    disposables.push(ringGeo, ringMat);

    const plinthGeo = new THREE.CylinderGeometry(0.62, 0.68, 0.03, 48);
    const plinthMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.35,
      metalness: 0.15,
    });
    const plinth = new THREE.Mesh(plinthGeo, plinthMat);
    plinth.position.y = -0.015;
    plinth.receiveShadow = !isSoftwareGl;
    scene.add(plinth);
    disposables.push(plinthGeo, plinthMat);

    const twinRoot = new THREE.Group();
    scene.add(twinRoot);

    const track = <T extends { dispose: () => void }>(item: T): T => {
      disposables.push(item);
      return item;
    };

    const bodyShellGroup = new THREE.Group();
    twinRoot.add(bodyShellGroup);

    const shellMat = track(
      new THREE.MeshPhysicalMaterial({
        color: 0xcbd5e1,
        roughness: 0.22,
        metalness: 0.04,
        transparent: true,
        opacity: 0.2,
        clearcoat: 0.85,
        clearcoatRoughness: 0.18,
        depthWrite: false,
        side: THREE.FrontSide,
      })
    );

    const torsoPts = [
      new THREE.Vector2(0.0, 0.82),
      new THREE.Vector2(0.165, 0.86),
      new THREE.Vector2(0.155, 0.96),
      new THREE.Vector2(0.138, 1.07),
      new THREE.Vector2(0.155, 1.22),
      new THREE.Vector2(0.185, 1.38),
      new THREE.Vector2(0.175, 1.46),
      new THREE.Vector2(0.065, 1.49),
      new THREE.Vector2(0.055, 1.56),
      new THREE.Vector2(0.0, 1.56),
    ];
    const torsoGeo = track(new THREE.LatheGeometry(torsoPts, 36));
    torsoGeo.scale(1.06, 1.0, 0.68);
    const torsoMesh = new THREE.Mesh(torsoGeo, shellMat);
    torsoMesh.renderOrder = 4;
    bodyShellGroup.add(torsoMesh);

    const addShellPart = (geo: THREE.BufferGeometry, pos: [number, number, number], rot?: [number, number, number]) => {
      track(geo);
      const m = new THREE.Mesh(geo, shellMat);
      m.position.set(...pos);
      if (rot) m.rotation.set(...rot);
      m.renderOrder = 4;
      bodyShellGroup.add(m);
      return m;
    };

    const headShellGeo = track(new THREE.SphereGeometry(0.105, 28, 24));
    headShellGeo.scale(0.88, 1.12, 0.95);
    addShellPart(headShellGeo, [0, 1.65, 0.01]);

    [-1, 1].forEach((side) => {
      addShellPart(new THREE.SphereGeometry(0.064, 18, 16), [side * 0.215, 1.41, 0]);
      addShellPart(new THREE.CapsuleGeometry(0.05, 0.22, 8, 16), [side * 0.24, 1.24, 0], [0, 0, side * -0.09]);
      addShellPart(new THREE.CapsuleGeometry(0.039, 0.21, 8, 16), [side * 0.265, 0.97, 0.02], [-0.1, 0, side * -0.04]);
      addShellPart(new THREE.SphereGeometry(0.038, 14, 12), [side * 0.275, 0.81, 0.035]);
      addShellPart(new THREE.CapsuleGeometry(0.078, 0.34, 8, 18), [side * 0.098, 0.63, 0], [0, 0, side * 0.03]);
      addShellPart(new THREE.CapsuleGeometry(0.054, 0.34, 8, 18), [side * 0.09, 0.24, -0.01], [0, 0, side * 0.01]);
      addShellPart(new THREE.BoxGeometry(0.085, 0.05, 0.19), [side * 0.09, 0.028, 0.045]);
    });

    // Modular anatomical system groups: designed so external GLTF/GLB organ meshes
    // (loaded via GLTFLoader) can mount directly into systemGroups[id] in future upgrades.
    const systemGroups: Record<BodySystemId, THREE.Group> = {
      cardiovascular: new THREE.Group(),
      respiratory: new THREE.Group(),
      muscular: new THREE.Group(),
      skeletal: new THREE.Group(),
      digestive: new THREE.Group(),
      nervous: new THREE.Group(),
    };
    const systemMaterials: Record<BodySystemId, THREE.MeshStandardMaterial[]> = {
      cardiovascular: [],
      respiratory: [],
      muscular: [],
      skeletal: [],
      digestive: [],
      nervous: [],
    };
    const systemExplodeDirs: Record<BodySystemId, THREE.Vector3> = {
      cardiovascular: new THREE.Vector3(0.14, 0.04, 0.24),
      respiratory: new THREE.Vector3(-0.14, 0.06, 0.16),
      muscular: new THREE.Vector3(0.24, 0, -0.05),
      skeletal: new THREE.Vector3(0, 0, -0.22),
      digestive: new THREE.Vector3(0, -0.04, 0.28),
      nervous: new THREE.Vector3(-0.22, 0.08, 0.06),
    };

    const raycastTargets: THREE.Object3D[] = [];

    const makeSystemMat = (
      id: BodySystemId,
      opts: { roughness: number; metalness: number; map?: THREE.Texture; opacity?: number }
    ) => {
      const mat = track(
        new THREE.MeshStandardMaterial({
          color: ANATOMICAL_COLORS[id],
          roughness: opts.roughness,
          metalness: opts.metalness,
          map: opts.map ?? null,
          transparent: true,
          opacity: opts.opacity ?? 0.94,
          emissive: new THREE.Color(ANATOMICAL_COLORS[id]),
          emissiveIntensity: 0.12,
        })
      );
      systemMaterials[id].push(mat);
      return mat;
    };

    const addPart = (
      sys: BodySystemId,
      geo: THREE.BufferGeometry,
      mat: THREE.Material,
      pos: [number, number, number],
      rot?: [number, number, number]
    ) => {
      track(geo);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(...pos);
      if (rot) mesh.rotation.set(...rot);
      mesh.castShadow = !isSoftwareGl;
      mesh.receiveShadow = !isSoftwareGl;
      mesh.userData.systemId = sys;
      mesh.layers.enable(1);
      raycastTargets.push(mesh);
      systemGroups[sys].add(mesh);
      return mesh;
    };

    const addTube = (
      sys: BodySystemId,
      points: [number, number, number][],
      radius: number,
      mat: THREE.Material,
      tubularSegs = 28
    ) => {
      const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
      const geo = new THREE.TubeGeometry(curve, tubularSegs, radius, 10, false);
      return addPart(sys, geo, mat, [0, 0, 0]);
    };

    SYSTEM_IDS.forEach((id) => twinRoot.add(systemGroups[id]));

    // 1. SKELETAL
    const boneMat = makeSystemMat('skeletal', { roughness: 0.62, metalness: 0.08 });
    const skullGeo = new THREE.SphereGeometry(0.082, 24, 20);
    skullGeo.scale(0.86, 1.02, 0.96);
    addPart('skeletal', skullGeo, boneMat, [0, 1.66, 0.005]);
    addPart('skeletal', new THREE.BoxGeometry(0.072, 0.048, 0.068), boneMat, [0, 1.585, 0.028]);
    for (let i = 0; i < 16; i++) {
      const y = 0.92 + i * 0.039;
      const z = Math.sin((i / 15) * Math.PI * 1.4) * 0.018 - 0.025;
      addPart('skeletal', new THREE.CylinderGeometry(0.022, 0.024, 0.028, 12), boneMat, [0, y, z]);
    }
    addPart('skeletal', new THREE.BoxGeometry(0.028, 0.18, 0.016), boneMat, [0, 1.29, 0.078]);
    for (let r = 0; r < 6; r++) {
      const y = 1.15 + r * 0.042;
      const widthScale = 0.85 + Math.sin((r / 5) * Math.PI) * 0.25;
      [-1, 1].forEach((side) => {
        addTube(
          'skeletal',
          [
            [0, y + 0.01, -0.028],
            [side * 0.11 * widthScale, y + 0.005, -0.01],
            [side * 0.135 * widthScale, y - 0.01, 0.045],
            [side * 0.02, y - 0.022, 0.075],
          ],
          0.0075,
          boneMat,
          20
        );
      });
    }
    [-1, 1].forEach((side) => {
      addTube(
        'skeletal',
        [
          [side * 0.02, 1.42, 0.065],
          [side * 0.11, 1.435, 0.045],
          [side * 0.185, 1.425, 0.0],
        ],
        0.009,
        boneMat,
        14
      );
      addPart('skeletal', new THREE.TorusGeometry(0.065, 0.018, 10, 20, Math.PI * 1.2), boneMat, [side * 0.065, 0.88, 0.0], [Math.PI / 2.4, side * 0.4, 0]);
      addPart('skeletal', new THREE.CylinderGeometry(0.014, 0.012, 0.28, 10), boneMat, [side * 0.23, 1.25, 0], [0, 0, side * -0.09]);
      addPart('skeletal', new THREE.CylinderGeometry(0.011, 0.009, 0.26, 10), boneMat, [side * 0.26, 0.98, 0.02], [-0.1, 0, side * -0.04]);
      addPart('skeletal', new THREE.CylinderGeometry(0.02, 0.017, 0.39, 12), boneMat, [side * 0.098, 0.63, 0], [0, 0, side * 0.03]);
      addPart('skeletal', new THREE.CylinderGeometry(0.016, 0.013, 0.38, 12), boneMat, [side * 0.09, 0.24, -0.01]);
    });

    // 2. CARDIOVASCULAR
    const cardioMat = makeSystemMat('cardiovascular', { roughness: 0.28, metalness: 0.12 });
    const heartGroup = new THREE.Group();
    heartGroup.position.set(0.028, 1.26, 0.032);
    systemGroups.cardiovascular.add(heartGroup);

    const heartMainGeo = track(new THREE.SphereGeometry(0.044, 24, 20));
    heartMainGeo.scale(0.88, 1.18, 0.85);
    const heartMesh = new THREE.Mesh(heartMainGeo, cardioMat);
    heartMesh.rotation.z = 0.32;
    heartMesh.userData.systemId = 'cardiovascular';
    heartMesh.layers.enable(1);
    raycastTargets.push(heartMesh);
    heartGroup.add(heartMesh);

    const atriumGeo = track(new THREE.SphereGeometry(0.028, 16, 14));
    const atriumMesh = new THREE.Mesh(atriumGeo, cardioMat);
    atriumMesh.position.set(-0.022, 0.026, 0.006);
    atriumMesh.userData.systemId = 'cardiovascular';
    atriumMesh.layers.enable(1);
    raycastTargets.push(atriumMesh);
    heartGroup.add(atriumMesh);

    addTube('cardiovascular', [[0.02, 1.29, 0.028], [0.005, 1.36, 0.012], [-0.01, 1.28, -0.01], [0, 0.94, 0]], 0.009, cardioMat, 32);
    [-1, 1].forEach((side) => {
      addTube('cardiovascular', [[side * 0.015, 1.36, 0.015], [side * 0.024, 1.52, 0.01], [side * 0.03, 1.65, 0.01]], 0.0055, cardioMat, 16);
      addTube(
        'cardiovascular',
        [
          [side * 0.02, 1.36, 0.01],
          [side * 0.14, 1.4, 0.005],
          [side * 0.225, 1.26, 0.005],
          [side * 0.258, 0.96, 0.025],
        ],
        0.0055,
        cardioMat,
        24
      );
      addTube(
        'cardiovascular',
        [
          [0, 0.94, 0],
          [side * 0.07, 0.84, 0.015],
          [side * 0.095, 0.54, 0.018],
          [side * 0.088, 0.18, 0.01],
        ],
        0.0065,
        cardioMat,
        24
      );
    });

    // 3. RESPIRATORY
    const respMat = makeSystemMat('respiratory', { roughness: 0.36, metalness: 0.06 });
    addTube('respiratory', [[0, 1.52, 0.018], [0, 1.37, 0.016]], 0.011, respMat, 12);
    const lungsGroup = new THREE.Group();
    systemGroups.respiratory.add(lungsGroup);
    [-1, 1].forEach((side) => {
      addTube('respiratory', [[0, 1.37, 0.016], [side * 0.055, 1.32, 0.012]], 0.0075, respMat, 10);
      const lungGeo = track(new THREE.SphereGeometry(0.068, 24, 20));
      lungGeo.scale(0.84, 1.55, 0.72);
      const lungMesh = new THREE.Mesh(lungGeo, respMat);
      lungMesh.position.set(side * 0.072, 1.27, 0.008);
      lungMesh.rotation.z = side * -0.14;
      lungMesh.userData.systemId = 'respiratory';
      lungMesh.layers.enable(1);
      raycastTargets.push(lungMesh);
      lungsGroup.add(lungMesh);
    });

    // 4. MUSCULAR
    const muscleMat = makeSystemMat('muscular', { roughness: 0.44, metalness: 0.05, map: muscleTex, opacity: 0.84 });
    [-1, 1].forEach((side) => {
      const pecGeo = new THREE.SphereGeometry(0.062, 18, 14);
      pecGeo.scale(1.15, 0.78, 0.45);
      addPart('muscular', pecGeo, muscleMat, [side * 0.07, 1.32, 0.072], [0, side * -0.2, 0]);
      const deltGeo = new THREE.SphereGeometry(0.052, 16, 14);
      deltGeo.scale(0.95, 1.15, 0.9);
      addPart('muscular', deltGeo, muscleMat, [side * 0.21, 1.39, 0.0], [0, 0, side * -0.25]);
      addPart('muscular', new THREE.CapsuleGeometry(0.032, 0.14, 8, 12), muscleMat, [side * 0.238, 1.24, 0.016], [0, 0, side * -0.09]);
      addPart('muscular', new THREE.CapsuleGeometry(0.054, 0.25, 8, 14), muscleMat, [side * 0.098, 0.64, 0.018], [0, 0, side * 0.03]);
      addPart('muscular', new THREE.CapsuleGeometry(0.038, 0.2, 8, 12), muscleMat, [side * 0.09, 0.28, -0.024]);
    });
    for (let row = 0; row < 3; row++) {
      [-1, 1].forEach((side) => {
        addPart('muscular', new THREE.BoxGeometry(0.042, 0.046, 0.025), muscleMat, [side * 0.028, 1.16 - row * 0.055, 0.078]);
      });
    }

    // 5. DIGESTIVE
    const digestMat = makeSystemMat('digestive', { roughness: 0.34, metalness: 0.05 });
    addTube('digestive', [[0, 1.48, -0.002], [0.008, 1.2, 0.004], [0.032, 1.12, 0.032]], 0.008, digestMat, 18);
    const stomachGeo = new THREE.SphereGeometry(0.044, 20, 16);
    stomachGeo.scale(1.1, 1.35, 0.78);
    addPart('digestive', stomachGeo, digestMat, [0.042, 1.075, 0.034], [0, 0, -0.45]);
    const liverGeo = new THREE.SphereGeometry(0.055, 20, 16);
    liverGeo.scale(1.35, 0.85, 0.85);
    addPart('digestive', liverGeo, digestMat, [-0.048, 1.1, 0.035], [0, 0, 0.28]);
    addTube(
      'digestive',
      [
        [-0.055, 0.99, 0.035],
        [0.05, 1.0, 0.042],
        [0.055, 0.94, 0.038],
        [-0.048, 0.93, 0.042],
        [-0.042, 0.88, 0.035],
        [0.035, 0.89, 0.036],
        [0.0, 0.85, 0.02],
      ],
      0.017,
      digestMat,
      44
    );

    // 6. NERVOUS
    const nerveMat = makeSystemMat('nervous', { roughness: 0.22, metalness: 0.14 });
    [-1, 1].forEach((side) => {
      const lobeGeo = new THREE.SphereGeometry(0.054, 22, 18);
      lobeGeo.scale(0.84, 1.0, 1.24);
      addPart('nervous', lobeGeo, nerveMat, [side * 0.026, 1.675, 0.005]);
    });
    const cerebGeo = new THREE.SphereGeometry(0.042, 16, 14);
    cerebGeo.scale(1.25, 0.68, 0.82);
    addPart('nervous', cerebGeo, nerveMat, [0, 1.612, -0.04]);
    addTube('nervous', [[0, 1.61, -0.02], [0, 1.46, -0.026], [0, 0.95, -0.022]], 0.008, nerveMat, 24);
    [-1, 1].forEach((side) => {
      addTube('nervous', [[0, 1.42, -0.022], [side * 0.14, 1.4, -0.01], [side * 0.24, 1.22, 0], [side * 0.265, 0.92, 0.02]], 0.004, nerveMat, 20);
      addTube('nervous', [[0, 0.95, -0.022], [side * 0.08, 0.85, -0.015], [side * 0.095, 0.52, -0.01], [side * 0.088, 0.18, -0.012]], 0.0045, nerveMat, 20);
    });

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 0.94, 0);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.minDistance = 0.85;
    controls.maxDistance = 4.6;
    controls.maxPolarAngle = Math.PI * 0.56;
    controls.minPolarAngle = Math.PI * 0.14;
    controls.enablePan = false;
    controls.update();

    controls.addEventListener('start', () => {
      cameraAnimatingRef.current = false;
    });

    const raycaster = new THREE.Raycaster();
    raycaster.layers.set(1);
    const pointerNdc = new THREE.Vector2();
    let pointerDownPos = { x: 0, y: 0 };
    let lastHoverCheck = 0;

    const getHitSystem = (clientX: number, clientY: number): BodySystemId | null => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(raycastTargets, false);
      if (hits.length > 0) {
        return (hits[0].object.userData.systemId as BodySystemId) ?? null;
      }
      return null;
    };

    const onPointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const onPointerUp = (e: PointerEvent) => {
      const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      if (dist > 6) return;
      const hitSys = getHitSystem(e.clientX, e.clientY);
      if (hitSys) {
        onSelectRef.current(selectedSystemRef.current === hitSys ? null : hitSys);
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      const now = performance.now();
      if (now - lastHoverCheck < 55) return;
      lastHoverCheck = now;
      const hitSys = getHitSystem(e.clientX, e.clientY);
      setHoveredSystem(hitSys);
      renderer.domElement.style.cursor = hitSys ? 'pointer' : 'grab';
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('pointermove', onPointerMove);

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(200, Math.floor(entry.contentRect.width));
        const h = Math.max(260, Math.floor(entry.contentRect.height));
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      }
    });
    resizeObserver.observe(container);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    let frameId = 0;
    let disposed = false;
    let currentExplode = 0;
    let lastTime = performance.now();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function tick() {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.08, (now - lastTime) / 1000);
      lastTime = now;
      const elapsed = now / 1000;

      const curModel = modelRef.current;
      const activeSys = selectedSystemRef.current;
      const multiHighlighted = highlightedRef.current;
      const mode = viewModeRef.current;

      const hrHz = curModel.estimatedPulseVisualBpm / 60;
      const beatPhase = (elapsed * hrHz) % 1;
      const systolic =
        Math.exp(-Math.pow((beatPhase - 0.16) / 0.07, 2)) * 0.12 +
        Math.exp(-Math.pow((beatPhase - 0.34) / 0.08, 2)) * 0.055;
      heartGroup.scale.setScalar(1 + systolic);

      const respHz = curModel.estimatedBreathVisualRpm / 60;
      const breathWave = (Math.sin(elapsed * respHz * Math.PI * 2) + 1) * 0.5;
      lungsGroup.scale.set(1 + breathWave * 0.045, 1 + breathWave * 0.025, 1 + breathWave * 0.06);

      currentExplode = THREE.MathUtils.damp(currentExplode, explodeTargetRef.current, 6, dt);
      SYSTEM_IDS.forEach((id) => {
        const g = systemGroups[id];
        const dir = systemExplodeDirs[id];
        g.position.set(dir.x * currentExplode, dir.y * currentExplode, dir.z * currentExplode);
      });

      const hasFocusFilter = activeSys !== null || multiHighlighted.length > 0;
      shellMat.opacity = mode === 'xray' ? 0.08 : hasFocusFilter ? 0.12 : 0.2;

      SYSTEM_IDS.forEach((id) => {
        const sysInfo = curModel.systems[id];
        const isFocus =
          activeSys === id || (activeSys === null && multiHighlighted.includes(id));
        const dimmed = hasFocusFilter && !isFocus;

        let targetHex = ANATOMICAL_COLORS[id];
        if (mode === 'status') {
          targetHex = Number(STATE_VISUALS[sysInfo.state].hex.replace('#', '0x'));
        } else if (mode === 'xray') {
          targetHex = isFocus ? 0x2563eb : 0x64748b;
        }

        _tempColor.setHex(targetHex);
        const targetOpacity = dimmed ? 0.12 : mode === 'xray' && !isFocus ? 0.3 : 0.95;
        const pulseGlow =
          id === 'cardiovascular'
            ? systolic * 1.35
            : id === 'nervous'
              ? 0.08 + Math.sin(elapsed * 2.5) * 0.04
              : 0;
        const targetEmissive = isFocus ? 0.44 + pulseGlow : dimmed ? 0.02 : 0.14 + pulseGlow;

        systemMaterials[id].forEach((mat) => {
          mat.color.lerp(_tempColor, 0.16);
          mat.emissive.lerp(_tempColor, 0.16);
          mat.opacity = THREE.MathUtils.damp(mat.opacity, targetOpacity, 8, dt);
          mat.emissiveIntensity = THREE.MathUtils.damp(mat.emissiveIntensity, targetEmissive, 8, dt);
        });
      });

      if (cameraAnimatingRef.current && cameraPresetRef.current) {
        _targetCamPos.set(...cameraPresetRef.current.pos);
        _targetControlsLook.set(...cameraPresetRef.current.target);
        camera.position.x = THREE.MathUtils.damp(camera.position.x, _targetCamPos.x, 5.5, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, _targetCamPos.y, 5.5, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, _targetCamPos.z, 5.5, dt);
        controls.target.x = THREE.MathUtils.damp(controls.target.x, _targetControlsLook.x, 5.5, dt);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, _targetControlsLook.y, 5.5, dt);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, _targetControlsLook.z, 5.5, dt);
        if (
          camera.position.distanceTo(_targetCamPos) < 0.015 &&
          controls.target.distanceTo(_targetControlsLook) < 0.015
        ) {
          cameraAnimatingRef.current = false;
        }
      }

      controls.update();
      renderer.render(scene, camera);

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
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);
      controls.dispose();
      disposables.forEach((d) => d.dispose());
      renderer.dispose();
    };
  }, []);

  const activeInfo = hoveredSystem
    ? model.systems[hoveredSystem]
    : selectedSystem
      ? model.systems[selectedSystem]
      : null;

  return (
    <div className={`relative w-full ${heightClass} rounded-2xl border border-slate-200 bg-[#F1F5F9] overflow-hidden select-none`}>
      <div ref={mountRef} className="w-full h-full" />

      {contextLost && (
        <div className="absolute inset-0 bg-slate-100/95 flex flex-col items-center justify-center p-6 text-center z-20">
          <p className="text-sm font-medium text-[#0B1B36] mb-1">3D Anatomical View Restoring</p>
          <p className="text-xs text-slate-600">Reloading WebGL rendering context...</p>
        </div>
      )}

      {/* Clean Top-Left Readout */}
      <div className="absolute top-4 left-4 z-10 pointer-events-none">
        <div className="bg-white/95 border border-slate-200 rounded-xl px-3.5 py-2 pointer-events-auto">
          <div className="text-xs font-semibold text-[#0B1B36]">
            {activeInfo
              ? activeInfo.name
              : activeConnectionLabel
                ? `Highlighted: ${activeConnectionLabel}`
                : 'Interactive 3D Human Digital Twin'}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            {activeInfo
              ? `${activeInfo.stateLabel} · Click system again to show all`
              : highlightedSystems.length > 0
                ? `${highlightedSystems.length} connected systems highlighted`
                : 'Drag to rotate · Click any anatomical system to inspect'}
          </div>
        </div>
      </div>

      {/* Collapsible Unified Bottom Control Dock */}
      <div
        className={`absolute left-1/2 -translate-x-1/2 bottom-3 z-10 w-[95%] max-w-[820px] transition-transform duration-200 ease-out ${
          dockCollapsed ? 'translate-y-[calc(100%-34px)]' : 'translate-y-0'
        }`}
      >
        <div className="flex justify-center mb-1.5">
          <button
            type="button"
            onClick={() => setDockCollapsed((c) => !c)}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-white/95 border border-slate-200 text-[11px] font-medium text-[#0B1B36] hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
          >
            {dockCollapsed ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            {dockCollapsed ? 'Show Twin Controls (H)' : 'Hide Twin Controls (H)'}
          </button>
        </div>

        <div className="bg-white/95 border border-slate-200 rounded-2xl p-3 space-y-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => onSelectSystem(null)}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                selectedSystem === null && highlightedSystems.length === 0
                  ? 'bg-[#0B1B36] text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              All 6 Systems
            </button>
            {SYSTEM_IDS.map((sysId) => {
              const s = model.systems[sysId];
              const active =
                selectedSystem === sysId ||
                (selectedSystem === null && highlightedSystems.includes(sysId));
              return (
                <button
                  key={sysId}
                  type="button"
                  onClick={() => onSelectSystem(selectedSystem === sysId ? null : sysId)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-[#0B1B36] text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: STATE_VISUALS[s.state].hex }}
                  />
                  {s.shortLabel}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1.5 border-t border-slate-100">
            <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded-lg">
              <Eye className="w-3.5 h-3.5 text-slate-500 ml-1.5 mr-0.5" />
              {(
                [
                  { id: 'anatomical', label: 'Anatomical' },
                  { id: 'status', label: 'Lifestyle Impact' },
                  { id: 'xray', label: 'X-Ray' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setViewMode(m.id)}
                  className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    viewMode === m.id ? 'bg-white text-[#0B1B36]' : 'text-slate-600 hover:text-[#0B1B36]'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <label className="flex items-center gap-2 text-[11px] font-medium text-slate-600">
              <Layers className="w-3.5 h-3.5 text-slate-500" />
              <span>Explode Layers</span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={explodeLevel}
                onChange={(e) => setExplodeLevel(Number(e.target.value))}
                className="w-24 accent-[#2563EB] cursor-pointer"
              />
              <span className="font-mono-tabular w-8 text-right text-[#0B1B36]">
                {Math.round(explodeLevel * 100)}%
              </span>
            </label>

            <div className="flex items-center gap-1">
              {(
                [
                  { id: 'full', label: 'Full' },
                  { id: 'head', label: 'Brain' },
                  { id: 'thorax', label: 'Thorax' },
                  { id: 'core', label: 'Core' },
                ] as const
              ).map((cam) => (
                <button
                  key={cam.id}
                  type="button"
                  onClick={() => applyCameraPreset(cam.id)}
                  className={`px-2 py-1 text-[11px] font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    cameraPreset === cam.id
                      ? 'bg-[#2563EB] text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {cam.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  setExplodeLevel(0);
                  onSelectSystem(null);
                  applyCameraPreset('full');
                }}
                title="Reset 3D view"
                className="p-1.5 rounded-md bg-slate-100 text-slate-600 hover:bg-slate-200 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
