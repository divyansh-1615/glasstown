import { Html } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { getRoadTexture, getSidewalkTexture } from './textures';

/** Faceted rocky mountain & rolling hill backdrop (Image 2) */
export function MountainBackdrop() {
  const mountains = useMemo(() => {
    const items: Array<{
      x: number;
      z: number;
      r: number;
      h: number;
      rotY: number;
      color: string;
      isHill?: boolean;
    }> = [];
    const rockColors = ['#5c6670', '#4d555e', '#6c7680', '#555e67'];
    const hillColors = ['#7c9647', '#6a823a', '#8aa354'];

    // Outer rocky cliff ring
    for (let i = 0; i < 28; i++) {
      const angle = (i / 28) * Math.PI * 2;
      const dist = 36 + (i % 3) * 4.5;
      items.push({
        x: Math.cos(angle) * dist,
        z: Math.sin(angle) * dist - 6,
        r: 4.5 + (i % 4) * 1.4,
        h: 9 + (i % 5) * 2.6,
        rotY: i * 0.7,
        color: rockColors[i % rockColors.length],
      });
    }

    // Mid-ground rolling green hills in front of cliffs
    for (let i = 0; i < 18; i++) {
      const angle = (i / 18) * Math.PI * 2 + 0.15;
      const dist = 28 + (i % 2) * 3.5;
      items.push({
        x: Math.cos(angle) * dist,
        z: Math.sin(angle) * dist - 4,
        r: 5.5 + (i % 3) * 1.5,
        h: 3.8 + (i % 3) * 1.2,
        rotY: i * 1.1,
        color: hillColors[i % hillColors.length],
        isHill: true,
      });
    }
    return items;
  }, []);

  return (
    <group>
      {mountains.map((m, idx) => (
        <mesh
          key={idx}
          position={[m.x, m.h * 0.42 - 0.3, m.z]}
          rotation={[0, m.rotY, 0]}
          receiveShadow
        >
          <coneGeometry args={[m.r, m.h, m.isHill ? 8 : 6]} />
          <meshStandardMaterial
            color={m.color}
            roughness={0.95}
            flatShading
          />
        </mesh>
      ))}
    </group>
  );
}

/** Asphalt road + concrete sidewalks with expansion joints (Image 2) */
export function RoadAndSidewalkNetwork() {
  const mainRoadTex = useMemo(() => getRoadTexture(12, 1), []);
  const crossRoadTex = useMemo(() => getRoadTexture(6, 1), []);
  const sidewalkTexX = useMemo(() => getSidewalkTexture(18, 1), []);
  const sidewalkTexZ = useMemo(() => getSidewalkTexture(8, 1), []);

  return (
    <group>
      {/* Lush olive-green town ground */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow position={[0, -0.02, 0]}>
        <circleGeometry args={[72, 48]} />
        <meshStandardMaterial color="#6e8b3d" roughness={0.95} />
      </mesh>

      {/* Main East-West Asphalt Road */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.005, 1.8]} receiveShadow>
        <planeGeometry args={[38, 3.4]} />
        <meshStandardMaterial map={mainRoadTex} roughness={0.88} />
      </mesh>

      {/* South Cross-Road toward Coffee Stall & Park */}
      <mesh
        rotation={[-Math.PI / 2, 0, Math.PI / 2]}
        position={[0, 0.004, 8.2]}
        receiveShadow
      >
        <planeGeometry args={[10, 2.8]} />
        <meshStandardMaterial map={crossRoadTex} roughness={0.88} />
      </mesh>

      {/* Raised North & South Concrete Sidewalks */}
      <mesh position={[0, 0.03, -0.25]} receiveShadow>
        <boxGeometry args={[38, 0.06, 0.9]} />
        <meshStandardMaterial map={sidewalkTexX} roughness={0.85} />
      </mesh>
      <mesh position={[0, 0.03, 3.85]} receiveShadow>
        <boxGeometry args={[38, 0.06, 0.9]} />
        <meshStandardMaterial map={sidewalkTexX} roughness={0.85} />
      </mesh>

      {/* Sidewalks along South Cross-Road */}
      <mesh position={[-1.8, 0.03, 8.2]} receiveShadow>
        <boxGeometry args={[0.8, 0.06, 8.6]} />
        <meshStandardMaterial map={sidewalkTexZ} roughness={0.85} />
      </mesh>
      <mesh position={[1.8, 0.03, 8.2]} receiveShadow>
        <boxGeometry args={[0.8, 0.06, 8.6]} />
        <meshStandardMaterial map={sidewalkTexZ} roughness={0.85} />
      </mesh>

      {/* Concrete Plaza under Daylight HQ */}
      <mesh position={[0, 0.025, -2.5]} receiveShadow>
        <boxGeometry args={[8.4, 0.05, 5.4]} />
        <meshStandardMaterial color="#cbd5e1" roughness={0.85} />
      </mesh>

      {/* Driveways for Greenview & Crestwood */}
      <mesh position={[-12, 0.02, -0.8]} receiveShadow>
        <boxGeometry args={[2.2, 0.04, 1.8]} />
        <meshStandardMaterial color="#cbd5e1" roughness={0.85} />
      </mesh>
      <mesh position={[12, 0.02, -0.8]} receiveShadow>
        <boxGeometry args={[2.2, 0.04, 1.8]} />
        <meshStandardMaterial color="#cbd5e1" roughness={0.85} />
      </mesh>
    </group>
  );
}

/** Modular White Picket Fence (Images 2 & 3) */
export function WhitePicketFence({
  position,
  rotationY = 0,
  length = 4,
}: {
  position: [number, number, number];
  rotationY?: number;
  length?: number;
}) {
  const picketCount = Math.max(2, Math.floor(length / 0.32));
  const spacing = length / picketCount;

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      {/* Horizontal rails */}
      <mesh position={[0, 0.22, 0]} castShadow receiveShadow>
        <boxGeometry args={[length, 0.06, 0.05]} />
        <meshStandardMaterial color="#f1f5f9" roughness={0.7} />
      </mesh>
      <mesh position={[0, 0.48, 0]} castShadow receiveShadow>
        <boxGeometry args={[length, 0.06, 0.05]} />
        <meshStandardMaterial color="#f1f5f9" roughness={0.7} />
      </mesh>

      {/* Vertical pointed pickets */}
      {Array.from({ length: picketCount + 1 }).map((_, i) => {
        const x = -length / 2 + i * spacing;
        const isPost = i === 0 || i === picketCount;
        return (
          <group key={i} position={[x, 0, 0]}>
            <mesh position={[0, 0.34, 0.02]} castShadow receiveShadow>
              <boxGeometry args={[isPost ? 0.11 : 0.09, isPost ? 0.72 : 0.62, 0.04]} />
              <meshStandardMaterial color={isPost ? '#e2e8f0' : '#f8fafc'} roughness={0.7} />
            </mesh>
            <mesh position={[0, isPost ? 0.74 : 0.69, 0.02]} rotation={[0, Math.PI / 4, 0]} castShadow>
              <coneGeometry args={[isPost ? 0.08 : 0.065, 0.1, 4]} />
              <meshStandardMaterial color="#f8fafc" roughness={0.7} />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}

/** Wooden utility poles + sagging catenary power lines (Image 2) */
export function UtilityPolesAndLines() {
  const polePositions: Array<[number, number, number]> = [
    [-16, 0, 0.35],
    [-6, 0, 0.35],
    [6, 0, 0.35],
    [16, 0, 0.35],
  ];

  const wireGeometries = useMemo(() => {
    const geos: THREE.TubeGeometry[] = [];
    const offsets = [-0.55, 0, 0.55];
    for (let i = 0; i < polePositions.length - 1; i++) {
      const a = polePositions[i];
      const b = polePositions[i + 1];
      for (const dz of offsets) {
        const start = new THREE.Vector3(a[0], 3.9, a[2] + dz);
        const end = new THREE.Vector3(b[0], 3.9, b[2] + dz);
        const mid = new THREE.Vector3(
          (a[0] + b[0]) / 2,
          3.35,
          (a[2] + b[2]) / 2 + dz,
        );
        const curve = new THREE.QuadraticBezierCurve3(start, mid, end);
        geos.push(new THREE.TubeGeometry(curve, 14, 0.018, 5, false));
      }
    }
    return geos;
  }, []);

  return (
    <group>
      {polePositions.map(([x, y, z], idx) => (
        <group key={idx} position={[x, y, z]}>
          <mesh position={[0, 2.05, 0]} castShadow>
            <cylinderGeometry args={[0.07, 0.1, 4.1, 7]} />
            <meshStandardMaterial color="#3f2e21" roughness={0.9} />
          </mesh>
          <mesh position={[0, 3.85, 0]} castShadow>
            <boxGeometry args={[0.08, 0.08, 1.35]} />
            <meshStandardMaterial color="#3f2e21" roughness={0.9} />
          </mesh>
        </group>
      ))}
      {wireGeometries.map((geo, idx) => (
        <mesh key={idx} geometry={geo}>
          <meshBasicMaterial color="#1e293b" />
        </mesh>
      ))}
    </group>
  );
}

/** Stylized conifer / deciduous tree (Images 2 & 3) */
export function StylizedTree({
  position,
  scale = 1,
  variant = 'pine',
}: {
  position: [number, number, number];
  scale?: number;
  variant?: 'pine' | 'leafy';
}) {
  return (
    <group position={position} scale={scale}>
      <mesh position={[0, 0.6, 0]} castShadow>
        <cylinderGeometry args={[0.13, 0.2, 1.2, 7]} />
        <meshStandardMaterial color="#4a3222" roughness={0.95} />
      </mesh>
      {variant === 'pine' ? (
        <>
          <mesh position={[0, 1.45, 0]} castShadow>
            <coneGeometry args={[0.92, 1.4, 7]} />
            <meshStandardMaterial color="#2d5a27" roughness={0.85} flatShading />
          </mesh>
          <mesh position={[0, 2.15, 0]} castShadow>
            <coneGeometry args={[0.72, 1.25, 7]} />
            <meshStandardMaterial color="#366b2f" roughness={0.85} flatShading />
          </mesh>
          <mesh position={[0, 2.75, 0]} castShadow>
            <coneGeometry args={[0.48, 1.0, 7]} />
            <meshStandardMaterial color="#417d38" roughness={0.85} flatShading />
          </mesh>
        </>
      ) : (
        <>
          <mesh position={[0, 1.65, 0]} castShadow>
            <dodecahedronGeometry args={[0.85, 0]} />
            <meshStandardMaterial color="#3f6e32" roughness={0.88} flatShading />
          </mesh>
          <mesh position={[0.4, 1.9, 0.2]} castShadow>
            <dodecahedronGeometry args={[0.55, 0]} />
            <meshStandardMaterial color="#4c823d" roughness={0.88} flatShading />
          </mesh>
        </>
      )}
    </group>
  );
}

/** Instanced tufts of 3D grass blades (Image 3) */
export function GrassTufts() {
  const meshRef = useRef<THREE.InstancedMesh>(null);

  const tufts = useMemo(() => {
    const spots: Array<[number, number, number, number]> = [
      [-15.2, 0, -1.8, 1.0],
      [-14.4, 0, -0.4, 0.9],
      [-9.5, 0, -0.6, 1.1],
      [-8.6, 0, -2.5, 0.85],
      [-10.2, 0, -3.9, 1.0],
      [-14.8, 0, -4.1, 0.95],
      [-7.8, 0, 5.2, 1.0],
      [-4.2, 0, 5.0, 0.9],
      [3.8, 0, 5.2, 1.05],
      [7.4, 0, 6.2, 1.0],
      [6.2, 0, 7.8, 0.95],
      [9.4, 0, -0.5, 1.0],
      [14.6, 0, -0.6, 0.9],
      [15.4, 0, -3.6, 1.1],
      [9.2, 0, -3.8, 0.95],
    ];
    const blades: Array<{ x: number; z: number; rotY: number; tilt: number; scale: number }> = [];
    for (const [cx, , cz, s] of spots) {
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        blades.push({
          x: cx + Math.cos(a) * 0.14,
          z: cz + Math.sin(a) * 0.14,
          rotY: a + i * 0.5,
          tilt: 0.22 + (i % 2) * 0.12,
          scale: s * (0.85 + (i % 3) * 0.15),
        });
      }
    }
    return blades;
  }, []);

  useEffect(() => {
    if (!meshRef.current) return;
    const dummy = new THREE.Object3D();
    tufts.forEach((b, i) => {
      dummy.position.set(b.x, 0.18 * b.scale, b.z);
      dummy.rotation.set(b.tilt, b.rotY, 0);
      dummy.scale.set(b.scale, b.scale, b.scale);
      dummy.updateMatrix();
      meshRef.current!.setMatrixAt(i, dummy.matrix);
    });
    meshRef.current.instanceMatrix.needsUpdate = true;
  }, [tufts]);

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, tufts.length]} castShadow>
      <coneGeometry args={[0.055, 0.38, 4]} />
      <meshStandardMaterial color="#3c5e28" roughness={0.9} flatShading />
    </instancedMesh>
  );
}

/** Stylized burgundy flatbed delivery truck & compact silver car (Image 2) */
export function StreetVehicles() {
  const truckRef = useRef<THREE.Group>(null);
  const carRef = useRef<THREE.Group>(null);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    if (truckRef.current) {
      // Gently cruise Eastbound along the south lane
      const x = ((t * 1.4 + 12) % 36) - 18;
      truckRef.current.position.x = x;
    }
    if (carRef.current) {
      // Gently cruise Westbound along the north lane
      const x = 18 - ((t * 1.9) % 36);
      carRef.current.position.x = x;
    }
  });

  return (
    <group>
      {/* Burgundy Delivery Truck (Image 2) */}
      <group ref={truckRef} position={[-4, 0, 2.55]}>
        {/* Cab */}
        <mesh position={[1.05, 0.65, 0]} castShadow>
          <boxGeometry args={[1.0, 0.9, 1.15]} />
          <meshStandardMaterial color="#7f2d2d" roughness={0.65} />
        </mesh>
        {/* Windshield */}
        <mesh position={[1.56, 0.78, 0]}>
          <boxGeometry args={[0.04, 0.42, 0.96]} />
          <meshStandardMaterial color="#93c5fd" roughness={0.2} metalness={0.3} />
        </mesh>
        {/* Flatbed */}
        <mesh position={[-0.45, 0.48, 0]} castShadow>
          <boxGeometry args={[2.0, 0.56, 1.2]} />
          <meshStandardMaterial color="#7f2d2d" roughness={0.7} />
        </mesh>
        {/* Bed floor */}
        <mesh position={[-0.45, 0.77, 0]}>
          <boxGeometry args={[1.85, 0.04, 1.06]} />
          <meshStandardMaterial color="#94a3b8" roughness={0.8} />
        </mesh>
        {/* Taillights */}
        <mesh position={[-1.46, 0.36, -0.4]}>
          <boxGeometry args={[0.04, 0.1, 0.22]} />
          <meshStandardMaterial color="#ef4444" emissive="#ef4444" emissiveIntensity={0.6} />
        </mesh>
        <mesh position={[-1.46, 0.36, 0.4]}>
          <boxGeometry args={[0.04, 0.1, 0.22]} />
          <meshStandardMaterial color="#ef4444" emissive="#ef4444" emissiveIntensity={0.6} />
        </mesh>
        {/* Wheels */}
        {[
          [1.05, 0.22, 0.58],
          [1.05, 0.22, -0.58],
          [-0.85, 0.22, 0.58],
          [-0.85, 0.22, -0.58],
        ].map(([wx, wy, wz], i) => (
          <mesh key={i} position={[wx, wy, wz]} rotation={[Math.PI / 2, 0, 0]} castShadow>
            <cylinderGeometry args={[0.22, 0.22, 0.14, 12]} />
            <meshStandardMaterial color="#1e293b" roughness={0.85} />
          </mesh>
        ))}
      </group>

      {/* Silver Compact Hatchback Car (Image 2) */}
      <group ref={carRef} position={[8, 0, 1.05]} rotation={[0, Math.PI, 0]}>
        <mesh position={[0, 0.36, 0]} castShadow>
          <boxGeometry args={[1.6, 0.42, 0.92]} />
          <meshStandardMaterial color="#cbd5e1" roughness={0.5} metalness={0.2} />
        </mesh>
        <mesh position={[-0.1, 0.7, 0]} castShadow>
          <boxGeometry args={[0.92, 0.34, 0.82]} />
          <meshStandardMaterial color="#cbd5e1" roughness={0.5} metalness={0.2} />
        </mesh>
        <mesh position={[0.37, 0.7, 0]}>
          <boxGeometry args={[0.04, 0.26, 0.72]} />
          <meshStandardMaterial color="#38bdf8" roughness={0.2} />
        </mesh>
        {[
          [0.48, 0.16, 0.46],
          [0.48, 0.16, -0.46],
          [-0.48, 0.16, 0.46],
          [-0.48, 0.16, -0.46],
        ].map(([wx, wy, wz], i) => (
          <mesh key={i} position={[wx, wy, wz]} rotation={[Math.PI / 2, 0, 0]} castShadow>
            <cylinderGeometry args={[0.16, 0.16, 0.12, 12]} />
            <meshStandardMaterial color="#1e293b" roughness={0.85} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

/** Floating circular waypoint pin matching Images 1, 2, 3 */
export function WaypointPin({
  position,
  label,
  sublabel,
  color = '#22c55e',
  glyph = '🏠',
}: {
  position: [number, number, number];
  label: string;
  sublabel?: string;
  color?: string;
  glyph?: string;
}) {
  return (
    <Html position={position} center distanceFactor={18}>
      <div className="flex flex-col items-center pointer-events-none select-none">
        <div
          className="w-8 h-8 rounded-full flex items-center justify-center text-sm shadow-lg border-2 border-white"
          style={{ backgroundColor: color }}
        >
          <span className="drop-shadow-sm">{glyph}</span>
        </div>
        <div className="mt-0.5 px-1.5 py-0.5 rounded bg-slate-950/75 text-white text-[10px] font-bold tracking-tight whitespace-nowrap shadow">
          {label}
        </div>
        {sublabel && (
          <div className="text-[9px] font-semibold text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)] whitespace-nowrap">
            {sublabel}
          </div>
        )}
      </div>
    </Html>
  );
}
