import * as THREE from 'three';
import type { BodySystemId } from '../../types/bodyverse';

export type AnatomicalLayerId =
  | 'skin'
  | 'organs'
  | 'muscles'
  | 'vessels'
  | 'nervous'
  | 'skeletal';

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
  lungShaderMat: THREE.ShaderMaterial;
  layerTargets: {
    skin: THREE.Object3D[];
    organs: THREE.Object3D[];
    muscles: THREE.Object3D[];
    vessels: THREE.Object3D[];
    nervous: THREE.Object3D[];
    skeletal: THREE.Object3D[];
  };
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
  cardiovascular: 0xff2a4b, // Bright glowing red
  respiratory: 0x38bdf8, // Cyan-blue & pink highlights
  muscular: 0x3b82f6, // Sculpted electric-blue / amber highlight when focused
  skeletal: 0x93c5fd, // Translucent ice-blue scaffold
  digestive: 0xf97316, // Warm orange & golden highlights
  nervous: 0xf43f5e, // Glowing pink/red brain & neural pathways
};

function createMuscleStriationTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 5) {
    ctx.fillStyle = y % 10 === 0 ? 'rgba(15, 23, 42, 0.25)' : 'rgba(186, 230, 253, 0.14)';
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
  ctx.fillStyle = '#fda4af';
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = 'rgba(159, 18, 57, 0.42)';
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

interface TorsoSlice {
  y: number;
  rx: number;
  zFront: number;
  zBack: number;
  zCenter: number;
  chestNotch?: number;
  spineGroove?: number;
}

function buildLoftedTorsoGeometry(slices: TorsoSlice[], radialSegs = 48): THREE.BufferGeometry {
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

      const rx = s.rx;
      let rz = sinT >= 0 ? s.zFront : s.zBack;

      if (s.chestNotch && sinT > 0.25) {
        const frontCenter = Math.exp(-Math.pow(cosT / 0.22, 2));
        const pecBulge = Math.exp(-Math.pow((Math.abs(cosT) - 0.45) / 0.28, 2));
        rz += s.chestNotch * (pecBulge * 0.013 - frontCenter * 0.01);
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

function buildLoftedLimbGeometry(
  stations: LimbStation[],
  radialSegs = 24,
  capEnds = true
): THREE.BufferGeometry {
  const curvePts = stations.map((st) => new THREE.Vector3(...st.pos));
  const curve = new THREE.CatmullRomCurve3(curvePts);
  const steps = Math.max(26, stations.length * 6);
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

  // Glowing Electric-Blue & Cyan Translucent Human Skin Shader
  // Gives a complete human silhouette with luminous blue skin while letting colorful organs glow cleanly inside!
  const shellMat = track(
    new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uBodyColor: { value: new THREE.Color(0x0284c7) },
        uDeepColor: { value: new THREE.Color(0x1d4ed8) },
        uRimColor: { value: new THREE.Color(0x67e8f9) },
        uOpacity: { value: 0.42 },
        uScanIntensity: { value: 0.55 },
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
        uniform vec3 uBodyColor;
        uniform vec3 uDeepColor;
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
          float fresnel = pow(1.0 - ndotv, 1.85);
          float specRim = pow(1.0 - ndotv, 4.2);

          // Studio-style anatomical curvature shading on blue holographic skin
          vec3 lightDir = normalize(vec3(0.35, 0.72, 0.6));
          float diffuse = max(dot(N, lightDir), 0.0);

          // Smooth sweeping biometric holographic scanner band
          float scanPos = mod(uTime * 0.28, 2.2) - 0.18;
          float scanBand = exp(-pow((vWorldPos.y - scanPos) / 0.045, 2.0)) * uScanIntensity;

          // Subtle micro contour bands (very soft, never CAD wireframe)
          float contour = smoothstep(0.96, 1.0, abs(sin(vWorldPos.y * 42.0))) * 0.06;

          vec3 skinTone = mix(uDeepColor * 0.78, uBodyColor * (0.95 + diffuse * 0.45), 0.5 + 0.5 * diffuse);
          vec3 col = mix(skinTone, uRimColor, clamp(fresnel * 0.88 + specRim * 0.45, 0.0, 1.0));
          col += vec3(0.45, 0.92, 1.0) * (scanBand + contour + specRim * 0.42);

          // Clear translucent window in upper chest/abdomen/head so organs shine vividly, richer blue skin on limbs/edges
          float alpha = clamp(
            uOpacity * (0.34 + fresnel * 1.15 + specRim * 0.35) + scanBand * 0.24,
            0.14,
            0.84
          );

          gl_FragColor = vec4(col, alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      side: THREE.FrontSide,
    })
  );

  // Wireframe mesh hidden by default (only gently revealed in X-Ray view mode)
  const wireMat = track(
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      wireframe: true,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
    })
  );

  const addShellGeometry = (geo: THREE.BufferGeometry) => {
    track(geo);
    const mesh = new THREE.Mesh(geo, shellMat);
    mesh.renderOrder = 8;
    bodyShellGroup.add(mesh);

    const wire = new THREE.Mesh(geo, wireMat);
    wire.scale.setScalar(1.003);
    wire.renderOrder = 7;
    bodyShellGroup.add(wire);
    return mesh;
  };

  // 1. Continuous Sculpted Full-Body Human Silhouette (0.00m feet to 1.825m crown)
  const torsoSlices: TorsoSlice[] = [
    { y: 0.78, rx: 0.064, zFront: 0.062, zBack: 0.062, zCenter: 0.0 },
    { y: 0.825, rx: 0.146, zFront: 0.095, zBack: 0.102, zCenter: 0.0 },
    { y: 0.895, rx: 0.175, zFront: 0.108, zBack: 0.118, zCenter: -0.004, spineGroove: 0.7 },
    { y: 0.985, rx: 0.156, zFront: 0.106, zBack: 0.094, zCenter: 0.004, spineGroove: 1.0 },
    { y: 1.075, rx: 0.152, zFront: 0.11, zBack: 0.09, zCenter: 0.006, spineGroove: 1.0 },
    { y: 1.185, rx: 0.172, zFront: 0.124, zBack: 0.106, zCenter: 0.002, chestNotch: 0.75, spineGroove: 0.9 },
    { y: 1.315, rx: 0.192, zFront: 0.135, zBack: 0.118, zCenter: -0.002, chestNotch: 1.05, spineGroove: 0.8 },
    { y: 1.405, rx: 0.218, zFront: 0.12, zBack: 0.114, zCenter: -0.004, chestNotch: 0.55 },
    { y: 1.455, rx: 0.146, zFront: 0.086, zBack: 0.092, zCenter: -0.006 },
    { y: 1.49, rx: 0.068, zFront: 0.065, zBack: 0.069, zCenter: -0.004 },
    { y: 1.548, rx: 0.058, zFront: 0.058, zBack: 0.059, zCenter: 0.002 },
    { y: 1.578, rx: 0.065, zFront: 0.08, zBack: 0.068, zCenter: 0.012 },
    { y: 1.628, rx: 0.079, zFront: 0.098, zBack: 0.084, zCenter: 0.01 },
    { y: 1.688, rx: 0.086, zFront: 0.1, zBack: 0.096, zCenter: 0.005 },
    { y: 1.758, rx: 0.078, zFront: 0.088, zBack: 0.094, zCenter: -0.002 },
    { y: 1.808, rx: 0.048, zFront: 0.056, zBack: 0.059, zCenter: -0.004 },
    { y: 1.828, rx: 0.001, zFront: 0.001, zBack: 0.001, zCenter: -0.004 },
  ];
  addShellGeometry(buildLoftedTorsoGeometry(torsoSlices, 52));

  // Subtle sculpted nose bridge & ears so face contour reads clearly as a glowing human
  const noseGeo = track(new THREE.ConeGeometry(0.015, 0.042, 12));
  noseGeo.rotateX(Math.PI * 0.42);
  const noseMesh = new THREE.Mesh(noseGeo, shellMat);
  noseMesh.position.set(0, 1.654, 0.104);
  noseMesh.renderOrder = 8;
  bodyShellGroup.add(noseMesh);

  [-1, 1].forEach((side) => {
    const earGeo = track(new THREE.SphereGeometry(0.018, 12, 10));
    earGeo.scale(0.36, 1.15, 0.72);
    const earMesh = new THREE.Mesh(earGeo, shellMat);
    earMesh.position.set(side * 0.086, 1.672, -0.004);
    earMesh.renderOrder = 8;
    bodyShellGroup.add(earMesh);

    // Continuous Arm -> Hand
    const armGeo = buildLoftedLimbGeometry(
      [
        { pos: [side * 0.175, 1.398, -0.004], rx: 0.06, rz: 0.06 },
        { pos: [side * 0.22, 1.376, -0.002], rx: 0.06, rz: 0.064 },
        { pos: [side * 0.244, 1.24, -0.006], rx: 0.05, rz: 0.054 },
        { pos: [side * 0.26, 1.095, -0.014], rx: 0.042, rz: 0.044 },
        { pos: [side * 0.28, 0.94, 0.012], rx: 0.041, rz: 0.043 },
        { pos: [side * 0.296, 0.815, 0.036], rx: 0.027, rz: 0.03 },
        { pos: [side * 0.306, 0.745, 0.048], rx: 0.019, rz: 0.037 },
        { pos: [side * 0.312, 0.675, 0.055], rx: 0.012, rz: 0.025 },
      ],
      24,
      true
    );
    addShellGeometry(armGeo);

    const thumbGeo = buildLoftedLimbGeometry(
      [
        { pos: [side * 0.296, 0.785, 0.05], rx: 0.011, rz: 0.012 },
        { pos: [side * 0.283, 0.735, 0.068], rx: 0.008, rz: 0.009 },
      ],
      10,
      true
    );
    addShellGeometry(thumbGeo);

    // Continuous Leg -> Foot (resting flush on glowing circular platform y = 0.0)
    const legGeo = buildLoftedLimbGeometry(
      [
        { pos: [side * 0.102, 0.875, -0.002], rx: 0.09, rz: 0.094 },
        { pos: [side * 0.104, 0.68, 0.008], rx: 0.08, rz: 0.084 },
        { pos: [side * 0.096, 0.495, 0.012], rx: 0.056, rz: 0.058 },
        { pos: [side * 0.094, 0.35, -0.012], rx: 0.058, rz: 0.064 },
        { pos: [side * 0.091, 0.185, -0.014], rx: 0.042, rz: 0.044 },
        { pos: [side * 0.091, 0.075, -0.01], rx: 0.037, rz: 0.042 },
        { pos: [side * 0.092, 0.03, 0.035], rx: 0.043, rz: 0.045 },
        { pos: [side * 0.094, 0.022, 0.11], rx: 0.045, rz: 0.027 },
        { pos: [side * 0.095, 0.018, 0.155], rx: 0.035, rz: 0.016 },
      ],
      24,
      true
    );
    addShellGeometry(legGeo);
  });

  // 2. Modular System & Layer Groups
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

  const layerTargets: BuiltTwinAnatomy['layerTargets'] = {
    skin: [bodyShellGroup],
    organs: [],
    muscles: [systemGroups.muscular],
    vessels: [],
    nervous: [],
    skeletal: [systemGroups.skeletal],
  };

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
      emissive?: number;
      roughness: number;
      metalness: number;
      opacity?: number;
      map?: THREE.Texture;
      depthWrite?: boolean;
      emissiveIntensity?: number;
    }
  ) => {
    const baseHex = opts.color ?? ANATOMICAL_SYSTEM_COLORS[sys];
    const emissiveHex = opts.emissive ?? baseHex;
    const mat = track(
      new THREE.MeshStandardMaterial({
        color: baseHex,
        roughness: opts.roughness,
        metalness: opts.metalness,
        map: opts.map ?? null,
        transparent: true,
        opacity: opts.opacity ?? 0.96,
        depthWrite: opts.depthWrite ?? true,
        emissive: new THREE.Color(emissiveHex),
        emissiveIntensity: opts.emissiveIntensity ?? 0.38,
      })
    );
    mat.userData.baseColorHex = baseHex;
    mat.userData.baseEmissiveHex = emissiveHex;
    mat.userData.baseOpacity = opts.opacity ?? 0.96;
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
  // SYSTEM 1: SKELETAL (Subtle translucent scaffold by default; clear when focused or layer enabled)
  // =========================================================================
  const boneMat = makeMat('skeletal', {
    color: 0xbae6fd,
    emissive: 0x38bdf8,
    roughness: 0.45,
    metalness: 0.1,
    opacity: 0.22,
    depthWrite: false,
    emissiveIntensity: 0.14,
  });
  const discMat = makeMat('skeletal', {
    color: 0x7dd3fc,
    emissive: 0x0ea5e9,
    roughness: 0.35,
    metalness: 0.12,
    opacity: 0.2,
    depthWrite: false,
    emissiveIntensity: 0.12,
  });

  const skullOrgan: OrganMetadata = {
    organId: 'skull',
    systemId: 'skeletal',
    name: 'Cranium & Mandible',
    shortDesc: 'Protective cranial vault housing the brain, orbits, and jaw structure.',
    anchorPos: [0, 1.69, 0.09],
  };
  const craniumGeo = new THREE.SphereGeometry(0.072, 26, 20);
  craniumGeo.scale(0.88, 1.04, 1.02);
  attachOrganPart('skeletal', skullOrgan, craniumGeo, boneMat, [0, 1.695, 0.002]);
  attachOrganPart(
    'skeletal',
    skullOrgan,
    new THREE.CylinderGeometry(0.043, 0.035, 0.05, 16),
    boneMat,
    [0, 1.622, 0.026]
  );
  attachOrganPart(
    'skeletal',
    skullOrgan,
    buildVariableTubeGeometry(
      [
        [-0.047, 1.62, 0.005],
        [-0.041, 1.585, 0.032],
        [0, 1.572, 0.055],
        [0.041, 1.585, 0.032],
        [0.047, 1.62, 0.005],
      ],
      [0.01, 0.012, 0.014, 0.012, 0.01],
      20,
      10
    ),
    boneMat
  );

  const spineOrgan: OrganMetadata = {
    organId: 'spine',
    systemId: 'skeletal',
    name: 'Vertebral Column & Sacrum',
    shortDesc: 'S-curved axial spine supporting posture and protecting the spinal cord.',
    anchorPos: [0, 1.15, -0.05],
  };
  for (let i = 0; i < 20; i++) {
    const t = i / 19;
    const y = 0.91 + t * 0.65;
    const zCurve = Math.sin(t * Math.PI * 1.85) * 0.016 - 0.028;
    const rad = THREE.MathUtils.lerp(0.023, 0.013, t);
    attachOrganPart(
      'skeletal',
      spineOrgan,
      new THREE.CylinderGeometry(rad, rad * 1.04, 0.023, 12),
      boneMat,
      [0, y, zCurve]
    );
    if (i < 19) {
      attachOrganPart(
        'skeletal',
        spineOrgan,
        new THREE.CylinderGeometry(rad * 0.95, rad * 0.95, 0.007, 10),
        discMat,
        [0, y + 0.016, zCurve]
      );
    }
  }

  const ribcageOrgan: OrganMetadata = {
    organId: 'ribcage',
    systemId: 'skeletal',
    name: 'Thoracic Ribcage & Sternum',
    shortDesc: 'Rib arches shielding the glowing heart, lungs, and upper digestive organs.',
    anchorPos: [-0.12, 1.29, 0.06],
  };
  attachOrganPart(
    'skeletal',
    ribcageOrgan,
    buildVariableTubeGeometry(
      [
        [0, 1.405, 0.072],
        [0, 1.33, 0.088],
        [0, 1.23, 0.086],
      ],
      [0.015, 0.011, 0.008],
      14,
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
          [0.0045, 0.005, 0.005, 0.0042],
          18,
          8
        ),
        boneMat
      );
    });
  }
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
        [0.008, 0.007, 0.007],
        14,
        8
      ),
      boneMat
    );
  });

  const pelvisLimbsOrgan: OrganMetadata = {
    organId: 'pelvis-limbs',
    systemId: 'skeletal',
    name: 'Pelvis & Limb Skeleton',
    shortDesc: 'Pelvic girdle, femurs, tibias, and upper limb bones supporting locomotion.',
    anchorPos: [0.1, 0.68, 0.03],
  };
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
        [0.016, 0.021, 0.019, 0.012],
        18,
        10
      ),
      boneMat
    );
    attachOrganPart(
      'skeletal',
      pelvisLimbsOrgan,
      buildVariableTubeGeometry(
        [
          [side * 0.185, 1.39, -0.002],
          [side * 0.222, 1.35, -0.002],
          [side * 0.258, 1.1, -0.014],
        ],
        [0.016, 0.012, 0.014],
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
          [side * 0.256, 1.09, -0.012],
          [side * 0.292, 0.82, 0.034],
        ],
        [0.01, 0.008],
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
          [side * 0.088, 0.875, 0.005],
          [side * 0.114, 0.84, 0.008],
          [side * 0.096, 0.505, 0.012],
        ],
        [0.019, 0.016, 0.019],
        18,
        10
      ),
      boneMat
    );
    attachOrganPart(
      'skeletal',
      pelvisLimbsOrgan,
      buildVariableTubeGeometry(
        [
          [side * 0.095, 0.485, 0.01],
          [side * 0.091, 0.08, -0.008],
        ],
        [0.016, 0.014],
        16,
        10
      ),
      boneMat
    );
  });

  // =========================================================================
  // SYSTEM 2: CARDIOVASCULAR (Bright Red Glowing Heart + Red/Blue Vascular Network)
  // =========================================================================
  const heartMat = makeMat('cardiovascular', {
    color: 0xff1e42,
    emissive: 0xff1744,
    roughness: 0.24,
    metalness: 0.12,
    opacity: 0.98,
    emissiveIntensity: 0.82,
  });
  const arteryMat = makeMat('cardiovascular', {
    color: 0xef4444,
    emissive: 0xdc2626,
    roughness: 0.3,
    metalness: 0.15,
    opacity: 0.88,
    emissiveIntensity: 0.42,
  });
  const veinMat = makeMat('cardiovascular', {
    color: 0x3b82f6,
    emissive: 0x2563eb,
    roughness: 0.32,
    metalness: 0.14,
    opacity: 0.84,
    emissiveIntensity: 0.34,
  });

  const heartGroup = new THREE.Group();
  heartGroup.position.set(0.022, 1.255, 0.034);
  systemGroups.cardiovascular.add(heartGroup);
  layerTargets.organs.push(heartGroup);

  const vesselsGroup = new THREE.Group();
  systemGroups.cardiovascular.add(vesselsGroup);
  layerTargets.vessels.push(vesselsGroup);

  const heartOrgan: OrganMetadata = {
    organId: 'heart',
    systemId: 'cardiovascular',
    name: 'Heart (Bright Red Cardiac Pump)',
    shortDesc: 'Four-chamber muscular pump circulating blood rhythmically across the body.',
    anchorPos: [0.035, 1.25, 0.075],
  };

  const ventGeo = new THREE.SphereGeometry(0.046, 28, 24);
  ventGeo.scale(0.86, 1.28, 0.84);
  attachOrganPart(
    'cardiovascular',
    heartOrgan,
    ventGeo,
    heartMat,
    [0.008, -0.008, 0.005],
    [0.15, 0, 0.38],
    heartGroup
  );
  attachOrganPart(
    'cardiovascular',
    heartOrgan,
    new THREE.SphereGeometry(0.026, 18, 16),
    heartMat,
    [-0.02, 0.026, 0.0],
    undefined,
    heartGroup
  );
  attachOrganPart(
    'cardiovascular',
    heartOrgan,
    new THREE.SphereGeometry(0.023, 18, 16),
    heartMat,
    [0.018, 0.028, -0.006],
    undefined,
    heartGroup
  );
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

  const vesselsOrgan: OrganMetadata = {
    organId: 'blood-vessels',
    systemId: 'cardiovascular',
    name: 'Arterial & Venous Vascular Tree',
    shortDesc: 'Aorta, vena cava, carotids, and peripheral vessels transporting oxygen and nutrients.',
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
      buildVariableTubeGeometry(pts, radii, 30, 10),
      mat,
      [0, 0, 0],
      undefined,
      vesselsGroup
    );
    if (trackFlow) {
      cardioCurves.push(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))));
    }
  };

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
  // SYSTEM 3: RESPIRATORY (Blue-and-Pink Glowing Lungs + Electric Blue Airways)
  // =========================================================================
  layerTargets.organs.push(systemGroups.respiratory);

  const airwayMat = makeMat('respiratory', {
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    roughness: 0.26,
    metalness: 0.12,
    opacity: 0.96,
    emissiveIntensity: 0.56,
  });
  const diaphragmMat = makeMat('respiratory', {
    color: 0x60a5fa,
    emissive: 0x3b82f6,
    roughness: 0.4,
    metalness: 0.1,
    opacity: 0.55,
    depthWrite: false,
    emissiveIntensity: 0.28,
  });

  // Dual-tone Blue + Pink Glowing Lung ShaderMaterial (luminous rose-pink vascular core + bright electric-blue rim)
  const lungShaderMat = track(
    new THREE.ShaderMaterial({
      uniforms: {
        uPinkColor: { value: new THREE.Color(0xf472b6) },
        uBlueColor: { value: new THREE.Color(0x38bdf8) },
        uOpacity: { value: 0.72 },
        uEmissiveBoost: { value: 1.0 },
      },
      vertexShader: `
        varying vec3 vNormal;
        varying vec3 vViewPos;
        varying vec3 vPos;
        void main() {
          vNormal = normalize(normalMatrix * normal);
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          vViewPos = -mvPos.xyz;
          vPos = position;
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: `
        uniform vec3 uPinkColor;
        uniform vec3 uBlueColor;
        uniform float uOpacity;
        uniform float uEmissiveBoost;
        varying vec3 vNormal;
        varying vec3 vViewPos;
        varying vec3 vPos;

        void main() {
          vec3 N = normalize(vNormal);
          vec3 V = normalize(vViewPos);
          float ndotv = clamp(abs(dot(N, V)), 0.0, 1.0);
          float fresnel = pow(1.0 - ndotv, 1.55);

          // Blend warm pink pulmonary tissue in center with luminous electric-blue outer shell & lobes
          float heightGrad = smoothstep(1.16, 1.40, vPos.y);
          vec3 corePink = mix(uPinkColor * 1.08, vec3(0.98, 0.45, 0.65), 0.35);
          vec3 rimBlue = mix(uBlueColor, vec3(0.49, 0.9, 1.0), fresnel);
          vec3 col = mix(corePink, rimBlue, clamp(fresnel * 0.9 + heightGrad * 0.25, 0.0, 1.0));
          col *= (0.85 + 0.35 * uEmissiveBoost);

          float alpha = clamp(uOpacity * (0.62 + fresnel * 0.65), 0.1, 0.95);
          gl_FragColor = vec4(col, alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      side: THREE.FrontSide,
    })
  );

  const tracheaOrgan: OrganMetadata = {
    organId: 'trachea-bronchi',
    systemId: 'respiratory',
    name: 'Trachea & Bronchial Airway Tree',
    shortDesc: 'Electric-blue ringed trachea branching oxygen pathways through both lungs.',
    anchorPos: [0, 1.44, 0.03],
  };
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
    name: 'Lungs (Blue & Pink Pulmonary Lobes)',
    shortDesc: 'Elastic blue-and-pink lung lobes exchanging oxygen and carbon dioxide with each breath.',
    anchorPos: [-0.085, 1.27, 0.04],
  };
  const lungsGroup = new THREE.Group();
  systemGroups.respiratory.add(lungsGroup);

  const buildLungGeo = (side: -1 | 1) => {
    const slices: TorsoSlice[] = [
      { y: 1.165, rx: side === -1 ? 0.064 : 0.058, zFront: 0.068, zBack: 0.074, zCenter: 0.002 },
      { y: 1.21, rx: side === -1 ? 0.066 : 0.058, zFront: 0.066, zBack: 0.072, zCenter: 0.003 },
      { y: 1.27, rx: side === -1 ? 0.06 : 0.05, zFront: 0.058, zBack: 0.066, zCenter: 0.004 },
      { y: 1.335, rx: 0.047, zFront: 0.048, zBack: 0.054, zCenter: 0.004 },
      { y: 1.385, rx: 0.027, zFront: 0.028, zBack: 0.032, zCenter: 0.004 },
      { y: 1.402, rx: 0.002, zFront: 0.002, zBack: 0.002, zCenter: 0.004 },
    ];
    const g = buildLoftedTorsoGeometry(slices, 26);
    g.translate(side * 0.075, 0, 0.002);
    return g;
  };
  const rLung = attachOrganPart('respiratory', lungsOrgan, buildLungGeo(-1), lungShaderMat, [0, 0, 0], undefined, lungsGroup);
  const lLung = attachOrganPart('respiratory', lungsOrgan, buildLungGeo(1), lungShaderMat, [0, 0, 0], undefined, lungsGroup);
  rLung.renderOrder = 4;
  lLung.renderOrder = 4;

  const diaphragmOrgan: OrganMetadata = {
    organId: 'diaphragm',
    systemId: 'respiratory',
    name: 'Respiratory Diaphragm',
    shortDesc: 'Primary breathing dome separating the lungs from the abdominal digestive cavity.',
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
  // SYSTEM 4: DIGESTIVE (Orange Liver & Stomach + Golden/Orange Intestines)
  // =========================================================================
  layerTargets.organs.push(systemGroups.digestive);

  const esophagusMat = makeMat('digestive', {
    color: 0xfb923c,
    emissive: 0xea580c,
    roughness: 0.3,
    metalness: 0.08,
    emissiveIntensity: 0.36,
  });
  const liverMat = makeMat('digestive', {
    color: 0xea580c,
    emissive: 0xf97316,
    roughness: 0.28,
    metalness: 0.1,
    opacity: 0.96,
    emissiveIntensity: 0.52,
  });
  const stomachMat = makeMat('digestive', {
    color: 0xf97316,
    emissive: 0xfb923c,
    roughness: 0.26,
    metalness: 0.08,
    opacity: 0.96,
    emissiveIntensity: 0.56,
  });
  const colonMat = makeMat('digestive', {
    color: 0xf59e0b,
    emissive: 0xd97706,
    roughness: 0.32,
    metalness: 0.08,
    opacity: 0.95,
    emissiveIntensity: 0.46,
  });
  const smallIntMat = makeMat('digestive', {
    color: 0xfbbf24,
    emissive: 0xf59e0b,
    roughness: 0.32,
    metalness: 0.06,
    opacity: 0.96,
    emissiveIntensity: 0.48,
  });

  const liverOrgan: OrganMetadata = {
    organId: 'liver',
    systemId: 'digestive',
    name: 'Liver & Gallbladder',
    shortDesc: 'Orange-highlighted metabolic organ supporting nutrient synthesis and energy storage.',
    anchorPos: [-0.06, 1.1, 0.06],
  };
  const liverGeo = new THREE.SphereGeometry(0.063, 24, 18);
  liverGeo.scale(1.34, 0.72, 0.85);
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
    name: 'Esophagus & Stomach',
    shortDesc: 'Orange-highlighted digestive pouch breaking down nutrients for absorption.',
    anchorPos: [0.05, 1.075, 0.06],
  };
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
      22,
      10
    ),
    esophagusMat
  );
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
      [0.012, 0.031, 0.033, 0.023, 0.012],
      28,
      16
    ),
    stomachMat
  );

  const intestinesOrgan: OrganMetadata = {
    organId: 'intestines',
    systemId: 'digestive',
    name: 'Small & Large Intestines',
    shortDesc: 'Golden/orange coiled intestinal tract driving hydration and nutrient absorption.',
    anchorPos: [0, 0.94, 0.065],
  };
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
      46,
      14,
      0.11
    ),
    colonMat
  );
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
      52,
      12
    ),
    smallIntMat
  );

  // =========================================================================
  // SYSTEM 5: MUSCULAR (Translucent Sculpted Electric-Blue/Amber Muscle Groups)
  // =========================================================================
  const muscleMat = makeMat('muscular', {
    color: 0x1d4ed8,
    emissive: 0x0284c7,
    roughness: 0.42,
    metalness: 0.08,
    map: muscleTex,
    opacity: 0.2,
    depthWrite: false,
    emissiveIntensity: 0.18,
  });

  const chestCoreMuscleOrgan: OrganMetadata = {
    organId: 'torso-muscles',
    systemId: 'muscular',
    name: 'Pectorals, Core & Trapezius',
    shortDesc: 'Chest and core musculature supporting posture, breathing mechanics, and exertion.',
    anchorPos: [0.09, 1.32, 0.11],
  };
  const limbMuscleOrgan: OrganMetadata = {
    organId: 'limb-muscles',
    systemId: 'muscular',
    name: 'Deltoids, Arms, Quads & Calves',
    shortDesc: 'Major skeletal muscles driving daily physical movement and metabolic readiness.',
    anchorPos: [0.12, 0.68, 0.07],
  };

  [-1, 1].forEach((side) => {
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
  // SYSTEM 6: NERVOUS (Pink/Red Glowing Brain + Luminous Neural Pathways)
  // =========================================================================
  const brainGroup = new THREE.Group();
  systemGroups.nervous.add(brainGroup);
  layerTargets.organs.push(brainGroup);

  const nervesGroup = new THREE.Group();
  systemGroups.nervous.add(nervesGroup);
  layerTargets.nervous.push(nervesGroup);

  const brainMat = makeMat('nervous', {
    color: 0xfb7185,
    emissive: 0xf43f5e,
    roughness: 0.26,
    metalness: 0.1,
    map: brainTex,
    opacity: 0.98,
    emissiveIntensity: 0.72,
  });
  const nerveMat = makeMat('nervous', {
    color: 0x38bdf8,
    emissive: 0x67e8f9,
    roughness: 0.2,
    metalness: 0.15,
    opacity: 0.82,
    emissiveIntensity: 0.5,
  });

  const brainOrgan: OrganMetadata = {
    organId: 'brain',
    systemId: 'nervous',
    name: 'Brain (Pink/Red Cortical Network)',
    shortDesc: 'Central command center governing focus, sleep architecture, and stress balance.',
    anchorPos: [0, 1.72, 0.06],
  };
  [-1, 1].forEach((side) => {
    const lobeGeo = new THREE.SphereGeometry(0.053, 26, 22);
    lobeGeo.scale(0.82, 0.96, 1.24);
    attachOrganPart('nervous', brainOrgan, lobeGeo, brainMat, [side * 0.024, 1.71, 0.004], undefined, brainGroup);
  });
  const cerebGeo = new THREE.SphereGeometry(0.039, 18, 14);
  cerebGeo.scale(1.26, 0.68, 0.8);
  attachOrganPart('nervous', brainOrgan, cerebGeo, brainMat, [0, 1.64, -0.038], undefined, brainGroup);

  const spinalCordOrgan: OrganMetadata = {
    organId: 'spinal-nerves',
    systemId: 'nervous',
    name: 'Spinal Cord & Peripheral Nerves',
    shortDesc: 'Neural pathway transmitting sensory feedback and motor signals across the limbs.',
    anchorPos: [0, 1.38, -0.035],
  };
  const nervousCurves: THREE.CatmullRomCurve3[] = [];
  const addNerve = (pts: [number, number, number][], radii: number[], trackPulse = false) => {
    attachOrganPart(
      'nervous',
      spinalCordOrgan,
      buildVariableTubeGeometry(pts, radii, 24, 8),
      nerveMat,
      [0, 0, 0],
      undefined,
      nervesGroup
    );
    if (trackPulse) {
      nervousCurves.push(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))));
    }
  };

  addNerve(
    [
      [0, 1.655, -0.012],
      [0, 1.52, -0.024],
      [0, 1.28, -0.024],
      [0, 0.95, -0.022],
    ],
    [0.0085, 0.0068, 0.0068, 0.005],
    true
  );

  [-1, 1].forEach((side) => {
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
  // ANIMATED ENERGY & FLOW PULSES
  // =========================================================================
  const pulseGeo = track(new THREE.SphereGeometry(0.0085, 10, 8));
  const cardioPulseMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xfca5a5,
      transparent: true,
      opacity: 0.92,
    })
  );
  const nervousPulseMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xa5f3fc,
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
  vesselsGroup.add(cardioFlowInst);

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
  nervesGroup.add(nervousFlowInst);

  return {
    twinRoot,
    bodyShellGroup,
    shellMat,
    wireMat,
    systemGroups,
    systemMaterials,
    lungShaderMat,
    layerTargets,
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
