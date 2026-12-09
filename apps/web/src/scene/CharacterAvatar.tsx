import { Html } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import type { Employee } from '@glasstown/sim';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { getEmployeeTargetPosition } from './coordinates';
import { getPlaidTexture } from './textures';

interface CharacterAvatarProps {
  employee: Employee;
  index: number;
  selected: boolean;
  onSelect: () => void;
}

const HEADGEAR_VARIANTS = [
  'cap_red',
  'hardhat_yellow',
  'headband_white',
  'hair_dark',
  'glasses',
  'cap_blue',
  'hair_bun',
  'hardhat_yellow',
  'hair_dark',
  'cap_red',
] as const;

export function CharacterAvatar({
  employee,
  index,
  selected,
  onSelect,
}: CharacterAvatarProps) {
  const groupRef = useRef<THREE.Group>(null);
  const bodyRef = useRef<THREE.Group>(null);
  const leftArmRef = useRef<THREE.Group>(null);
  const rightArmRef = useRef<THREE.Group>(null);
  const leftLegRef = useRef<THREE.Group>(null);
  const rightLegRef = useRef<THREE.Group>(null);

  const plaidTex = useMemo(() => getPlaidTexture('#e2e8f0', '#64748b'), []);
  const target = useMemo(
    () => new THREE.Vector3(...getEmployeeTargetPosition(employee.location, index)),
    [employee.location, index],
  );

  const headgear = HEADGEAR_VARIANTS[index % HEADGEAR_VARIANTS.length];
  const isRagdoll = employee.burnoutDays > 0 || (employee.action === 'resting' && employee.stats.energy < 22);

  useFrame((state, delta) => {
    if (!groupRef.current) return;
    const pos = groupRef.current.position;
    const dx = target.x - pos.x;
    const dz = target.z - pos.z;
    const dist = Math.hypot(dx, dz);

    pos.lerp(target, Math.min(1, delta * 3.5));

    // Face direction of movement when walking
    if (dist > 0.12) {
      const targetYaw = Math.atan2(dx, dz);
      groupRef.current.rotation.y = THREE.MathUtils.lerp(
        groupRef.current.rotation.y,
        targetYaw,
        Math.min(1, delta * 8),
      );
    }

    const t = state.clock.elapsedTime;
    if (bodyRef.current) {
      if (isRagdoll) {
        // Playful slumped/ragdoll pose (Image 3)
        bodyRef.current.rotation.x = THREE.MathUtils.lerp(bodyRef.current.rotation.x, Math.PI / 2.2, delta * 5);
        bodyRef.current.position.y = THREE.MathUtils.lerp(bodyRef.current.position.y, 0.25, delta * 5);
      } else {
        bodyRef.current.rotation.x = THREE.MathUtils.lerp(
          bodyRef.current.rotation.x,
          employee.action === 'working' ? 0.14 : 0,
          delta * 6,
        );
        const bob = dist > 0.08 ? Math.abs(Math.sin(t * 10)) * 0.1 : Math.sin(t * 2.5 + index) * 0.02;
        bodyRef.current.position.y = bob;
      }
    }

    // Arm & leg swing
    const swing = dist > 0.08 ? Math.sin(t * 10) * 0.65 : employee.action === 'working' ? Math.sin(t * 8) * 0.18 : 0;
    if (leftArmRef.current) leftArmRef.current.rotation.x = swing;
    if (rightArmRef.current) rightArmRef.current.rotation.x = -swing;
    if (leftLegRef.current) leftLegRef.current.rotation.x = -swing * 0.85;
    if (rightLegRef.current) rightLegRef.current.rotation.x = swing * 0.85;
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
      {/* Selection ring */}
      {selected && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.04, 0]}>
          <ringGeometry args={[0.42, 0.56, 24]} />
          <meshBasicMaterial color="#facc15" />
        </mesh>
      )}

      <group ref={bodyRef}>
        {/* Chunky Legs & Boots */}
        <group ref={leftLegRef} position={[-0.12, 0.3, 0]}>
          <mesh position={[0, -0.1, 0]} castShadow>
            <boxGeometry args={[0.16, 0.28, 0.16]} />
            <meshStandardMaterial color={employee.color} roughness={0.75} />
          </mesh>
          <mesh position={[0, -0.25, 0.03]} castShadow>
            <boxGeometry args={[0.17, 0.1, 0.22]} />
            <meshStandardMaterial color="#1e293b" roughness={0.85} />
          </mesh>
        </group>
        <group ref={rightLegRef} position={[0.12, 0.3, 0]}>
          <mesh position={[0, -0.1, 0]} castShadow>
            <boxGeometry args={[0.16, 0.28, 0.16]} />
            <meshStandardMaterial color={employee.color} roughness={0.75} />
          </mesh>
          <mesh position={[0, -0.25, 0.03]} castShadow>
            <boxGeometry args={[0.17, 0.1, 0.22]} />
            <meshStandardMaterial color="#1e293b" roughness={0.85} />
          </mesh>
        </group>

        {/* Plaid Shirt Upper Torso */}
        <mesh position={[0, 0.66, 0]} castShadow>
          <boxGeometry args={[0.42, 0.34, 0.28]} />
          <meshStandardMaterial map={plaidTex} roughness={0.85} />
        </mesh>

        {/* Overalls Lower Torso & Bib (Images 1 & 3) */}
        <mesh position={[0, 0.48, 0]} castShadow>
          <boxGeometry args={[0.44, 0.3, 0.3]} />
          <meshStandardMaterial color={employee.color} roughness={0.72} />
        </mesh>
        {/* Subtle dark toon outline around torso */}
        <mesh position={[0, 0.55, 0]}>
          <boxGeometry args={[0.47, 0.5, 0.33]} />
          <meshBasicMaterial color="#0f172a" side={THREE.BackSide} />
        </mesh>
        {/* Overalls chest bib & straps */}
        <mesh position={[0, 0.68, 0.15]} castShadow>
          <boxGeometry args={[0.26, 0.2, 0.03]} />
          <meshStandardMaterial color={employee.color} roughness={0.72} />
        </mesh>
        <mesh position={[-0.11, 0.72, 0]}>
          <boxGeometry args={[0.06, 0.24, 0.31]} />
          <meshStandardMaterial color={employee.color} roughness={0.72} />
        </mesh>
        <mesh position={[0.11, 0.72, 0]}>
          <boxGeometry args={[0.06, 0.24, 0.31]} />
          <meshStandardMaterial color={employee.color} roughness={0.72} />
        </mesh>

        {/* Chunky Arms + Yellow Work Gloves (Images 1 & 3) */}
        <group ref={leftArmRef} position={[-0.27, 0.74, 0]}>
          <mesh position={[0, -0.14, 0]} castShadow>
            <boxGeometry args={[0.13, 0.26, 0.13]} />
            <meshStandardMaterial map={plaidTex} roughness={0.85} />
          </mesh>
          <mesh position={[0, -0.29, 0]} castShadow>
            <sphereGeometry args={[0.085, 8, 8]} />
            <meshStandardMaterial color="#eab308" roughness={0.7} />
          </mesh>
        </group>
        <group ref={rightArmRef} position={[0.27, 0.74, 0]}>
          <mesh position={[0, -0.14, 0]} castShadow>
            <boxGeometry args={[0.13, 0.26, 0.13]} />
            <meshStandardMaterial map={plaidTex} roughness={0.85} />
          </mesh>
          <mesh position={[0, -0.29, 0]} castShadow>
            <sphereGeometry args={[0.085, 8, 8]} />
            <meshStandardMaterial color="#eab308" roughness={0.7} />
          </mesh>
        </group>

        {/* Chunky Head + Dark Outline */}
        <group position={[0, 1.04, 0]}>
          <mesh castShadow>
            <sphereGeometry args={[0.22, 12, 12]} />
            <meshStandardMaterial color="#f5cba7" roughness={0.75} />
          </mesh>
          <mesh>
            <sphereGeometry args={[0.236, 12, 12]} />
            <meshBasicMaterial color="#0f172a" side={THREE.BackSide} />
          </mesh>

          {/* Eyes */}
          <mesh position={[-0.07, 0.02, 0.2]}>
            <sphereGeometry args={[0.026, 6, 6]} />
            <meshBasicMaterial color="#0f172a" />
          </mesh>
          <mesh position={[0.07, 0.02, 0.2]}>
            <sphereGeometry args={[0.026, 6, 6]} />
            <meshBasicMaterial color="#0f172a" />
          </mesh>

          {/* Headgear Variants */}
          {(headgear === 'cap_red' || headgear === 'cap_blue') && (
            <group position={[0, 0.1, 0]}>
              <mesh castShadow>
                <sphereGeometry args={[0.225, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
                <meshStandardMaterial color={headgear === 'cap_red' ? '#dc2626' : '#2563eb'} />
              </mesh>
              <mesh position={[0, 0.01, 0.18]} castShadow>
                <boxGeometry args={[0.26, 0.04, 0.16]} />
                <meshStandardMaterial color={headgear === 'cap_red' ? '#dc2626' : '#2563eb'} />
              </mesh>
            </group>
          )}

          {headgear === 'hardhat_yellow' && (
            <group position={[0, 0.1, 0]}>
              <mesh castShadow>
                <sphereGeometry args={[0.23, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
                <meshStandardMaterial color="#facc15" roughness={0.5} />
              </mesh>
              <mesh position={[0, 0, 0]} castShadow>
                <cylinderGeometry args={[0.25, 0.25, 0.03, 12]} />
                <meshStandardMaterial color="#facc15" roughness={0.5} />
              </mesh>
            </group>
          )}

          {headgear === 'headband_white' && (
            <mesh position={[0, 0.08, 0]} castShadow>
              <cylinderGeometry args={[0.225, 0.225, 0.07, 12]} />
              <meshStandardMaterial color="#f8fafc" />
            </mesh>
          )}

          {(headgear === 'hair_dark' || headgear === 'hair_bun') && (
            <mesh position={[0, 0.09, -0.02]} castShadow>
              <sphereGeometry args={[0.225, 10, 8, 0, Math.PI * 2, 0, Math.PI / 1.8]} />
              <meshStandardMaterial color="#1e293b" roughness={0.9} />
            </mesh>
          )}

          {headgear === 'glasses' && (
            <group position={[0, 0.02, 0.21]}>
              <mesh position={[-0.07, 0, 0]}>
                <boxGeometry args={[0.09, 0.06, 0.02]} />
                <meshStandardMaterial color="#0f172a" />
              </mesh>
              <mesh position={[0.07, 0, 0]}>
                <boxGeometry args={[0.09, 0.06, 0.02]} />
                <meshStandardMaterial color="#0f172a" />
              </mesh>
            </group>
          )}
        </group>
      </group>

      {/* Floating Nameplate & Speech Bubble */}
      <Html position={[0, 1.55, 0]} center distanceFactor={16}>
        <div className="flex flex-col items-center gap-1 pointer-events-auto">
          {employee.speech && (
            <div className="max-w-[180px] px-2.5 py-1 rounded-lg bg-white text-slate-900 text-[10px] font-medium shadow-md border border-slate-200 leading-tight text-center">
              “{employee.speech}”
            </div>
          )}
          <button
            type="button"
            onClick={onSelect}
            className={`px-2 py-0.5 rounded-full text-[11px] font-bold whitespace-nowrap shadow cursor-pointer transition ${
              selected
                ? 'bg-amber-400 text-slate-950 ring-2 ring-white'
                : 'bg-slate-950/80 text-white hover:bg-slate-800 border border-white/20'
            }`}
          >
            {employee.name}
          </button>
        </div>
      </Html>
    </group>
  );
}
