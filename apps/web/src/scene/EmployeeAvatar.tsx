import { Html } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import type { Employee } from '@glasstown/sim';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { createOverallsTexture, createPlaidTexture } from '../utils/textures';
import {
  buildSidewalkPath,
  createInitialMotionState,
  pickNextMicroAction,
} from '../utils/npcController';
import { getEmployeeTargetPosition } from './coordinates';

interface EmployeeAvatarProps {
  employee: Employee;
  index: number;
  selected: boolean;
  activeDialogue?: string;
  isTyping?: boolean;
  onSelect: () => void;
}

const OUTFIT_COLORS: Record<string, { overalls: string; hair: string }> = {
  alex: { overalls: '#2563eb', hair: '#2c221e' },
  claire: { overalls: '#0284c7', hair: '#4a3525' },
  julian: { overalls: '#d97706', hair: '#1c1917' },
  sam: { overalls: '#16a34a', hair: '#3b2f2f' },
  nora: { overalls: '#0d9488', hair: '#18181b' },
  maya: { overalls: '#db2777', hair: '#292524' },
  tessa: { overalls: '#dc2626', hair: '#573b26' },
  daniel: { overalls: '#4f46e5', hair: '#1c1917' },
  leo: { overalls: '#ea580c', hair: '#451a03' },
  ben: { overalls: '#eab308', hair: '#71717a' },
};

const HEADGEAR = [
  'cap_red',
  'hardhat_yellow',
  'headband_white',
  'hair_dark',
  'glasses',
  'cap_blue',
  'hair_dark',
  'hardhat_yellow',
  'hair_dark',
  'cap_red',
] as const;

export function EmployeeAvatar({
  employee,
  index,
  selected,
  activeDialogue,
  isTyping = false,
  onSelect,
}: EmployeeAvatarProps) {
  const groupRef = useRef<THREE.Group>(null);
  const bodyRef = useRef<THREE.Group>(null);
  const leftLegRef = useRef<THREE.Group>(null);
  const rightLegRef = useRef<THREE.Group>(null);
  const leftArmRef = useRef<THREE.Group>(null);
  const rightArmRef = useRef<THREE.Group>(null);

  const outfit = OUTFIT_COLORS[employee.id] ?? {
    overalls: employee.color,
    hair: '#292524',
  };

  const plaidTex = useMemo(() => createPlaidTexture('#e2e8f0', '#475569'), []);
  const overallsTex = useMemo(() => createOverallsTexture(outfit.overalls), [outfit.overalls]);
  const headgear = HEADGEAR[index % HEADGEAR.length];
  const isRagdoll =
    employee.burnoutDays > 0 || (employee.action === 'resting' && employee.stats.energy < 22);
  const isTired = employee.stats.energy < 30;
  const isStressed = employee.stats.stress > 75;
  const ageScale = (employee.ageDays ?? 28) < 10 ? 0.65 : (employee.ageDays ?? 28) < 18 ? 0.82 : 1.0;
  const motionRef = useRef(createInitialMotionState(employee, index));

  const target = useMemo(
    () => getEmployeeTargetPosition(employee.location, index),
    [employee.location, index],
  );

  useFrame((state, delta) => {
    if (!groupRef.current) return;
    const pos = groupRef.current.position;
    const t = state.clock.elapsedTime;
    const m = motionRef.current;

    if (m.lastBackendLocation !== employee.location) {
      m.lastBackendLocation = employee.location;
      m.waypointQueue = buildSidewalkPath(pos.x, pos.z, target[0], target[2]);
      m.activityTimer = 1.6;
      m.localAction =
        employee.action === 'working' || employee.action === 'working_late'
          ? 'working_desk'
          : employee.action === 'talking'
            ? 'talking'
            : employee.location === 'coffee_stall' || employee.location === 'hq_pantry'
              ? 'drinking_coffee'
              : 'walking';
    }

    if (m.waypointQueue.length > 0 && !isRagdoll) {
      const [wx, wz] = m.waypointQueue[0];
      const dx = wx - pos.x;
      const dz = wz - pos.z;
      const dist = Math.hypot(dx, dz);

      if (dist <= 0.18) {
        m.waypointQueue.shift();
      } else {
        const step = Math.min(dist, 2.4 * delta);
        pos.x += (dx / dist) * step;
        pos.z += (dz / dist) * step;
        groupRef.current.rotation.y = Math.atan2(dx, dz);
        pos.y = Math.abs(Math.sin(t * 10)) * 0.12;

        const swing = Math.sin(t * 10) * 0.6;
        if (leftLegRef.current) leftLegRef.current.rotation.x = swing;
        if (rightLegRef.current) rightLegRef.current.rotation.x = -swing;
        if (leftArmRef.current) leftArmRef.current.rotation.x = -swing * 0.75;
        if (rightArmRef.current) rightArmRef.current.rotation.x = swing * 0.75;
      }
    } else {
      pos.y = 0;
      m.activityTimer -= delta;
      if (m.activityTimer <= 0 && !isRagdoll) {
        pickNextMicroAction(employee, index, pos.x, pos.z, m);
      }

      const activeMode =
        activeDialogue || isTyping
          ? 'talking'
          : employee.action === 'working' || employee.action === 'working_late'
            ? 'working_desk'
            : m.localAction;

      if (leftLegRef.current) leftLegRef.current.rotation.x = 0;
      if (rightLegRef.current) rightLegRef.current.rotation.x = 0;

      if (activeMode === 'working_desk') {
        const typeSwing = Math.sin(t * 18 + index) * 0.22 - 0.55;
        if (leftArmRef.current) leftArmRef.current.rotation.x = typeSwing;
        if (rightArmRef.current) rightArmRef.current.rotation.x = -typeSwing - 1.1;
      } else if (activeMode === 'talking') {
        const gesture = Math.sin(t * 7 + index) * 0.35 - 0.35;
        if (leftArmRef.current) leftArmRef.current.rotation.x = gesture;
        if (rightArmRef.current) rightArmRef.current.rotation.x = -gesture * 0.6;
      } else if (activeMode === 'drinking_coffee') {
        if (leftArmRef.current) leftArmRef.current.rotation.x = 0.05;
        if (rightArmRef.current) {
          rightArmRef.current.rotation.x = -0.95 + Math.sin(t * 2.5 + index) * 0.12;
        }
      } else {
        const idleBob = Math.sin(t * 2.5 + index) * 0.08;
        if (leftArmRef.current) leftArmRef.current.rotation.x = idleBob;
        if (rightArmRef.current) rightArmRef.current.rotation.x = -idleBob;
      }
    }

    if (bodyRef.current) {
      if (isRagdoll) {
        bodyRef.current.rotation.x = THREE.MathUtils.lerp(bodyRef.current.rotation.x, Math.PI / 2.2, delta * 5);
        bodyRef.current.position.y = THREE.MathUtils.lerp(bodyRef.current.position.y, 0.25, delta * 5);
      } else {
        const targetPitch = isTired ? 0.26 : employee.action === 'working' ? 0.12 : 0;
        bodyRef.current.rotation.x = THREE.MathUtils.lerp(bodyRef.current.rotation.x, targetPitch, delta * 6);
        bodyRef.current.position.y = THREE.MathUtils.lerp(bodyRef.current.position.y, 0, delta * 6);
        bodyRef.current.rotation.z = isStressed ? Math.sin(t * 28 + index) * 0.025 : 0;
      }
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
          <ringGeometry args={[0.56, 0.74, 24]} />
          <meshBasicMaterial color="#facc15" />
        </mesh>
      )}

      <group ref={bodyRef} scale={ageScale}>
        {/* Chunky Legs & Boots */}
        <group ref={leftLegRef} position={[-0.15, 0.4, 0]}>
          <mesh position={[0, -0.14, 0]} castShadow>
            <boxGeometry args={[0.2, 0.36, 0.2]} />
            <meshStandardMaterial map={overallsTex} roughness={0.8} />
          </mesh>
          <mesh position={[0, -0.34, 0.04]} castShadow>
            <boxGeometry args={[0.22, 0.12, 0.28]} />
            <meshStandardMaterial color="#1e293b" roughness={0.85} />
          </mesh>
        </group>
        <group ref={rightLegRef} position={[0.15, 0.4, 0]}>
          <mesh position={[0, -0.14, 0]} castShadow>
            <boxGeometry args={[0.2, 0.36, 0.2]} />
            <meshStandardMaterial map={overallsTex} roughness={0.8} />
          </mesh>
          <mesh position={[0, -0.34, 0.04]} castShadow>
            <boxGeometry args={[0.22, 0.12, 0.28]} />
            <meshStandardMaterial color="#1e293b" roughness={0.85} />
          </mesh>
        </group>

        {/* Plaid Shirt Torso */}
        <mesh position={[0, 0.88, 0]} castShadow>
          <boxGeometry args={[0.52, 0.44, 0.36]} />
          <meshStandardMaterial map={plaidTex} roughness={0.85} />
        </mesh>

        {/* Textured Overalls Lower Torso & Bib + Dark Outline */}
        <mesh position={[0, 0.65, 0]} castShadow>
          <boxGeometry args={[0.55, 0.38, 0.38]} />
          <meshStandardMaterial map={overallsTex} roughness={0.75} />
        </mesh>
        <mesh position={[0, 0.74, 0]}>
          <boxGeometry args={[0.59, 0.62, 0.42]} />
          <meshBasicMaterial color="#0f172a" side={THREE.BackSide} />
        </mesh>
        <mesh position={[0, 0.9, 0.19]} castShadow>
          <boxGeometry args={[0.32, 0.26, 0.04]} />
          <meshStandardMaterial map={overallsTex} roughness={0.75} />
        </mesh>

        {/* Chunky Arms + Yellow Work Gloves */}
        <group ref={leftArmRef} position={[-0.34, 0.98, 0]}>
          <mesh position={[0, -0.18, 0]} castShadow>
            <boxGeometry args={[0.16, 0.34, 0.16]} />
            <meshStandardMaterial map={plaidTex} roughness={0.85} />
          </mesh>
          <mesh position={[0, -0.37, 0]} castShadow>
            <sphereGeometry args={[0.11, 8, 8]} />
            <meshStandardMaterial color="#eab308" roughness={0.7} />
          </mesh>
          {(employee.location === 'coffee_stall' || employee.location === 'hq_pantry') && (
            <mesh position={[0, -0.38, 0.14]} castShadow>
              <cylinderGeometry args={[0.06, 0.05, 0.12, 8]} />
              <meshStandardMaterial color="#f8fafc" roughness={0.35} />
            </mesh>
          )}
        </group>
        <group ref={rightArmRef} position={[0.34, 0.98, 0]}>
          <mesh position={[0, -0.18, 0]} castShadow>
            <boxGeometry args={[0.16, 0.34, 0.16]} />
            <meshStandardMaterial map={plaidTex} roughness={0.85} />
          </mesh>
          <mesh position={[0, -0.37, 0]} castShadow>
            <sphereGeometry args={[0.11, 8, 8]} />
            <meshStandardMaterial color="#eab308" roughness={0.7} />
          </mesh>
          {(employee.location === 'coffee_stall' || employee.location === 'hq_pantry') && (
            <mesh position={[0, -0.38, 0.14]} castShadow>
              <cylinderGeometry args={[0.06, 0.05, 0.12, 8]} />
              <meshStandardMaterial color="#f8fafc" roughness={0.35} />
            </mesh>
          )}
        </group>

        {/* Chunky Head + Dark Outline + Facial Details */}
        <group position={[0, 1.36, 0]}>
          <mesh castShadow>
            <sphereGeometry args={[0.27, 12, 12]} />
            <meshStandardMaterial color="#f5cba7" roughness={0.75} />
          </mesh>
          <mesh>
            <sphereGeometry args={[0.29, 12, 12]} />
            <meshBasicMaterial color="#0f172a" side={THREE.BackSide} />
          </mesh>

          {/* Eyes & Eyebrows */}
          <mesh position={[-0.085, 0.03, 0.25]}>
            <sphereGeometry args={[0.032, 6, 6]} />
            <meshBasicMaterial color="#0f172a" />
          </mesh>
          <mesh position={[0.085, 0.03, 0.25]}>
            <sphereGeometry args={[0.032, 6, 6]} />
            <meshBasicMaterial color="#0f172a" />
          </mesh>
          <mesh position={[-0.085, 0.09, 0.25]} rotation={[0, 0, isStressed ? -0.35 : 0]}>
            <boxGeometry args={[0.075, 0.022, 0.02]} />
            <meshStandardMaterial color={isStressed ? '#991b1b' : '#1e293b'} />
          </mesh>
          <mesh position={[0.085, 0.09, 0.25]} rotation={[0, 0, isStressed ? 0.35 : 0]}>
            <boxGeometry args={[0.075, 0.022, 0.02]} />
            <meshStandardMaterial color={isStressed ? '#991b1b' : '#1e293b'} />
          </mesh>

          {/* Headgear */}
          {(headgear === 'cap_red' || headgear === 'cap_blue') && (
            <group position={[0, 0.12, 0]}>
              <mesh castShadow>
                <sphereGeometry args={[0.28, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
                <meshStandardMaterial color={headgear === 'cap_red' ? '#dc2626' : '#2563eb'} />
              </mesh>
              <mesh position={[0, 0.01, 0.22]} castShadow>
                <boxGeometry args={[0.32, 0.05, 0.2]} />
                <meshStandardMaterial color={headgear === 'cap_red' ? '#dc2626' : '#2563eb'} />
              </mesh>
            </group>
          )}
          {headgear === 'hardhat_yellow' && (
            <group position={[0, 0.12, 0]}>
              <mesh castShadow>
                <sphereGeometry args={[0.285, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
                <meshStandardMaterial color="#facc15" roughness={0.5} />
              </mesh>
              <mesh castShadow>
                <cylinderGeometry args={[0.31, 0.31, 0.04, 12]} />
                <meshStandardMaterial color="#facc15" roughness={0.5} />
              </mesh>
            </group>
          )}
          {headgear === 'headband_white' && (
            <mesh position={[0, 0.1, 0]} castShadow>
              <cylinderGeometry args={[0.28, 0.28, 0.08, 12]} />
              <meshStandardMaterial color="#f8fafc" />
            </mesh>
          )}
          {headgear === 'hair_dark' && (
            <mesh position={[0, 0.11, -0.02]} castShadow>
              <sphereGeometry args={[0.28, 10, 8, 0, Math.PI * 2, 0, Math.PI / 1.8]} />
              <meshStandardMaterial color={outfit.hair} roughness={0.9} />
            </mesh>
          )}
          {(headgear === 'glasses' || employee.id === 'claire') && (
            <group position={[0, 0.03, 0.26]}>
              <mesh position={[-0.085, 0, 0]}>
                <boxGeometry args={[0.11, 0.075, 0.02]} />
                <meshStandardMaterial color="#0f172a" />
              </mesh>
              <mesh position={[0.085, 0, 0]}>
                <boxGeometry args={[0.11, 0.075, 0.02]} />
                <meshStandardMaterial color="#0f172a" />
              </mesh>
            </group>
          )}
          {employee.id === 'maya' && (
            <mesh position={[0, 0.26, -0.14]} castShadow>
              <sphereGeometry args={[0.12, 8, 8]} />
              <meshStandardMaterial color={outfit.hair} roughness={0.9} />
            </mesh>
          )}
        </group>

        {/* Distinct Character Accessories */}
        {employee.id === 'alex' && (
          <group>
            {/* Tie & Wristwatch */}
            <mesh position={[0, 0.88, 0.215]}>
              <boxGeometry args={[0.07, 0.26, 0.03]} />
              <meshStandardMaterial color="#dc2626" roughness={0.5} />
            </mesh>
            <mesh position={[-0.34, 0.68, 0]}>
              <boxGeometry args={[0.18, 0.05, 0.18]} />
              <meshStandardMaterial color="#facc15" metalness={0.6} roughness={0.3} />
            </mesh>
          </group>
        )}
        {employee.id === 'claire' && (
          <mesh position={[0.38, 0.62, 0.16]} rotation={[0.4, 0, 0]} castShadow>
            <boxGeometry args={[0.24, 0.03, 0.32]} />
            <meshStandardMaterial color="#38bdf8" emissive="#0284c7" emissiveIntensity={0.4} />
          </mesh>
        )}
        {employee.id === 'nora' && (
          <mesh position={[0, 1.12, 0.04]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.17, 0.035, 6, 12]} />
            <meshStandardMaterial color="#0f172a" roughness={0.4} />
          </mesh>
        )}
        {employee.id === 'maya' && (
          <mesh position={[-0.36, 0.62, 0.16]} rotation={[0.3, 0, 0]} castShadow>
            <boxGeometry args={[0.22, 0.04, 0.28]} />
            <meshStandardMaterial color="#fef08a" roughness={0.8} />
          </mesh>
        )}
        {(employee.id === 'daniel' || employee.id === 'leo') && (
          <mesh position={[0, 0.82, -0.24]} castShadow>
            <boxGeometry args={[0.36, 0.42, 0.18]} />
            <meshStandardMaterial color={employee.id === 'daniel' ? '#312e81' : '#9a3412'} roughness={0.85} />
          </mesh>
        )}
        {employee.id === 'ben' && (
          <mesh position={[0.35, 0.64, 0.22]} castShadow>
            <boxGeometry args={[0.28, 0.22, 0.28]} />
            <meshStandardMaterial color="#b45309" roughness={0.85} />
          </mesh>
        )}
      </group>

      {/* Crisp Overhead Dialogue Bubble (4.5s turn playback + 0.8s typing indicator) */}
      {(isTyping || activeDialogue || employee.speech) && (
        <Html position={[0, 2.5, 0]} center distanceFactor={13}>
          <div className="max-w-[210px] px-3 py-1.5 rounded-xl bg-white/95 text-slate-900 text-[11px] font-semibold shadow-xl border-2 border-slate-300 leading-snug text-center pointer-events-none">
            {isTyping ? (
              <span className="tracking-widest text-slate-500 animate-pulse">...</span>
            ) : (
              `“${activeDialogue ?? employee.speech}”`
            )}
          </div>
        </Html>
      )}

      {/* Floating Nameplate */}
      <Html position={[0, 2.0, 0]} center distanceFactor={24}>
        <div className="flex flex-col items-center gap-1 pointer-events-auto">
          <button
            type="button"
            onClick={onSelect}
            className={`px-2 py-0.5 rounded-full text-[11px] font-bold whitespace-nowrap shadow cursor-pointer transition ${
              selected
                ? 'bg-amber-400 text-slate-950 ring-2 ring-white'
                : 'bg-slate-950/85 text-white hover:bg-slate-800 border border-white/20'
            }`}
          >
            {employee.name}
          </button>
        </div>
      </Html>
    </group>
  );
}
