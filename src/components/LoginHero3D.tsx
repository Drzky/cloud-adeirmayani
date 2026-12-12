import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Cloud, Database, ShieldCheck } from 'lucide-react';

interface LoginHero3DProps {
  activeRole: 'admin' | 'mahasiswa';
}

const NODE_META = [
  { label: 'bucket-akademik', sub: 'Data Mahasiswa & Nilai', pos: [-2.4, 0.75, -1.65] as const, color: 0xec4899 },
  { label: 'bucket-dosen', sub: 'RPS & Materi Ajar', pos: [2.4, 0.75, -1.65] as const, color: 0x9333ea },
  { label: 'bucket-materi', sub: 'Modul Praktikum', pos: [-2.4, -0.35, 1.65] as const, color: 0xc026d3 },
  { label: 'administrasi & arsip', sub: 'SK & Akreditasi', pos: [2.4, -0.35, 1.65] as const, color: 0xdb2777 },
];

export function LoginHero3D({ activeRole }: LoginHero3DProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const [webglFallback, setWebglFallback] = useState(false);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas');
        const gl = probe.getContext('webgl2');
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
      setWebglFallback(true);
      return;
    }

    const width = container.clientWidth || 640;
    const height = container.clientHeight || 520;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100);
    camera.position.set(0, 4.1, 8.6);
    camera.lookAt(0, 0.25, 0);

    const hemi = new THREE.HemisphereLight(0xfdf2f8, 0xd8b4fe, 1.2);
    scene.add(hemi);
    const key = new THREE.DirectionalLight(0xfff1f2, 1.7);
    key.position.set(5, 9, 6);
    scene.add(key);
    const rim = new THREE.DirectionalLight(0xec4899, 1.25);
    rim.position.set(-6, 4, -5);
    scene.add(rim);

    const rootGroup = new THREE.Group();
    scene.add(rootGroup);

    // Subtle isometric grid diamond base
    const diamondGeo = new THREE.PlaneGeometry(6.4, 6.4, 8, 8);
    const diamondMat = new THREE.MeshBasicMaterial({
      color: 0xd946ef,
      wireframe: true,
      transparent: true,
      opacity: 0.18,
    });
    const diamondMesh = new THREE.Mesh(diamondGeo, diamondMat);
    diamondMesh.rotation.x = -Math.PI / 2;
    diamondMesh.rotation.z = Math.PI / 4;
    diamondMesh.position.y = -0.95;
    rootGroup.add(diamondMesh);

    // Central Cloud Hub Isometric Cube + Floating Crystal
    const hubGroup = new THREE.Group();
    hubGroup.position.set(0, 0.25, 0);
    rootGroup.add(hubGroup);

    const hubBoxGeo = new THREE.BoxGeometry(1.45, 0.95, 1.45);
    const hubMat = new THREE.MeshPhysicalMaterial({
      color: 0xc026d3,
      roughness: 0.18,
      metalness: 0.15,
      clearcoat: 1.0,
      clearcoatRoughness: 0.12,
    });
    const hubBox = new THREE.Mesh(hubBoxGeo, hubMat);
    hubGroup.add(hubBox);

    const hubCapGeo = new THREE.BoxGeometry(1.52, 0.22, 1.52);
    const hubCapMat = new THREE.MeshStandardMaterial({
      color: 0xfdf2f8,
      metalness: 0.35,
      roughness: 0.2,
    });
    const hubCap = new THREE.Mesh(hubCapGeo, hubCapMat);
    hubCap.position.y = 0.56;
    hubGroup.add(hubCap);

    const crystalGeo = new THREE.OctahedronGeometry(0.45, 0);
    const crystalMat = new THREE.MeshPhysicalMaterial({
      color: 0xec4899,
      emissive: 0x9333ea,
      emissiveIntensity: 0.45,
      roughness: 0.08,
      clearcoat: 1.0,
    });
    const crystal = new THREE.Mesh(crystalGeo, crystalMat);
    crystal.position.y = 1.25;
    hubGroup.add(crystal);

    const ringGeo = new THREE.TorusGeometry(1.45, 0.035, 14, 60);
    const ringMat = new THREE.MeshStandardMaterial({
      color: 0xf9a8d4,
      metalness: 0.85,
      roughness: 0.18,
    });
    const hubRing = new THREE.Mesh(ringGeo, ringMat);
    hubRing.rotation.x = Math.PI * 0.44;
    hubGroup.add(hubRing);

    // 4 Satellite Isometric Bucket Nodes + Connector Lines
    const nodeBoxGeo = new THREE.BoxGeometry(1.12, 0.72, 1.12);
    const nodeCapGeo = new THREE.BoxGeometry(1.18, 0.18, 1.18);
    const nodeGroups: { group: THREE.Group; baseY: number; phase: number; mat: THREE.MeshPhysicalMaterial }[] = [];
    const lineGeos: THREE.BufferGeometry[] = [];
    const lineMats: THREE.LineDashedMaterial[] = [];

    NODE_META.forEach((spec, idx) => {
      const g = new THREE.Group();
      g.position.set(spec.pos[0], spec.pos[1], spec.pos[2]);

      const mat = new THREE.MeshPhysicalMaterial({
        color: spec.color,
        roughness: 0.22,
        metalness: 0.18,
        clearcoat: 0.9,
      });
      const box = new THREE.Mesh(nodeBoxGeo, mat);
      g.add(box);

      const cap = new THREE.Mesh(nodeCapGeo, hubCapMat);
      cap.position.y = 0.43;
      g.add(cap);

      rootGroup.add(g);
      nodeGroups.push({ group: g, baseY: spec.pos[1], phase: idx * 1.4, mat });

      const pts = [new THREE.Vector3(0, 0.15, 0), new THREE.Vector3(spec.pos[0], spec.pos[1], spec.pos[2])];
      const lGeo = new THREE.BufferGeometry().setFromPoints(pts);
      const lMat = new THREE.LineDashedMaterial({
        color: spec.color,
        dashSize: 0.22,
        gapSize: 0.14,
        transparent: true,
        opacity: 0.68,
      });
      const line = new THREE.Line(lGeo, lMat);
      line.computeLineDistances();
      rootGroup.add(line);
      lineGeos.push(lGeo);
      lineMats.push(lMat);
    });

    const targetTilt = { x: 0, y: 0 };
    const onMove = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      targetTilt.y = nx * 0.22;
      targetTilt.x = -ny * 0.12;
    };
    renderer.domElement.addEventListener('pointermove', onMove);

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || 640;
      const h = container.clientHeight || 520;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    const clock = new THREE.Clock();
    let frameId = 0;
    let disposed = false;

    const tick = () => {
      if (disposed) return;
      const delta = Math.min(0.05, clock.getDelta());
      const t = clock.getElapsedTime();

      rootGroup.rotation.y = THREE.MathUtils.damp(rootGroup.rotation.y, targetTilt.y + Math.sin(t * 0.45) * 0.12, 4, delta);
      rootGroup.rotation.x = THREE.MathUtils.damp(rootGroup.rotation.x, targetTilt.x, 4, delta);

      hubGroup.position.y = 0.25 + Math.sin(t * 1.8) * 0.12;
      crystal.rotation.y += delta * 1.5;
      crystal.position.y = 1.25 + Math.sin(t * 2.5) * 0.08;
      hubRing.rotation.z += delta * 0.55;

      nodeGroups.forEach((n) => {
        n.group.position.y = n.baseY + Math.sin(t * 2.1 + n.phase) * 0.14;
        n.group.rotation.y = Math.sin(t * 0.9 + n.phase) * 0.12;
      });

      renderer.render(scene, camera);
      if (isSoftwareGl) {
        frameId = window.setTimeout(tick, 90);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };
    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('pointermove', onMove);
      diamondGeo.dispose();
      diamondMat.dispose();
      hubBoxGeo.dispose();
      hubMat.dispose();
      hubCapGeo.dispose();
      hubCapMat.dispose();
      crystalGeo.dispose();
      crystalMat.dispose();
      ringGeo.dispose();
      ringMat.dispose();
      nodeBoxGeo.dispose();
      nodeCapGeo.dispose();
      nodeGroups.forEach((n) => n.mat.dispose());
      lineGeos.forEach((g) => g.dispose());
      lineMats.forEach((m) => m.dispose());
      envTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div className="relative w-full h-full min-h-[420px] lg:min-h-[620px] flex flex-col justify-between p-6 sm:p-8">
      {/* Angled Academic Cohort Banner matching reference composition */}
      <div className="relative z-10 flex items-start justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 text-xs font-bold text-[#BE185D]">
            <Cloud className="w-4 h-4" />
            <span>Arsitektur 3D Cloud Firestore Hub</span>
          </div>
          <p className="text-xs text-[#701A75]/85 max-w-sm">
            Setiap unggahan dan perubahan bucket tersinkron secara real-time di seluruh tautan akses.
          </p>
        </div>

        <div className="text-right rotate-3 select-none shrink-0">
          <p
            className="text-lg sm:text-xl font-extrabold tracking-tight bg-gradient-to-r from-[#9333EA] via-[#C026D3] to-[#EC4899] bg-clip-text text-transparent"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            UAS Cloud Computing
          </p>
          <p className="text-xs font-mono font-bold text-[#831843]">2026 / 2027</p>
        </div>
      </div>

      {/* 3D Isometric Cloud Canvas + Positioned Node Tags */}
      <div className="relative flex-1 min-h-[340px] my-2">
        {webglFallback ? (
          <div className="w-full h-full flex items-center justify-center">
            <div className="grid grid-cols-2 gap-4 max-w-md w-full">
              {NODE_META.map((node) => (
                <div
                  key={node.label}
                  className="silk-card rounded-2xl p-4 flex items-center gap-3"
                >
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#9333EA] to-[#EC4899] text-white flex items-center justify-center shrink-0">
                    <Database className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="font-mono text-xs font-bold text-[#4A154B] truncate">{node.label}</p>
                    <p className="text-[11px] text-[#86198F] truncate">{node.sub}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div ref={mountRef} className="w-full h-full min-h-[340px]" />
        )}

        {/* Crisp Floating Topology Labels around 3D Diorama */}
        <div className="pointer-events-none hidden sm:block">
          <div
            className="absolute top-[10%] left-[6%] px-3 py-1.5 rounded-xl border border-[#EC4899]/45 shadow-sm"
            style={{ backgroundColor: 'rgba(253, 242, 248, 0.92)' }}
          >
            <span className="font-mono text-xs font-bold text-[#BE185D]">bucket-akademik</span>
          </div>
          <div
            className="absolute top-[12%] right-[6%] px-3 py-1.5 rounded-xl border border-[#9333EA]/45 shadow-sm"
            style={{ backgroundColor: 'rgba(253, 242, 248, 0.92)' }}
          >
            <span className="font-mono text-xs font-bold text-[#7E22CE]">bucket-dosen</span>
          </div>
          <div
            className="absolute top-[46%] left-1/2 -translate-x-1/2 -translate-y-1/2 px-3.5 py-1.5 rounded-xl border border-[#C026D3]/55 shadow-md"
            style={{ backgroundColor: 'rgba(253, 242, 248, 0.95)' }}
          >
            <span className="text-xs font-bold text-[#4A154B]">Cloud Firestore Hub</span>
          </div>
          <div
            className="absolute bottom-[14%] left-[8%] px-3 py-1.5 rounded-xl border border-[#C026D3]/45 shadow-sm"
            style={{ backgroundColor: 'rgba(253, 242, 248, 0.92)' }}
          >
            <span className="font-mono text-xs font-bold text-[#9D174D]">bucket-materi</span>
          </div>
          <div
            className="absolute bottom-[12%] right-[5%] px-3 py-1.5 rounded-xl border border-[#DB2777]/45 shadow-sm"
            style={{ backgroundColor: 'rgba(253, 242, 248, 0.92)' }}
          >
            <span className="font-mono text-xs font-bold text-[#831843]">administrasi &amp; arsip</span>
          </div>
        </div>
      </div>

      {/* Active Role Summary Footer */}
      <div className="relative z-10 silk-card-soft rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2 text-[#4A154B] font-semibold">
          <ShieldCheck className="w-4 h-4 text-[#DB2777]" />
          <span>
            Mode Aktif:{' '}
            <strong className="text-[#9333EA]">
              {activeRole === 'admin' ? 'Admin / Dosen (Kontrol Penuh)' : 'Mahasiswa (Akses Kolaborasi)'}
            </strong>
          </span>
        </div>
        <span className="text-[#86198F] tabular-nums">5 Bucket · Sinkron Real-Time</span>
      </div>
    </div>
  );
}
