import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  ChevronDown,
  ChevronUp,
  Eye,
  Layers,
  Maximize2,
  Minimize2,
  RefreshCw,
  RotateCcw,
  Tag,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { STATE_VISUALS, SYSTEM_META } from '../engine/physiologyEngine';
import type { BodySystemId, TwinModelOutput } from '../types/bodyverse';
import {
  ANATOMICAL_SYSTEM_COLORS,
  buildHumanDigitalTwinAnatomy,
  type AnatomicalLayerId,
  type OrganMetadata,
} from './twin/anatomyBuilder';

export type TwinViewMode = 'hologram' | 'status' | 'xray';

export type LayerVisibilityMap = Record<AnatomicalLayerId, boolean>;

interface HumanDigitalTwin3DProps {
  model: TwinModelOutput;
  selectedSystem: BodySystemId | null;
  highlightedSystems?: BodySystemId[];
  activeConnectionLabel?: string | null;
  onSelectSystem: (system: BodySystemId | null) => void;
  onSelectOrgan?: (organ: OrganMetadata | null) => void;
  onToggleExpand?: () => void;
  isExpanded?: boolean;
  heightClass?: string;
}

interface ProjectedOrganPin {
  organ: OrganMetadata;
  xPct: number;
  yPct: number;
  visible: boolean;
}

const SYSTEM_IDS: BodySystemId[] = [
  'cardiovascular',
  'respiratory',
  'muscular',
  'skeletal',
  'digestive',
  'nervous',
];

const LAYER_LABELS: { id: AnatomicalLayerId; label: string }[] = [
  { id: 'skin', label: 'Blue Body' },
  { id: 'organs', label: 'Organs' },
  { id: 'vessels', label: 'Vessels' },
  { id: 'nervous', label: 'Nerves' },
  { id: 'muscles', label: 'Muscles' },
  { id: 'skeletal', label: 'Skeleton' },
];

const DEFAULT_LAYERS: LayerVisibilityMap = {
  skin: true,
  organs: true,
  muscles: true,
  vessels: true,
  nervous: true,
  skeletal: true,
};

const _targetCamPos = new THREE.Vector3();
const _targetControlsLook = new THREE.Vector3();
const _tempColor = new THREE.Color();
const _flowPos = new THREE.Vector3();
const _flowMat4 = new THREE.Matrix4();
const _flowQuat = new THREE.Quaternion();
const _flowScale = new THREE.Vector3(1, 1, 1);
const _projVec = new THREE.Vector3();

function createHologramFloorTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 512, 512);

  const cx = 256;
  const cy = 256;

  // Bright central electric-blue holographic projector glow
  const glowGrad = ctx.createRadialGradient(cx, cy, 18, cx, cy, 250);
  glowGrad.addColorStop(0, 'rgba(103, 232, 249, 0.56)');
  glowGrad.addColorStop(0.32, 'rgba(14, 165, 233, 0.36)');
  glowGrad.addColorStop(0.68, 'rgba(37, 99, 235, 0.22)');
  glowGrad.addColorStop(1, 'rgba(2, 6, 20, 0)');
  ctx.fillStyle = glowGrad;
  ctx.fillRect(0, 0, 512, 512);

  // Concentric high-contrast glowing cyan/blue rings
  [78, 128, 174, 214, 242].forEach((r, idx) => {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.strokeStyle =
      idx === 3
        ? 'rgba(103, 232, 249, 0.88)'
        : idx === 1
          ? 'rgba(56, 189, 248, 0.68)'
          : 'rgba(59, 130, 246, 0.45)';
    ctx.lineWidth = idx === 3 ? 3.2 : 1.6;
    ctx.stroke();
  });

  // Calibration radial markers around outer ring
  for (let i = 0; i < 64; i++) {
    const angle = (i / 64) * Math.PI * 2;
    const inner = i % 4 === 0 ? 196 : 204;
    const outer = 216;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(angle) * inner, cy + Math.sin(angle) * inner);
    ctx.lineTo(cx + Math.cos(angle) * outer, cy + Math.sin(angle) * outer);
    ctx.strokeStyle =
      i % 4 === 0 ? 'rgba(165, 243, 252, 0.9)' : 'rgba(56, 189, 248, 0.42)';
    ctx.lineWidth = i % 4 === 0 ? 2.4 : 1.1;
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
  const grad = ctx.createRadialGradient(128, 128, 10, 128, 128, 122);
  grad.addColorStop(0, 'rgba(2, 6, 23, 0.72)');
  grad.addColorStop(0.55, 'rgba(2, 6, 23, 0.28)');
  grad.addColorStop(1, 'rgba(2, 6, 23, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createParticleGlowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0, 'rgba(224, 242, 254, 1)');
  grad.addColorStop(0.35, 'rgba(56, 189, 248, 0.8)');
  grad.addColorStop(1, 'rgba(56, 189, 248, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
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
  onSelectOrgan,
  onToggleExpand,
  isExpanded = false,
  heightClass = 'h-[680px]',
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [viewMode, setViewMode] = useState<TwinViewMode>('hologram');
  const [explodeLevel, setExplodeLevel] = useState(0);
  const [hoveredOrgan, setHoveredOrgan] = useState<OrganMetadata | null>(null);
  const [selectedOrgan, setSelectedOrgan] = useState<OrganMetadata | null>(null);
  const [visibleLayers, setVisibleLayers] = useState<LayerVisibilityMap>(DEFAULT_LAYERS);
  const [showLabels, setShowLabels] = useState(true);
  const [autoRotate, setAutoRotate] = useState(false);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [cameraPreset, setCameraPreset] = useState<'full' | 'head' | 'thorax' | 'core'>('full');
  const [contextLost, setContextLost] = useState(false);
  const [organPins, setOrganPins] = useState<ProjectedOrganPin[]>([]);

  const modelRef = useRef(model);
  modelRef.current = model;

  const selectedSystemRef = useRef(selectedSystem);
  selectedSystemRef.current = selectedSystem;

  const highlightedRef = useRef(highlightedSystems);
  highlightedRef.current = highlightedSystems;

  const viewModeRef = useRef(viewMode);
  viewModeRef.current = viewMode;

  const visibleLayersRef = useRef(visibleLayers);
  visibleLayersRef.current = visibleLayers;

  const explodeTargetRef = useRef(explodeLevel);
  explodeTargetRef.current = explodeLevel;

  const autoRotateRef = useRef(autoRotate);
  autoRotateRef.current = autoRotate;

  const showLabelsRef = useRef(showLabels);
  showLabelsRef.current = showLabels;

  const onSelectSystemRef = useRef(onSelectSystem);
  onSelectSystemRef.current = onSelectSystem;

  const onSelectOrganRef = useRef(onSelectOrgan);
  onSelectOrganRef.current = onSelectOrgan;

  const cameraPresetRef = useRef<{
    pos: [number, number, number];
    target: [number, number, number];
  } | null>(null);
  const cameraAnimatingRef = useRef(false);
  const zoomDeltaQueueRef = useRef<number>(0);

  const applyCameraPreset = (preset: 'full' | 'head' | 'thorax' | 'core') => {
    setCameraPreset(preset);
    if (preset === 'full') {
      cameraPresetRef.current = { pos: [0, 0.96, 3.25], target: [0, 0.91, 0] };
    } else if (preset === 'head') {
      cameraPresetRef.current = { pos: [0.32, 1.66, 1.15], target: [0, 1.65, 0] };
    } else if (preset === 'thorax') {
      cameraPresetRef.current = { pos: [0.36, 1.31, 1.25], target: [0, 1.26, 0] };
    } else {
      cameraPresetRef.current = { pos: [-0.34, 1.02, 1.3], target: [0, 0.98, 0] };
    }
    cameraAnimatingRef.current = true;
  };

  useEffect(() => {
    if (!selectedSystem) {
      setSelectedOrgan(null);
      onSelectOrganRef.current?.(null);
      cameraPresetRef.current = { pos: [0, 0.96, 3.25], target: [0, 0.91, 0] };
      cameraAnimatingRef.current = true;
      return;
    }

    // Automatically ensure the selected system's anatomical layer is visible
    setVisibleLayers((prev) => {
      if (selectedSystem === 'skeletal' && !prev.skeletal) return { ...prev, skeletal: true };
      if (selectedSystem === 'muscular' && !prev.muscles) return { ...prev, muscles: true };
      if (selectedSystem === 'nervous' && (!prev.nervous || !prev.organs))
        return { ...prev, nervous: true, organs: true };
      if (selectedSystem === 'cardiovascular' && (!prev.vessels || !prev.organs))
        return { ...prev, vessels: true, organs: true };
      if ((selectedSystem === 'respiratory' || selectedSystem === 'digestive') && !prev.organs)
        return { ...prev, organs: true };
      return prev;
    });

    const meta = SYSTEM_META[selectedSystem];
    const angleX = selectedSystem === 'digestive' ? -0.34 : 0.34;
    const dist =
      selectedSystem === 'skeletal' || selectedSystem === 'muscular'
        ? 2.8
        : meta.cameraDistance;
    cameraPresetRef.current = {
      pos: [angleX, meta.cameraFocusY + 0.05, dist],
      target: [0, meta.cameraFocusY, 0],
    };
    cameraAnimatingRef.current = true;
  }, [selectedSystem]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.key.toLowerCase() === 'h' &&
        !(
          e.target instanceof HTMLInputElement ||
          e.target instanceof HTMLTextAreaElement ||
          e.target instanceof HTMLSelectElement
        )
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
    const height = container.clientHeight || 680;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x020614);
    scene.fog = new THREE.Fog(0x020614, 6.2, 15.5);

    const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 40);
    camera.position.set(0, 0.96, 3.25);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.22;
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

    // Electric-Blue Holographic Laboratory Studio Lighting
    const hemiLight = new THREE.HemisphereLight(0x38bdf8, 0x050b1c, 1.15);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xe0f2fe, 2.35);
    keyLight.position.set(2.0, 3.5, 2.8);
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

    const cyanRimLight = new THREE.DirectionalLight(0x0ea5e9, 1.65);
    cyanRimLight.position.set(-2.4, 2.0, -2.2);
    scene.add(cyanRimLight);

    const floorUpLight = new THREE.PointLight(0x38bdf8, 2.4, 3.2);
    floorUpLight.position.set(0, 0.2, 0.3);
    scene.add(floorUpLight);

    const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();
    const disposables: { dispose: () => void }[] = [envTex];

    const contactTex = createContactShadowTexture();
    const holoFloorTex = createHologramFloorTexture(maxAnisotropy);
    disposables.push(contactTex, holoFloorTex);

    const contactGeo = new THREE.PlaneGeometry(1.3, 1.3);
    const contactMat = new THREE.MeshBasicMaterial({
      map: contactTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.72,
    });
    const contactPlane = new THREE.Mesh(contactGeo, contactMat);
    contactPlane.rotation.x = -Math.PI / 2;
    contactPlane.position.y = 0.003;
    scene.add(contactPlane);
    disposables.push(contactGeo, contactMat);

    // Large Glowing Electric-Blue Circular Holographic Platform beneath standing figure
    const holoFloorGeo = new THREE.PlaneGeometry(2.28, 2.28);
    const holoFloorMat = new THREE.MeshBasicMaterial({
      map: holoFloorTex,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const holoFloor = new THREE.Mesh(holoFloorGeo, holoFloorMat);
    holoFloor.rotation.x = -Math.PI / 2;
    holoFloor.position.y = 0.012;
    scene.add(holoFloor);
    disposables.push(holoFloorGeo, holoFloorMat);

    // Multi-tier sleek obsidian-blue holographic plinth
    const plinthGeo = new THREE.CylinderGeometry(0.96, 1.1, 0.055, 64);
    const plinthMat = new THREE.MeshStandardMaterial({
      color: 0x061534,
      roughness: 0.22,
      metalness: 0.65,
      emissive: new THREE.Color(0x0284c7),
      emissiveIntensity: 0.24,
    });
    const plinth = new THREE.Mesh(plinthGeo, plinthMat);
    plinth.position.y = -0.028;
    plinth.receiveShadow = !isSoftwareGl;
    scene.add(plinth);
    disposables.push(plinthGeo, plinthMat);

    // Bright concentric electric-blue glowing platform torus rings
    const outerRingGeo = new THREE.TorusGeometry(0.97, 0.009, 12, 84);
    const outerRingMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.92,
    });
    const outerRing = new THREE.Mesh(outerRingGeo, outerRingMat);
    outerRing.rotation.x = Math.PI / 2;
    outerRing.position.y = 0.004;
    scene.add(outerRing);

    const midRingGeo = new THREE.TorusGeometry(0.68, 0.006, 10, 72);
    const midRingMat = new THREE.MeshBasicMaterial({
      color: 0x67e8f9,
      transparent: true,
      opacity: 0.78,
    });
    const midRing = new THREE.Mesh(midRingGeo, midRingMat);
    midRing.rotation.x = Math.PI / 2;
    midRing.position.y = 0.007;
    scene.add(midRing);

    const innerRingGeo = new THREE.TorusGeometry(0.42, 0.005, 10, 64);
    const innerRingMat = new THREE.MeshBasicMaterial({
      color: 0xa5f3fc,
      transparent: true,
      opacity: 0.72,
    });
    const innerRing = new THREE.Mesh(innerRingGeo, innerRingMat);
    innerRing.rotation.x = Math.PI / 2;
    innerRing.position.y = 0.01;
    scene.add(innerRing);
    disposables.push(
      outerRingGeo,
      outerRingMat,
      midRingGeo,
      midRingMat,
      innerRingGeo,
      innerRingMat
    );

    // Volumetric Holographic Light Curtain rising from the glowing platform
    const beamGeo = new THREE.CylinderGeometry(0.56, 0.95, 2.08, 56, 1, true);
    const beamMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        varying vec2 vUv;
        void main() {
          float vertFade = pow(1.0 - vUv.y, 1.75) * smoothstep(0.0, 0.08, vUv.y);
          float rays = 0.75 + 0.25 * sin(vUv.x * 43.98 + uTime * 0.5);
          vec3 col = mix(vec3(0.05, 0.62, 0.98), vec3(0.7, 0.96, 1.0), 1.0 - vUv.y);
          gl_FragColor = vec4(col, vertFade * rays * 0.13);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    const lightBeam = new THREE.Mesh(beamGeo, beamMat);
    lightBeam.position.y = 1.04;
    scene.add(lightBeam);
    disposables.push(beamGeo, beamMat);

    // Inclined futuristic orbital scanner rings surrounding the hologram
    const orbitRingGeo1 = new THREE.TorusGeometry(0.68, 0.0028, 8, 72);
    const orbitRingMat1 = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.28,
    });
    const orbitRing1 = new THREE.Mesh(orbitRingGeo1, orbitRingMat1);
    orbitRing1.position.y = 0.94;
    orbitRing1.rotation.set(Math.PI / 2.25, 0.16, 0);
    scene.add(orbitRing1);

    const orbitRingGeo2 = new THREE.TorusGeometry(0.84, 0.0022, 8, 72);
    const orbitRingMat2 = new THREE.MeshBasicMaterial({
      color: 0x67e8f9,
      transparent: true,
      opacity: 0.18,
    });
    const orbitRing2 = new THREE.Mesh(orbitRingGeo2, orbitRingMat2);
    orbitRing2.position.y = 0.94;
    orbitRing2.rotation.set(Math.PI / 1.8, -0.22, 0);
    scene.add(orbitRing2);
    disposables.push(orbitRingGeo1, orbitRingMat1, orbitRingGeo2, orbitRingMat2);

    // Subtle Floating Holographic Particles
    const particleTex = createParticleGlowTexture();
    const particleCount = 130;
    const particlePositions = new Float32Array(particleCount * 3);
    const particleSpeeds = new Float32Array(particleCount);
    for (let i = 0; i < particleCount; i++) {
      const angle = (i / particleCount) * Math.PI * 2 + (i % 7) * 0.4;
      const radius = 0.5 + ((i * 37) % 100) / 130;
      particlePositions[i * 3] = Math.cos(angle) * radius;
      particlePositions[i * 3 + 1] = ((i * 53) % 100) / 50;
      particlePositions[i * 3 + 2] = Math.sin(angle) * radius;
      particleSpeeds[i] = 0.08 + ((i * 19) % 100) / 700;
    }
    const particleGeo = new THREE.BufferGeometry();
    particleGeo.setAttribute('position', new THREE.BufferAttribute(particlePositions, 3));
    const particleMat = new THREE.PointsMaterial({
      map: particleTex,
      size: 0.032,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      color: 0xbae6fd,
    });
    const labParticles = new THREE.Points(particleGeo, particleMat);
    scene.add(labParticles);
    disposables.push(particleTex, particleGeo, particleMat);

    // Futuristic Horizontal Circular Scanning Ring sweeping vertically
    const scanRingGeo = new THREE.TorusGeometry(0.49, 0.0038, 8, 64);
    const scanRingMat = new THREE.MeshBasicMaterial({
      color: 0x67e8f9,
      transparent: true,
      opacity: 0.46,
    });
    const scanRing = new THREE.Mesh(scanRingGeo, scanRingMat);
    scanRing.rotation.x = Math.PI / 2;
    scanRing.position.y = 0.9;
    scene.add(scanRing);
    disposables.push(scanRingGeo, scanRingMat);

    // Build Sculpted Glowing Electric-Blue Human Body & Colorful Internal Organs
    const anatomy = buildHumanDigitalTwinAnatomy(maxAnisotropy, isSoftwareGl);
    scene.add(anatomy.twinRoot);
    disposables.push(...anatomy.disposables);

    const systemExplodeDirs: Record<BodySystemId, THREE.Vector3> = {
      cardiovascular: new THREE.Vector3(0.18, 0.05, 0.24),
      respiratory: new THREE.Vector3(-0.18, 0.06, 0.16),
      muscular: new THREE.Vector3(0.28, 0, -0.04),
      skeletal: new THREE.Vector3(0, 0, -0.26),
      digestive: new THREE.Vector3(0, -0.05, 0.3),
      nervous: new THREE.Vector3(-0.26, 0.08, 0.05),
    };

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 0.91, 0);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.minDistance = 0.8;
    controls.maxDistance = 4.9;
    controls.maxPolarAngle = Math.PI * 0.56;
    controls.minPolarAngle = Math.PI * 0.1;
    controls.enablePan = false;
    controls.autoRotateSpeed = 0.95;
    controls.update();

    controls.addEventListener('start', () => {
      cameraAnimatingRef.current = false;
    });

    const raycaster = new THREE.Raycaster();
    raycaster.layers.set(1);
    const pointerNdc = new THREE.Vector2();
    let pointerDownPos = { x: 0, y: 0 };
    let lastHoverCheck = 0;

    const getHitOrgan = (clientX: number, clientY: number): OrganMetadata | null => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(anatomy.raycastTargets, false);
      for (const hit of hits) {
        // Skip targets whose layer/group is currently hidden
        let obj: THREE.Object3D | null = hit.object;
        let isVisible = true;
        while (obj) {
          if (!obj.visible) {
            isVisible = false;
            break;
          }
          obj = obj.parent;
        }
        if (!isVisible) continue;
        const ud = hit.object.userData;
        const sysId = ud.systemId as BodySystemId | undefined;
        const organId = ud.organId as string | undefined;
        if (!sysId) continue;
        return (
          anatomy.allOrgans.find((o) => o.organId === organId) ??
          anatomy.organsBySystem[sysId][0] ??
          null
        );
      }
      return null;
    };

    const onPointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const onPointerUp = (e: PointerEvent) => {
      const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      if (dist > 6) return;
      const hitOrgan = getHitOrgan(e.clientX, e.clientY);
      if (hitOrgan) {
        const sameOrgan = selectedOrgan?.organId === hitOrgan.organId;
        if (sameOrgan && selectedSystemRef.current === hitOrgan.systemId) {
          setSelectedOrgan(null);
          onSelectOrganRef.current?.(null);
          onSelectSystemRef.current(null);
        } else {
          setSelectedOrgan(hitOrgan);
          onSelectOrganRef.current?.(hitOrgan);
          onSelectSystemRef.current(hitOrgan.systemId);
          cameraPresetRef.current = {
            pos: [
              hitOrgan.anchorPos[0] >= 0 ? 0.34 : -0.34,
              hitOrgan.anchorPos[1] + 0.04,
              1.35,
            ],
            target: [0, hitOrgan.anchorPos[1], 0],
          };
          cameraAnimatingRef.current = true;
        }
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      const now = performance.now();
      if (now - lastHoverCheck < 50) return;
      lastHoverCheck = now;
      const hitOrgan = getHitOrgan(e.clientX, e.clientY);
      setHoveredOrgan(hitOrgan);
      renderer.domElement.style.cursor = hitOrgan ? 'pointer' : 'grab';
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('pointermove', onPointerMove);

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(200, Math.floor(entry.contentRect.width));
        const h = Math.max(280, Math.floor(entry.contentRect.height));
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
    let lastPinUpdate = 0;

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

    function updateFlowParticles(elapsed: number) {
      anatomy.flowTracks.cardio.forEach((tr, idx) => {
        const t = (elapsed * tr.speed + tr.phaseOffset) % 1;
        tr.curve.getPointAt(t, _flowPos);
        _flowMat4.compose(_flowPos, _flowQuat, _flowScale);
        anatomy.flowMeshes.cardio.setMatrixAt(idx, _flowMat4);
      });
      anatomy.flowMeshes.cardio.instanceMatrix.needsUpdate = true;

      anatomy.flowTracks.nervous.forEach((tr, idx) => {
        const t = (elapsed * tr.speed + tr.phaseOffset) % 1;
        tr.curve.getPointAt(t, _flowPos);
        _flowMat4.compose(_flowPos, _flowQuat, _flowScale);
        anatomy.flowMeshes.nervous.setMatrixAt(idx, _flowMat4);
      });
      anatomy.flowMeshes.nervous.instanceMatrix.needsUpdate = true;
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
      const layers = visibleLayersRef.current;

      // Sync anatomical layer visibility
      anatomy.layerTargets.skin.forEach((obj) => {
        obj.visible = layers.skin;
      });
      anatomy.layerTargets.organs.forEach((obj) => {
        obj.visible = layers.organs;
      });
      anatomy.layerTargets.muscles.forEach((obj) => {
        obj.visible = layers.muscles;
      });
      anatomy.layerTargets.vessels.forEach((obj) => {
        obj.visible = layers.vessels;
      });
      anatomy.layerTargets.nervous.forEach((obj) => {
        obj.visible = layers.nervous;
      });
      anatomy.layerTargets.skeletal.forEach((obj) => {
        obj.visible = layers.skeletal;
      });

      // Animate glowing circular platform, light curtain, scanner ring & floating particles
      anatomy.shellMat.uniforms.uTime.value = elapsed;
      beamMat.uniforms.uTime.value = elapsed;
      holoFloor.rotation.z = elapsed * 0.1;
      orbitRing1.rotation.z = elapsed * 0.15;
      orbitRing2.rotation.z = -elapsed * 0.11;
      scanRing.position.y = 0.05 + ((Math.sin(elapsed * 0.72) + 1) * 0.5) * 1.7;
      scanRingMat.opacity = activeSys ? 0.18 : 0.45;

      const posAttr = particleGeo.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < particleCount; i++) {
        let py = posAttr.getY(i) + particleSpeeds[i] * dt;
        if (py > 2.02) py = 0.04;
        posAttr.setY(i, py);
      }
      posAttr.needsUpdate = true;
      labParticles.rotation.y = elapsed * 0.045;

      // Heartbeat & Respiratory Breathing motion
      const hrHz = curModel.estimatedPulseVisualBpm / 60;
      const beatPhase = (elapsed * hrHz) % 1;
      const systolic =
        Math.exp(-Math.pow((beatPhase - 0.16) / 0.07, 2)) * 0.14 +
        Math.exp(-Math.pow((beatPhase - 0.34) / 0.08, 2)) * 0.065;
      anatomy.heartGroup.scale.setScalar(1 + systolic);

      const respHz = curModel.estimatedBreathVisualRpm / 60;
      const breathWave = (Math.sin(elapsed * respHz * Math.PI * 2) + 1) * 0.5;
      anatomy.lungsGroup.scale.set(
        1 + breathWave * 0.052,
        1 + breathWave * 0.026,
        1 + breathWave * 0.068
      );
      anatomy.diaphragmMesh.position.y = 1.125 - breathWave * 0.015;

      // Exploded layer interpolation
      currentExplode = THREE.MathUtils.damp(currentExplode, explodeTargetRef.current, 6, dt);
      SYSTEM_IDS.forEach((id) => {
        const g = anatomy.systemGroups[id];
        const dir = systemExplodeDirs[id];
        g.position.set(dir.x * currentExplode, dir.y * currentExplode, dir.z * currentExplode);
      });

      updateFlowParticles(elapsed);

      // Update Glowing Electric-Blue Body Skin & Organ Materials
      const hasFocusFilter = activeSys !== null || multiHighlighted.length > 0;
      anatomy.shellMat.uniforms.uOpacity.value =
        mode === 'xray' ? 0.16 : hasFocusFilter ? 0.24 : 0.44;
      anatomy.wireMat.opacity = mode === 'xray' ? 0.085 : 0.0;

      // Dual-tone Blue/Pink Lung Shader focus handling
      const respFocus =
        activeSys === 'respiratory' ||
        (activeSys === null && multiHighlighted.includes('respiratory'));
      const respDimmed = hasFocusFilter && !respFocus;
      anatomy.lungShaderMat.uniforms.uOpacity.value = respDimmed
        ? 0.12
        : mode === 'xray'
          ? 0.35
          : 0.74;
      anatomy.lungShaderMat.uniforms.uEmissiveBoost.value = respFocus
        ? 1.75
        : respDimmed
          ? 0.2
          : 1.05;
      if (mode === 'status') {
        const stateHex = Number(
          STATE_VISUALS[curModel.systems.respiratory.state].hex.replace('#', '0x')
        );
        anatomy.lungShaderMat.uniforms.uPinkColor.value.setHex(stateHex);
      } else {
        anatomy.lungShaderMat.uniforms.uPinkColor.value.setHex(0xf472b6);
      }

      SYSTEM_IDS.forEach((id) => {
        const sysInfo = curModel.systems[id];
        const isFocus =
          activeSys === id || (activeSys === null && multiHighlighted.includes(id));
        const dimmed = hasFocusFilter && !isFocus;

        if (id === 'cardiovascular') {
          anatomy.flowMeshes.cardio.visible = layers.vessels && !dimmed && mode !== 'xray';
        }
        if (id === 'nervous') {
          anatomy.flowMeshes.nervous.visible = layers.nervous && !dimmed && mode !== 'xray';
        }

        anatomy.systemMaterials[id].forEach((mat) => {
          const baseHex = (mat.userData.baseColorHex as number) ?? ANATOMICAL_SYSTEM_COLORS[id];
          const baseEmissiveHex = (mat.userData.baseEmissiveHex as number) ?? baseHex;
          const baseOpacity = (mat.userData.baseOpacity as number) ?? 0.96;

          let targetColorHex = baseHex;
          let targetEmissiveHex = baseEmissiveHex;
          if (mode === 'status') {
            targetColorHex = Number(STATE_VISUALS[sysInfo.state].hex.replace('#', '0x'));
            targetEmissiveHex = targetColorHex;
          } else if (mode === 'xray') {
            targetColorHex = isFocus ? 0x38bdf8 : 0x64748b;
            targetEmissiveHex = targetColorHex;
          }

          // Keep skeletal and muscular layers sleekly subtle in whole-body view so organs pop vividly,
          // and bring them to full brightness when focused or in X-Ray mode!
          let targetOpacity = baseOpacity;
          if (id === 'skeletal') {
            targetOpacity = isFocus ? 0.92 : mode === 'xray' ? 0.62 : 0.16;
          } else if (id === 'muscular') {
            targetOpacity = isFocus ? 0.85 : 0.16;
          }
          if (dimmed) {
            targetOpacity = 0.07;
          } else if (mode === 'xray' && !isFocus && id !== 'skeletal') {
            targetOpacity = 0.22;
          }

          const pulseGlow =
            id === 'cardiovascular'
              ? systolic * 1.65
              : id === 'nervous'
                ? 0.12 + Math.sin(elapsed * 2.4) * 0.06
                : 0;
          const baseEmissive =
            id === 'skeletal' && !isFocus
              ? 0.12
              : id === 'muscular' && !isFocus
                ? 0.14
                : 0.44;
          const targetEmissive = isFocus
            ? 0.88 + pulseGlow
            : dimmed
              ? 0.02
              : baseEmissive + pulseGlow;

          _tempColor.setHex(targetColorHex);
          mat.color.lerp(_tempColor, 0.18);
          _tempColor.setHex(targetEmissiveHex);
          mat.emissive.lerp(_tempColor, 0.18);
          mat.opacity = THREE.MathUtils.damp(mat.opacity, targetOpacity, 8, dt);
          mat.emissiveIntensity = THREE.MathUtils.damp(
            mat.emissiveIntensity,
            targetEmissive,
            8,
            dt
          );
        });
      });

      if (zoomDeltaQueueRef.current !== 0) {
        cameraAnimatingRef.current = false;
        const offset = camera.position.clone().sub(controls.target);
        const currentDist = offset.length();
        const nextDist = THREE.MathUtils.clamp(
          currentDist + zoomDeltaQueueRef.current,
          controls.minDistance,
          controls.maxDistance
        );
        offset.setLength(nextDist);
        camera.position.copy(controls.target).add(offset);
        zoomDeltaQueueRef.current = 0;
      }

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

      controls.autoRotate = !isSoftwareGl && autoRotateRef.current;
      controls.update();
      renderer.render(scene, camera);

      if (now - lastPinUpdate > 85) {
        lastPinUpdate = now;
        if (!showLabelsRef.current) {
          setOrganPins([]);
        } else {
          const targetSysList: BodySystemId[] = activeSys
            ? [activeSys]
            : multiHighlighted.length > 0
              ? multiHighlighted
              : [];

          const organsToProject: OrganMetadata[] =
            targetSysList.length > 0
              ? targetSysList.flatMap((sid) => anatomy.organsBySystem[sid])
              : [
                  anatomy.organsBySystem.nervous[0],
                  anatomy.organsBySystem.cardiovascular[0],
                  anatomy.organsBySystem.respiratory[1],
                  anatomy.organsBySystem.digestive[0],
                  anatomy.organsBySystem.digestive[1],
                  anatomy.organsBySystem.digestive[2],
                ].filter(Boolean);

          const pins: ProjectedOrganPin[] = organsToProject.map((organ) => {
            const explodeDir = systemExplodeDirs[organ.systemId];
            _projVec.set(
              organ.anchorPos[0] + explodeDir.x * currentExplode,
              organ.anchorPos[1] + explodeDir.y * currentExplode,
              organ.anchorPos[2] + explodeDir.z * currentExplode
            );
            _projVec.project(camera);
            const xPct = (_projVec.x * 0.5 + 0.5) * 100;
            const yPct = (-_projVec.y * 0.5 + 0.5) * 100;
            const inFront = _projVec.z >= -1 && _projVec.z <= 1;
            const inBounds = xPct >= 8 && xPct <= 92 && yPct >= 8 && yPct <= 84;
            return {
              organ,
              xPct,
              yPct,
              visible: inFront && inBounds,
            };
          });
          setOrganPins(pins.filter((p) => p.visible));
        }
      }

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

  const inspectedOrgan = hoveredOrgan ?? selectedOrgan;
  const activeSystemId = inspectedOrgan?.systemId ?? selectedSystem;
  const activeSystemInfo = activeSystemId ? model.systems[activeSystemId] : null;

  const toggleLayer = (layerId: AnatomicalLayerId) => {
    setVisibleLayers((prev) => ({ ...prev, [layerId]: !prev[layerId] }));
  };

  const handleResetAll = () => {
    setExplodeLevel(0);
    setVisibleLayers(DEFAULT_LAYERS);
    setViewMode('hologram');
    setSelectedOrgan(null);
    setHoveredOrgan(null);
    onSelectOrgan?.(null);
    onSelectSystem(null);
    applyCameraPreset('full');
  };

  return (
    <div
      className={`relative w-full ${heightClass} rounded-2xl border border-cyan-400/35 bg-[#020614] overflow-hidden select-none shadow-[0_0_50px_rgba(14,165,233,0.22)]`}
    >
      <div ref={mountRef} className="w-full h-full" />

      {contextLost && (
        <div className="absolute inset-0 bg-[#020614]/95 flex flex-col items-center justify-center p-6 text-center z-20">
          <p className="text-sm font-medium text-white mb-1">AI Digital Twin Restoring</p>
          <p className="text-xs text-slate-400">Reloading WebGL rendering context...</p>
        </div>
      )}

      {/* Interactive 3D Organ Callouts */}
      {showLabels &&
        organPins.map((pin) => {
          const isOrganActive =
            inspectedOrgan?.organId === pin.organ.organId ||
            selectedSystem === pin.organ.systemId;
          const colorHex = `#${ANATOMICAL_SYSTEM_COLORS[pin.organ.systemId]
            .toString(16)
            .padStart(6, '0')}`;
          return (
            <button
              key={pin.organ.organId}
              type="button"
              onClick={() => {
                setSelectedOrgan(pin.organ);
                onSelectOrgan?.(pin.organ);
                onSelectSystem(pin.organ.systemId);
              }}
              style={{
                left: `${pin.xPct}%`,
                top: `${pin.yPct}%`,
                borderColor: isOrganActive ? colorHex : 'rgba(56, 189, 248, 0.4)',
              }}
              className={`absolute -translate-x-1/2 -translate-y-1/2 z-10 inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border text-[10px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                isOrganActive
                  ? 'bg-[#061534]/95 text-white'
                  : 'bg-[#040c22]/85 text-cyan-100 hover:bg-[#081940]'
              }`}
            >
              <span
                className="w-1.5 h-1.5 rounded-full shrink-0"
                style={{ backgroundColor: colorHex }}
              />
              {pin.organ.name.split(' (')[0]}
            </button>
          );
        })}

      {/* Compact Top-Left Organ Focus Readout (solid rgba dark backing, zero backdrop-blur) */}
      <div className="absolute top-3.5 left-3.5 z-10 max-w-[300px] pointer-events-none">
        <div className="bg-[#040c22]/92 border border-cyan-400/35 rounded-xl px-3.5 py-2.5 pointer-events-auto space-y-1">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-white truncate">
              {inspectedOrgan
                ? inspectedOrgan.name.split(' (')[0]
                : activeSystemInfo
                  ? activeSystemInfo.name
                  : activeConnectionLabel
                    ? `Active: ${activeConnectionLabel}`
                    : 'AI Digital Twin · Full Anatomy'}
            </span>
            {activeSystemInfo && (
              <span
                className="text-[10px] font-mono-tabular font-bold shrink-0"
                style={{ color: STATE_VISUALS[activeSystemInfo.state].hex }}
              >
                {activeSystemInfo.estimatedAlignment}%
              </span>
            )}
          </div>
          <p className="text-[11px] text-slate-300 leading-snug">
            {inspectedOrgan
              ? inspectedOrgan.shortDesc
              : activeSystemInfo
                ? activeSystemInfo.anatomicalRole
                : highlightedSystems.length > 0
                  ? `${highlightedSystems.length} connected systems highlighted.`
                  : 'Drag 360° · Scroll to zoom · Click any glowing organ'}
          </p>
        </div>
      </div>

      {/* Top-Right Zoom, Rotate, Reset & Expand Controls */}
      <div className="absolute top-3.5 right-3.5 z-10 flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => {
            zoomDeltaQueueRef.current = -0.45;
          }}
          title="Zoom in"
          className="p-2 rounded-lg bg-[#040c22]/92 border border-cyan-400/35 text-cyan-200 hover:bg-[#0b1f4a] cursor-pointer"
        >
          <ZoomIn className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => {
            zoomDeltaQueueRef.current = 0.45;
          }}
          title="Zoom out"
          className="p-2 rounded-lg bg-[#040c22]/92 border border-cyan-400/35 text-cyan-200 hover:bg-[#0b1f4a] cursor-pointer"
        >
          <ZoomOut className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => setAutoRotate((r) => !r)}
          title="Toggle 360° auto-rotation"
          className={`inline-flex items-center gap-1 px-2.5 py-2 rounded-lg border text-[11px] font-semibold cursor-pointer whitespace-nowrap ${
            autoRotate
              ? 'bg-cyan-500/25 border-cyan-300 text-cyan-100'
              : 'bg-[#040c22]/92 border-cyan-400/35 text-slate-200 hover:bg-[#0b1f4a]'
          }`}
        >
          <RefreshCw className="w-3 h-3" />
          360°
        </button>
        <button
          type="button"
          onClick={handleResetAll}
          title="Reset view & layers"
          className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg bg-[#040c22]/92 border border-cyan-400/35 text-[11px] font-semibold text-slate-200 hover:bg-[#0b1f4a] cursor-pointer whitespace-nowrap"
        >
          <RotateCcw className="w-3 h-3" />
          Reset
        </button>
        {onToggleExpand && (
          <button
            type="button"
            onClick={onToggleExpand}
            title={isExpanded ? 'Exit full laboratory view' : 'Expand full laboratory view'}
            className="p-2 rounded-lg bg-[#040c22]/92 border border-cyan-400/35 text-cyan-200 hover:bg-[#0b1f4a] cursor-pointer"
          >
            {isExpanded ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
        )}
      </div>

      {/* Collapsible Bottom Control Dock: Anatomical Layers, View Modes, Explode, Camera Presets */}
      <div
        className={`absolute left-1/2 -translate-x-1/2 bottom-3 z-10 w-[96%] max-w-[820px] transition-transform duration-200 ease-out ${
          dockCollapsed ? 'translate-y-[calc(100%-34px)]' : 'translate-y-0'
        }`}
      >
        <div className="flex justify-center mb-1.5">
          <button
            type="button"
            onClick={() => setDockCollapsed((c) => !c)}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#040c22]/94 border border-cyan-400/35 text-[11px] font-medium text-cyan-100 hover:bg-[#0b1f4a] transition-colors cursor-pointer whitespace-nowrap"
          >
            {dockCollapsed ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            {dockCollapsed ? 'Show Anatomical Layers & Controls (H)' : 'Hide Controls (H)'}
          </button>
        </div>

        <div className="bg-[#040c22]/94 border border-cyan-400/35 rounded-2xl p-3 space-y-2">
          {/* Row 1: Enable / Disable Separate Anatomical Layers */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[10px] font-semibold text-cyan-300 uppercase tracking-wider mr-1">
                Layers
              </span>
              {LAYER_LABELS.map((layer) => {
                const enabled = visibleLayers[layer.id];
                return (
                  <button
                    key={layer.id}
                    type="button"
                    onClick={() => toggleLayer(layer.id)}
                    className={`px-2 py-1 rounded-md text-[11px] font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                      enabled
                        ? 'bg-cyan-500/20 border-cyan-400/60 text-cyan-100'
                        : 'bg-[#071330] border-slate-700/80 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {layer.label}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setShowLabels((l) => !l)}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  showLabels
                    ? 'bg-sky-500/25 text-sky-100 border border-sky-400/50'
                    : 'bg-[#071330] text-slate-400 border border-slate-800'
                }`}
              >
                <Tag className="w-3 h-3" />
                Labels
              </button>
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
                  className={`px-2 py-1 text-[11px] font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    cameraPreset === cam.id
                      ? 'bg-blue-600 text-white'
                      : 'bg-[#071330] text-slate-300 hover:bg-[#0e204a]'
                  }`}
                >
                  {cam.label}
                </button>
              ))}
            </div>
          </div>

          {/* Row 2: Visual Mode & Explode Layers */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-slate-800">
            <div className="flex items-center gap-1 bg-[#071330] p-0.5 rounded-lg border border-slate-800">
              <Eye className="w-3.5 h-3.5 text-cyan-300 ml-1.5 mr-0.5" />
              {(
                [
                  { id: 'hologram', label: 'Blue Hologram' },
                  { id: 'status', label: 'Lifestyle Impact' },
                  { id: 'xray', label: 'X-Ray' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setViewMode(m.id)}
                  className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    viewMode === m.id
                      ? 'bg-cyan-500 text-[#020614]'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <label className="flex items-center gap-2 text-[11px] font-medium text-slate-300">
              <Layers className="w-3.5 h-3.5 text-cyan-300" />
              <span>Explode Layers</span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={explodeLevel}
                onChange={(e) => setExplodeLevel(Number(e.target.value))}
                className="w-24 accent-cyan-400 cursor-pointer"
              />
              <span className="font-mono-tabular w-8 text-right text-cyan-300">
                {Math.round(explodeLevel * 100)}%
              </span>
            </label>
          </div>
        </div>
      </div>
    </div>
  );
};
