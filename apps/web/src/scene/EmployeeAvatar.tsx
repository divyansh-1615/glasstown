import { Html } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import type { Employee } from '@glasstown/sim';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { getEmployeeTargetPosition } from './coordinates';

interface EmployeeAvatarProps {
  employee: Employee;
  index: number;
  selected: boolean;
  onSelect: () => void;
}

const OUTFIT_COLORS: Record<string, { torso: string; hair: string; pants: string }> = {
  alex: { torso: '#24344D', hair: '#2c221e', pants: '#1f2937' },
  claire: { torso: '#3D424A', hair: '#4a3525', pants: '#1e293b' },
  julian: { torso: '#7C3A3A', hair: '#1c1917', pants: '#27272a' },
  sam: { torso: '#C89B3C', hair: '#3b2f2f', pants: '#334155' },
  nora: { torso: '#3E5238', hair: '#18181b', pants: '#1f2937' },
  maya: { torso: '#2E7D7B', hair: '#292524', pants: '#312e81' },
  tessa: { torso: '#456485', hair: '#573b26', pants: '#1e293b' },
  daniel: { torso: '#6B7280', hair: '#1c1917', pants: '#262626' },
  leo: { torso: '#C94A4A', hair: '#451a03', pants: '#1e3a8a' },
  ben: { torso: '#D6A828', hair: '#71717a', pants: '#3f6212' },
};

export function EmployeeAvatar({
  employee,
  index,
  selected,
  onSelect,
}: EmployeeAvatarProps) {
  const groupRef = useRef<THREE.Group>(null);
  const leftLegRef = useRef<THREE.Mesh>(null);
  const rightLegRef = useRef<THREE.Mesh>(null);
  const leftArmRef = useRef<THREE.Mesh>(null);
  const rightArmRef = useRef<THREE.Mesh>(null);

  const outfit = OUTFIT_COLORS[employee.id] ?? {
    torso: employee.color,
    hair: '#292524',
    pants: '#1f2937',
  };

  const target = useMemo(
    () => new THREE.Vector3(...getEmployeeTargetPosition(employee.location, index)),
    [employee.location, index],
  );

  useFrame((state, delta) => {
    if (!groupRef.current) return;
    const pos = groupRef.current.position;
    const dist = pos.distanceTo(target);
    const t = state.clock.elapsedTime;

    if (dist > 0.12) {
      // Smoothly walk & face target
      const dir = target.clone().sub(pos);
      const angle = Math.atan2(dir.x, dir.z);
      groupRef.current.rotation.y = angle;
      pos.lerp(target, Math.min(1, delta * 2.8));
      pos.y = Math.abs(Math.sin(t * 10)) * 0.1;

      const swing = Math.sin(t * 10) * 0.55;
      if (leftLegRef.current) leftLegRef.current.rotation.x = swing;
      if (rightLegRef.current) rightLegRef.current.rotation.x = -swing;
      if (leftArmRef.current) leftArmRef.current.rotation.x = -swing * 0.7;
      if (rightArmRef.current) rightArmRef.current.rotation.x = swing * 0.7;
    } else {
      pos.y = 0;
      // Typing / idle animation
      const isWorking = employee.action === 'working' || employee.action === 'working_late';
      const armBob = isWorking ? Math.sin(t * 14 + index) * 0.18 - 0.5 : Math.sin(t * 2 + index) * 0.05;
      if (leftLegRef.current) leftLegRef.current.rotation.x = 0;
      if (rightLegRef.current) rightLegRef.current.rotation.x = 0;
      if (leftArmRef.current) leftArmRef.current.rotation.x = armBob;
      if (rightArmRef.current) rightArmRef.current.rotation.x = -armBob * (isWorking ? -1 : 1);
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
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.04, 0]}>
          <ringGeometry args={[0.52, 0.68, 24]} />
          <meshBasicMaterial color="#facc15" />
        </mesh>
      )}

      {/* Legs */}
      <mesh ref={leftLegRef} position={[-0.14, 0.3, 0]} castShadow>
        <cylinderGeometry args={[0.09, 0.08, 0.55, 8]} />
        <meshStandardMaterial color={outfit.pants} roughness={0.9} />
      </mesh>
      <mesh ref={rightLegRef} position={[0.14, 0.3, 0]} castShadow>
        <cylinderGeometry args={[0.09, 0.08, 0.55, 8]} />
        <meshStandardMaterial color={outfit.pants} roughness={0.9} />
      </mesh>

      {/* Rounded Capsule Torso */}
      <mesh position={[0, 0.85, 0]} castShadow>
        <capsuleGeometry args={[0.25, 0.42, 6, 12]} />
        <meshStandardMaterial color={outfit.torso} roughness={0.85} />
      </mesh>

      {/* Arms */}
      <mesh ref={leftArmRef} position={[-0.33, 0.88, 0]} castShadow>
        <cylinderGeometry args={[0.075, 0.07, 0.48, 8]} />
        <meshStandardMaterial color={outfit.torso} roughness={0.85} />
      </mesh>
      <mesh ref={rightArmRef} position={[0.33, 0.88, 0]} castShadow>
        <cylinderGeometry args={[0.075, 0.07, 0.48, 8]} />
        <meshStandardMaterial color={outfit.torso} roughness={0.85} />
      </mesh>

      {/* Rounded Head + Hair + Eyes */}
      <mesh position={[0, 1.42, 0]} castShadow>
        <sphereGeometry args={[0.24, 14, 14]} />
        <meshStandardMaterial color="#f3c69f" roughness={0.85} />
      </mesh>
      <mesh position={[0, 1.54, -0.04]} castShadow>
        <sphereGeometry args={[0.23, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.6]} />
        <meshStandardMaterial color={outfit.hair} roughness={0.9} />
      </mesh>
      {/* Eyes */}
      <mesh position={[-0.08, 1.44, 0.21]}>
        <sphereGeometry args={[0.03, 6, 6]} />
        <meshBasicMaterial color="#1e293b" />
      </mesh>
      <mesh position={[0.08, 1.44, 0.21]}>
        <sphereGeometry args={[0.03, 6, 6]} />
        <meshBasicMaterial color="#1e293b" />
      </mesh>

      {/* Floating Nametag & Speech Bubble */}
      <Html position={[0, 1.95, 0]} center distanceFactor={14}>
        <div className="flex flex-col items-center gap-1 pointer-events-auto">
          {employee.speech && (
            <div className="max-w-[190px] px-2.5 py-1 rounded-lg bg-white text-stone-900 text-[10px] font-semibold shadow-md border border-stone-300 leading-tight text-center">
              “{employee.speech}”
            </div>
          )}
          <button
            type="button"
            onClick={onSelect}
            style={{ textShadow: '0 1px 3px rgba(0,0,0,0.9)' }}
            className={`px-2 py-0.5 rounded-full text-[11px] font-bold whitespace-nowrap cursor-pointer transition ${
              selected
                ? 'bg-amber-300 text-stone-950 ring-2 ring-white shadow'
                : 'bg-stone-900/75 text-white hover:bg-stone-800'
            }`}
          >
            {employee.name}
          </button>
        </div>
      </Html>
    </group>
  );
}
