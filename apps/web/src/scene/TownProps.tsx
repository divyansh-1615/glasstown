import { useFrame } from '@react-three/fiber';
import type { WeatherType } from '@glasstown/sim';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { createAsphaltTexture, createSidewalkTexture } from '../utils/textures';

interface TownPropsProps {
  isNight: boolean;
  weather: WeatherType;
}

function GrassTufts() {
  const count = 2600;
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  const tufts = useMemo(() => {
    const arr: Array<{ x: number; z: number; scale: number; rot: number }> = [];
    for (let i = 0; i < count; i++) {
      // Deterministic pseudo-random scatter avoiding the main street (z in -7..7)
      const s1 = Math.sin(i * 12.9898) * 43758.5453;
      const s2 = Math.sin(i * 78.233) * 43758.5453;
      const rx = s1 - Math.floor(s1);
      const rz = s2 - Math.floor(s2);
      const x = (rx - 0.5) * 124;
      let z = (rz - 0.5) * 76;
      if (Math.abs(z) < 7.8) {
        z = z >= 0 ? z + 8.5 : z - 8.5;
      }
      arr.push({
        x,
        z,
        scale: 0.65 + (i % 5) * 0.14,
        rot: (i * 0.9) % Math.PI,
      });
    }
    return arr;
  }, []);

  useEffect(() => {
    if (!meshRef.current) return;
    const c1 = new THREE.Color('#3D5220');
    const c2 = new THREE.Color('#5A7330');
    for (let i = 0; i < count; i++) {
      const t = tufts[i];
      dummy.position.set(t.x, 0.14 * t.scale, t.z);
      dummy.rotation.set(0, t.rot, 0);
      dummy.scale.set(t.scale, t.scale, t.scale);
      dummy.updateMatrix();
      meshRef.current.setMatrixAt(i, dummy.matrix);
      meshRef.current.setColorAt(i, i % 2 === 0 ? c1 : c2);
    }
    meshRef.current.instanceMatrix.needsUpdate = true;
    if (meshRef.current.instanceColor) meshRef.current.instanceColor.needsUpdate = true;
  }, [tufts, dummy]);

  useFrame((state) => {
    if (!meshRef.current) return;
    const t = state.clock.elapsedTime;
    // Gentle wind sway on a subset of tufts for smooth 60fps performance
    for (let i = 0; i < 300; i++) {
      const item = tufts[i];
      dummy.position.set(item.x, 0.14 * item.scale, item.z);
      dummy.rotation.set(Math.sin(t * 1.8 + item.x * 0.2) * 0.14, item.rot, 0);
      dummy.scale.set(item.scale, item.scale, item.scale);
      dummy.updateMatrix();
      meshRef.current.setMatrixAt(i, dummy.matrix);
    }
    meshRef.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, count]}>
      <coneGeometry args={[0.14, 0.36, 4]} />
      <meshStandardMaterial roughness={0.95} metalness={0.0} />
    </instancedMesh>
  );
}

function PineTree({ position, scale = 1 }: { position: [number, number, number]; scale?: number }) {
  return (
    <group position={position} scale={scale}>
      <mesh position={[0, 1.1, 0]} castShadow>
        <cylinderGeometry args={[0.22, 0.32, 2.2, 7]} />
        <meshStandardMaterial color="#594534" roughness={0.92} />
      </mesh>
      <mesh position={[0, 2.7, 0]} castShadow>
        <coneGeometry args={[1.4, 2.4, 7]} />
        <meshStandardMaterial color="#2D4829" roughness={0.9} />
      </mesh>
      <mesh position={[0, 4.1, 0]} castShadow>
        <coneGeometry args={[1.1, 2.1, 7]} />
        <meshStandardMaterial color="#385932" roughness={0.9} />
      </mesh>
      <mesh position={[0, 5.3, 0]} castShadow>
        <coneGeometry args={[0.75, 1.7, 7]} />
        <meshStandardMaterial color="#2D4829" roughness={0.9} />
      </mesh>
    </group>
  );
}

function LeafyTree({ position, scale = 1 }: { position: [number, number, number]; scale?: number }) {
  return (
    <group position={position} scale={scale}>
      <mesh position={[0, 1.3, 0]} castShadow>
        <cylinderGeometry args={[0.2, 0.3, 2.6, 7]} />
        <meshStandardMaterial color="#594534" roughness={0.92} />
      </mesh>
      <mesh position={[0, 3.0, 0]} castShadow>
        <dodecahedronGeometry args={[1.35, 1]} />
        <meshStandardMaterial color="#43692D" roughness={0.9} />
      </mesh>
      <mesh position={[0.7, 2.6, 0.4]} castShadow>
        <dodecahedronGeometry args={[0.9, 1]} />
        <meshStandardMaterial color="#587F3A" roughness={0.9} />
      </mesh>
      <mesh position={[-0.65, 2.7, -0.35]} castShadow>
        <dodecahedronGeometry args={[0.95, 1]} />
        <meshStandardMaterial color="#43692D" roughness={0.9} />
      </mesh>
    </group>
  );
}

function PicketFence({ xStart, xEnd, z }: { xStart: number; xEnd: number; z: number }) {
  const posts = useMemo(() => {
    const arr: number[] = [];
    for (let x = xStart; x <= xEnd; x += 0.9) arr.push(x);
    return arr;
  }, [xStart, xEnd]);
  const length = xEnd - xStart;
  const centerX = (xStart + xEnd) / 2;

  return (
    <group>
      <mesh position={[centerX, 0.35, z]} castShadow>
        <boxGeometry args={[length, 0.08, 0.06]} />
        <meshStandardMaterial color="#D8D8D2" roughness={0.9} />
      </mesh>
      <mesh position={[centerX, 0.72, z]} castShadow>
        <boxGeometry args={[length, 0.08, 0.06]} />
        <meshStandardMaterial color="#D8D8D2" roughness={0.9} />
      </mesh>
      {posts.map((x, idx) => (
        <mesh key={idx} position={[x, 0.5, z]} castShadow>
          <boxGeometry args={[0.14, 1.0, 0.08]} />
          <meshStandardMaterial color="#D8D8D2" roughness={0.9} />
        </mesh>
      ))}
    </group>
  );
}

function UtilityPolesAndLines() {
  const poleXs = [-60, -36, -12, 12, 36, 60];
  const zPos = -6.7;

  const wireGeometries = useMemo(() => {
    const geos: THREE.TubeGeometry[] = [];
    for (let i = 0; i < poleXs.length - 1; i++) {
      const x1 = poleXs[i];
      const x2 = poleXs[i + 1];
      const mid = (x1 + x2) / 2;
      for (const offset of [-0.6, 0.6]) {
        const curve = new THREE.QuadraticBezierCurve3(
          new THREE.Vector3(x1, 7.1, zPos + offset),
          new THREE.Vector3(mid, 6.2, zPos + offset),
          new THREE.Vector3(x2, 7.1, zPos + offset),
        );
        geos.push(new THREE.TubeGeometry(curve, 12, 0.035, 5, false));
      }
    }
    return geos;
  }, []);

  return (
    <group>
      {poleXs.map((x) => (
        <group key={x} position={[x, 0, zPos]}>
          <mesh position={[0, 3.75, 0]} castShadow>
            <cylinderGeometry args={[0.15, 0.2, 7.5, 8]} />
            <meshStandardMaterial color="#5B493A" roughness={0.92} />
          </mesh>
          <mesh position={[0, 7.1, 0]} castShadow>
            <boxGeometry args={[0.16, 0.16, 1.6]} />
            <meshStandardMaterial color="#5B493A" roughness={0.92} />
          </mesh>
        </group>
      ))}
      {wireGeometries.map((geo, idx) => (
        <mesh key={idx} geometry={geo}>
          <meshStandardMaterial color="#1E1E1E" roughness={0.8} />
        </mesh>
      ))}
    </group>
  );
}

function StreetLamp({ position, isNight }: { position: [number, number, number]; isNight: boolean }) {
  return (
    <group position={position}>
      <mesh position={[0, 2.2, 0]} castShadow>
        <cylinderGeometry args={[0.07, 0.1, 4.4, 8]} />
        <meshStandardMaterial color="#2c3138" roughness={0.7} />
      </mesh>
      <mesh position={[0, 4.5, 0]}>
        <sphereGeometry args={[0.24, 10, 10]} />
        <meshStandardMaterial
          color="#fef08a"
          emissive="#FFD480"
          emissiveIntensity={isNight ? 2.2 : 0.15}
        />
      </mesh>
      {isNight && (
        <pointLight position={[0, 4.2, 0]} color="#FFD480" intensity={4.5} distance={16} />
      )}
    </group>
  );
}

function ParkedCar({ position, color }: { position: [number, number, number]; color: string }) {
  return (
    <group position={position}>
      <mesh position={[0, 0.45, 0]} castShadow>
        <boxGeometry args={[3.4, 0.7, 1.7]} />
        <meshStandardMaterial color={color} roughness={0.55} />
      </mesh>
      <mesh position={[-0.2, 1.0, 0]} castShadow>
        <boxGeometry args={[1.9, 0.65, 1.45]} />
        <meshStandardMaterial color={color} roughness={0.55} />
      </mesh>
      <mesh position={[-0.2, 1.02, 0]}>
        <boxGeometry args={[1.7, 0.48, 1.5]} />
        <meshStandardMaterial color="#93c5fd" roughness={0.2} />
      </mesh>
      {[
        [-1.0, 0.25, 0.82],
        [1.0, 0.25, 0.82],
        [-1.0, 0.25, -0.82],
        [1.0, 0.25, -0.82],
      ].map(([wx, wy, wz], idx) => (
        <mesh key={idx} position={[wx, wy, wz]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.28, 0.28, 0.2, 12]} />
          <meshStandardMaterial color="#1f2937" roughness={0.9} />
        </mesh>
      ))}
    </group>
  );
}

export function TownProps({ isNight, weather }: TownPropsProps) {
  const asphaltTex = useMemo(() => createAsphaltTexture(), []);
  const sidewalkTex = useMemo(() => createSidewalkTexture(), []);
  const isRainy = weather === 'light_rain' || weather === 'heavy_storm';

  return (
    <group>
      {/* Main Street (140m x 10m) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]} receiveShadow>
        <planeGeometry args={[140, 10]} />
        <meshStandardMaterial
          map={asphaltTex}
          roughness={isRainy ? 0.25 : 0.9}
          metalness={isRainy ? 0.12 : 0.0}
        />
      </mesh>

      {/* North & South Concrete Sidewalks */}
      <mesh position={[0, 0.08, -6.1]} receiveShadow>
        <boxGeometry args={[140, 0.16, 2.2]} />
        <meshStandardMaterial map={sidewalkTex} roughness={0.88} />
      </mesh>
      <mesh position={[0, 0.08, 6.1]} receiveShadow>
        <boxGeometry args={[140, 0.16, 2.2]} />
        <meshStandardMaterial map={sidewalkTex} roughness={0.88} />
      </mesh>

      <GrassTufts />
      <UtilityPolesAndLines />

      {/* White Picket Fences */}
      <PicketFence xStart={-48} xEnd={-19} z={-7.6} />
      <PicketFence xStart={20} xEnd={50} z={-7.6} />

      {/* Streetlamps */}
      {[-42, -22, -4, 14, 34, 52].map((x) => (
        <StreetLamp key={`lamp-n-${x}`} position={[x, 0, -5.5]} isNight={isNight} />
      ))}
      {[-34, -14, 6, 26, 46].map((x) => (
        <StreetLamp key={`lamp-s-${x}`} position={[x, 0, 5.5]} isNight={isNight} />
      ))}

      {/* Curbside Trash Bins with Orange Lids */}
      {[-28, -15, 2, 22].map((x) => (
        <group key={`bin-${x}`} position={[x, 0, 6.7]}>
          <mesh position={[0, 0.45, 0]} castShadow>
            <cylinderGeometry args={[0.25, 0.22, 0.9, 10]} />
            <meshStandardMaterial color="#374151" roughness={0.85} />
          </mesh>
          <mesh position={[0, 0.94, 0]} castShadow>
            <cylinderGeometry args={[0.28, 0.28, 0.12, 10]} />
            <meshStandardMaterial color="#f97316" roughness={0.8} />
          </mesh>
        </group>
      ))}

      {/* Park Benches */}
      {[10.5, 15.5].map((x) => (
        <group key={`bench-${x}`} position={[x, 0, 10.8]}>
          <mesh position={[0, 0.42, 0]} castShadow>
            <boxGeometry args={[2.1, 0.12, 0.65]} />
            <meshStandardMaterial color="#8B5A2B" roughness={0.9} />
          </mesh>
          <mesh position={[0, 0.78, -0.26]} castShadow>
            <boxGeometry args={[2.1, 0.55, 0.1]} />
            <meshStandardMaterial color="#8B5A2B" roughness={0.9} />
          </mesh>
        </group>
      ))}

      {/* Parked Stylized Cars */}
      <ParkedCar position={[26, 0, -4.1]} color="#2563eb" />
      <ParkedCar position={[42, 0, 4.1]} color="#e11d48" />
      <ParkedCar position={[-26, 0, 4.1]} color="#0d9488" />

      {/* Pine Trees Behind Houses & Foothills */}
      {[
        [-55, -24],
        [-45, -28],
        [-30, -26],
        [-14, -27],
        [4, -28],
        [24, -27],
        [42, -26],
        [56, -24],
        [-58, 22],
        [-38, 26],
        [-10, 24],
        [18, 25],
        [44, 24],
        [58, 20],
      ].map(([x, z], idx) => (
        <PineTree key={`pine-${idx}`} position={[x, 0, z]} scale={1.1 + (idx % 3) * 0.2} />
      ))}

      {/* Leafy Trees */}
      {[
        [-19, 11],
        [-9, 10],
        [13, 13.5],
        [21, 10],
        [-49, -12],
        [52, -12],
      ].map(([x, z], idx) => (
        <LeafyTree key={`leafy-${idx}`} position={[x, 0, z]} scale={1.0 + (idx % 2) * 0.2} />
      ))}
    </group>
  );
}
