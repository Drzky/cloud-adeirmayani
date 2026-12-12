import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Sparkles, RotateCcw, Expand, ChevronDown, ChevronUp } from 'lucide-react';
import type { Bucket, StoredFile } from '../types';

interface CloudVault3DProps {
  buckets: Bucket[];
  files: StoredFile[];
  onSelectBucket: (bucketId: string) => void;
}

type WobbleMode = 'gentle' | 'bouncy' | 'explode';

const BUCKET_COLORS = [0xec4899, 0xa855f7, 0xf472b6, 0xc026d3, 0x9333ea, 0xdb2777];

const _vec3 = new THREE.Vector3();
const _dummy = new THREE.Object3D();

export function CloudVault3D({ buckets, files, onSelectBucket }: CloudVault3DProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const modeRef = useRef<WobbleMode>('bouncy');
  const resetSignalRef = useRef(0);
  const onSelectBucketRef = useRef(onSelectBucket);
  onSelectBucketRef.current = onSelectBucket;

  const bucketsRef = useRef(buckets);
  bucketsRef.current = buckets;
  const bucketIdsKey = buckets.slice(0, 8).map((b) => b.id).join(',');

  const [mode, setMode] = useState<WobbleMode>('bouncy');
  const [hoveredBucket, setHoveredBucket] = useState<string | null>(null);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [webglError, setWebglError] = useState(false);

  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    // Software WebGL probe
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

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
        alpha: true,
      });
    } catch {
      setWebglError(true);
      return;
    }

    const width = container.clientWidth || 720;
    const height = container.clientHeight || 380;

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0xfce7f3, 0.032);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTexture = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTexture;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(44, width / height, 0.1, 100);
    const defaultCamPos = new THREE.Vector3(0, 3.6, 10.6);
    camera.position.copy(defaultCamPos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.enablePan = false;
    controls.minDistance = 6.2;
    controls.maxDistance = 16;
    controls.minPolarAngle = 0.45;
    controls.maxPolarAngle = Math.PI * 0.56;
    controls.target.set(0, 0.3, 0);

    // Warm/cool studio lighting
    const hemiLight = new THREE.HemisphereLight(0xfdf2f8, 0xd8b4fe, 1.15);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff1f2, 1.65);
    keyLight.position.set(6, 10, 7);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xec4899, 1.15);
    rimLight.position.set(-7, 4, -6);
    scene.add(rimLight);

    // Ground contact shadow plane
    const groundGeo = new THREE.CircleGeometry(7.2, 48);
    const groundMat = new THREE.MeshStandardMaterial({
      color: 0xfbcfe8,
      roughness: 0.78,
      metalness: 0.05,
      transparent: true,
      opacity: 0.52,
    });
    const groundPlane = new THREE.Mesh(groundGeo, groundMat);
    groundPlane.rotation.x = -Math.PI / 2;
    groundPlane.position.y = -2.05;
    groundPlane.receiveShadow = !isSoftwareGl;
    scene.add(groundPlane);

    // Master diorama group (reacts to pointer tilt)
    const dioramaGroup = new THREE.Group();
    scene.add(dioramaGroup);

    // 1. Composite Central Cloud Crystal Vault (multi-part THREE.Group)
    const cloudCoreGroup = new THREE.Group();
    cloudCoreGroup.position.set(0, 0.65, 0);
    dioramaGroup.add(cloudCoreGroup);

    const cloudMat = new THREE.MeshPhysicalMaterial({
      color: 0xfdf2f8,
      roughness: 0.16,
      metalness: 0.06,
      clearcoat: 1.0,
      clearcoatRoughness: 0.12,
      sheen: 0.9,
      sheenColor: new THREE.Color(0xf472b6),
    });

    const puffSpecs: [number, number, number, number][] = [
      [0, 0.15, 0, 1.05],
      [-0.95, -0.1, 0.12, 0.78],
      [0.95, -0.08, -0.1, 0.8],
      [-0.48, 0.45, -0.25, 0.68],
      [0.52, 0.42, 0.25, 0.65],
    ];
    const puffMeshes: { mesh: THREE.Mesh; basePos: THREE.Vector3 }[] = [];
    const puffGeo = new THREE.SphereGeometry(1, 28, 28);

    puffSpecs.forEach(([px, py, pz, r]) => {
      const puff = new THREE.Mesh(puffGeo, cloudMat);
      puff.scale.setScalar(r);
      puff.position.set(px, py, pz);
      puff.castShadow = !isSoftwareGl;
      cloudCoreGroup.add(puff);
      puffMeshes.push({ mesh: puff, basePos: new THREE.Vector3(px, py, pz) });
    });

    // Inner glowing heart crystal
    const gemGeo = new THREE.OctahedronGeometry(0.62, 0);
    const gemMat = new THREE.MeshPhysicalMaterial({
      color: 0xec4899,
      emissive: 0x9333ea,
      emissiveIntensity: 0.45,
      roughness: 0.1,
      metalness: 0.35,
      clearcoat: 1.0,
    });
    const innerGem = new THREE.Mesh(gemGeo, gemMat);
    innerGem.position.set(0, 0.2, 0.85);
    cloudCoreGroup.add(innerGem);

    // Rose-gold orbital rings
    const ringGeo1 = new THREE.TorusGeometry(2.15, 0.045, 16, 72);
    const ringMat = new THREE.MeshStandardMaterial({
      color: 0xf9a8d4,
      metalness: 0.88,
      roughness: 0.18,
    });
    const ring1 = new THREE.Mesh(ringGeo1, ringMat);
    ring1.rotation.x = Math.PI * 0.42;
    cloudCoreGroup.add(ring1);

    const ringGeo2 = new THREE.TorusGeometry(2.45, 0.032, 16, 72);
    const ringMat2 = new THREE.MeshStandardMaterial({
      color: 0xc084fc,
      metalness: 0.85,
      roughness: 0.2,
    });
    const ring2 = new THREE.Mesh(ringGeo2, ringMat2);
    ring2.rotation.x = -Math.PI * 0.36;
    ring2.rotation.y = Math.PI * 0.2;
    cloudCoreGroup.add(ring2);

    // 2. Orbiting Multi-Part 3D Bucket Vaults
    const bucketRingGroup = new THREE.Group();
    dioramaGroup.add(bucketRingGroup);

    const bodyGeo = new THREE.CylinderGeometry(0.58, 0.5, 0.92, 24);
    const collarGeo = new THREE.TorusGeometry(0.58, 0.05, 12, 32);
    const lidGeo = new THREE.CylinderGeometry(0.6, 0.6, 0.12, 24);
    const finialGeo = new THREE.SphereGeometry(0.13, 16, 16);
    const cardGeo = new THREE.BoxGeometry(0.42, 0.54, 0.06);

    const goldTrimMat = new THREE.MeshStandardMaterial({
      color: 0xfbcfe8,
      metalness: 0.86,
      roughness: 0.18,
    });

    interface BucketNode {
      id: string;
      group: THREE.Group;
      lid: THREE.Mesh;
      card: THREE.Mesh;
      hitProxy: THREE.Mesh;
      angle: number;
      phase: number;
      bounceBoost: number;
      bodyMat: THREE.MeshPhysicalMaterial;
    }

    const bucketNodes: BucketNode[] = [];
    const clickableMeshes: THREE.Mesh[] = [];
    const activeBuckets = bucketsRef.current.slice(0, 8);
    const count = Math.max(1, activeBuckets.length);

    activeBuckets.forEach((b, idx) => {
      const colorHex = BUCKET_COLORS[idx % BUCKET_COLORS.length];
      const angle = (idx / count) * Math.PI * 2;

      const nodeGroup = new THREE.Group();
      const bodyMat = new THREE.MeshPhysicalMaterial({
        color: colorHex,
        roughness: 0.25,
        metalness: 0.15,
        clearcoat: 0.85,
        clearcoatRoughness: 0.15,
      });

      const body = new THREE.Mesh(bodyGeo, bodyMat);
      body.castShadow = !isSoftwareGl;
      nodeGroup.add(body);

      const collar = new THREE.Mesh(collarGeo, goldTrimMat);
      collar.rotation.x = Math.PI / 2;
      collar.position.y = 0.44;
      nodeGroup.add(collar);

      const lid = new THREE.Mesh(lidGeo, goldTrimMat);
      lid.position.y = 0.52;
      nodeGroup.add(lid);

      const finial = new THREE.Mesh(finialGeo, bodyMat);
      finial.position.y = 0.65;
      nodeGroup.add(finial);

      const cardMat = new THREE.MeshStandardMaterial({
        color: 0xfdf2f8,
        emissive: colorHex,
        emissiveIntensity: 0.25,
        roughness: 0.3,
        metalness: 0.1,
      });
      const card = new THREE.Mesh(cardGeo, cardMat);
      card.position.set(0, 0.98, 0);
      card.rotation.z = 0.14;
      nodeGroup.add(card);

      const hitProxy = new THREE.Mesh(
        new THREE.CylinderGeometry(0.8, 0.8, 1.7, 12),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      hitProxy.userData = { bucketId: b.id, nodeIndex: idx };
      nodeGroup.add(hitProxy);
      clickableMeshes.push(hitProxy);

      bucketRingGroup.add(nodeGroup);
      bucketNodes.push({
        id: b.id,
        group: nodeGroup,
        lid,
        card,
        hitProxy,
        angle,
        phase: idx * 1.15,
        bounceBoost: 0,
        bodyMat,
      });
    });

    // 3. Instanced Floating Rose & Lilac Sparkle Gems
    const sparkCount = 34;
    const sparkGeo = new THREE.OctahedronGeometry(0.11, 0);
    const sparkMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.18,
      metalness: 0.55,
      emissive: 0xf472b6,
      emissiveIntensity: 0.32,
    });
    const sparkInstanced = new THREE.InstancedMesh(sparkGeo, sparkMat, sparkCount);
    const sparkData: { r: number; y: number; speed: number; angle: number; scale: number }[] = [];
    const tmpColor = new THREE.Color();

    for (let i = 0; i < sparkCount; i++) {
      const r = 2.8 + (i % 5) * 0.72;
      const y = ((i % 7) - 3) * 0.65;
      const speed = 0.22 + (i % 4) * 0.09;
      const angle = (i / sparkCount) * Math.PI * 2;
      const scale = 0.65 + (i % 4) * 0.28;
      sparkData.push({ r, y, speed, angle, scale });

      tmpColor.setHex(BUCKET_COLORS[i % BUCKET_COLORS.length]);
      sparkInstanced.setColorAt(i, tmpColor);
    }
    if (sparkInstanced.instanceColor) sparkInstanced.instanceColor.needsUpdate = true;
    sparkInstanced.frustumCulled = false;
    dioramaGroup.add(sparkInstanced);

    // Pointer interactivity & raycasting
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2(0, 0);
    const targetTilt = { x: 0, y: 0 };
    let hoveredIndex: number | null = null;
    let lastRaycast = 0;

    const updatePointer = (clientX: number, clientY: number) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      targetTilt.y = pointer.x * 0.16;
      targetTilt.x = -pointer.y * 0.1;
    };

    const handlePointerMove = (e: PointerEvent) => {
      updatePointer(e.clientX, e.clientY);
      const now = performance.now();
      if (now - lastRaycast < 45) return;
      lastRaycast = now;

      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(clickableMeshes, false);
      if (hits.length > 0) {
        const idx = hits[0].object.userData.nodeIndex as number;
        const bId = hits[0].object.userData.bucketId as string;
        if (hoveredIndex !== idx) {
          hoveredIndex = idx;
          bucketNodes[idx].bounceBoost = 1;
          setHoveredBucket(bId);
        }
        renderer.domElement.style.cursor = 'pointer';
      } else {
        if (hoveredIndex !== null) {
          hoveredIndex = null;
          setHoveredBucket(null);
        }
        renderer.domElement.style.cursor = 'grab';
      }
    };

    const handlePointerDown = (e: PointerEvent) => {
      updatePointer(e.clientX, e.clientY);
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(clickableMeshes, false);
      if (hits.length > 0) {
        const idx = hits[0].object.userData.nodeIndex as number;
        const bId = hits[0].object.userData.bucketId as string;
        bucketNodes[idx].bounceBoost = 1.6;
        onSelectBucketRef.current(bId);
      }
    };

    const handleContextLost = (e: Event) => {
      e.preventDefault();
    };

    renderer.domElement.addEventListener('pointermove', handlePointerMove);
    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || 720;
      const h = container.clientHeight || 380;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    // Animation loop with software WebGL pacing
    const clock = new THREE.Clock();
    let frameId = 0;
    let disposed = false;
    let lastResetSeen = resetSignalRef.current;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      if (!sync) {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    const tick = () => {
      if (disposed) return;
      const delta = Math.min(0.05, clock.getDelta());
      const t = clock.getElapsedTime();
      const curMode = modeRef.current;

      if (resetSignalRef.current !== lastResetSeen) {
        lastResetSeen = resetSignalRef.current;
        camera.position.copy(defaultCamPos);
        controls.target.set(0, 0.3, 0);
      }

      const wobbleAmp = curMode === 'bouncy' ? 1.55 : curMode === 'explode' ? 1.2 : 0.75;
      const orbitRadius = curMode === 'explode' ? 4.35 : 3.4;
      const puffSpread = curMode === 'explode' ? 1.48 : 1.0;

      // Pointer-reactive diorama tilt
      dioramaGroup.rotation.x = THREE.MathUtils.damp(dioramaGroup.rotation.x, targetTilt.x, 4.5, delta);
      dioramaGroup.rotation.y = THREE.MathUtils.damp(dioramaGroup.rotation.y, targetTilt.y, 4.5, delta);

      // Central cloud bounce + wobble ("goyang-goyang")
      cloudCoreGroup.position.y = 0.65 + Math.sin(t * 2.1) * 0.16 * wobbleAmp;
      cloudCoreGroup.rotation.z = Math.sin(t * 1.7) * 0.08 * wobbleAmp;
      cloudCoreGroup.rotation.y = Math.sin(t * 0.7) * 0.2;

      puffMeshes.forEach(({ mesh, basePos }, i) => {
        _vec3.copy(basePos).multiplyScalar(puffSpread);
        _vec3.y += Math.sin(t * 2.6 + i) * 0.05 * wobbleAmp;
        mesh.position.x = THREE.MathUtils.damp(mesh.position.x, _vec3.x, 6, delta);
        mesh.position.y = THREE.MathUtils.damp(mesh.position.y, _vec3.y, 6, delta);
        mesh.position.z = THREE.MathUtils.damp(mesh.position.z, _vec3.z, 6, delta);
      });

      innerGem.rotation.y += delta * 1.8;
      innerGem.rotation.x = Math.sin(t * 2.2) * 0.3;
      ring1.rotation.z += delta * 0.55;
      ring2.rotation.z -= delta * 0.42;

      // Orbiting 3D buckets with bouncy goyang-goyang wobble
      bucketRingGroup.rotation.y += delta * (curMode === 'bouncy' ? 0.28 : 0.14);

      bucketNodes.forEach((node, idx) => {
        node.bounceBoost = THREE.MathUtils.damp(node.bounceBoost, 0, 5, delta);
        const isHov = hoveredIndex === idx;
        const targetScale = isHov ? 1.18 : 1.0;
        const nextScale = THREE.MathUtils.damp(node.group.scale.x, targetScale, 8, delta);
        node.group.scale.setScalar(nextScale);

        const targetX = Math.cos(node.angle) * orbitRadius;
        const targetZ = Math.sin(node.angle) * orbitRadius;
        node.group.position.x = THREE.MathUtils.damp(node.group.position.x, targetX, 6, delta);
        node.group.position.z = THREE.MathUtils.damp(node.group.position.z, targetZ, 6, delta);

        const floatY = -0.35 + Math.sin(t * 2.6 + node.phase) * 0.22 * wobbleAmp + node.bounceBoost * 0.35;
        node.group.position.y = THREE.MathUtils.damp(node.group.position.y, floatY, 9, delta);

        // Playful goyang-goyang tilt
        node.group.rotation.z = Math.sin(t * 3.1 + node.phase) * (0.09 * wobbleAmp + node.bounceBoost * 0.18);
        node.group.rotation.x = Math.cos(t * 2.5 + node.phase) * (0.07 * wobbleAmp);

        // Lid pop & floating mini document card
        const lidTargetY = (curMode === 'explode' ? 0.92 : 0.52) + (isHov ? 0.24 : 0);
        node.lid.position.y = THREE.MathUtils.damp(node.lid.position.y, lidTargetY, 7, delta);
        node.card.position.y = THREE.MathUtils.damp(
          node.card.position.y,
          (curMode === 'explode' ? 1.55 : 1.0) + Math.sin(t * 3.4 + node.phase) * 0.08,
          7,
          delta
        );
        node.card.rotation.y += delta * 1.4;
      });

      // Instanced floating crystals
      sparkData.forEach((s, i) => {
        const a = s.angle + t * s.speed;
        const rad = s.r * (curMode === 'explode' ? 1.25 : 1);
        _dummy.position.set(
          Math.cos(a) * rad,
          s.y + Math.sin(t * 2 + i) * 0.22,
          Math.sin(a) * rad
        );
        _dummy.rotation.set(t * 0.8 + i, t * 1.1 + i, 0);
        _dummy.scale.setScalar(s.scale);
        _dummy.updateMatrix();
        sparkInstanced.setMatrixAt(i, _dummy.matrix);
      });
      sparkInstanced.instanceMatrix.needsUpdate = true;

      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    };

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', handleResize);
      renderer.domElement.removeEventListener('pointermove', handlePointerMove);
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      controls.dispose();
      puffGeo.dispose();
      gemGeo.dispose();
      ringGeo1.dispose();
      ringGeo2.dispose();
      bodyGeo.dispose();
      collarGeo.dispose();
      lidGeo.dispose();
      finialGeo.dispose();
      cardGeo.dispose();
      sparkGeo.dispose();
      groundGeo.dispose();
      cloudMat.dispose();
      gemMat.dispose();
      ringMat.dispose();
      ringMat2.dispose();
      goldTrimMat.dispose();
      sparkMat.dispose();
      groundMat.dispose();
      envTexture.dispose();
      bucketNodes.forEach((n) => {
        n.bodyMat.dispose();
        (n.card.material as THREE.Material).dispose();
        (n.hitProxy.material as THREE.Material).dispose();
        n.hitProxy.geometry.dispose();
      });
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [bucketIdsKey]);

  const hoveredInfo = hoveredBucket
    ? {
        bucket: buckets.find((b) => b.id === hoveredBucket),
        fileCount: files.filter((f) => f.bucketId === hoveredBucket).length,
      }
    : null;

  return (
    <section className="relative rounded-3xl overflow-hidden border border-[#F472B6]/45 shadow-[0_20px_50px_rgba(219,39,119,0.16)] bg-gradient-to-br from-[#FBCFE8] via-[#F5D0FE] to-[#E9D5FF]">
      {/* Top Info Tag */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 px-5 pt-4 pointer-events-none">
        <div
          className="px-4 py-2 rounded-2xl pointer-events-auto border border-[#F472B6]/40 shadow-sm"
          style={{ backgroundColor: 'rgba(253, 242, 248, 0.92)' }}
        >
          <p className="text-[11px] font-bold text-[#BE185D] tracking-wide">
            3D Cloud Bucket Vault Interaktif
          </p>
          <p
            className="text-sm sm:text-base font-bold text-[#4A154B]"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Sentuh, Putar &amp; Klik Bucket 3D untuk Membuka Folder
          </p>
        </div>

        {hoveredInfo?.bucket && (
          <div
            className="px-4 py-2 rounded-2xl border border-[#EC4899]/50 shadow-sm text-xs"
            style={{ backgroundColor: 'rgba(253, 242, 248, 0.94)' }}
          >
            <span className="font-mono font-bold text-[#831843]">{hoveredInfo.bucket.name}</span>
            <span className="text-[#9D174D] ml-2 tabular-nums">· {hoveredInfo.fileCount} dokumen</span>
          </div>
        )}
      </div>

      {/* Isolated 3D WebGL Mount Container */}
      <div className="relative w-full h-[320px] sm:h-[380px]">
        {webglError ? (
          <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center">
            <Sparkles className="w-10 h-10 text-[#DB2777] mb-3" />
            <p className="text-base font-bold text-[#4A154B]">Pratinjau 3D Tidak Tersedia di Perangkat Ini</p>
            <p className="text-xs text-[#86198F] mt-1">Gunakan kartu bucket di bawah untuk mengakses seluruh dokumen.</p>
          </div>
        ) : (
          <div ref={mountRef} className="w-full h-full" />
        )}
      </div>

      {/* Collapsible Bottom Control Dock (solid/semi-opaque rgba, zero backdrop-blur over WebGL) */}
      <div className="relative z-10 flex flex-col items-center pb-4 px-4 pointer-events-none">
        <button
          type="button"
          onClick={() => setDockCollapsed((v) => !v)}
          className="pointer-events-auto mb-1.5 inline-flex items-center gap-1.5 px-3 py-1 rounded-t-xl text-[11px] font-bold text-[#831843] border border-b-0 border-[#F472B6]/40 cursor-pointer"
          style={{ backgroundColor: 'rgba(253, 242, 248, 0.94)' }}
        >
          {dockCollapsed ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          <span>{dockCollapsed ? 'Tampilkan Kontrol 3D' : 'Sembunyikan Kontrol'}</span>
        </button>

        {!dockCollapsed && (
          <div
            className="pointer-events-auto flex flex-wrap items-center justify-center gap-2 px-3 py-2 rounded-2xl border border-[#F472B6]/45 shadow-[0_10px_28px_rgba(131,24,67,0.14)]"
            style={{ backgroundColor: 'rgba(253, 242, 248, 0.94)' }}
          >
            <button
              type="button"
              onClick={() => setMode('gentle')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                mode === 'gentle'
                  ? 'bg-gradient-to-r from-[#9333EA] to-[#EC4899] text-white'
                  : 'text-[#831843] hover:bg-[#FBCFE8]/75'
              }`}
            >
              Goyang Lembut
            </button>
            <button
              type="button"
              onClick={() => setMode('bouncy')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                mode === 'bouncy'
                  ? 'bg-gradient-to-r from-[#9333EA] to-[#EC4899] text-white'
                  : 'text-[#831843] hover:bg-[#FBCFE8]/75'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Goyang Heboh</span>
            </button>
            <button
              type="button"
              onClick={() => setMode('explode')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                mode === 'explode'
                  ? 'bg-gradient-to-r from-[#9333EA] to-[#EC4899] text-white'
                  : 'text-[#831843] hover:bg-[#FBCFE8]/75'
              }`}
            >
              <Expand className="w-3.5 h-3.5" />
              <span>Mekar 3D</span>
            </button>
            <button
              type="button"
              onClick={() => {
                resetSignalRef.current += 1;
                setMode('bouncy');
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-[#831843] hover:bg-[#FBCFE8]/75 transition-colors cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Kamera</span>
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
