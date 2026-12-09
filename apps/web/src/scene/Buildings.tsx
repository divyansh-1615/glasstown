import { Html } from '@react-three/drei';
import type { Employee } from '@glasstown/sim';
import { useMemo } from 'react';
import {
  createBrickTexture,
  createShingleTexture,
  createSidingTexture,
} from '../utils/textures';

interface BuildingsProps {
  isNight: boolean;
  hasLateWorkers: boolean;
  roofCutaway: boolean;
  employees: Employee[];
}

function ZoneBadge({
  position,
  title,
  count,
  accent,
}: {
  position: [number, number, number];
  title: string;
  count: number;
  accent: string;
}) {
  return (
    <Html position={position} center distanceFactor={28}>
      <div className="px-2.5 py-1 rounded-full bg-amber-100/95 text-stone-900 border-2 border-stone-800 shadow-md flex items-center gap-1.5 whitespace-nowrap pointer-events-none">
        <span className="w-2 h-2 rounded-full" style={{ backgroundColor: accent }} />
        <span className="text-[11px] font-bold tracking-tight">{title}</span>
        <span className="text-[10px] font-mono bg-stone-800 text-amber-100 px-1.5 rounded-full">
          {count}
        </span>
      </div>
    </Html>
  );
}

function ApartmentBlock({
  position,
  sidingColor,
  isNight,
  lit,
}: {
  position: [number, number, number];
  sidingColor: string;
  isNight: boolean;
  lit: boolean;
}) {
  const sidingTex = useMemo(() => createSidingTexture(sidingColor), [sidingColor]);
  const roofTex = useMemo(() => createShingleTexture('#7A4E2D'), []);
  const winEmissive = isNight && lit ? '#FFD480' : '#000000';
  const winIntensity = isNight && lit ? 1.5 : 0;

  return (
    <group position={position}>
      {/* Main 2-story body */}
      <mesh position={[0, 2.7, 0]} castShadow receiveShadow>
        <boxGeometry args={[8.5, 5.4, 6.5]} />
        <meshStandardMaterial map={sidingTex} roughness={0.9} />
      </mesh>
      {/* Pitched shingled roof */}
      <mesh position={[0, 6.6, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
        <coneGeometry args={[6.4, 2.6, 4]} />
        <meshStandardMaterial map={roofTex} roughness={0.92} />
      </mesh>
      {/* Front porch step */}
      <mesh position={[0, 0.2, 3.6]} receiveShadow>
        <boxGeometry args={[2.6, 0.4, 1.0]} />
        <meshStandardMaterial color="#C9CCD1" roughness={0.9} />
      </mesh>
      {/* Front door */}
      <mesh position={[0, 1.3, 3.28]}>
        <boxGeometry args={[1.2, 2.2, 0.1]} />
        <meshStandardMaterial color="#5B493A" roughness={0.85} />
      </mesh>
      {/* Windows (glow warm at night) */}
      {[
        [-2.6, 1.8, 3.28],
        [2.6, 1.8, 3.28],
        [-2.6, 4.0, 3.28],
        [0, 4.0, 3.28],
        [2.6, 4.0, 3.28],
      ].map(([wx, wy, wz], idx) => (
        <mesh key={idx} position={[wx, wy, wz]}>
          <boxGeometry args={[1.3, 1.2, 0.08]} />
          <meshStandardMaterial
            color="#93c5fd"
            roughness={0.2}
            emissive={winEmissive}
            emissiveIntensity={winIntensity}
          />
        </mesh>
      ))}
    </group>
  );
}

function CrestwoodVilla({
  position,
  isNight,
  lit,
}: {
  position: [number, number, number];
  isNight: boolean;
  lit: boolean;
}) {
  const sidingTex = useMemo(() => createSidingTexture('#ECEAE2'), []);
  const roofTex = useMemo(() => createShingleTexture('#3B2E26'), []);
  const winEmissive = isNight && lit ? '#FFD480' : '#000000';
  const winIntensity = isNight && lit ? 1.5 : 0;

  return (
    <group position={position}>
      {/* Main 2-story villa */}
      <mesh position={[0, 3.0, 0]} castShadow receiveShadow>
        <boxGeometry args={[10.5, 6.0, 7.5]} />
        <meshStandardMaterial map={sidingTex} roughness={0.88} />
      </mesh>
      {/* Roof */}
      <mesh position={[0, 7.3, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
        <coneGeometry args={[7.8, 2.8, 4]} />
        <meshStandardMaterial map={roofTex} roughness={0.9} />
      </mesh>
      {/* 2nd-floor balcony */}
      <mesh position={[0, 3.2, 4.3]} castShadow>
        <boxGeometry args={[5.2, 0.25, 1.4]} />
        <meshStandardMaterial color="#ECEAE2" roughness={0.85} />
      </mesh>
      <mesh position={[0, 3.8, 4.95]} castShadow>
        <boxGeometry args={[5.2, 0.9, 0.12]} />
        <meshStandardMaterial color="#D8D8D2" roughness={0.85} />
      </mesh>
      {/* Trimmed garden hedges */}
      <mesh position={[-3.6, 0.5, 4.2]} castShadow>
        <boxGeometry args={[2.4, 1.0, 0.9]} />
        <meshStandardMaterial color="#385932" roughness={0.95} />
      </mesh>
      <mesh position={[3.6, 0.5, 4.2]} castShadow>
        <boxGeometry args={[2.4, 1.0, 0.9]} />
        <meshStandardMaterial color="#385932" roughness={0.95} />
      </mesh>
      {/* Windows */}
      {[
        [-3.2, 1.8, 3.78],
        [3.2, 1.8, 3.78],
        [-3.2, 4.4, 3.78],
        [0, 4.4, 3.78],
        [3.2, 4.4, 3.78],
      ].map(([wx, wy, wz], idx) => (
        <mesh key={idx} position={[wx, wy, wz]}>
          <boxGeometry args={[1.6, 1.4, 0.08]} />
          <meshStandardMaterial
            color="#bae6fd"
            roughness={0.2}
            emissive={winEmissive}
            emissiveIntensity={winIntensity}
          />
        </mesh>
      ))}
    </group>
  );
}

function DaylightHQ({
  isNight,
  hasLateWorkers,
  roofCutaway,
}: {
  isNight: boolean;
  hasLateWorkers: boolean;
  roofCutaway: boolean;
}) {
  const brickTex = useMemo(() => createBrickTexture('#325E47'), []);
  const winEmissive = isNight && hasLateWorkers ? '#FFD480' : '#000000';
  const winIntensity = isNight && hasLateWorkers ? 1.5 : 0;

  return (
    <group position={[0, 0, -11.5]}>
      {/* Dark slate interior floor */}
      <mesh position={[0, 0.05, 0]} receiveShadow>
        <boxGeometry args={[22, 0.1, 8.6]} />
        <meshStandardMaterial color="#494E53" roughness={0.85} />
      </mesh>

      {/* Back & Side Brick Walls */}
      <mesh position={[0, 2.8, -4.3]} castShadow receiveShadow>
        <boxGeometry args={[22.4, 5.6, 0.4]} />
        <meshStandardMaterial map={brickTex} roughness={0.9} />
      </mesh>
      <mesh position={[-11.0, 2.8, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.4, 5.6, 8.8]} />
        <meshStandardMaterial map={brickTex} roughness={0.9} />
      </mesh>
      <mesh position={[11.0, 2.8, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.4, 5.6, 8.8]} />
        <meshStandardMaterial map={brickTex} roughness={0.9} />
      </mesh>

      {/* Front Facade with tall mullioned glass windows */}
      <mesh position={[-6.5, 2.8, 4.3]} castShadow>
        <boxGeometry args={[8.6, 5.4, 0.25]} />
        <meshStandardMaterial
          color="#28362D"
          transparent
          opacity={0.45}
          roughness={0.2}
          emissive={winEmissive}
          emissiveIntensity={winIntensity * 0.6}
        />
      </mesh>
      <mesh position={[6.5, 2.8, 4.3]} castShadow>
        <boxGeometry args={[8.6, 5.4, 0.25]} />
        <meshStandardMaterial
          color="#28362D"
          transparent
          opacity={0.45}
          roughness={0.2}
          emissive={winEmissive}
          emissiveIntensity={winIntensity * 0.6}
        />
      </mesh>
      {/* Entrance Sign */}
      <mesh position={[0, 4.6, 4.45]}>
        <boxGeometry args={[4.8, 0.9, 0.2]} />
        <meshStandardMaterial color="#1f2937" roughness={0.7} />
      </mesh>
      <Html position={[0, 4.65, 4.6]} center distanceFactor={24}>
        <div className="px-2 py-0.5 text-[11px] font-black tracking-widest text-amber-200 pointer-events-none">
          DAYLIGHT
        </div>
      </Html>

      {/* Interior Desks & Glowing Monitors */}
      {[-6.5, -2.2, 2.2, 6.5].map((dx) => (
        <group key={`desk-${dx}`} position={[dx, 0.1, -1.2]}>
          <mesh position={[0, 0.45, 0]} castShadow>
            <boxGeometry args={[2.4, 0.12, 1.1]} />
            <meshStandardMaterial color="#d6b48c" roughness={0.85} />
          </mesh>
          <mesh position={[0, 0.85, -0.25]}>
            <boxGeometry args={[0.9, 0.55, 0.08]} />
            <meshStandardMaterial
              color="#1F242B"
              emissive="#38bdf8"
              emissiveIntensity={isNight && hasLateWorkers ? 1.4 : 0.7}
            />
          </mesh>
        </group>
      ))}

      {/* Office Pantry Counter */}
      <group position={[0, 0.1, 2.2]}>
        <mesh position={[0, 0.5, 0]} castShadow>
          <boxGeometry args={[3.6, 1.0, 1.0]} />
          <meshStandardMaterial color="#8B5A2B" roughness={0.88} />
        </mesh>
      </group>

      {/* Cutaway Roof */}
      {!roofCutaway && (
        <mesh position={[0, 5.8, 0]} castShadow receiveShadow>
          <boxGeometry args={[23.2, 0.45, 9.4]} />
          <meshStandardMaterial color="#28362D" roughness={0.9} />
        </mesh>
      )}
    </group>
  );
}

function CornerCoffeeStall({ isNight }: { isNight: boolean }) {
  return (
    <group position={[-16, 0, 9.2]}>
      {/* Wooden kiosk base */}
      <mesh position={[0, 0.65, 0]} castShadow receiveShadow>
        <boxGeometry args={[3.6, 1.3, 2.2]} />
        <meshStandardMaterial color="#8B5A2B" roughness={0.9} />
      </mesh>
      {/* Posts */}
      {[
        [-1.6, 1.8, 0.9],
        [1.6, 1.8, 0.9],
        [-1.6, 1.8, -0.9],
        [1.6, 1.8, -0.9],
      ].map(([px, py, pz], idx) => (
        <mesh key={idx} position={[px, py, pz]} castShadow>
          <cylinderGeometry args={[0.07, 0.07, 2.2, 6]} />
          <meshStandardMaterial color="#5B493A" roughness={0.9} />
        </mesh>
      ))}
      {/* Striped Awning */}
      <mesh position={[0, 2.8, 0]} rotation={[0.15, 0, 0]} castShadow>
        <boxGeometry args={[4.2, 0.2, 2.8]} />
        <meshStandardMaterial color="#C45B3B" roughness={0.85} />
      </mesh>
      <mesh position={[0, 2.82, 0]} rotation={[0.15, 0, 0]}>
        <boxGeometry args={[2.0, 0.22, 2.82]} />
        <meshStandardMaterial color="#F2E8D5" roughness={0.85} />
      </mesh>
      {/* Espresso Machine */}
      <mesh position={[0.6, 1.55, 0]} castShadow>
        <boxGeometry args={[0.7, 0.5, 0.6]} />
        <meshStandardMaterial color="#94a3b8" roughness={0.4} metalness={0.3} />
      </mesh>
      {isNight && (
        <pointLight position={[0, 2.5, 0.5]} color="#FFD480" intensity={3.5} distance={10} />
      )}
    </group>
  );
}

export function Buildings({
  isNight,
  hasLateWorkers,
  roofCutaway,
  employees,
}: BuildingsProps) {
  const countIn = (locs: string[]) =>
    employees.filter((e) => locs.includes(e.location)).length;

  return (
    <group>
      {/* West: Greenview Apartments */}
      <ApartmentBlock position={[-39, 0, -13]} sidingColor="#A83B32" isNight={isNight} lit />
      <ApartmentBlock position={[-28, 0, -13]} sidingColor="#E6E1D6" isNight={isNight} lit />
      <ApartmentBlock position={[-34, 0, 14]} sidingColor="#5D7A5A" isNight={isNight} lit={false} />
      <ZoneBadge
        position={[-33.5, 8.8, -13]}
        title="Greenview Apts"
        count={countIn(['greenview_apt'])}
        accent="#10b981"
      />

      {/* Center: Daylight HQ */}
      <DaylightHQ
        isNight={isNight}
        hasLateWorkers={hasLateWorkers}
        roofCutaway={roofCutaway}
      />
      <ZoneBadge
        position={[0, 7.6, -11.5]}
        title="Daylight HQ"
        count={countIn([
          'hq_corner_office',
          'hq_open_floor',
          'hq_meeting_room',
          'hq_pantry',
        ])}
        accent="#38bdf8"
      />

      {/* Corner Coffee Stall */}
      <CornerCoffeeStall isNight={isNight} />
      <ZoneBadge
        position={[-16, 4.2, 9.2]}
        title="Coffee Stall"
        count={countIn(['coffee_stall'])}
        accent="#f59e0b"
      />

      {/* East: Crestwood Villas */}
      <CrestwoodVilla position={[28, 0, -13]} isNight={isNight} lit />
      <CrestwoodVilla position={[41, 0, -13]} isNight={isNight} lit />
      <CrestwoodVilla position={[35, 0, 14]} isNight={isNight} lit={false} />
      <ZoneBadge
        position={[34.5, 9.2, -13]}
        title="Crestwood Villas"
        count={countIn(['crestwood_villa'])}
        accent="#6366f1"
      />
    </group>
  );
}
