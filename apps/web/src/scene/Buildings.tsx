import { Html } from '@react-three/drei';
import type { Employee } from '@glasstown/sim';
import { useMemo } from 'react';
import {
  createBrickPBR,
  createConcreteFloorTexture,
  createCrateTexture,
  createMonitorTexture,
  createShinglePBR,
  createSidingPBR,
  createWoodTexture,
} from '../utils/textures';

interface BuildingsProps {
  isNight: boolean;
  hasLateWorkers: boolean;
  roofCutaway: boolean;
  employees: Employee[];
}

function WaypointPin({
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
    <Html position={position} center distanceFactor={28}>
      <div className="flex flex-col items-center pointer-events-none select-none">
        <div
          className="w-8 h-8 rounded-full flex items-center justify-center text-sm shadow-lg border-2 border-white"
          style={{ backgroundColor: color }}
        >
          <span>{glyph}</span>
        </div>
        <div className="mt-0.5 px-1.5 py-0.5 rounded bg-slate-950/80 text-white text-[10px] font-bold tracking-tight whitespace-nowrap shadow">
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

/** Flat-roofed multi-story apartment block for Greenview workers */
function GreenviewFlatApartments({
  position,
  brickColor,
  trimColor,
  floors = 3,
  isNight,
}: {
  position: [number, number, number];
  brickColor: string;
  trimColor: string;
  floors?: number;
  isNight: boolean;
}) {
  const brickPbr = useMemo(() => createBrickPBR(brickColor), [brickColor]);
  const floorHeight = 2.6;
  const totalHeight = floors * floorHeight;
  const windowEmissive = isNight ? '#fbbf24' : '#000000';
  const windowIntensity = isNight ? 0.75 : 0;

  return (
    <group position={position}>
      {/* Main flat-roofed apartment mass */}
      <mesh position={[0, totalHeight / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[7.8, totalHeight, 5.4]} />
        <meshStandardMaterial
          map={brickPbr.map}
          bumpMap={brickPbr.bumpMap}
          bumpScale={0.04}
          roughnessMap={brickPbr.roughnessMap}
          roughness={0.86}
        />
      </mesh>

      {/* Flat roof parapet & coping */}
      <mesh position={[0, totalHeight + 0.16, 0]} castShadow>
        <boxGeometry args={[8.1, 0.32, 5.7]} />
        <meshStandardMaterial color={trimColor} roughness={0.78} />
      </mesh>
      {/* Rooftop HVAC & water tank */}
      <mesh position={[-2.2, totalHeight + 0.65, -0.8]} castShadow>
        <boxGeometry args={[1.4, 0.7, 1.1]} />
        <meshStandardMaterial color="#64748b" roughness={0.6} metalness={0.35} />
      </mesh>
      <mesh position={[2.1, totalHeight + 0.8, -1.1]} castShadow>
        <cylinderGeometry args={[0.55, 0.55, 1.0, 10]} />
        <meshStandardMaterial color="#94a3b8" roughness={0.5} metalness={0.4} />
      </mesh>

      {/* Entrance awning & lobby door */}
      <mesh position={[0, 1.1, 2.74]}>
        <boxGeometry args={[1.4, 2.2, 0.1]} />
        <meshStandardMaterial color="#1e293b" roughness={0.5} />
      </mesh>
      <mesh position={[0, 2.35, 3.25]} castShadow>
        <boxGeometry args={[2.3, 0.14, 1.1]} />
        <meshStandardMaterial color="#334155" roughness={0.65} />
      </mesh>

      {/* Floor-by-floor windows + steel balconies */}
      {Array.from({ length: floors }, (_, f) => {
        const y = 1.45 + f * floorHeight;
        return (
          <group key={f}>
            {[-2.4, 2.4].map((wx, wi) => (
              <group key={wi} position={[wx, y, 2.74]}>
                <mesh>
                  <boxGeometry args={[1.55, 1.25, 0.1]} />
                  <meshStandardMaterial color="#e2e8f0" roughness={0.7} />
                </mesh>
                <mesh position={[0, 0, 0.04]}>
                  <boxGeometry args={[1.3, 1.0, 0.08]} />
                  <meshStandardMaterial
                    color="#334155"
                    emissive={windowEmissive}
                    emissiveIntensity={windowIntensity}
                    roughness={0.25}
                  />
                </mesh>
                {f > 0 && (
                  <group position={[0, -0.68, 0.45]}>
                    <mesh castShadow>
                      <boxGeometry args={[1.8, 0.1, 0.85]} />
                      <meshStandardMaterial color="#475569" roughness={0.7} />
                    </mesh>
                    <mesh position={[0, 0.35, 0.38]}>
                      <boxGeometry args={[1.8, 0.65, 0.06]} />
                      <meshStandardMaterial color="#1e293b" roughness={0.5} metalness={0.4} />
                    </mesh>
                  </group>
                )}
              </group>
            ))}
            {f > 0 && (
              <mesh position={[0, y, 2.74]}>
                <boxGeometry args={[1.2, 1.1, 0.1]} />
                <meshStandardMaterial
                  color="#334155"
                  emissive={windowEmissive}
                  emissiveIntensity={windowIntensity}
                  roughness={0.25}
                />
              </mesh>
            )}
          </group>
        );
      })}
    </group>
  );
}

/** Individual detached villa for Crestwood Society */
function CrestwoodIndividualVilla({
  position,
  sidingColor,
  roofColor,
  isNight,
  scale = 1,
}: {
  position: [number, number, number];
  sidingColor: string;
  roofColor: string;
  isNight: boolean;
  scale?: number;
}) {
  const sidingPbr = useMemo(() => createSidingPBR(sidingColor), [sidingColor]);
  const shinglePbr = useMemo(() => createShinglePBR(roofColor), [roofColor]);
  const windowEmissive = isNight ? '#fbbf24' : '#000000';
  const windowIntensity = isNight ? 0.72 : 0;

  return (
    <group position={position} scale={scale}>
      {/* Main 2-story villa body */}
      <mesh position={[-0.6, 2.4, 0]} castShadow receiveShadow>
        <boxGeometry args={[6.6, 4.8, 5.6]} />
        <meshStandardMaterial
          map={sidingPbr.map}
          bumpMap={sidingPbr.bumpMap}
          bumpScale={0.03}
          roughnessMap={sidingPbr.roughnessMap}
          roughness={0.84}
        />
      </mesh>
      {/* Attached side garage wing */}
      <mesh position={[3.9, 1.5, 0.3]} castShadow receiveShadow>
        <boxGeometry args={[2.8, 3.0, 4.8]} />
        <meshStandardMaterial
          map={sidingPbr.map}
          bumpMap={sidingPbr.bumpMap}
          bumpScale={0.03}
          roughnessMap={sidingPbr.roughnessMap}
          roughness={0.84}
        />
      </mesh>
      {/* Garage door */}
      <mesh position={[3.9, 1.25, 2.72]}>
        <boxGeometry args={[2.1, 2.1, 0.08]} />
        <meshStandardMaterial color="#e2e8f0" roughness={0.65} />
      </mesh>
      {/* Garage hip roof */}
      <mesh position={[3.9, 3.55, 0.3]} rotation={[0, Math.PI / 4, 0]} castShadow>
        <coneGeometry args={[2.8, 1.3, 4]} />
        <meshStandardMaterial
          map={shinglePbr.map}
          bumpMap={shinglePbr.bumpMap}
          bumpScale={0.035}
          roughness={0.88}
        />
      </mesh>

      {/* Main pitched villa roof + eaves */}
      <mesh position={[-0.6, 4.86, 0]} castShadow>
        <boxGeometry args={[7.0, 0.16, 6.0]} />
        <meshStandardMaterial color="#f8fafc" roughness={0.75} />
      </mesh>
      <mesh position={[-0.6, 6.15, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
        <coneGeometry args={[5.3, 2.6, 4]} />
        <meshStandardMaterial
          map={shinglePbr.map}
          bumpMap={shinglePbr.bumpMap}
          bumpScale={0.035}
          roughness={0.88}
        />
      </mesh>

      {/* Chimney */}
      <mesh position={[-2.6, 6.5, -1.2]} castShadow>
        <boxGeometry args={[0.7, 1.6, 0.7]} />
        <meshStandardMaterial color="#7f1d1d" roughness={0.9} />
      </mesh>

      {/* Front porch & columns */}
      <mesh position={[-0.6, 0.25, 3.25]} receiveShadow>
        <boxGeometry args={[3.4, 0.5, 1.3]} />
        <meshStandardMaterial color="#cbd5e1" roughness={0.85} />
      </mesh>
      {[-1.9, 0.7].map((cx, idx) => (
        <mesh key={idx} position={[cx, 1.45, 3.7]} castShadow>
          <cylinderGeometry args={[0.1, 0.12, 2.2, 8]} />
          <meshStandardMaterial color="#f8fafc" roughness={0.7} />
        </mesh>
      ))}
      <mesh position={[-0.6, 2.6, 3.3]} castShadow>
        <boxGeometry args={[3.4, 0.16, 1.3]} />
        <meshStandardMaterial color="#f8fafc" roughness={0.75} />
      </mesh>
      <mesh position={[-0.6, 1.5, 2.84]}>
        <boxGeometry args={[1.2, 2.2, 0.1]} />
        <meshStandardMaterial color="#334155" roughness={0.65} />
      </mesh>

      {/* Multi-pane windows (2 floors) */}
      {[-2.5, 1.3].map((wx, i) =>
        [1.7, 3.65].map((wy, j) => (
          <group key={`${i}-${j}`} position={[wx, wy, 2.84]}>
            <mesh>
              <boxGeometry args={[1.25, 1.1, 0.1]} />
              <meshStandardMaterial color="#f8fafc" roughness={0.7} />
            </mesh>
            <mesh position={[0, 0, 0.04]}>
              <boxGeometry args={[1.0, 0.85, 0.08]} />
              <meshStandardMaterial
                color="#334155"
                emissive={windowEmissive}
                emissiveIntensity={windowIntensity}
                roughness={0.25}
              />
            </mesh>
          </group>
        )),
      )}
    </group>
  );
}

/** Detailed Computer Desk + Dual Glowing Monitors + Keyboard + Chair + Mug + Shelf */
function ComputerDesk({
  position,
  rotationY = 0,
}: {
  position: [number, number, number];
  rotationY?: number;
}) {
  const monitorTex = useMemo(() => createMonitorTexture(), []);
  const shelfWoodTex = useMemo(() => createWoodTexture('#334155', '#1e293b'), []);

  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <mesh position={[0, 1.05, 0]} castShadow receiveShadow>
        <boxGeometry args={[2.4, 0.12, 1.2]} />
        <meshStandardMaterial color="#475569" roughness={0.72} />
      </mesh>
      <mesh position={[-1.05, 0.52, -0.45]} castShadow>
        <boxGeometry args={[0.1, 1.05, 0.1]} />
        <meshStandardMaterial color="#1e293b" />
      </mesh>
      <mesh position={[-1.05, 0.52, 0.45]} castShadow>
        <boxGeometry args={[0.1, 1.05, 0.1]} />
        <meshStandardMaterial color="#1e293b" />
      </mesh>
      <mesh position={[0.75, 0.52, 0]} castShadow>
        <boxGeometry args={[0.72, 1.02, 1.05]} />
        <meshStandardMaterial color="#334155" roughness={0.75} />
      </mesh>

      {/* Dual Glowing Monitors */}
      {[-0.55, 0.35].map((mx, idx) => (
        <group key={idx} position={[mx, 0, -0.26]} rotation={[0, idx === 0 ? 0.14 : -0.14, 0]}>
          <mesh position={[0, 1.22, 0]} castShadow>
            <boxGeometry args={[0.16, 0.24, 0.12]} />
            <meshStandardMaterial color="#0f172a" />
          </mesh>
          <mesh position={[0, 1.56, 0]} castShadow>
            <boxGeometry args={[0.88, 0.58, 0.06]} />
            <meshStandardMaterial color="#0f172a" roughness={0.45} />
          </mesh>
          <mesh position={[0, 1.56, 0.036]}>
            <planeGeometry args={[0.8, 0.5]} />
            <meshStandardMaterial
              map={monitorTex}
              emissive="#38bdf8"
              emissiveMap={monitorTex}
              emissiveIntensity={0.45}
            />
          </mesh>
        </group>
      ))}

      {/* Keyboard, Mouse & Coffee Mug */}
      <mesh position={[-0.18, 1.12, 0.25]}>
        <boxGeometry args={[0.76, 0.04, 0.26]} />
        <meshStandardMaterial color="#0f172a" />
      </mesh>
      <mesh position={[0.45, 1.12, 0.25]}>
        <boxGeometry args={[0.14, 0.04, 0.2]} />
        <meshStandardMaterial color="#0f172a" />
      </mesh>
      <mesh position={[-0.85, 1.18, 0.22]} castShadow>
        <cylinderGeometry args={[0.07, 0.06, 0.14, 8]} />
        <meshStandardMaterial color="#f97316" roughness={0.4} />
      </mesh>

      {/* Ergonomic Office Chair */}
      <group position={[-0.12, 0, 0.95]}>
        <mesh position={[0, 0.25, 0]}>
          <cylinderGeometry args={[0.05, 0.25, 0.45, 6]} />
          <meshStandardMaterial color="#1e293b" />
        </mesh>
        <mesh position={[0, 0.52, 0]} castShadow>
          <boxGeometry args={[0.62, 0.1, 0.58]} />
          <meshStandardMaterial color="#0f172a" roughness={0.8} />
        </mesh>
        <mesh position={[0, 0.92, 0.26]} castShadow>
          <boxGeometry args={[0.58, 0.72, 0.1]} />
          <meshStandardMaterial color="#334155" roughness={0.8} />
        </mesh>
      </group>

      {/* Wall shelf with binders & potted plant */}
      <mesh position={[0, 2.45, -0.42]} castShadow>
        <boxGeometry args={[2.2, 0.08, 0.42]} />
        <meshStandardMaterial map={shelfWoodTex} roughness={0.75} />
      </mesh>
      {['#facc15', '#38bdf8', '#f97316', '#22c55e'].map((col, i) => (
        <mesh key={i} position={[0.32 + i * 0.16, 2.68, -0.42]} castShadow>
          <boxGeometry args={[0.12, 0.38, 0.32]} />
          <meshStandardMaterial color={col} roughness={0.7} />
        </mesh>
      ))}
      <mesh position={[-0.82, 2.6, -0.42]} castShadow>
        <cylinderGeometry args={[0.12, 0.09, 0.22, 8]} />
        <meshStandardMaterial color="#92400e" />
      </mesh>
      <mesh position={[-0.82, 2.78, -0.42]} castShadow>
        <dodecahedronGeometry args={[0.2, 0]} />
        <meshStandardMaterial color="#22c55e" flatShading />
      </mesh>
    </group>
  );
}

/** Wooden storage shelf with crates */
function StorageShelf({ position }: { position: [number, number, number] }) {
  const crateTex = useMemo(() => createCrateTexture(), []);
  const woodTex = useMemo(() => createWoodTexture('#854d1e', '#522c0c'), []);

  return (
    <group position={position}>
      {[
        [-0.85, -0.35],
        [0.85, -0.35],
        [-0.85, 0.35],
        [0.85, 0.35],
      ].map(([px, pz], i) => (
        <mesh key={i} position={[px, 1.5, pz]} castShadow>
          <boxGeometry args={[0.1, 3.0, 0.1]} />
          <meshStandardMaterial map={woodTex} roughness={0.85} />
        </mesh>
      ))}
      {[0.55, 1.6, 2.65].map((sy, i) => (
        <mesh key={i} position={[0, sy, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.8, 0.09, 0.8]} />
          <meshStandardMaterial map={woodTex} roughness={0.85} />
        </mesh>
      ))}
      <mesh position={[-0.38, 1.98, 0]} castShadow>
        <boxGeometry args={[0.64, 0.64, 0.6]} />
        <meshStandardMaterial map={crateTex} roughness={0.85} />
      </mesh>
      <mesh position={[0.38, 1.92, 0]} castShadow>
        <boxGeometry args={[0.52, 0.5, 0.52]} />
        <meshStandardMaterial map={crateTex} roughness={0.85} />
      </mesh>
    </group>
  );
}

/** Big Glass Corporate Building for Daylight HQ */
function DaylightGlassCorporateHQ({
  isNight,
  hasLateWorkers,
  roofCutaway,
}: {
  isNight: boolean;
  hasLateWorkers: boolean;
  roofCutaway: boolean;
}) {
  const floorTex = useMemo(() => createConcreteFloorTexture(), []);
  const glassEmissive = isNight && hasLateWorkers ? '#fde047' : isNight ? '#1e3a8a' : '#000000';
  const glassIntensity = isNight && hasLateWorkers ? 0.42 : isNight ? 0.25 : 0;

  return (
    <group position={[0, 0, -11.5]}>
      {/* Lobby / Ground Floor Concrete Slab */}
      <mesh position={[0, 0.1, 0]} receiveShadow>
        <boxGeometry args={[18.8, 0.2, 10.2]} />
        <meshStandardMaterial map={floorTex} roughness={0.62} />
      </mesh>

      {/* Ground-Floor Structural Steel Columns */}
      {[-8.8, -3.0, 3.0, 8.8].map((cx) =>
        [-4.6, 4.6].map((cz) => (
          <mesh key={`col-${cx}-${cz}`} position={[cx, 2.6, cz]} castShadow>
            <boxGeometry args={[0.42, 5.0, 0.42]} />
            <meshStandardMaterial color="#1e293b" metalness={0.6} roughness={0.35} />
          </mesh>
        )),
      )}

      {/* Ground-Floor Glass Curtain Walls */}
      <mesh position={[0, 2.6, -4.8]}>
        <boxGeometry args={[18.0, 4.8, 0.14]} />
        <meshPhysicalMaterial
          color="#38bdf8"
          transparent
          opacity={0.28}
          roughness={0.12}
          metalness={0.15}
          emissive={glassEmissive}
          emissiveIntensity={glassIntensity}
        />
      </mesh>
      <mesh position={[-9.0, 2.6, 0]}>
        <boxGeometry args={[0.14, 4.8, 9.4]} />
        <meshPhysicalMaterial color="#38bdf8" transparent opacity={0.25} roughness={0.12} />
      </mesh>
      <mesh position={[9.0, 2.6, 0]}>
        <boxGeometry args={[0.14, 4.8, 9.4]} />
        <meshPhysicalMaterial color="#38bdf8" transparent opacity={0.25} roughness={0.12} />
      </mesh>
      <mesh position={[-4.6, 2.6, 4.8]}>
        <boxGeometry args={[8.4, 4.8, 0.14]} />
        <meshPhysicalMaterial color="#38bdf8" transparent opacity={0.22} roughness={0.12} />
      </mesh>
      <mesh position={[4.6, 2.6, 4.8]}>
        <boxGeometry args={[8.4, 4.8, 0.14]} />
        <meshPhysicalMaterial color="#38bdf8" transparent opacity={0.22} roughness={0.12} />
      </mesh>

      {/* Upper Glass Corporate Tower Floors (hidden when Roof Cutaway is active) */}
      {!roofCutaway && (
        <group>
          {[1, 2, 3].map((story) => {
            const yBase = 5.1 + (story - 1) * 3.8;
            return (
              <group key={story}>
                {/* Floor slab & aluminum spandrel band */}
                <mesh position={[0, yBase, 0]} castShadow>
                  <boxGeometry args={[18.6, 0.36, 10.0]} />
                  <meshStandardMaterial color="#334155" metalness={0.65} roughness={0.32} />
                </mesh>
                {/* Glowing interior floor core */}
                <mesh position={[0, yBase + 1.85, 0]}>
                  <boxGeometry args={[16.8, 3.1, 8.4]} />
                  <meshStandardMaterial
                    color="#0f172a"
                    emissive={isNight ? '#fcd34d' : '#1e293b'}
                    emissiveIntensity={isNight ? (hasLateWorkers ? 0.65 : 0.25) : 0.05}
                  />
                </mesh>
                {/* Curtain Glass Envelope */}
                <mesh position={[0, yBase + 1.9, 0]}>
                  <boxGeometry args={[18.2, 3.45, 9.6]} />
                  <meshPhysicalMaterial
                    color="#0ea5e9"
                    transparent
                    opacity={0.44}
                    roughness={0.08}
                    metalness={0.35}
                    emissive={glassEmissive}
                    emissiveIntensity={glassIntensity}
                  />
                </mesh>
                {/* Vertical Aluminum Mullions */}
                {[-7.2, -3.6, 0, 3.6, 7.2].map((mx) => (
                  <mesh key={mx} position={[mx, yBase + 1.9, 4.82]}>
                    <boxGeometry args={[0.14, 3.5, 0.12]} />
                    <meshStandardMaterial color="#94a3b8" metalness={0.7} roughness={0.3} />
                  </mesh>
                ))}
              </group>
            );
          })}
          {/* Corporate Crown, Rooftop Sign & Helipad/HVAC */}
          <mesh position={[0, 16.65, 0]} castShadow>
            <boxGeometry args={[18.8, 0.45, 10.2]} />
            <meshStandardMaterial color="#1e293b" metalness={0.6} roughness={0.35} />
          </mesh>
          <mesh position={[0, 17.55, 0]} castShadow>
            <boxGeometry args={[10.5, 1.35, 6.2]} />
            <meshStandardMaterial color="#334155" metalness={0.5} roughness={0.4} />
          </mesh>
          <mesh position={[0, 17.6, 4.6]}>
            <boxGeometry args={[6.8, 0.85, 0.2]} />
            <meshStandardMaterial color="#0284c7" emissive="#38bdf8" emissiveIntensity={1.15} />
          </mesh>
        </group>
      )}

      {/* === Rich Ground-Floor Office Interior === */}
      <ComputerDesk position={[6.0, 0.2, -3.1]} />
      <ComputerDesk position={[0.2, 0.2, -3.1]} />
      <ComputerDesk position={[0.2, 0.2, 0.8]} />
      <StorageShelf position={[-6.8, 0.2, -3.4]} />

      {/* Whiteboard with Sticky Notes */}
      <group position={[-3.8, 2.2, -4.55]}>
        <mesh castShadow>
          <boxGeometry args={[3.4, 1.6, 0.1]} />
          <meshStandardMaterial color="#f8fafc" roughness={0.3} />
        </mesh>
        {[
          [-1.1, 0.35, '#facc15'],
          [-0.6, 0.3, '#f97316'],
          [-0.1, 0.4, '#38bdf8'],
          [0.45, 0.25, '#4ade80'],
          [0.95, 0.32, '#f43f5e'],
        ].map(([nx, ny, col], i) => (
          <mesh key={i} position={[nx as number, ny as number, 0.07]}>
            <boxGeometry args={[0.26, 0.26, 0.02]} />
            <meshStandardMaterial color={col as string} />
          </mesh>
        ))}
      </group>

      {/* Conference Table & Chairs (West) */}
      <group position={[-5.4, 0.2, 1.4]}>
        <mesh position={[0, 1.0, 0]} castShadow receiveShadow>
          <boxGeometry args={[3.2, 0.14, 1.7]} />
          <meshStandardMaterial color="#cbd5e1" roughness={0.65} />
        </mesh>
        <mesh position={[-1.1, 0.5, 0]} castShadow>
          <boxGeometry args={[0.14, 1.0, 1.2]} />
          <meshStandardMaterial color="#1e293b" />
        </mesh>
        <mesh position={[1.1, 0.5, 0]} castShadow>
          <boxGeometry args={[0.14, 1.0, 1.2]} />
          <meshStandardMaterial color="#1e293b" />
        </mesh>
      </group>

      {/* Pantry Counter + Espresso Machine + Water Cooler + Potted Plant (East-Front) */}
      <group position={[6.2, 0.2, 2.6]}>
        <mesh position={[0, 0.8, 0]} castShadow>
          <boxGeometry args={[2.8, 1.6, 1.0]} />
          <meshStandardMaterial color="#e2e8f0" roughness={0.7} />
        </mesh>
        <mesh position={[-0.6, 1.9, 0]} castShadow>
          <boxGeometry args={[0.55, 0.65, 0.48]} />
          <meshStandardMaterial color="#1e293b" metalness={0.4} />
        </mesh>
        {/* Water Cooler */}
        <mesh position={[1.9, 0.8, 0]} castShadow>
          <boxGeometry args={[0.5, 1.4, 0.5]} />
          <meshStandardMaterial color="#f8fafc" roughness={0.5} />
        </mesh>
        <mesh position={[1.9, 1.8, 0]}>
          <cylinderGeometry args={[0.2, 0.2, 0.55, 10]} />
          <meshPhysicalMaterial color="#38bdf8" transparent opacity={0.65} roughness={0.1} />
        </mesh>
      </group>

      {/* Potted Lobby Plants */}
      {[-8.0, 8.0].map((px, i) => (
        <group key={i} position={[px, 0.2, 3.6]}>
          <mesh position={[0, 0.35, 0]} castShadow>
            <cylinderGeometry args={[0.32, 0.24, 0.7, 8]} />
            <meshStandardMaterial color="#9a3412" roughness={0.85} />
          </mesh>
          <mesh position={[0, 0.95, 0]} castShadow>
            <dodecahedronGeometry args={[0.48, 0]} />
            <meshStandardMaterial color="#16a34a" flatShading />
          </mesh>
        </group>
      ))}

      <WaypointPin
        position={[0, roofCutaway ? 6.8 : 19.2, 0]}
        label={isNight && hasLateWorkers ? 'Daylight HQ 💡' : 'Daylight HQ'}
        sublabel="Glass Tower"
        color="#0284c7"
        glyph="🏢"
      />
    </group>
  );
}

export function Buildings({
  isNight,
  hasLateWorkers,
  roofCutaway,
}: BuildingsProps) {
  const benchWoodTex = useMemo(() => createWoodTexture('#854d1e', '#4a280a'), []);

  return (
    <group>
      {/* ==================== WEST: GREENVIEW FLAT APARTMENTS ==================== */}
      <group position={[-34, 0, -13]}>
        <GreenviewFlatApartments
          position={[-4.8, 0, 0]}
          brickColor="#9a3412"
          trimColor="#cbd5e1"
          floors={3}
          isNight={isNight}
        />
        <GreenviewFlatApartments
          position={[4.8, 0, 0.4]}
          brickColor="#475569"
          trimColor="#e2e8f0"
          floors={3}
          isNight={isNight}
        />
        <WaypointPin
          position={[0, 9.4, 0]}
          label="Greenview"
          sublabel="Apartments"
          color="#22c55e"
          glyph="🏢"
        />
      </group>

      {/* ==================== CENTER: DAYLIGHT CORPORATE GLASS HQ ==================== */}
      <DaylightGlassCorporateHQ
        isNight={isNight}
        hasLateWorkers={hasLateWorkers}
        roofCutaway={roofCutaway}
      />

      {/* ==================== EAST: CRESTWOOD INDIVIDUAL VILLAS ==================== */}
      <group position={[35, 0, -13]}>
        <CrestwoodIndividualVilla
          position={[-5.6, 0, 0]}
          sidingColor="#f1f5f9"
          roofColor="#6b442a"
          isNight={isNight}
          scale={1.0}
        />
        <CrestwoodIndividualVilla
          position={[6.2, 0, 0.3]}
          sidingColor="#fef3c7"
          roofColor="#475569"
          isNight={isNight}
          scale={0.94}
        />
        <WaypointPin
          position={[0, 8.8, 0]}
          label="Crestwood"
          sublabel="Villas"
          color="#22c55e"
          glyph="🏡"
        />
      </group>

      {/* ==================== SOUTH-WEST: CORNER COFFEE STALL ==================== */}
      <group position={[-16, 0, 11.2]}>
        <mesh position={[0, 1.4, 0]} castShadow receiveShadow>
          <boxGeometry args={[4.2, 2.8, 3.0]} />
          <meshStandardMaterial map={benchWoodTex} roughness={0.85} />
        </mesh>
        <mesh position={[0, 3.0, 0.2]} rotation={[0.15, 0, 0]} castShadow>
          <boxGeometry args={[4.8, 0.3, 3.6]} />
          <meshStandardMaterial color="#dc2626" roughness={0.75} />
        </mesh>
        <WaypointPin
          position={[0, 4.6, 0]}
          label="Coffee Stall"
          color="#f59e0b"
          glyph="☕"
        />
      </group>
    </group>
  );
}
