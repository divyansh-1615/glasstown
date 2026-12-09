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
    <Html position={position} center distanceFactor={30}>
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

/**
 * Multi-story flat-roofed apartment complex for Greenview workers.
 */
function GreenviewFlatApartments({
  position,
  facadeColor,
  floors = 3,
  isNight,
  lit,
}: {
  position: [number, number, number];
  facadeColor: string;
  floors?: number;
  isNight: boolean;
  lit: boolean;
}) {
  const brickTex = useMemo(() => createBrickTexture(facadeColor), [facadeColor]);
  const height = floors * 2.5;
  const winEmissive = isNight && lit ? '#FFD480' : '#000000';
  const winIntensity = isNight && lit ? 1.45 : 0;

  return (
    <group position={position}>
      {/* Main flat-roofed apartment block */}
      <mesh position={[0, height / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[9.2, height, 6.4]} />
        <meshStandardMaterial map={brickTex} roughness={0.9} />
      </mesh>

      {/* Flat roof slab & parapet trim */}
      <mesh position={[0, height + 0.18, 0]} castShadow receiveShadow>
        <boxGeometry args={[9.6, 0.36, 6.8]} />
        <meshStandardMaterial color="#64748b" roughness={0.9} />
      </mesh>
      {/* Rooftop AC units / water tank */}
      <mesh position={[-2.8, height + 0.7, -1.2]} castShadow>
        <boxGeometry args={[1.4, 0.7, 1.2]} />
        <meshStandardMaterial color="#94a3b8" roughness={0.75} />
      </mesh>
      <mesh position={[2.6, height + 0.85, -1.4]} castShadow>
        <cylinderGeometry args={[0.7, 0.7, 1.0, 10]} />
        <meshStandardMaterial color="#475569" roughness={0.7} />
      </mesh>

      {/* Concrete entrance lobby */}
      <mesh position={[0, 1.1, 3.4]} castShadow>
        <boxGeometry args={[2.6, 2.2, 0.6]} />
        <meshStandardMaterial color="#cbd5e1" roughness={0.85} />
      </mesh>
      <mesh position={[0, 1.05, 3.72]}>
        <boxGeometry args={[1.4, 2.0, 0.08]} />
        <meshStandardMaterial color="#334155" roughness={0.4} />
      </mesh>

      {/* Stacked apartment windows & compact balconies per floor */}
      {Array.from({ length: floors }).map((_, floorIdx) => {
        const y = 1.4 + floorIdx * 2.5;
        return (
          <group key={floorIdx}>
            {[-3.0, 3.0].map((wx, wIdx) => (
              <group key={wIdx} position={[wx, y, 3.23]}>
                <mesh>
                  <boxGeometry args={[1.6, 1.2, 0.08]} />
                  <meshStandardMaterial
                    color="#93c5fd"
                    roughness={0.2}
                    emissive={winEmissive}
                    emissiveIntensity={winIntensity}
                  />
                </mesh>
                {floorIdx > 0 && (
                  <mesh position={[0, -0.7, 0.45]} castShadow>
                    <boxGeometry args={[2.1, 0.14, 0.85]} />
                    <meshStandardMaterial color="#cbd5e1" roughness={0.88} />
                  </mesh>
                )}
              </group>
            ))}
            {floorIdx > 0 && (
              <mesh position={[0, y, 3.23]}>
                <boxGeometry args={[1.6, 1.2, 0.08]} />
                <meshStandardMaterial
                  color="#93c5fd"
                  roughness={0.2}
                  emissive={winEmissive}
                  emissiveIntensity={winIntensity * 0.7}
                />
              </mesh>
            )}
          </group>
        );
      })}
    </group>
  );
}

/**
 * Individual detached luxury villa for Crestwood Society.
 */
function CrestwoodIndividualVilla({
  position,
  roofColor = '#3B2E26',
  isNight,
  lit,
}: {
  position: [number, number, number];
  roofColor?: string;
  isNight: boolean;
  lit: boolean;
}) {
  const sidingTex = useMemo(() => createSidingTexture('#ECEAE2'), []);
  const roofTex = useMemo(() => createShingleTexture(roofColor), [roofColor]);
  const winEmissive = isNight && lit ? '#FFD480' : '#000000';
  const winIntensity = isNight && lit ? 1.5 : 0;

  return (
    <group position={position}>
      {/* Private lawn & stone driveway */}
      <mesh position={[0, 0.03, 0]} receiveShadow>
        <boxGeometry args={[11.2, 0.06, 10.6]} />
        <meshStandardMaterial color="#4f6d31" roughness={0.95} />
      </mesh>
      <mesh position={[3.4, 0.05, 4.4]} receiveShadow>
        <boxGeometry args={[2.6, 0.06, 4.0]} />
        <meshStandardMaterial color="#cbd5e1" roughness={0.88} />
      </mesh>

      {/* Main 2-story villa */}
      <mesh position={[-0.6, 2.7, -0.4]} castShadow receiveShadow>
        <boxGeometry args={[7.4, 5.4, 6.4]} />
        <meshStandardMaterial map={sidingTex} roughness={0.86} />
      </mesh>
      {/* Attached garage wing */}
      <mesh position={[3.8, 1.6, 0.4]} castShadow receiveShadow>
        <boxGeometry args={[2.8, 3.2, 4.4]} />
        <meshStandardMaterial map={sidingTex} roughness={0.86} />
      </mesh>
      <mesh position={[3.8, 1.35, 2.63]}>
        <boxGeometry args={[2.1, 2.3, 0.08]} />
        <meshStandardMaterial color="#d6d3d1" roughness={0.75} />
      </mesh>

      {/* Pitched villa roof */}
      <mesh position={[-0.6, 6.7, -0.4]} rotation={[0, Math.PI / 4, 0]} castShadow>
        <coneGeometry args={[5.7, 2.6, 4]} />
        <meshStandardMaterial map={roofTex} roughness={0.9} />
      </mesh>
      <mesh position={[3.8, 3.9, 0.4]} rotation={[0, Math.PI / 4, 0]} castShadow>
        <coneGeometry args={[2.7, 1.4, 4]} />
        <meshStandardMaterial map={roofTex} roughness={0.9} />
      </mesh>

      {/* 2nd-floor terrace balcony */}
      <mesh position={[-0.6, 2.9, 3.3]} castShadow>
        <boxGeometry args={[4.4, 0.22, 1.3]} />
        <meshStandardMaterial color="#f8fafc" roughness={0.85} />
      </mesh>
      <mesh position={[-0.6, 3.45, 3.9]} castShadow>
        <boxGeometry args={[4.4, 0.85, 0.1]} />
        <meshStandardMaterial color="#e2e8f0" roughness={0.85} />
      </mesh>

      {/* Private trimmed hedges */}
      <mesh position={[-4.8, 0.5, 0]} castShadow>
        <boxGeometry args={[0.7, 1.0, 9.6]} />
        <meshStandardMaterial color="#2f5229" roughness={0.95} />
      </mesh>
      <mesh position={[5.4, 0.5, 0]} castShadow>
        <boxGeometry args={[0.7, 1.0, 9.6]} />
        <meshStandardMaterial color="#2f5229" roughness={0.95} />
      </mesh>

      {/* Villa windows */}
      {[
        [-2.5, 1.6, 2.83],
        [1.3, 1.6, 2.83],
        [-2.5, 4.1, 2.83],
        [-0.6, 4.1, 2.83],
        [1.3, 4.1, 2.83],
      ].map(([wx, wy, wz], idx) => (
        <mesh key={idx} position={[wx, wy, wz]}>
          <boxGeometry args={[1.35, 1.3, 0.08]} />
          <meshStandardMaterial
            color="#bae6fd"
            roughness={0.18}
            emissive={winEmissive}
            emissiveIntensity={winIntensity}
          />
        </mesh>
      ))}
    </group>
  );
}

/**
 * Big modern multi-story Glass Corporate Building for Daylight HQ.
 */
function DaylightGlassCorporateHQ({
  isNight,
  hasLateWorkers,
  roofCutaway,
}: {
  isNight: boolean;
  hasLateWorkers: boolean;
  roofCutaway: boolean;
}) {
  const towerHeight = 13.5;
  const winEmissive = isNight && hasLateWorkers ? '#FFD480' : isNight ? '#1e3a5f' : '#000000';
  const winIntensity = isNight && hasLateWorkers ? 1.15 : isNight ? 0.35 : 0;

  return (
    <group position={[0, 0, -11.5]}>
      {/* Granite Corporate Plaza Base */}
      <mesh position={[0, 0.08, 0]} receiveShadow>
        <boxGeometry args={[25, 0.16, 10.6]} />
        <meshStandardMaterial color="#334155" roughness={0.8} />
      </mesh>

      {/* Ground Floor Interior (always visible through glass or cutaway) */}
      <mesh position={[0, 0.18, 0]} receiveShadow>
        <boxGeometry args={[22.4, 0.08, 8.8]} />
        <meshStandardMaterial color="#494E53" roughness={0.85} />
      </mesh>

      {/* Interior Desks & Glowing Monitors */}
      {[-7.2, -2.4, 2.4, 7.2].map((dx) => (
        <group key={`desk-${dx}`} position={[dx, 0.22, -1.2]}>
          <mesh position={[0, 0.45, 0]} castShadow>
            <boxGeometry args={[2.5, 0.12, 1.1]} />
            <meshStandardMaterial color="#e2e8f0" roughness={0.7} />
          </mesh>
          <mesh position={[0, 0.85, -0.25]}>
            <boxGeometry args={[0.95, 0.58, 0.08]} />
            <meshStandardMaterial
              color="#0f172a"
              emissive="#38bdf8"
              emissiveIntensity={isNight && hasLateWorkers ? 1.5 : 0.8}
            />
          </mesh>
        </group>
      ))}

      {/* Office Pantry Counter */}
      <mesh position={[0, 0.72, 2.3]} castShadow>
        <boxGeometry args={[3.8, 1.0, 1.0]} />
        <meshStandardMaterial color="#8B5A2B" roughness={0.85} />
      </mesh>

      {/* Structural Steel Corner Columns */}
      {[
        [-11.2, -4.4],
        [11.2, -4.4],
        [-11.2, 4.4],
        [11.2, 4.4],
        [-3.8, 4.4],
        [3.8, 4.4],
      ].map(([cx, cz], idx) => (
        <mesh key={idx} position={[cx, towerHeight / 2, cz]} castShadow>
          <boxGeometry args={[0.55, towerHeight, 0.55]} />
          <meshStandardMaterial color="#1e293b" roughness={0.45} metalness={0.5} />
        </mesh>
      ))}

      {/* Curtain-Wall Glass Tower (translucent when roofCutaway is active) */}
      <mesh position={[0, towerHeight / 2 + 0.1, 0]} castShadow>
        <boxGeometry args={[22.4, towerHeight, 8.8]} />
        <meshStandardMaterial
          color="#38bdf8"
          transparent
          opacity={roofCutaway ? 0.28 : 0.58}
          roughness={0.12}
          metalness={0.35}
          emissive={winEmissive}
          emissiveIntensity={winIntensity}
        />
      </mesh>

      {/* Horizontal Steel Floor Slabs / Mullions (Floors 1, 2, 3, Roof) */}
      {[4.5, 9.0, 13.5].map((fy, idx) => (
        <mesh key={idx} position={[0, fy, 0]} castShadow>
          <boxGeometry args={[23.0, 0.34, 9.2]} />
          <meshStandardMaterial
            color="#1e293b"
            roughness={0.5}
            metalness={0.4}
            transparent={roofCutaway}
            opacity={roofCutaway ? 0.25 : 1}
          />
        </mesh>
      ))}

      {/* Cantilevered Glass Entrance Canopy */}
      <mesh position={[0, 3.2, 5.5]} castShadow>
        <boxGeometry args={[6.4, 0.22, 2.4]} />
        <meshStandardMaterial color="#0ea5e9" transparent opacity={0.65} roughness={0.15} />
      </mesh>

      {/* Illuminated Corporate Sign */}
      <mesh position={[0, 14.3, 4.55]}>
        <boxGeometry args={[7.2, 1.1, 0.3]} />
        <meshStandardMaterial color="#0f172a" roughness={0.5} />
      </mesh>
      <Html position={[0, 14.35, 4.75]} center distanceFactor={28}>
        <div className="px-3 py-0.5 text-xs font-black tracking-[0.22em] text-sky-300 pointer-events-none">
          DAYLIGHT HQ
        </div>
      </Html>
    </group>
  );
}

function CornerCoffeeStall({ isNight }: { isNight: boolean }) {
  return (
    <group position={[-16, 0, 9.2]}>
      <mesh position={[0, 0.65, 0]} castShadow receiveShadow>
        <boxGeometry args={[3.6, 1.3, 2.2]} />
        <meshStandardMaterial color="#8B5A2B" roughness={0.9} />
      </mesh>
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
      <mesh position={[0, 2.8, 0]} rotation={[0.15, 0, 0]} castShadow>
        <boxGeometry args={[4.2, 0.2, 2.8]} />
        <meshStandardMaterial color="#C45B3B" roughness={0.85} />
      </mesh>
      <mesh position={[0, 2.82, 0]} rotation={[0.15, 0, 0]}>
        <boxGeometry args={[2.0, 0.22, 2.82]} />
        <meshStandardMaterial color="#F2E8D5" roughness={0.85} />
      </mesh>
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
      {/* West: Greenview Flat Apartments (workers' society) */}
      <GreenviewFlatApartments
        position={[-40, 0, -13]}
        facadeColor="#A84A3A"
        floors={3}
        isNight={isNight}
        lit
      />
      <GreenviewFlatApartments
        position={[-28, 0, -13]}
        facadeColor="#D6CFC2"
        floors={4}
        isNight={isNight}
        lit
      />
      <GreenviewFlatApartments
        position={[-34, 0, 14]}
        facadeColor="#5D7A5A"
        floors={3}
        isNight={isNight}
        lit={false}
      />
      <ZoneBadge
        position={[-34, 11.8, -13]}
        title="Greenview Flats"
        count={countIn(['greenview_apt'])}
        accent="#10b981"
      />

      {/* Center: Big Glass Corporate Daylight HQ */}
      <DaylightGlassCorporateHQ
        isNight={isNight}
        hasLateWorkers={hasLateWorkers}
        roofCutaway={roofCutaway}
      />
      <ZoneBadge
        position={[0, 16.5, -11.5]}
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

      {/* East: Crestwood Society Individual Villas */}
      <CrestwoodIndividualVilla
        position={[24, 0, -13.5]}
        roofColor="#3B2E26"
        isNight={isNight}
        lit
      />
      <CrestwoodIndividualVilla
        position={[39, 0, -13.5]}
        roofColor="#475569"
        isNight={isNight}
        lit
      />
      <CrestwoodIndividualVilla
        position={[32, 0, 14]}
        roofColor="#5c3a21"
        isNight={isNight}
        lit={false}
      />
      <ZoneBadge
        position={[31.5, 9.8, -13.5]}
        title="Crestwood Villas"
        count={countIn(['crestwood_villa'])}
        accent="#6366f1"
      />
    </group>
  );
}
