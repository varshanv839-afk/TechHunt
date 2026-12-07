import * as THREE from 'three';
import type { BodySystemId } from '../../types/bodyverse';

export interface OrganMetadata {
  organId: string;
  systemId: BodySystemId;
  name: string;
  shortDesc: string;
  anchorPos: [number, number, number];
}

export interface FlowParticleTrack {
  curve: THREE.CatmullRomCurve3;
  phaseOffset: number;
  speed: number;
  systemId: BodySystemId;
}

export interface BuiltTwinAnatomy {
  twinRoot: THREE.Group;
  bodyShellGroup: THREE.Group;
  shellMat: THREE.ShaderMaterial;
  wireMat: THREE.MeshBasicMaterial;
  systemGroups: Record<BodySystemId, THREE.Group>;
  systemMaterials: Record<BodySystemId, THREE.MeshStandardMaterial[]>;
  heartGroup: THREE.Group;
  lungsGroup: THREE.Group;
  diaphragmMesh: THREE.Mesh;
  flowMeshes: {
    cardio: THREE.InstancedMesh;
    nervous: THREE.InstancedMesh;
  };
  flowTracks: {
    cardio: FlowParticleTrack[];
    nervous: FlowParticleTrack[];
  };
  raycastTargets: THREE.Object3D[];
  organsBySystem: Record<BodySystemId, OrganMetadata[]>;
  allOrgans: OrganMetadata[];
  disposables: { dispose: () => void }[];
}

export const ANATOMICAL_SYSTEM_COLORS: Record<BodySystemId, number> = {
  cardiovascular: 0xef4444,
  respiratory: 0x38bdf8,
  muscular: 0xf59e0b,
  skeletal: 0xe2e8f0,
  digestive: 0x2dd4bf,
  nervous: 0xa78bfa,
};

function createMuscleStriationTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 5) {
    ctx.fillStyle = y % 10 === 0 ? 'rgba(60, 10, 10, 0.22)' : 'rgba(255, 220, 180, 0.1)';
    ctx.fillRect(0, y, 256, 2);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 5);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createBrainCorticalTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#e5dbff';
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = 'rgba(76, 29, 149, 0.35)';
  ctx.lineWidth = 4;
  for (let i = 0; i < 28; i++) {
    ctx.beginPath();
    const y0 = (i / 28) * 256;
    ctx.moveTo(0, y0);
    for (let x = 0; x <= 256; x += 24) {
      const wave = Math.sin(x * 0.06 + i * 1.3) * 9 + Math.cos(x * 0.11 - i) * 4;
      ctx.lineTo(x, y0 + wave);
    }
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Generates a continuous sculpted anatomical surface by lofting asymmetric elliptical rings
 * along Y with subtle front/back contour modulation (chest, spine furrow, waist, hips).
 */
interface TorsoSlice {
  y: number;
  rx: number;
  zFront: number;
  zBack: number;
  zCenter: number;
  chestNotch?: number;
  spineGroove?: number;
}

function buildLoftedTorsoGeometry(slices: TorsoSlice[], radialSegs = 44): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let r = 0; r < slices.length; r++) {
    const s = slices[r];
    const v = r / (slices.length - 1);
    for (let c = 0; c <= radialSegs; c++) {
      const u = c / radialSegs;
      const theta = u * Math.PI * 2;
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);

      let rx = s.rx;
      // Smoothly differentiate anterior (+Z) and posterior (-Z) depth
      let rz = sinT >= 0 ? s.zFront : s.zBack;

      // Subtle anatomical sternum / pec / spinal groove shaping
      if (s.chestNotch && sinT > 0.25) {
        const frontCenter = Math.exp(-Math.pow(cosT / 0.22, 2));
        const pecBulge = Math.exp(-Math.pow((Math.abs(cosT) - 0.45) / 0.28, 2));
        rz += s.chestNotch * (pecBulge * 0.012 - frontCenter * 0.01);
      }
      if (s.spineGroove && sinT < -0.35) {
        const backCenter = Math.exp(-Math.pow(cosT / 0.22, 2));
        rz -= s.spineGroove * backCenter * 0.008;
      }

      const x = cosT * rx;
      const z = s.zCenter + sinT * rz;
      positions.push(x, s.y, z);
      uvs.push(u, v);
    }
  }

  const stride = radialSegs + 1;
  for (let r = 0; r < slices.length - 1; r++) {
    for (let c = 0; c < radialSegs; c++) {
      const a = r * stride + c;
      const b = a + 1;
      const d = (r + 1) * stride + c;
      const e = d + 1;
      indices.push(a, d, b);
      indices.push(b, d, e);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

interface LimbStation {
  pos: [number, number, number];
  rx: number;
  rz: number;
}

/**
 * Generates a continuous, smooth tapered limb geometry along a 3D anatomical path
 * (zero disconnected capsules or ball joints).
 */
function buildLoftedLimbGeometry(
  stations: LimbStation[],
  radialSegs = 22,
  capEnds = true
): THREE.BufferGeometry {
  const curvePts = stations.map((st) => new THREE.Vector3(...st.pos));
  const curve = new THREE.CatmullRomCurve3(curvePts);
  const steps = Math.max(24, stations.length * 6);
  const frames = curve.computeFrenetFrames(steps, false);

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const interpolateRadius = (t: number): [number, number] => {
    const scaled = t * (stations.length - 1);
    const idx = Math.min(stations.length - 2, Math.floor(scaled));
    const frac = scaled - idx;
    const rx = THREE.MathUtils.lerp(stations[idx].rx, stations[idx + 1].rx, frac);
    const rz = THREE.MathUtils.lerp(stations[idx].rz, stations[idx + 1].rz, frac);
    return [rx, rz];
  };

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const pt = curve.getPointAt(t);
    const N = frames.normals[i];
    const B = frames.binormals[i];
    const [rx, rz] = interpolateRadius(t);

    for (let j = 0; j <= radialSegs; j++) {
      const theta = (j / radialSegs) * Math.PI * 2;
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);

      const vx = pt.x + (N.x * cosT * rx + B.x * sinT * rz);
      const vy = pt.y + (N.y * cosT * rx + B.y * sinT * rz);
      const vz = pt.z + (N.z * cosT * rx + B.z * sinT * rz);
      positions.push(vx, vy, vz);
      uvs.push(j / radialSegs, t);
    }
  }

  const stride = radialSegs + 1;
  for (let i = 0; i < steps; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * stride + j;
      const b = a + 1;
      const d = (i + 1) * stride + j;
      const e = d + 1;
      indices.push(a, d, b);
      indices.push(b, d, e);
    }
  }

  if (capEnds) {
    const startCenterIdx = positions.length / 3;
    const pStart = stations[0].pos;
    positions.push(pStart[0], pStart[1], pStart[2]);
    uvs.push(0.5, 0);
    for (let j = 0; j < radialSegs; j++) {
      indices.push(startCenterIdx, j + 1, j);
    }

    const endCenterIdx = positions.length / 3;
    const pEnd = stations[stations.length - 1].pos;
    positions.push(pEnd[0], pEnd[1], pEnd[2]);
    uvs.push(0.5, 1);
    const lastRow = steps * stride;
    for (let j = 0; j < radialSegs; j++) {
      indices.push(endCenterIdx, lastRow + j, lastRow + j + 1);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a custom variable-radius curved organ geometry (ideal for the J-shaped stomach,
 * aortic arch, and segmented colon).
 */
function buildVariableTubeGeometry(
  points: [number, number, number][],
  radii: number[],
  tubularSegs = 36,
  radialSegs = 16,
  ribRipple = 0
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  const frames = curve.computeFrenetFrames(tubularSegs, false);

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= tubularSegs; i++) {
    const t = i / tubularSegs;
    const pt = curve.getPointAt(t);
    const N = frames.normals[i];
    const B = frames.binormals[i];

    const rScaled = t * (radii.length - 1);
    const rIdx = Math.min(radii.length - 2, Math.floor(rScaled));
    const rFrac = rScaled - rIdx;
    let rad = THREE.MathUtils.lerp(radii[rIdx], radii[rIdx + 1], rFrac);
    if (ribRipple > 0) {
      rad *= 1 + Math.sin(t * Math.PI * 26) * ribRipple;
    }

    for (let j = 0; j <= radialSegs; j++) {
      const theta = (j / radialSegs) * Math.PI * 2;
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);
      positions.push(
        pt.x + (N.x * cosT + B.x * sinT) * rad,
        pt.y + (N.y * cosT + B.y * sinT) * rad,
        pt.z + (N.z * cosT + B.z * sinT) * rad
      );
      uvs.push(j / radialSegs, t);
    }
  }

  const stride = radialSegs + 1;
  for (let i = 0; i < tubularSegs; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * stride + j;
      const b = a + 1;
      const d = (i + 1) * stride + j;
      const e = d + 1;
      indices.push(a, d, b);
      indices.push(b, d, e);
    }
  }

  const startIdx = positions.length / 3;
  const p0 = curve.getPointAt(0);
  positions.push(p0.x, p0.y, p0.z);
  uvs.push(0.5, 0);
  for (let j = 0; j < radialSegs; j++) {
    indices.push(startIdx, j + 1, j);
  }

  const endIdx = positions.length / 3;
  const p1 = curve.getPointAt(1);
  positions.push(p1.x, p1.y, p1.z);
  uvs.push(0.5, 1);
  const lastRow = tubularSegs * stride;
  for (let j = 0; j < radialSegs; j++) {
    indices.push(endIdx, lastRow + j, lastRow + j + 1);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function buildHumanDigitalTwinAnatomy(
  maxAnisotropy: number,
  isSoftwareGl: boolean
): BuiltTwinAnatomy {
  const disposables: { dispose: () => void }[] = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const twinRoot = new THREE.Group();
  const bodyShellGroup = new THREE.Group();
  twinRoot.add(bodyShellGroup);

  const muscleTex = track(createMuscleStriationTexture(maxAnisotropy));
  const brainTex = track(createBrainCorticalTexture(maxAnisotropy));

  // Holographic Glass-Like Fresnel Shader Material for semi-transparent human shell
  const shellMat = track(
    new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uColor: { value: new THREE.Color(0x0ea5e9) },
        uRimColor: { value: new THREE.Color(0xe0f2fe) },
        uOpacity: { value: 0.28 },
        uScanIntensity: { value: 0.48 },
      },
      vertexShader: `
        varying vec3 vNormal;
        varying vec3 vViewPos;
        varying vec3 vWorldPos;

        void main() {
          vNormal = normalize(normalMatrix * normal);
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          vViewPos = -mvPos.xyz;
          vWorldPos = (modelMatrix * vec4(position, 1.0)).xyz;
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uColor;
        uniform vec3 uRimColor;
        uniform float uOpacity;
        uniform float uScanIntensity;

        varying vec3 vNormal;
        varying vec3 vViewPos;
        varying vec3 vWorldPos;

        void main() {
          vec3 N = normalize(vNormal);
          vec3 V = normalize(vViewPos);
          float ndotv = clamp(abs(dot(N, V)), 0.0, 1.0);
          float fresnel = pow(1.0 - ndotv, 2.2);
          float specRim = pow(1.0 - ndotv, 5.0);

          // Dual smooth biometric scan beams sweeping gently
          float scanPos = mod(uTime * 0.24, 2.2) - 0.18;
          float scanLine = exp(-pow((vWorldPos.y - scanPos) / 0.038, 2.0)) * uScanIntensity;

          // Fine holographic horizontal & meridian telemetry lines
          float horizGrid = smoothstep(0.95, 1.0, abs(sin(vWorldPos.y * 56.0))) * 0.09;
          float vertGrid = smoothstep(0.975, 1.0, abs(sin(vWorldPos.x * 48.0))) * 0.05;

          vec3 baseBody = mix(uColor * 0.65, uRimColor, fresnel * 0.9 + specRim * 0.45);
          vec3 col = baseBody + vec3(0.65, 0.96, 1.0) * (scanLine + horizGrid + vertGrid + specRim * 0.35);
          float alpha = clamp(uOpacity * (0.09 + fresnel * 1.25 + specRim * 0.45) + scanLine * 0.28 + horizGrid * 0.14, 0.015, 0.7);

          gl_FragColor = vec4(col, alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      side: THREE.FrontSide,
    })
  );

  const wireMat = track(
    new THREE.MeshBasicMaterial({
      color: 0x7dd3fc,
      wireframe: true,
      transparent: true,
      opacity: 0.038,
      depthWrite: false,
    })
  );

  const addShellGeometry = (geo: THREE.BufferGeometry) => {
    track(geo);
    const mesh = new THREE.Mesh(geo, shellMat);
    mesh.renderOrder = 6;
    bodyShellGroup.add(mesh);

    const wire = new THREE.Mesh(geo, wireMat);
    wire.scale.setScalar(1.003);
    wire.renderOrder = 5;
    bodyShellGroup.add(wire);
    return mesh;
  };

  // 1. Continuous Sculpted Torso -> Pelvis -> Neck -> Head Profile (0.76m to 1.82m)
  const torsoSlices: TorsoSlice[] = [
    { y: 0.78, rx: 0.06, zFront: 0.06, zBack: 0.06, zCenter: 0.0 },
    { y: 0.82, rx: 0.142, zFront: 0.092, zBack: 0.098, zCenter: 0.0 }, // Pelvic base
    { y: 0.89, rx: 0.172, zFront: 0.105, zBack: 0.115, zCenter: -0.004, spineGroove: 0.7 }, // Hips / Iliac
    { y: 0.98, rx: 0.154, zFront: 0.104, zBack: 0.092, zCenter: 0.004, spineGroove: 1.0 }, // Lower waist
    { y: 1.07, rx: 0.148, zFront: 0.108, zBack: 0.088, zCenter: 0.006, spineGroove: 1.0 }, // Mid waist
    { y: 1.18, rx: 0.168, zFront: 0.122, zBack: 0.105, zCenter: 0.002, chestNotch: 0.7, spineGroove: 0.9 }, // Lower ribcage
    { y: 1.31, rx: 0.188, zFront: 0.132, zBack: 0.116, zCenter: -0.002, chestNotch: 1.0, spineGroove: 0.8 }, // Pectoral chest
    { y: 1.40, rx: 0.214, zFront: 0.118, zBack: 0.112, zCenter: -0.004, chestNotch: 0.5 }, // Shoulders / Deltoid root
    { y: 1.45, rx: 0.142, zFront: 0.084, zBack: 0.09, zCenter: -0.006 }, // Trapezius slope
    { y: 1.485, rx: 0.066, zFront: 0.064, zBack: 0.068, zCenter: -0.004 }, // Neck base
    { y: 1.545, rx: 0.056, zFront: 0.056, zBack: 0.058, zCenter: 0.002 }, // Mid neck
    { y: 1.575, rx: 0.064, zFront: 0.078, zBack: 0.066, zCenter: 0.012 }, // Jaw / Chin transition
    { y: 1.625, rx: 0.078, zFront: 0.096, zBack: 0.082, zCenter: 0.01 }, // Cheekbones / Jaw
    { y: 1.685, rx: 0.084, zFront: 0.098, zBack: 0.095, zCenter: 0.005 }, // Brow / Orbit level
    { y: 1.755, rx: 0.076, zFront: 0.086, zBack: 0.092, zCenter: -0.002 }, // Upper forehead
    { y: 1.805, rx: 0.046, zFront: 0.054, zBack: 0.058, zCenter: -0.004 }, // Crown taper
    { y: 1.825, rx: 0.001, zFront: 0.001, zBack: 0.001, zCenter: -0.004 }, // Top apex
  ];
  addShellGeometry(buildLoftedTorsoGeometry(torsoSlices, 48));

  // Subtle anatomical facial nose bridge & ear silhouettes on the shell
  const noseGeo = track(new THREE.ConeGeometry(0.016, 0.044, 12));
  noseGeo.rotateX(Math.PI * 0.42);
  const noseMesh = new THREE.Mesh(noseGeo, shellMat);
  noseMesh.position.set(0, 1.652, 0.102);
  noseMesh.renderOrder = 6;
  bodyShellGroup.add(noseMesh);

  // 2. Continuous Sculpted Arms + Hands & Legs + Feet (Left & Right)
  [-1, 1].forEach((side) => {
    // Continuous Arm: Shoulder -> Deltoid -> Biceps -> Elbow -> Forearm -> Wrist -> Hand
    const armGeo = buildLoftedLimbGeometry(
      [
        { pos: [side * 0.175, 1.395, -0.004], rx: 0.058, rz: 0.058 },
        { pos: [side * 0.218, 1.375, -0.002], rx: 0.058, rz: 0.062 },
        { pos: [side * 0.242, 1.24, -0.006], rx: 0.048, rz: 0.052 },
        { pos: [side * 0.258, 1.095, -0.014], rx: 0.04, rz: 0.042 },
        { pos: [side * 0.278, 0.94, 0.012], rx: 0.039, rz: 0.041 },
        { pos: [side * 0.295, 0.815, 0.036], rx: 0.026, rz: 0.029 },
        { pos: [side * 0.305, 0.745, 0.048], rx: 0.018, rz: 0.036 },
        { pos: [side * 0.312, 0.675, 0.055], rx: 0.011, rz: 0.024 },
      ],
      22,
      true
    );
    addShellGeometry(armGeo);

    // Subtle thumb contour
    const thumbGeo = buildLoftedLimbGeometry(
      [
        { pos: [side * 0.295, 0.785, 0.05], rx: 0.011, rz: 0.012 },
        { pos: [side * 0.282, 0.735, 0.068], rx: 0.008, rz: 0.009 },
      ],
      10,
      true
    );
    addShellGeometry(thumbGeo);

    // Continuous Leg: Hip -> Thigh -> Knee -> Calf -> Ankle -> Foot (resting flush at y = 0.0)
    const legGeo = buildLoftedLimbGeometry(
      [
        { pos: [side * 0.102, 0.87, -0.002], rx: 0.088, rz: 0.092 },
        { pos: [side * 0.104, 0.68, 0.008], rx: 0.078, rz: 0.082 },
        { pos: [side * 0.096, 0.495, 0.012], rx: 0.054, rz: 0.056 },
        { pos: [side * 0.094, 0.35, -0.012], rx: 0.056, rz: 0.062 },
        { pos: [side * 0.091, 0.185, -0.014], rx: 0.04, rz: 0.042 },
        { pos: [side * 0.091, 0.075, -0.01], rx: 0.035, rz: 0.04 },
        { pos: [side * 0.092, 0.03, 0.035], rx: 0.042, rz: 0.044 },
        { pos: [side * 0.094, 0.022, 0.11], rx: 0.044, rz: 0.026 },
        { pos: [side * 0.095, 0.018, 0.155], rx: 0.034, rz: 0.015 },
      ],
      24,
      true
    );
    addShellGeometry(legGeo);
  });

  // 3. Six Modular Anatomical System Groups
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
  const organsBySystem: Record<BodySystemId, OrganMetadata[]> = {
    cardiovascular: [],
    respiratory: [],
    muscular: [],
    skeletal: [],
    digestive: [],
    nervous: [],
  };
  const allOrgans: OrganMetadata[] = [];
  const raycastTargets: THREE.Object3D[] = [];

  (Object.keys(systemGroups) as BodySystemId[]).forEach((id) => twinRoot.add(systemGroups[id]));

  const registerOrgan = (meta: OrganMetadata) => {
    if (!organsBySystem[meta.systemId].some((o) => o.organId === meta.organId)) {
      organsBySystem[meta.systemId].push(meta);
      allOrgans.push(meta);
    }
  };

  const makeMat = (
    sys: BodySystemId,
    opts: {
      color?: number;
      roughness: number;
      metalness: number;
      opacity?: number;
      map?: THREE.Texture;
      depthWrite?: boolean;
      emissiveIntensity?: number;
    }
  ) => {
    const baseHex = opts.color ?? ANATOMICAL_SYSTEM_COLORS[sys];
    const mat = track(
      new THREE.MeshStandardMaterial({
        color: baseHex,
        roughness: opts.roughness,
        metalness: opts.metalness,
        map: opts.map ?? null,
        transparent: true,
        opacity: opts.opacity ?? 0.94,
        depthWrite: opts.depthWrite ?? true,
        emissive: new THREE.Color(baseHex),
        emissiveIntensity: opts.emissiveIntensity ?? 0.22,
      })
    );
    mat.userData.baseColorHex = baseHex;
    mat.userData.baseOpacity = opts.opacity ?? 0.94;
    systemMaterials[sys].push(mat);
    return mat;
  };

  const attachOrganPart = (
    sys: BodySystemId,
    organ: OrganMetadata,
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    pos: [number, number, number] = [0, 0, 0],
    rot?: [number, number, number],
    parent?: THREE.Group
  ) => {
    track(geo);
    registerOrgan(organ);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(...pos);
    if (rot) mesh.rotation.set(...rot);
    mesh.castShadow = !isSoftwareGl;
    mesh.receiveShadow = !isSoftwareGl;
    mesh.userData.systemId = sys;
    mesh.userData.organId = organ.organId;
    mesh.userData.organName = organ.name;
    mesh.userData.organShortDesc = organ.shortDesc;
    mesh.layers.enable(1);
    raycastTargets.push(mesh);
    (parent ?? systemGroups[sys]).add(mesh);
    return mesh;
  };

  // =========================================================================
  // SYSTEM 1: SKELETAL (Skull, Mandible, S-Curve Spine, 10 Rib Pairs, Pelvis, Limb Bones)
  // =========================================================================
  const boneMat = makeMat('skeletal', {
    color: 0xe2e8f0,
    roughness: 0.56,
    metalness: 0.08,
    opacity: 0.92,
  });
  const discMat = makeMat('skeletal', {
    color: 0x94a3b8,
    roughness: 0.35,
    metalness: 0.12,
    opacity: 0.85,
  });

  const skullOrgan: OrganMetadata = {
    organId: 'skull',
    systemId: 'skeletal',
    name: 'Cranium & Mandible',
    shortDesc: 'Protective cranial vault housing the brain, orbits, and jaw structure.',
    anchorPos: [0, 1.69, 0.09],
  };
  const craniumGeo = new THREE.SphereGeometry(0.074, 28, 22);
  craniumGeo.scale(0.88, 1.04, 1.02);
  attachOrganPart('skeletal', skullOrgan, craniumGeo, boneMat, [0, 1.695, 0.002]);
  // Cheekbone / maxilla block
  attachOrganPart(
    'skeletal',
    skullOrgan,
    new THREE.CylinderGeometry(0.044, 0.036, 0.052, 16),
    boneMat,
    [0, 1.622, 0.026]
  );
  // Jaw / Mandible U-arch
  attachOrganPart(
    'skeletal',
    skullOrgan,
    buildVariableTubeGeometry(
      [
        [-0.048, 1.62, 0.005],
        [-0.042, 1.585, 0.032],
        [0, 1.572, 0.056],
        [0.042, 1.585, 0.032],
        [0.048, 1.62, 0.005],
      ],
      [0.011, 0.013, 0.015, 0.013, 0.011],
      22,
      10
    ),
    boneMat
  );

  // S-Curve Articulated Vertebral Column (22 vertebrae + discs)
  const spineOrgan: OrganMetadata = {
    organId: 'spine',
    systemId: 'skeletal',
    name: 'Vertebral Column & Sacrum',
    shortDesc: '24-segment S-curved axial spine protecting the spinal cord and bearing upright load.',
    anchorPos: [0, 1.15, -0.05],
  };
  for (let i = 0; i < 20; i++) {
    const t = i / 19;
    const y = 0.91 + t * 0.65;
    const zCurve = Math.sin(t * Math.PI * 1.85) * 0.016 - 0.028;
    const rad = THREE.MathUtils.lerp(0.024, 0.014, t);
    attachOrganPart(
      'skeletal',
      spineOrgan,
      new THREE.CylinderGeometry(rad, rad * 1.04, 0.024, 14),
      boneMat,
      [0, y, zCurve]
    );
    if (i < 19) {
      attachOrganPart(
        'skeletal',
        spineOrgan,
        new THREE.CylinderGeometry(rad * 0.96, rad * 0.96, 0.008, 12),
        discMat,
        [0, y + 0.016, zCurve]
      );
    }
    // Posterior spinous process
    attachOrganPart(
      'skeletal',
      spineOrgan,
      new THREE.BoxGeometry(0.008, 0.012, 0.022),
      boneMat,
      [0, y - 0.003, zCurve - rad - 0.007],
      [0.32, 0, 0]
    );
  }

  // Thoracic Ribcage & Sternum (thin anatomical arches so lungs & heart shine inside)
  const ribcageOrgan: OrganMetadata = {
    organId: 'ribcage',
    systemId: 'skeletal',
    name: 'Thoracic Ribcage & Sternum',
    shortDesc: 'Curved costal arches and sternum shielding the heart, lungs, and upper liver.',
    anchorPos: [-0.12, 1.29, 0.06],
  };
  // Sternum (manubrium + body)
  attachOrganPart(
    'skeletal',
    ribcageOrgan,
    buildVariableTubeGeometry(
      [
        [0, 1.405, 0.072],
        [0, 1.33, 0.088],
        [0, 1.23, 0.086],
      ],
      [0.018, 0.013, 0.01],
      16,
      10
    ),
    boneMat
  );
  for (let r = 0; r < 8; r++) {
    const t = r / 7;
    const yBack = 1.155 + t * 0.24;
    const yFront = yBack - 0.032;
    const w = 0.115 + Math.sin(t * Math.PI * 0.92) * 0.042;
    const dFront = 0.072 + Math.sin(t * Math.PI) * 0.014;
    [-1, 1].forEach((side) => {
      attachOrganPart(
        'skeletal',
        ribcageOrgan,
        buildVariableTubeGeometry(
          [
            [side * 0.015, yBack, -0.028],
            [side * w * 0.85, yBack - 0.008, -0.012],
            [side * w, yBack - 0.02, 0.035],
            [side * (r < 2 ? w * 0.65 : 0.016), yFront, r < 2 ? 0.065 : dFront],
          ],
          [0.0055, 0.006, 0.006, 0.005],
          20,
          8
        ),
        boneMat
      );
    });
  }
  // Clavicles (collarbones) & Scapulae
  [-1, 1].forEach((side) => {
    attachOrganPart(
      'skeletal',
      ribcageOrgan,
      buildVariableTubeGeometry(
        [
          [side * 0.018, 1.41, 0.068],
          [side * 0.095, 1.425, 0.05],
          [side * 0.175, 1.41, -0.002],
        ],
        [0.009, 0.008, 0.008],
        16,
        10
      ),
      boneMat
    );
  });

  // Pelvis & Limb Bones (Femur, Patella, Tibia/Fibula, Humerus, Radius/Ulna)
  const pelvisLimbsOrgan: OrganMetadata = {
    organId: 'pelvis-limbs',
    systemId: 'skeletal',
    name: 'Pelvis & Limb Skeleton',
    shortDesc: 'Pelvic girdle, femurs, tibias, humeri, and paired forearm/shin bones for locomotion.',
    anchorPos: [0.1, 0.68, 0.03],
  };
  // Pelvic iliac wings + pubic bridge
  [-1, 1].forEach((side) => {
    attachOrganPart(
      'skeletal',
      pelvisLimbsOrgan,
      buildVariableTubeGeometry(
        [
          [side * 0.025, 0.91, -0.035],
          [side * 0.115, 0.935, -0.005],
          [side * 0.118, 0.875, 0.032],
          [side * 0.025, 0.845, 0.055],
        ],
        [0.018, 0.024, 0.022, 0.014],
        20,
        10
      ),
      boneMat
    );
    // Humerus
    attachOrganPart(
      'skeletal',
      pelvisLimbsOrgan,
      buildVariableTubeGeometry(
        [
          [side * 0.185, 1.39, -0.002],
          [side * 0.222, 1.35, -0.002],
          [side * 0.258, 1.1, -0.014],
        ],
        [0.018, 0.013, 0.015],
        18,
        10
      ),
      boneMat
    );
    // Paired Radius & Ulna
    attachOrganPart(
      'skeletal',
      pelvisLimbsOrgan,
      buildVariableTubeGeometry(
        [
          [side * 0.254, 1.09, -0.012],
          [side * 0.29, 0.82, 0.034],
        ],
        [0.01, 0.009],
        14,
        8
      ),
      boneMat
    );
    attachOrganPart(
      'skeletal',
      pelvisLimbsOrgan,
      buildVariableTubeGeometry(
        [
          [side * 0.264, 1.09, -0.016],
          [side * 0.3, 0.82, 0.038],
        ],
        [0.009, 0.008],
        14,
        8
      ),
      boneMat
    );
    // Femur (with anatomical femoral neck into hip)
    attachOrganPart(
      'skeletal',
      pelvisLimbsOrgan,
      buildVariableTubeGeometry(
        [
          [side * 0.088, 0.875, 0.005],
          [side * 0.114, 0.84, 0.008],
          [side * 0.096, 0.505, 0.012],
        ],
        [0.021, 0.018, 0.021],
        20,
        10
      ),
      boneMat
    );
    // Patella (kneecap)
    attachOrganPart(
      'skeletal',
      pelvisLimbsOrgan,
      new THREE.SphereGeometry(0.018, 12, 10),
      boneMat,
      [side * 0.096, 0.5, 0.034]
    );
    // Tibia & Fibula
    attachOrganPart(
      'skeletal',
      pelvisLimbsOrgan,
      buildVariableTubeGeometry(
        [
          [side * 0.095, 0.485, 0.01],
          [side * 0.091, 0.08, -0.008],
        ],
        [0.018, 0.015],
        16,
        10
      ),
      boneMat
    );
    attachOrganPart(
      'skeletal',
      pelvisLimbsOrgan,
      buildVariableTubeGeometry(
        [
          [side * 0.108, 0.47, 0.0],
          [side * 0.104, 0.085, -0.012],
        ],
        [0.007, 0.006],
        14,
        8
      ),
      boneMat
    );
    // Foot tarsals / metatarsals arch
    attachOrganPart(
      'skeletal',
      pelvisLimbsOrgan,
      buildVariableTubeGeometry(
        [
          [side * 0.092, 0.055, -0.022],
          [side * 0.093, 0.025, 0.04],
          [side * 0.095, 0.016, 0.135],
        ],
        [0.016, 0.018, 0.012],
        14,
        8
      ),
      boneMat
    );
  });

  // =========================================================================
  // SYSTEM 2: CARDIOVASCULAR (Heart Chambers, Aortic Arch, Arterial & Venous Networks)
  // =========================================================================
  const heartMat = makeMat('cardiovascular', {
    color: 0xe11d48,
    roughness: 0.28,
    metalness: 0.14,
    emissiveIntensity: 0.34,
  });
  const arteryMat = makeMat('cardiovascular', {
    color: 0xef4444,
    roughness: 0.32,
    metalness: 0.16,
    emissiveIntensity: 0.25,
  });
  const veinMat = makeMat('cardiovascular', {
    color: 0x3b82f6,
    roughness: 0.34,
    metalness: 0.15,
    emissiveIntensity: 0.2,
  });

  const heartGroup = new THREE.Group();
  heartGroup.position.set(0.022, 1.255, 0.032);
  systemGroups.cardiovascular.add(heartGroup);

  const heartOrgan: OrganMetadata = {
    organId: 'heart',
    systemId: 'cardiovascular',
    name: 'Heart (Ventricles, Atria & Coronary Tree)',
    shortDesc: 'Four-chamber muscular pump circulating oxygenated blood via the aorta and arteries.',
    anchorPos: [0.035, 1.25, 0.075],
  };

  // Sculpted asymmetric tilted ventricular cone-ovoid
  const ventGeo = new THREE.SphereGeometry(0.044, 28, 24);
  ventGeo.scale(0.84, 1.28, 0.82);
  attachOrganPart('cardiovascular', heartOrgan, ventGeo, heartMat, [0.008, -0.008, 0.004], [0.15, 0, 0.38], heartGroup);
  // Right & Left Atria
  attachOrganPart(
    'cardiovascular',
    heartOrgan,
    new THREE.SphereGeometry(0.025, 18, 16),
    heartMat,
    [-0.02, 0.026, 0.0],
    undefined,
    heartGroup
  );
  attachOrganPart(
    'cardiovascular',
    heartOrgan,
    new THREE.SphereGeometry(0.022, 18, 16),
    heartMat,
    [0.018, 0.028, -0.006],
    undefined,
    heartGroup
  );
  // Pulmonary trunk curving from heart
  attachOrganPart(
    'cardiovascular',
    heartOrgan,
    buildVariableTubeGeometry(
      [
        [-0.005, 0.028, 0.018],
        [0.005, 0.056, 0.01],
        [-0.045, 0.054, -0.004],
      ],
      [0.009, 0.008, 0.006],
      16,
      10
    ),
    veinMat,
    [0, 0, 0],
    undefined,
    heartGroup
  );

  // Vascular Network Organ (Aorta, Vena Cava, Carotid, Brachial & Femoral vessels)
  const vesselsOrgan: OrganMetadata = {
    organId: 'blood-vessels',
    systemId: 'cardiovascular',
    name: 'Arterial & Venous Vascular Tree',
    shortDesc: 'Aortic arch, carotids, vena cava, and peripheral vessels delivering nutrients body-wide.',
    anchorPos: [-0.03, 1.38, 0.03],
  };

  const cardioCurves: THREE.CatmullRomCurve3[] = [];
  const addVessel = (
    pts: [number, number, number][],
    radii: number[],
    mat: THREE.Material,
    trackFlow = false
  ) => {
    attachOrganPart(
      'cardiovascular',
      vesselsOrgan,
      buildVariableTubeGeometry(pts, radii, 32, 10),
      mat
    );
    if (trackFlow) {
      cardioCurves.push(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))));
    }
  };

  // Aortic Arch -> Descending Thoracic & Abdominal Aorta
  addVessel(
    [
      [0.018, 1.29, 0.034],
      [0.024, 1.355, 0.022],
      [0.006, 1.375, 0.006],
      [-0.008, 1.31, -0.01],
      [-0.004, 1.05, -0.006],
      [0, 0.93, 0.004],
    ],
    [0.011, 0.011, 0.01, 0.009, 0.0085, 0.008],
    arteryMat,
    true
  );
  // Superior & Inferior Vena Cava (Venous return)
  addVessel(
    [
      [-0.022, 1.41, 0.014],
      [-0.018, 1.31, 0.018],
      [-0.018, 1.15, 0.01],
      [-0.016, 0.93, 0.008],
    ],
    [0.008, 0.01, 0.0095, 0.0085],
    veinMat
  );

  [-1, 1].forEach((side) => {
    // Carotid arteries up to cranium
    addVessel(
      [
        [side * 0.01, 1.365, 0.012],
        [side * 0.024, 1.5, 0.008],
        [side * 0.028, 1.66, 0.01],
      ],
      [0.006, 0.005, 0.0045],
      arteryMat,
      true
    );
    // Subclavian & Brachial arteries down arms
    addVessel(
      [
        [side * 0.018, 1.365, 0.008],
        [side * 0.145, 1.39, 0.0],
        [side * 0.228, 1.26, -0.002],
        [side * 0.262, 1.06, -0.008],
        [side * 0.292, 0.83, 0.034],
      ],
      [0.006, 0.0055, 0.005, 0.0042, 0.0035],
      arteryMat,
      true
    );
    // Iliac -> Femoral -> Tibial arteries & veins
    addVessel(
      [
        [0, 0.93, 0.004],
        [side * 0.078, 0.85, 0.014],
        [side * 0.098, 0.64, 0.016],
        [side * 0.094, 0.36, 0.006],
        [side * 0.092, 0.09, -0.002],
      ],
      [0.007, 0.0065, 0.006, 0.005, 0.0038],
      arteryMat,
      true
    );
    addVessel(
      [
        [-0.016, 0.93, 0.008],
        [side * 0.088, 0.84, 0.02],
        [side * 0.106, 0.62, 0.02],
        [side * 0.098, 0.16, 0.005],
      ],
      [0.006, 0.0055, 0.005, 0.0035],
      veinMat
    );
  });

  // =========================================================================
  // SYSTEM 3: RESPIRATORY (Larynx, Ringed Trachea, Bronchial Tree, Lobed Lungs, Diaphragm)
  // =========================================================================
  const airwayMat = makeMat('respiratory', {
    color: 0x7dd3fc,
    roughness: 0.32,
    metalness: 0.1,
    opacity: 0.95,
    emissiveIntensity: 0.26,
  });
  const lungMat = makeMat('respiratory', {
    color: 0x0ea5e9,
    roughness: 0.38,
    metalness: 0.06,
    opacity: 0.62,
    depthWrite: false,
    emissiveIntensity: 0.22,
  });
  const diaphragmMat = makeMat('respiratory', {
    color: 0x38bdf8,
    roughness: 0.45,
    metalness: 0.08,
    opacity: 0.72,
    emissiveIntensity: 0.16,
  });

  const tracheaOrgan: OrganMetadata = {
    organId: 'trachea-bronchi',
    systemId: 'respiratory',
    name: 'Larynx, Trachea & Bronchial Tree',
    shortDesc: 'Cartilage-ringed airway branching through primary and secondary bronchi into the lungs.',
    anchorPos: [0, 1.44, 0.03],
  };
  // Trachea with cartilage C-ring ripple
  attachOrganPart(
    'respiratory',
    tracheaOrgan,
    buildVariableTubeGeometry(
      [
        [0, 1.54, 0.02],
        [0, 1.46, 0.018],
        [0, 1.365, 0.012],
      ],
      [0.014, 0.011, 0.011],
      28,
      14,
      0.12
    ),
    airwayMat
  );
  // Bronchial branches inside lungs
  [-1, 1].forEach((side) => {
    attachOrganPart(
      'respiratory',
      tracheaOrgan,
      buildVariableTubeGeometry(
        [
          [0, 1.365, 0.012],
          [side * 0.045, 1.325, 0.008],
          [side * 0.08, 1.28, 0.005],
          [side * 0.095, 1.22, 0.004],
        ],
        [0.009, 0.007, 0.005, 0.003],
        20,
        10
      ),
      airwayMat
    );
    attachOrganPart(
      'respiratory',
      tracheaOrgan,
      buildVariableTubeGeometry(
        [
          [side * 0.045, 1.325, 0.008],
          [side * 0.072, 1.355, 0.004],
        ],
        [0.0055, 0.003],
        12,
        8
      ),
      airwayMat
    );
  });

  const lungsOrgan: OrganMetadata = {
    organId: 'lungs',
    systemId: 'respiratory',
    name: 'Left & Right Lobed Lungs',
    shortDesc: 'Asymmetrical elastic lung lobes driving oxygen uptake and carbon dioxide exchange.',
    anchorPos: [-0.085, 1.27, 0.04],
  };
  const lungsGroup = new THREE.Group();
  systemGroups.respiratory.add(lungsGroup);

  // Right lung (anatomical right = -X, slightly wider) + Left lung (+X, with cardiac notch)
  const buildLungGeo = (side: -1 | 1) => {
    const slices: TorsoSlice[] = [
      { y: 1.165, rx: side === -1 ? 0.062 : 0.056, zFront: 0.068, zBack: 0.074, zCenter: 0.002 },
      { y: 1.21, rx: side === -1 ? 0.064 : 0.056, zFront: 0.066, zBack: 0.072, zCenter: 0.003 },
      { y: 1.27, rx: side === -1 ? 0.058 : 0.048, zFront: 0.058, zBack: 0.066, zCenter: 0.004 },
      { y: 1.335, rx: 0.046, zFront: 0.048, zBack: 0.054, zCenter: 0.004 },
      { y: 1.385, rx: 0.026, zFront: 0.028, zBack: 0.032, zCenter: 0.004 },
      { y: 1.402, rx: 0.002, zFront: 0.002, zBack: 0.002, zCenter: 0.004 },
    ];
    const g = buildLoftedTorsoGeometry(slices, 26);
    g.translate(side * 0.074, 0, 0.002);
    return g;
  };
  const rLung = attachOrganPart('respiratory', lungsOrgan, buildLungGeo(-1), lungMat, [0, 0, 0], undefined, lungsGroup);
  const lLung = attachOrganPart('respiratory', lungsOrgan, buildLungGeo(1), lungMat, [0, 0, 0], undefined, lungsGroup);
  rLung.renderOrder = 3;
  lLung.renderOrder = 3;

  // Sculpted Diaphragm Dome beneath the lungs
  const diaphragmOrgan: OrganMetadata = {
    organId: 'diaphragm',
    systemId: 'respiratory',
    name: 'Respiratory Diaphragm',
    shortDesc: 'Primary dome-shaped breathing muscle separating thoracic lungs from abdominal organs.',
    anchorPos: [0, 1.155, 0.05],
  };
  const diaphragmGeo = new THREE.SphereGeometry(0.138, 28, 16, 0, Math.PI * 2, 0, Math.PI * 0.42);
  diaphragmGeo.scale(1.02, 0.34, 0.62);
  const diaphragmMesh = attachOrganPart(
    'respiratory',
    diaphragmOrgan,
    diaphragmGeo,
    diaphragmMat,
    [0, 1.125, 0.004]
  );

  // =========================================================================
  // SYSTEM 4: DIGESTIVE (Esophagus, Liver & Gallbladder, J-Stomach, Colon, Small Intestine)
  // =========================================================================
  const esophagusMat = makeMat('digestive', {
    color: 0x2dd4bf,
    roughness: 0.34,
    metalness: 0.06,
  });
  const liverMat = makeMat('digestive', {
    color: 0x0f766e,
    roughness: 0.3,
    metalness: 0.1,
    emissiveIntensity: 0.24,
  });
  const stomachMat = makeMat('digestive', {
    color: 0x14b8a6,
    roughness: 0.28,
    metalness: 0.08,
    emissiveIntensity: 0.26,
  });
  const colonMat = makeMat('digestive', {
    color: 0x5eead4,
    roughness: 0.38,
    metalness: 0.05,
    emissiveIntensity: 0.2,
  });
  const smallIntMat = makeMat('digestive', {
    color: 0x99f6e4,
    roughness: 0.4,
    metalness: 0.05,
    emissiveIntensity: 0.18,
  });

  const liverOrgan: OrganMetadata = {
    organId: 'liver',
    systemId: 'digestive',
    name: 'Liver & Gallbladder',
    shortDesc: 'Metabolic powerhouse regulating nutrient processing, bile flow, and glycogen storage.',
    anchorPos: [-0.06, 1.1, 0.06],
  };
  // Asymmetric sculpted hepatic wedge on anatomical right (-X)
  const liverGeo = new THREE.SphereGeometry(0.062, 24, 18);
  liverGeo.scale(1.32, 0.72, 0.85);
  attachOrganPart('digestive', liverOrgan, liverGeo, liverMat, [-0.048, 1.105, 0.024], [0.1, 0.12, 0.32]);
  attachOrganPart(
    'digestive',
    liverOrgan,
    new THREE.SphereGeometry(0.015, 14, 12),
    colonMat,
    [-0.042, 1.055, 0.052]
  );

  const stomachOrgan: OrganMetadata = {
    organId: 'stomach',
    systemId: 'digestive',
    name: 'Esophagus & J-Shaped Stomach',
    shortDesc: 'Muscular digestive pouch mixing nutrients and initiating enzymatic protein breakdown.',
    anchorPos: [0.05, 1.075, 0.06],
  };
  // Esophagus
  attachOrganPart(
    'digestive',
    stomachOrgan,
    buildVariableTubeGeometry(
      [
        [0, 1.52, -0.002],
        [0.005, 1.24, 0.0],
        [0.025, 1.135, 0.024],
      ],
      [0.008, 0.0075, 0.009],
      24,
      10
    ),
    esophagusMat
  );
  // True J-shaped Stomach
  attachOrganPart(
    'digestive',
    stomachOrgan,
    buildVariableTubeGeometry(
      [
        [0.025, 1.135, 0.024],
        [0.056, 1.115, 0.032],
        [0.064, 1.068, 0.038],
        [0.032, 1.036, 0.036],
        [-0.006, 1.045, 0.028],
      ],
      [0.012, 0.03, 0.032, 0.022, 0.012],
      28,
      16
    ),
    stomachMat
  );

  const intestinesOrgan: OrganMetadata = {
    organId: 'intestines',
    systemId: 'digestive',
    name: 'Small & Large Intestines',
    shortDesc: 'Segmented colon framing the coiled small intestine for nutrient & water absorption.',
    anchorPos: [0, 0.94, 0.065],
  };
  // Segmented Large Intestine (Colon) with haustra ripples
  attachOrganPart(
    'digestive',
    intestinesOrgan,
    buildVariableTubeGeometry(
      [
        [-0.065, 0.905, 0.028],
        [-0.072, 0.985, 0.034],
        [-0.045, 1.015, 0.046],
        [0.045, 1.01, 0.046],
        [0.07, 0.975, 0.034],
        [0.064, 0.895, 0.026],
        [0.018, 0.865, 0.012],
        [0.0, 0.835, 0.0],
      ],
      [0.018, 0.019, 0.018, 0.018, 0.018, 0.017, 0.015, 0.014],
      48,
      14,
      0.11
    ),
    colonMat
  );
  // Convoluted Small Intestine coils inside the colon arch
  attachOrganPart(
    'digestive',
    intestinesOrgan,
    buildVariableTubeGeometry(
      [
        [-0.006, 1.045, 0.028],
        [-0.038, 0.975, 0.038],
        [0.036, 0.968, 0.044],
        [-0.04, 0.94, 0.044],
        [0.038, 0.928, 0.042],
        [-0.034, 0.902, 0.038],
        [0.026, 0.895, 0.034],
        [-0.055, 0.905, 0.028],
      ],
      [0.011, 0.012, 0.012, 0.012, 0.012, 0.012, 0.012, 0.011],
      56,
      12
    ),
    smallIntMat
  );

  // =========================================================================
  // SYSTEM 5: MUSCULAR (Translucent Layered Major Muscle Groups)
  // =========================================================================
  const muscleMat = makeMat('muscular', {
    color: 0xf59e0b,
    roughness: 0.44,
    metalness: 0.06,
    map: muscleTex,
    opacity: 0.44, // Translucent by default so internal organs stay vivid; boosts to 0.92 when focused!
    depthWrite: false,
    emissiveIntensity: 0.16,
  });

  const chestCoreMuscleOrgan: OrganMetadata = {
    organId: 'torso-muscles',
    systemId: 'muscular',
    name: 'Pectorals, Core & Trapezius',
    shortDesc: 'Chest, abdominal, and upper-back muscle groups driving breathing support and trunk posture.',
    anchorPos: [0.09, 1.32, 0.11],
  };
  const limbMuscleOrgan: OrganMetadata = {
    organId: 'limb-muscles',
    systemId: 'muscular',
    name: 'Deltoids, Arms, Quads & Calves',
    shortDesc: 'Major skeletal locomotion muscles powering daily physical exertion and balance.',
    anchorPos: [0.12, 0.68, 0.07],
  };

  [-1, 1].forEach((side) => {
    // Sternocleidomastoid (neck)
    attachOrganPart(
      'muscular',
      chestCoreMuscleOrgan,
      buildVariableTubeGeometry(
        [
          [side * 0.042, 1.56, -0.005],
          [side * 0.016, 1.43, 0.058],
        ],
        [0.012, 0.01],
        12,
        10
      ),
      muscleMat
    );
    // Pectoralis Major
    const pecGeo = new THREE.SphereGeometry(0.07, 20, 16);
    pecGeo.scale(1.12, 0.72, 0.42);
    attachOrganPart(
      'muscular',
      chestCoreMuscleOrgan,
      pecGeo,
      muscleMat,
      [side * 0.076, 1.32, 0.088],
      [0.08, side * -0.22, 0]
    );
    // Rectus Abdominis (3 paired abdominal segments)
    for (let row = 0; row < 3; row++) {
      const absGeo = new THREE.SphereGeometry(0.032, 14, 12);
      absGeo.scale(0.95, 0.78, 0.42);
      attachOrganPart(
        'muscular',
        chestCoreMuscleOrgan,
        absGeo,
        muscleMat,
        [side * 0.032, 1.15 - row * 0.055, 0.098]
      );
    }
    // Deltoid shoulder cap
    const deltGeo = new THREE.SphereGeometry(0.052, 18, 16);
    deltGeo.scale(0.92, 1.2, 0.96);
    attachOrganPart(
      'muscular',
      limbMuscleOrgan,
      deltGeo,
      muscleMat,
      [side * 0.205, 1.375, -0.002],
      [0, 0, side * -0.24]
    );
    // Biceps & Forearm Flexors
    attachOrganPart(
      'muscular',
      limbMuscleOrgan,
      buildVariableTubeGeometry(
        [
          [side * 0.222, 1.32, 0.006],
          [side * 0.242, 1.22, 0.008],
          [side * 0.255, 1.12, -0.004],
        ],
        [0.026, 0.034, 0.024],
        16,
        12
      ),
      muscleMat
    );
    attachOrganPart(
      'muscular',
      limbMuscleOrgan,
      buildVariableTubeGeometry(
        [
          [side * 0.262, 1.07, -0.004],
          [side * 0.278, 0.96, 0.014],
          [side * 0.292, 0.84, 0.034],
        ],
        [0.028, 0.03, 0.017],
        16,
        12
      ),
      muscleMat
    );
    // Quadriceps (front thigh) & Gastrocnemius (calf)
    attachOrganPart(
      'muscular',
      limbMuscleOrgan,
      buildVariableTubeGeometry(
        [
          [side * 0.104, 0.82, 0.02],
          [side * 0.102, 0.68, 0.034],
          [side * 0.097, 0.54, 0.024],
        ],
        [0.044, 0.052, 0.034],
        18,
        14
      ),
      muscleMat
    );
    attachOrganPart(
      'muscular',
      limbMuscleOrgan,
      buildVariableTubeGeometry(
        [
          [side * 0.096, 0.45, -0.016],
          [side * 0.094, 0.34, -0.032],
          [side * 0.091, 0.2, -0.022],
        ],
        [0.032, 0.044, 0.02],
        16,
        12
      ),
      muscleMat
    );
  });

  // =========================================================================
  // SYSTEM 6: NERVOUS (Brain Cortical Hemispheres, Cerebellum, Spinal Cord, Nerve Plexuses)
  // =========================================================================
  const brainMat = makeMat('nervous', {
    color: 0xa78bfa,
    roughness: 0.28,
    metalness: 0.12,
    map: brainTex,
    emissiveIntensity: 0.28,
  });
  const nerveMat = makeMat('nervous', {
    color: 0xfbbf24,
    roughness: 0.22,
    metalness: 0.18,
    emissiveIntensity: 0.32,
  });

  const brainOrgan: OrganMetadata = {
    organId: 'brain',
    systemId: 'nervous',
    name: 'Cerebral Cortex & Cerebellum',
    shortDesc: 'Central command center governing cognition, sleep architecture, and autonomic stress signals.',
    anchorPos: [0, 1.72, 0.06],
  };
  [-1, 1].forEach((side) => {
    const lobeGeo = new THREE.SphereGeometry(0.052, 26, 22);
    lobeGeo.scale(0.8, 0.96, 1.24);
    attachOrganPart('nervous', brainOrgan, lobeGeo, brainMat, [side * 0.024, 1.71, 0.004]);
  });
  const cerebGeo = new THREE.SphereGeometry(0.038, 18, 14);
  cerebGeo.scale(1.26, 0.68, 0.8);
  attachOrganPart('nervous', brainOrgan, cerebGeo, brainMat, [0, 1.64, -0.038]);

  const spinalCordOrgan: OrganMetadata = {
    organId: 'spinal-nerves',
    systemId: 'nervous',
    name: 'Spinal Cord & Peripheral Nerves',
    shortDesc: 'Neural highway transmitting sensory feedback and motor signals across arms and legs.',
    anchorPos: [0, 1.38, -0.035],
  };
  const nervousCurves: THREE.CatmullRomCurve3[] = [];
  const addNerve = (pts: [number, number, number][], radii: number[], trackPulse = false) => {
    attachOrganPart(
      'nervous',
      spinalCordOrgan,
      buildVariableTubeGeometry(pts, radii, 24, 8),
      nerveMat
    );
    if (trackPulse) {
      nervousCurves.push(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))));
    }
  };

  // Brainstem & Spinal Cord
  addNerve(
    [
      [0, 1.655, -0.012],
      [0, 1.52, -0.024],
      [0, 1.28, -0.024],
      [0, 0.95, -0.022],
    ],
    [0.009, 0.007, 0.007, 0.005],
    true
  );

  [-1, 1].forEach((side) => {
    // Brachial plexus into arms
    addNerve(
      [
        [0, 1.44, -0.022],
        [side * 0.145, 1.4, -0.008],
        [side * 0.245, 1.22, -0.004],
        [side * 0.285, 0.88, 0.026],
      ],
      [0.0045, 0.004, 0.0035, 0.0028],
      true
    );
    // Sciatic nerve trunks into legs
    addNerve(
      [
        [0, 0.95, -0.022],
        [side * 0.082, 0.85, -0.018],
        [side * 0.096, 0.52, -0.012],
        [side * 0.092, 0.14, -0.012],
      ],
      [0.005, 0.0045, 0.004, 0.003],
      true
    );
  });

  // =========================================================================
  // ANIMATED ENERGY & FLOW PULSES (InstancedMesh for Blood & Neural Signals)
  // =========================================================================
  const pulseGeo = track(new THREE.SphereGeometry(0.0085, 10, 8));
  const cardioPulseMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xfca5a5,
      transparent: true,
      opacity: 0.9,
    })
  );
  const nervousPulseMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.92,
    })
  );

  const cardioTracks: FlowParticleTrack[] = [];
  cardioCurves.forEach((curve, idx) => {
    for (let k = 0; k < 3; k++) {
      cardioTracks.push({
        curve,
        phaseOffset: (idx * 0.17 + k / 3) % 1,
        speed: 0.42,
        systemId: 'cardiovascular',
      });
    }
  });
  const cardioFlowInst = new THREE.InstancedMesh(pulseGeo, cardioPulseMat, cardioTracks.length);
  cardioFlowInst.frustumCulled = false;
  systemGroups.cardiovascular.add(cardioFlowInst);

  const nervousTracks: FlowParticleTrack[] = [];
  nervousCurves.forEach((curve, idx) => {
    for (let k = 0; k < 3; k++) {
      nervousTracks.push({
        curve,
        phaseOffset: (idx * 0.21 + k / 3) % 1,
        speed: 0.58,
        systemId: 'nervous',
      });
    }
  });
  const nervousFlowInst = new THREE.InstancedMesh(pulseGeo, nervousPulseMat, nervousTracks.length);
  nervousFlowInst.frustumCulled = false;
  systemGroups.nervous.add(nervousFlowInst);

  return {
    twinRoot,
    bodyShellGroup,
    shellMat,
    wireMat,
    systemGroups,
    systemMaterials,
    heartGroup,
    lungsGroup,
    diaphragmMesh,
    flowMeshes: {
      cardio: cardioFlowInst,
      nervous: nervousFlowInst,
    },
    flowTracks: {
      cardio: cardioTracks,
      nervous: nervousTracks,
    },
    raycastTargets,
    organsBySystem,
    allOrgans,
    disposables,
  };
}
