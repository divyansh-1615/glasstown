import { Html, OrbitControls, Sky } from '@react-three/drei';
import { Canvas, useFrame } from '@react-three/fiber';
import type { Employee, TimePhase, WeatherType, WorldState } from '@glasstown/sim';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { getEmployeeTargetPosition } from './coordinates';

interface TownSceneProps {
  world: WorldState;
  selectedId: string | null;
  onSelectEmployee: (id: string) => void;
}

const PHASE_LIGHTING: Record<
  TimePhase,
  {
    bg: string;
    sunColor: string;
    sunIntensity: number;
    ambient: number;
    sunPos: [number, number, number];
  }
> = {
  morning: {
    bg: '#fde68a',
    sunColor: '#fed7aa',
    sunIntensity: 1.5,
    ambient: 0.65,
    sunPos: [40, 14, 20],
  },
  midday: {
    bg: '#bae6fd',
    sunColor: '#fffbeb',
    sunIntensity: 2.0,
    ambient: 0.85,
    sunPos: [10, 45, 15],
  },
  evening: {
    bg: '#fdba74',
    sunColor: '#fb923c',
    sunIntensity: 1.3,
    ambient: 0.55,
    sunPos: [-40, 10, 20],
  },
  night: {
    bg: '#0f172a',
    sunColor: '#93c5fd',
    sunIntensity: 0.45,
    ambient: 0.28,
    sunPos: [-20, -10, -20],
  },
};

function Tree({ position, scale = 1 }: { position: [number, number, number]; scale?: number }) {
  return (
    <group position={position} scale={scale}>
      <mesh position={[0, 0.5, 0]} castShadow>
        <cylinderGeometry args={[0.16, 0.22, 1.0, 7]} />
        <meshStandardMaterial color="#78350f" />
      </mesh>
      <mesh position={[0, 1.45, 0]} castShadow>
        <coneGeometry args={[0.85, 1.6, 7]} />
        <meshStandardMaterial color="#16a34a" />
      </mesh>
      <mesh position={[0, 2.2, 0]} castShadow>
        <coneGeometry args={[0.62, 1.2, 7]} />
        <meshStandardMaterial color="#22c55e" />
      </mesh>
    </group>
  );
}

function RainParticles({ weather }: { weather: WeatherType }) {
  const count = weather === 'heavy_storm' ? 420 : weather === 'light_rain' ? 180 : 0;
  const ref = useRef<THREE.Points>(null);

  const positions = useMemo(() => {
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      arr[i * 3] = (Math.random() - 0.5) * 34;
      arr[i * 3 + 1] = Math.random() * 14;
      arr[i * 3 + 2] = (Math.random() - 0.5) * 24;
    }
    return arr;
  }, [count]);

  useFrame((_, delta) => {
    if (!ref.current || count === 0) return;
    const pos = ref.current.geometry.attributes.position as THREE.BufferAttribute;
    const speed = weather === 'heavy_storm' ? 18 : 11;
    for (let i = 0; i < count; i++) {
      let y = pos.getY(i) - speed * delta;
      if (y < 0) y = 14;
      pos.setY(i, y);
    }
    pos.needsUpdate = true;
  });

  if (count === 0) return null;

  return (
    <points ref={ref}>
      <bufferGeometry>
        <bufferAttribute
          attach="attributes-position"
          count={count}
          array={positions}
          itemSize={3}
        />
      </bufferGeometry>
      <pointsMaterial color="#93c5fd" size={0.14} transparent opacity={0.65} />
    </points>
  );
}

function EmployeeAvatar({
  employee,
  index,
  selected,
  onSelect,
}: {
  employee: Employee;
  index: number;
  selected: boolean;
  onSelect: () => void;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const target = useMemo(
    () => new THREE.Vector3(...getEmployeeTargetPosition(employee.location, index)),
    [employee.location, index],
  );

  useFrame((state, delta) => {
    if (!groupRef.current) return;
    const dist = groupRef.current.position.distanceTo(target);
    groupRef.current.position.lerp(target, Math.min(1, delta * 3.5));
    if (dist > 0.08) {
      groupRef.current.position.y = Math.abs(Math.sin(state.clock.elapsedTime * 10)) * 0.14;
    } else {
      groupRef.current.position.y = 0;
    }
  });

  return (
    <group
      ref={groupRef}
      position={getEmployeeTargetPosition(employee.location, index)}
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
      }}
    >
      {selected && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]}>
          <ringGeometry args={[0.45, 0.58, 24]} />
          <meshBasicMaterial color="#facc15" />
        </mesh>
      )}
      <mesh position={[0, 0.55, 0]} castShadow>
        <capsuleGeometry args={[0.24, 0.45, 6, 12]} />
        <meshStandardMaterial color={employee.color} />
      </mesh>
      <mesh position={[0, 1.15, 0]} castShadow>
        <sphereGeometry args={[0.22, 12, 12]} />
        <meshStandardMaterial color="#fde68a" />
      </mesh>
      <Html position={[0, 1.65, 0]} center distanceFactor={16}>
        <div className="flex flex-col items-center gap-1 pointer-events-auto">
          {employee.speech && (
            <div className="max-w-[180px] px-2.5 py-1 rounded-lg bg-white text-slate-900 text-[10px] font-medium shadow-md border border-slate-200 leading-tight text-center">
              “{employee.speech}”
            </div>
          )}
          <button
            type="button"
            onClick={onSelect}
            className={`px-2 py-0.5 rounded-full text-[11px] font-semibold whitespace-nowrap shadow cursor-pointer transition ${
              selected
                ? 'bg-amber-400 text-slate-950 ring-2 ring-white'
                : 'bg-slate-900/85 text-white hover:bg-slate-800'
            }`}
          >
            {employee.name}
          </button>
        </div>
      </Html>
    </group>
  );
}

function Zones({ isNight, hasLateWorkers }: { isNight: boolean; hasLateWorkers: boolean }) {
  const hqWindowEmissive = isNight && hasLateWorkers ? '#fde047' : isNight ? '#1e293b' : '#38bdf8';
  const hqWindowIntensity = isNight && hasLateWorkers ? 1.4 : 0.15;
  const homeWindowEmissive = isNight ? '#fbbf24' : '#000000';
  const homeWindowIntensity = isNight ? 0.45 : 0;

  return (
    <group>
      {/* Rolling Lush Horizon Ground */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow position={[0, -0.02, 0]}>
        <circleGeometry args={[85, 48]} />
        <meshStandardMaterial color="#4ade80" />
      </mesh>

      {/* Main Walkway connecting Greenview <-> HQ <-> Crestwood */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]} receiveShadow>
        <planeGeometry args={[28, 2.2]} />
        <meshStandardMaterial color="#e2e8f0" />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-5.8, 0.01, 3.2]} receiveShadow>
        <planeGeometry args={[1.6, 5.2]} />
        <meshStandardMaterial color="#e2e8f0" />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[5.5, 0.01, 3.2]} receiveShadow>
        <planeGeometry args={[1.6, 5.2]} />
        <meshStandardMaterial color="#e2e8f0" />
      </mesh>

      {/* West: Greenview Apartments */}
      <group position={[-12, 0, -2]}>
        <mesh position={[-1.4, 1.8, 0]} castShadow receiveShadow>
          <boxGeometry args={[2.6, 3.6, 3.2]} />
          <meshStandardMaterial
            color="#fb923c"
            emissive={homeWindowEmissive}
            emissiveIntensity={homeWindowIntensity * 0.4}
          />
        </mesh>
        <mesh position={[1.5, 1.5, 0.3]} castShadow receiveShadow>
          <boxGeometry args={[2.4, 3.0, 2.8]} />
          <meshStandardMaterial
            color="#f97316"
            emissive={homeWindowEmissive}
            emissiveIntensity={homeWindowIntensity * 0.4}
          />
        </mesh>
        <Html position={[0, 4.2, 0]} center>
          <div className="px-2 py-0.5 rounded bg-emerald-950/80 text-emerald-200 text-xs font-semibold whitespace-nowrap">
            Greenview Apts
          </div>
        </Html>
      </group>

      {/* Center: Daylight HQ (Glass Office) */}
      <group position={[0, 0, -1.2]}>
        <mesh position={[0, 1.7, 0]} castShadow receiveShadow>
          <boxGeometry args={[6.4, 3.4, 4.6]} />
          <meshStandardMaterial
            color="#38bdf8"
            transparent
            opacity={0.72}
            emissive={hqWindowEmissive}
            emissiveIntensity={hqWindowIntensity}
          />
        </mesh>
        <mesh position={[0, 3.55, 0]} castShadow>
          <boxGeometry args={[6.8, 0.3, 5.0]} />
          <meshStandardMaterial color="#1e293b" />
        </mesh>
        <Html position={[0, 4.3, 0]} center>
          <div className="px-2.5 py-0.5 rounded bg-sky-950/90 text-sky-200 text-xs font-bold whitespace-nowrap border border-sky-400/40">
            Daylight HQ {isNight && hasLateWorkers ? '💡' : ''}
          </div>
        </Html>
      </group>

      {/* East: Crestwood Villas */}
      <group position={[12, 0, -2]}>
        <mesh position={[-1.2, 1.3, 0]} castShadow receiveShadow>
          <boxGeometry args={[2.8, 2.6, 3.0]} />
          <meshStandardMaterial
            color="#f8fafc"
            emissive={homeWindowEmissive}
            emissiveIntensity={homeWindowIntensity * 0.35}
          />
        </mesh>
        <mesh position={[-1.2, 2.9, 0]} castShadow>
          <coneGeometry args={[2.3, 1.1, 4]} />
          <meshStandardMaterial color="#6366f1" />
        </mesh>
        <mesh position={[1.8, 1.2, 0.4]} castShadow receiveShadow>
          <boxGeometry args={[2.5, 2.4, 2.6]} />
          <meshStandardMaterial
            color="#f1f5f9"
            emissive={homeWindowEmissive}
            emissiveIntensity={homeWindowIntensity * 0.35}
          />
        </mesh>
        <Html position={[0.2, 3.9, 0]} center>
          <div className="px-2 py-0.5 rounded bg-indigo-950/85 text-indigo-200 text-xs font-semibold whitespace-nowrap">
            Crestwood Villas
          </div>
        </Html>
      </group>

      {/* Corner Coffee Stall */}
      <group position={[-5.8, 0, 5.8]}>
        <mesh position={[0, 0.85, 0]} castShadow>
          <boxGeometry args={[2.2, 1.7, 1.8]} />
          <meshStandardMaterial color="#b45309" />
        </mesh>
        <mesh position={[0, 1.9, 0]} castShadow>
          <boxGeometry args={[2.5, 0.25, 2.1]} />
          <meshStandardMaterial color="#ef4444" />
        </mesh>
        <Html position={[0, 2.5, 0]} center>
          <div className="px-2 py-0.5 rounded bg-amber-950/85 text-amber-200 text-[11px] font-medium whitespace-nowrap">
            Corner Coffee Stall
          </div>
        </Html>
      </group>

      {/* Green Park */}
      <group position={[5.5, 0, 5.8]}>
        <mesh position={[0, 0.25, 0]} castShadow>
          <boxGeometry args={[1.6, 0.35, 0.6]} />
          <meshStandardMaterial color="#92400e" />
        </mesh>
        <Html position={[0, 1.4, 0]} center>
          <div className="px-2 py-0.5 rounded bg-emerald-950/85 text-emerald-200 text-[11px] font-medium whitespace-nowrap">
            Green Park
          </div>
        </Html>
      </group>

      {/* Stylized Greenery */}
      <Tree position={[-15.5, 0, 3.5]} scale={1.1} />
      <Tree position={[-9.5, 0, 5.2]} scale={0.9} />
      <Tree position={[-3.2, 0, 6.8]} scale={0.85} />
      <Tree position={[2.8, 0, 6.4]} scale={0.95} />
      <Tree position={[8.8, 0, 5.0]} scale={1.05} />
      <Tree position={[15.5, 0, 3.0]} scale={1.15} />
      <Tree position={[-6.5, 0, -5.5]} scale={1.0} />
      <Tree position={[6.5, 0, -5.5]} scale={1.0} />
      <Tree position={[-20, 0, -8]} scale={1.3} />
      <Tree position={[21, 0, -9]} scale={1.25} />
      <Tree position={[0, 0, -14]} scale={1.2} />
    </group>
  );
}

export function TownScene({ world, selectedId, onSelectEmployee }: TownSceneProps) {
  const lighting = PHASE_LIGHTING[world.phase];
  const isStormy = world.weather === 'light_rain' || world.weather === 'heavy_storm';
  const bgColor = isStormy && world.phase !== 'night' ? '#64748b' : lighting.bg;
  const hasLateWorkers = world.employees.some((e) => e.workingLate);

  return (
    <Canvas
      shadows
      camera={{ position: [0, 16, 20], fov: 42 }}
      className="w-full h-full"
    >
      <color attach="background" args={[bgColor]} />
      <fog attach="fog" args={[bgColor, 32, 82]} />
      {world.phase !== 'night' && !isStormy && (
        <Sky sunPosition={lighting.sunPos} turbidity={4} rayleigh={1.2} />
      )}
      <ambientLight intensity={isStormy ? lighting.ambient * 0.7 : lighting.ambient} />
      <directionalLight
        position={[12, 20, 10]}
        intensity={isStormy ? lighting.sunIntensity * 0.55 : lighting.sunIntensity}
        color={lighting.sunColor}
        castShadow
        shadow-mapSize={[1024, 1024]}
      />

      <Zones isNight={world.phase === 'night'} hasLateWorkers={hasLateWorkers} />
      <RainParticles weather={world.weather} />

      {world.employees.map((emp, idx) => (
        <EmployeeAvatar
          key={emp.id}
          employee={emp}
          index={idx}
          selected={selectedId === emp.id}
          onSelect={() => onSelectEmployee(emp.id)}
        />
      ))}

      <OrbitControls
        enableDamping
        dampingFactor={0.08}
        minPolarAngle={Math.PI / 6}
        maxPolarAngle={Math.PI / 2.6}
        minDistance={10}
        maxDistance={34}
      />
    </Canvas>
  );
}
