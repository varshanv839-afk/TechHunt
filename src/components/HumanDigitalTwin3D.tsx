import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  ChevronDown,
  ChevronUp,
  Eye,
  Layers,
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
  type OrganMetadata,
} from './twin/anatomyBuilder';

export type TwinViewMode = 'hologram' | 'status' | 'xray';

interface HumanDigitalTwin3DProps {
  model: TwinModelOutput;
  selectedSystem: BodySystemId | null;
  highlightedSystems?: BodySystemId[];
  activeConnectionLabel?: string | null;
  onSelectSystem: (system: BodySystemId | null) => void;
  onSelectOrgan?: (organ: OrganMetadata | null) => void;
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

  const glowGrad = ctx.createRadialGradient(cx, cy, 24, cx, cy, 248);
  glowGrad.addColorStop(0, 'rgba(56, 189, 248, 0.22)');
  glowGrad.addColorStop(0.55, 'rgba(37, 99, 235, 0.12)');
  glowGrad.addColorStop(1, 'rgba(4, 9, 22, 0)');
  ctx.fillStyle = glowGrad;
  ctx.fillRect(0, 0, 512, 512);

  [86, 138, 192, 236].forEach((r, idx) => {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.strokeStyle =
      idx === 2 ? 'rgba(56, 189, 248, 0.55)' : 'rgba(99, 102, 241, 0.28)';
    ctx.lineWidth = idx === 2 ? 2.2 : 1.2;
    ctx.stroke();
  });

  for (let i = 0; i < 48; i++) {
    const angle = (i / 48) * Math.PI * 2;
    const inner = i % 4 === 0 ? 180 : 187;
    const outer = 198;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(angle) * inner, cy + Math.sin(angle) * inner);
    ctx.lineTo(cx + Math.cos(angle) * outer, cy + Math.sin(angle) * outer);
    ctx.strokeStyle =
      i % 4 === 0 ? 'rgba(103, 232, 249, 0.65)' : 'rgba(56, 189, 248, 0.25)';
    ctx.lineWidth = i % 4 === 0 ? 2 : 1;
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

export const HumanDigitalTwin3D: React.FC<HumanDigitalTwin3DProps> = ({
  model,
  selectedSystem,
  highlightedSystems = [],
  activeConnectionLabel,
  onSelectSystem,
  onSelectOrgan,
  heightClass = 'h-[640px]',
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [viewMode, setViewMode] = useState<TwinViewMode>('hologram');
  const [explodeLevel, setExplodeLevel] = useState(0);
  const [hoveredOrgan, setHoveredOrgan] = useState<OrganMetadata | null>(null);
  const [selectedOrgan, setSelectedOrgan] = useState<OrganMetadata | null>(null);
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
      cameraPresetRef.current = { pos: [0, 0.96, 3.35], target: [0, 0.91, 0] };
    } else if (preset === 'head') {
      cameraPresetRef.current = { pos: [0.34, 1.66, 1.18], target: [0, 1.64, 0] };
    } else if (preset === 'thorax') {
      cameraPresetRef.current = { pos: [0.38, 1.31, 1.28], target: [0, 1.26, 0] };
    } else {
      cameraPresetRef.current = { pos: [-0.34, 1.02, 1.32], target: [0, 0.98, 0] };
    }
    cameraAnimatingRef.current = true;
  };

  useEffect(() => {
    if (!selectedSystem) {
      setSelectedOrgan(null);
      onSelectOrganRef.current?.(null);
      cameraPresetRef.current = { pos: [0, 0.96, 3.35], target: [0, 0.91, 0] };
      cameraAnimatingRef.current = true;
      return;
    }
    const meta = SYSTEM_META[selectedSystem];
    const angleX = selectedSystem === 'digestive' ? -0.34 : 0.34;
    const dist =
      selectedSystem === 'skeletal' || selectedSystem === 'muscular'
        ? 2.85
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
    const height = container.clientHeight || 640;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x040916);
    scene.fog = new THREE.Fog(0x040916, 6.5, 16);

    const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 40);
    camera.position.set(0, 0.96, 3.35);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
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

    // Balanced Medical Hologram Studio Lighting
    const hemiLight = new THREE.HemisphereLight(0x7dd3fc, 0x0f172a, 1.05);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xf8fafc, 2.2);
    keyLight.position.set(2.2, 3.4, 2.8);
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

    const cyanRimLight = new THREE.DirectionalLight(0x38bdf8, 1.35);
    cyanRimLight.position.set(-2.4, 2.0, -2.4);
    scene.add(cyanRimLight);

    const violetRimLight = new THREE.DirectionalLight(0xa78bfa, 0.85);
    violetRimLight.position.set(2.2, 1.5, -2.2);
    scene.add(violetRimLight);

    const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();
    const disposables: { dispose: () => void }[] = [envTex];

    const contactTex = createContactShadowTexture();
    const holoFloorTex = createHologramFloorTexture(maxAnisotropy);
    disposables.push(contactTex, holoFloorTex);

    // Contact shadow plane directly beneath soles
    const contactGeo = new THREE.PlaneGeometry(1.3, 1.3);
    const contactMat = new THREE.MeshBasicMaterial({
      map: contactTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.9,
    });
    const contactPlane = new THREE.Mesh(contactGeo, contactMat);
    contactPlane.rotation.x = -Math.PI / 2;
    contactPlane.position.y = 0.003;
    scene.add(contactPlane);
    disposables.push(contactGeo, contactMat);

    // Holographic Biometric Floor Calibration Disc
    const holoFloorGeo = new THREE.PlaneGeometry(1.68, 1.68);
    const holoFloorMat = new THREE.MeshBasicMaterial({
      map: holoFloorTex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const holoFloor = new THREE.Mesh(holoFloorGeo, holoFloorMat);
    holoFloor.rotation.x = -Math.PI / 2;
    holoFloor.position.y = 0.01;
    scene.add(holoFloor);
    disposables.push(holoFloorGeo, holoFloorMat);

    // Subtle dark obsidian plinth beneath floor disc
    const plinthGeo = new THREE.CylinderGeometry(0.68, 0.76, 0.036, 48);
    const plinthMat = new THREE.MeshStandardMaterial({
      color: 0x0b152d,
      roughness: 0.35,
      metalness: 0.42,
    });
    const plinth = new THREE.Mesh(plinthGeo, plinthMat);
    plinth.position.y = -0.018;
    plinth.receiveShadow = !isSoftwareGl;
    scene.add(plinth);
    disposables.push(plinthGeo, plinthMat);

    // Subtle animated holographic scanner ring orbiting the figure
    const scanRingGeo = new THREE.TorusGeometry(0.46, 0.0025, 8, 64);
    const scanRingMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.28,
    });
    const scanRing = new THREE.Mesh(scanRingGeo, scanRingMat);
    scanRing.rotation.x = Math.PI / 2;
    scanRing.position.y = 0.9;
    scene.add(scanRing);
    disposables.push(scanRingGeo, scanRingMat);

    // Build Sculpted Full-Body Human Anatomy & 6 Systems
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
    controls.autoRotateSpeed = 0.9;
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
      if (hits.length > 0) {
        const ud = hits[0].object.userData;
        const sysId = ud.systemId as BodySystemId | undefined;
        const organId = ud.organId as string | undefined;
        if (!sysId) return null;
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
        const sameSystem = selectedSystemRef.current === hitOrgan.systemId;
        setSelectedOrgan((prev) =>
          prev?.organId === hitOrgan.organId && sameSystem ? null : hitOrgan
        );
        onSelectOrganRef.current?.(
          sameSystem ? null : hitOrgan
        );
        onSelectSystemRef.current(
          sameSystem ? null : hitOrgan.systemId
        );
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

    function updateFlowParticles(elapsed: number, explodeVal: number) {
      // Cardiovascular blood-flow pulses
      const cardioOffset = systemExplodeDirs.cardiovascular;
      anatomy.flowTracks.cardio.forEach((tr, idx) => {
        const t = (elapsed * tr.speed + tr.phaseOffset) % 1;
        tr.curve.getPointAt(t, _flowPos);
        _flowPos.x += cardioOffset.x * explodeVal * 0; // already inside systemGroups.cardiovascular
        _flowMat4.compose(_flowPos, _flowQuat, _flowScale);
        anatomy.flowMeshes.cardio.setMatrixAt(idx, _flowMat4);
      });
      anatomy.flowMeshes.cardio.instanceMatrix.needsUpdate = true;

      // Nervous synaptic impulses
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

      // Update hologram Fresnel scan uniform & floor ring rotation
      anatomy.shellMat.uniforms.uTime.value = elapsed;
      holoFloor.rotation.z = elapsed * 0.08;
      scanRing.position.y = 0.06 + ((Math.sin(elapsed * 0.65) + 1) * 0.5) * 1.66;
      scanRingMat.opacity = activeSys ? 0.14 : 0.26;

      // Heartbeat & Respiratory Breathing cycles
      const hrHz = curModel.estimatedPulseVisualBpm / 60;
      const beatPhase = (elapsed * hrHz) % 1;
      const systolic =
        Math.exp(-Math.pow((beatPhase - 0.16) / 0.07, 2)) * 0.13 +
        Math.exp(-Math.pow((beatPhase - 0.34) / 0.08, 2)) * 0.06;
      anatomy.heartGroup.scale.setScalar(1 + systolic);

      const respHz = curModel.estimatedBreathVisualRpm / 60;
      const breathWave = (Math.sin(elapsed * respHz * Math.PI * 2) + 1) * 0.5;
      anatomy.lungsGroup.scale.set(
        1 + breathWave * 0.048,
        1 + breathWave * 0.024,
        1 + breathWave * 0.065
      );
      anatomy.diaphragmMesh.position.y = 1.125 - breathWave * 0.015;

      // Exploded layer interpolation
      currentExplode = THREE.MathUtils.damp(currentExplode, explodeTargetRef.current, 6, dt);
      SYSTEM_IDS.forEach((id) => {
        const g = anatomy.systemGroups[id];
        const dir = systemExplodeDirs[id];
        g.position.set(dir.x * currentExplode, dir.y * currentExplode, dir.z * currentExplode);
      });

      updateFlowParticles(elapsed, currentExplode);

      // Update holographic shell & material focus styling
      const hasFocusFilter = activeSys !== null || multiHighlighted.length > 0;
      anatomy.shellMat.uniforms.uOpacity.value =
        mode === 'xray' ? 0.14 : hasFocusFilter ? 0.16 : 0.24;
      anatomy.wireMat.opacity = mode === 'xray' ? 0.085 : hasFocusFilter ? 0.025 : 0.045;

      SYSTEM_IDS.forEach((id) => {
        const sysInfo = curModel.systems[id];
        const isFocus =
          activeSys === id || (activeSys === null && multiHighlighted.includes(id));
        const dimmed = hasFocusFilter && !isFocus;

        // Flow meshes visibility follows system highlight
        if (id === 'cardiovascular') {
          anatomy.flowMeshes.cardio.visible = !dimmed && mode !== 'xray';
        }
        if (id === 'nervous') {
          anatomy.flowMeshes.nervous.visible = !dimmed && mode !== 'xray';
        }

        anatomy.systemMaterials[id].forEach((mat) => {
          const baseHex = (mat.userData.baseColorHex as number) ?? ANATOMICAL_SYSTEM_COLORS[id];
          const baseOpacity = (mat.userData.baseOpacity as number) ?? 0.94;

          let targetHex = baseHex;
          if (mode === 'status') {
            targetHex = Number(STATE_VISUALS[sysInfo.state].hex.replace('#', '0x'));
          } else if (mode === 'xray') {
            targetHex = isFocus ? 0x38bdf8 : 0x475569;
          }

          _tempColor.setHex(targetHex);

          // Muscular layer stays softly translucent when viewing all systems so heart/lungs/digestive shine cleanly
          const defaultOpacity =
            id === 'muscular' ? (isFocus ? 0.88 : 0.34) : baseOpacity;
          const targetOpacity = dimmed
            ? 0.08
            : mode === 'xray' && !isFocus
              ? 0.24
              : defaultOpacity;

          const pulseGlow =
            id === 'cardiovascular'
              ? systolic * 1.4
              : id === 'nervous'
                ? 0.08 + Math.sin(elapsed * 2.4) * 0.05
                : 0;
          const targetEmissive = isFocus
            ? 0.56 + pulseGlow
            : dimmed
              ? 0.02
              : 0.2 + pulseGlow;

          mat.color.lerp(_tempColor, 0.16);
          mat.emissive.lerp(_tempColor, 0.16);
          mat.opacity = THREE.MathUtils.damp(mat.opacity, targetOpacity, 8, dt);
          mat.emissiveIntensity = THREE.MathUtils.damp(
            mat.emissiveIntensity,
            targetEmissive,
            8,
            dt
          );
        });
      });

      // Handle explicit Zoom In / Out button clicks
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

      // Smooth Camera Preset Transitions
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

      // Update projected 3D organ pins smoothly (~12Hz when labels enabled)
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
                  anatomy.organsBySystem.nervous[0], // Brain
                  anatomy.organsBySystem.cardiovascular[0], // Heart
                  anatomy.organsBySystem.respiratory[1], // Lungs
                  anatomy.organsBySystem.digestive[0], // Liver
                  anatomy.organsBySystem.digestive[1], // Stomach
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
            const inBounds = xPct >= 8 && xPct <= 92 && yPct >= 10 && yPct <= 82;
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

  const handleResetAll = () => {
    setExplodeLevel(0);
    setSelectedOrgan(null);
    setHoveredOrgan(null);
    onSelectOrgan?.(null);
    onSelectSystem(null);
    applyCameraPreset('full');
  };

  return (
    <div
      className={`relative w-full ${heightClass} rounded-2xl border border-cyan-400/25 bg-[#040916] overflow-hidden select-none`}
    >
      <div ref={mountRef} className="w-full h-full" />

      {contextLost && (
        <div className="absolute inset-0 bg-[#040916]/95 flex flex-col items-center justify-center p-6 text-center z-20">
          <p className="text-sm font-medium text-white mb-1">3D Anatomical Twin Restoring</p>
          <p className="text-xs text-slate-400">Reloading WebGL rendering context...</p>
        </div>
      )}

      {/* Interactive 3D Projected Organ Callout Pins */}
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
                borderColor: isOrganActive ? colorHex : 'rgba(56, 189, 248, 0.35)',
              }}
              className={`absolute -translate-x-1/2 -translate-y-1/2 z-10 inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border text-[10px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                isOrganActive
                  ? 'bg-[#07142E]/95 text-white'
                  : 'bg-[#061026]/85 text-cyan-100 hover:bg-[#0A1A3D]'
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

      {/* Minimal Top-Left Readout (Solid translucent dark surface, zero backdrop-blur) */}
      <div className="absolute top-3.5 left-3.5 z-10 max-w-[330px] pointer-events-none">
        <div className="bg-[#071128]/92 border border-cyan-400/30 rounded-xl px-3.5 py-2.5 pointer-events-auto space-y-1">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-white truncate">
              {inspectedOrgan
                ? inspectedOrgan.name
                : activeSystemInfo
                  ? activeSystemInfo.name
                  : activeConnectionLabel
                    ? `Highlighted: ${activeConnectionLabel}`
                    : 'Human Digital Twin · Full Anatomy'}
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
                  ? `${highlightedSystems.length} connected physiological systems illuminated.`
                  : 'Drag 360° to rotate · Scroll to zoom · Click any organ or system'}
          </p>
        </div>
      </div>

      {/* Compact Top-Right Zoom & Reset Quick Controls */}
      <div className="absolute top-3.5 right-3.5 z-10 flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => {
            zoomDeltaQueueRef.current = -0.45;
          }}
          title="Zoom in"
          className="p-2 rounded-lg bg-[#071128]/92 border border-cyan-400/30 text-cyan-200 hover:bg-[#0E1E44] cursor-pointer"
        >
          <ZoomIn className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => {
            zoomDeltaQueueRef.current = 0.45;
          }}
          title="Zoom out"
          className="p-2 rounded-lg bg-[#071128]/92 border border-cyan-400/30 text-cyan-200 hover:bg-[#0E1E44] cursor-pointer"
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
              : 'bg-[#071128]/92 border-cyan-400/30 text-slate-200 hover:bg-[#0E1E44]'
          }`}
        >
          <RefreshCw className="w-3 h-3" />
          360°
        </button>
        <button
          type="button"
          onClick={handleResetAll}
          title="Reset body position"
          className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg bg-[#071128]/92 border border-cyan-400/30 text-[11px] font-semibold text-slate-200 hover:bg-[#0E1E44] cursor-pointer whitespace-nowrap"
        >
          <RotateCcw className="w-3 h-3" />
          Reset
        </button>
      </div>

      {/* Collapsible Unified Bottom Control Dock */}
      <div
        className={`absolute left-1/2 -translate-x-1/2 bottom-3 z-10 w-[96%] max-w-[880px] transition-transform duration-200 ease-out ${
          dockCollapsed ? 'translate-y-[calc(100%-34px)]' : 'translate-y-0'
        }`}
      >
        <div className="flex justify-center mb-1.5">
          <button
            type="button"
            onClick={() => setDockCollapsed((c) => !c)}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#071128]/94 border border-cyan-400/30 text-[11px] font-medium text-cyan-100 hover:bg-[#0D1E42] transition-colors cursor-pointer whitespace-nowrap"
          >
            {dockCollapsed ? (
              <ChevronUp className="w-3.5 h-3.5" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" />
            )}
            {dockCollapsed ? 'Show Twin Controls (H)' : 'Hide Twin Controls (H)'}
          </button>
        </div>

        <div className="bg-[#071128]/94 border border-cyan-400/30 rounded-2xl p-3 space-y-2.5">
          {/* Row 1: System Switcher */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setSelectedOrgan(null);
                onSelectOrgan?.(null);
                onSelectSystem(null);
              }}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                selectedSystem === null && highlightedSystems.length === 0
                  ? 'bg-cyan-500 text-[#040916]'
                  : 'bg-[#0E1C3D] text-slate-200 hover:bg-[#152854]'
              }`}
            >
              All 6 Systems
            </button>
            {SYSTEM_IDS.map((sysId) => {
              const s = model.systems[sysId];
              const active =
                selectedSystem === sysId ||
                (selectedSystem === null && highlightedSystems.includes(sysId));
              const sysHex = `#${ANATOMICAL_SYSTEM_COLORS[sysId]
                .toString(16)
                .padStart(6, '0')}`;
              return (
                <button
                  key={sysId}
                  type="button"
                  onClick={() => {
                    setSelectedOrgan(null);
                    onSelectOrgan?.(null);
                    onSelectSystem(selectedSystem === sysId ? null : sysId);
                  }}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap border ${
                    active
                      ? 'bg-[#142B5E] text-white border-cyan-300'
                      : 'bg-[#0C1836] text-slate-300 border-slate-700/70 hover:bg-[#132550]'
                  }`}
                >
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: sysHex }}
                  />
                  {s.shortLabel}
                </button>
              );
            })}
          </div>

          {/* Row 2: Visual Modes, Explode Layers, Labels Toggle, Camera Framing */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-slate-800">
            <div className="flex items-center gap-1 bg-[#0B1733] p-0.5 rounded-lg border border-slate-800">
              <Eye className="w-3.5 h-3.5 text-cyan-300 ml-1.5 mr-0.5" />
              {(
                [
                  { id: 'hologram', label: 'Hologram' },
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
                      ? 'bg-cyan-500 text-[#040916]'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <label className="flex items-center gap-2 text-[11px] font-medium text-slate-300">
              <Layers className="w-3.5 h-3.5 text-cyan-300" />
              <span>Explode</span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={explodeLevel}
                onChange={(e) => setExplodeLevel(Number(e.target.value))}
                className="w-20 accent-cyan-400 cursor-pointer"
              />
              <span className="font-mono-tabular w-8 text-right text-cyan-300">
                {Math.round(explodeLevel * 100)}%
              </span>
            </label>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setShowLabels((l) => !l)}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  showLabels
                    ? 'bg-violet-500/25 text-violet-200 border border-violet-400/50'
                    : 'bg-[#0C1836] text-slate-400 border border-slate-800'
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
                      : 'bg-[#0C1836] text-slate-300 hover:bg-[#132550]'
                  }`}
                >
                  {cam.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
