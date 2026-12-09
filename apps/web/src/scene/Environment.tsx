import { Sky } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import type { TimePhase, WeatherType } from '@glasstown/sim';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { createGrassTexture } from '../utils/textures';

interface EnvironmentProps {
  phase: TimePhase;
  weather: WeatherType;
}

const PHASE_PRESETS: Record<
  TimePhase,
  {
    sky: string;
    fog: string;
    sunColor: string;
    sunIntensity: number;
    ambient: number;
    sunPos: [number, number, number];
  }
> = {
  morning: {
    sky: '#9EC5DB',
    fog: '#B8CFD9',
    sunColor: '#FFD2A6',
    sunIntensity: 1.6,
    ambient: 0.65,
    sunPos: [65, 22, 28],
  },
  midday: {
    sky: '#7FB3D5',
    fog: '#A6C0CF',
    sunColor: '#FFF7E8',
    sunIntensity: 2.1,
    ambient: 0.85,
    sunPos: [15, 68, 25],
  },
  evening: {
    sky: '#8C8BA8',
    fog: '#A68F88',
    sunColor: '#FF9E5E',
    sunIntensity: 1.4,
    ambient: 0.55,
    sunPos: [-65, 18, 28],
  },
  night: {
    sky: '#161E2E',
    fog: '#1A2436',
    sunColor: '#6B88B8',
    sunIntensity: 0.55,
    ambient: 0.28,
    sunPos: [-30, 40, -30],
  },
};

function RainSystem({ weather }: { weather: WeatherType }) {
  const count = weather === 'heavy_storm' ? 1500 : weather === 'light_rain' ? 750 : 0;
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const flashRef = useRef<THREE.DirectionalLight>(null);

  const drops = useMemo(() => {
    const arr: Array<{ x: number; y: number; z: number; speed: number }> = [];
    for (let i = 0; i < 1500; i++) {
      arr.push({
        x: ((i * 73) % 130) - 65,
        y: ((i * 37) % 32),
        z: ((i * 97) % 86) - 43,
        speed: 22 + (i % 8) * 1.5,
      });
    }
    return arr;
  }, []);

  const dummy = useMemo(() => new THREE.Object3D(), []);

  useFrame((state, delta) => {
    if (meshRef.current && count > 0) {
      for (let i = 0; i < count; i++) {
        const d = drops[i];
        d.y -= d.speed * delta;
        if (d.y < 0) d.y = 32;
        dummy.position.set(d.x, d.y, d.z);
        dummy.rotation.set(0, 0, 0.08);
        dummy.updateMatrix();
        meshRef.current.setMatrixAt(i, dummy.matrix);
      }
      meshRef.current.instanceMatrix.needsUpdate = true;
    }

    if (flashRef.current) {
      if (weather === 'heavy_storm') {
        const pulse = Math.sin(state.clock.elapsedTime * 2.3) * Math.sin(state.clock.elapsedTime * 7.1);
        flashRef.current.intensity = pulse > 0.94 ? 3.5 : 0;
      } else {
        flashRef.current.intensity = 0;
      }
    }
  });

  if (count === 0) return null;

  return (
    <>
      <directionalLight ref={flashRef} position={[-20, 45, 10]} color="#e0f2fe" intensity={0} />
      <instancedMesh ref={meshRef} args={[undefined, undefined, count]}>
        <cylinderGeometry args={[0.02, 0.02, 0.85, 4]} />
        <meshBasicMaterial color="#b9d8f4" transparent opacity={0.55} />
      </instancedMesh>
    </>
  );
}

export function Environment({ phase, weather }: EnvironmentProps) {
  const grassTex = useMemo(() => createGrassTexture(), []);
  const preset = PHASE_PRESETS[phase];
  const isRainy = weather === 'light_rain' || weather === 'heavy_storm';
  const skyColor = isRainy && phase !== 'night' ? '#8A9BA8' : preset.sky;
  const fogColor = isRainy && phase !== 'night' ? '#8A9BA8' : preset.fog;

  // Rolling foothills & 360-degree mountain ring
  const { foothills, mountains } = useMemo(() => {
    const hills: Array<{ x: number; z: number; rx: number; ry: number; rz: number }> = [];
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      const r = 82 + (i % 3) * 14;
      hills.push({
        x: Math.cos(a) * r,
        z: Math.sin(a) * (r * 0.72),
        rx: 26 + (i % 4) * 5,
        ry: 6 + (i % 5) * 2.6,
        rz: 22 + (i % 3) * 5,
      });
    }

    const mtns: Array<{
      x: number;
      z: number;
      radius: number;
      height: number;
      color: string;
      rot: number;
    }> = [];
    const mColors = ['#5B646C', '#4A5259', '#6D7780'];
    for (let i = 0; i < 32; i++) {
      const a = (i / 32) * Math.PI * 2;
      const r = 138 + (i % 3) * 18;
      mtns.push({
        x: Math.cos(a) * r,
        z: Math.sin(a) * (r * 0.78),
        radius: 26 + (i % 4) * 7,
        height: 48 + (i % 5) * 10,
        color: mColors[i % mColors.length],
        rot: (i * 0.7) % Math.PI,
      });
    }
    return { foothills: hills, mountains: mtns };
  }, []);

  return (
    <>
      <color attach="background" args={[skyColor]} />
      <fog attach="fog" args={[fogColor, isRainy ? 35 : 65, isRainy ? 130 : 210]} />

      {phase !== 'night' && !isRainy && (
        <Sky sunPosition={preset.sunPos} turbidity={4.5} rayleigh={1.1} />
      )}

      <ambientLight intensity={isRainy ? preset.ambient * 0.75 : preset.ambient} />
      <directionalLight
        position={preset.sunPos}
        intensity={isRainy ? preset.sunIntensity * 0.5 : preset.sunIntensity}
        color={isRainy ? '#cbd5e1' : preset.sunColor}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-68}
        shadow-camera-right={68}
        shadow-camera-top={48}
        shadow-camera-bottom={-48}
        shadow-camera-near={1}
        shadow-camera-far={160}
      />

      {/* Playable Flat Town Basin */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow position={[0, -0.02, 0]}>
        <planeGeometry args={[280, 220]} />
        <meshStandardMaterial map={grassTex} roughness={0.92} metalness={0.0} />
      </mesh>

      {/* Rolling Foothills */}
      {foothills.map((h, idx) => (
        <mesh
          key={`hill-${idx}`}
          position={[h.x, h.ry * 0.3, h.z]}
          scale={[h.rx, h.ry, h.rz]}
          receiveShadow
        >
          <sphereGeometry args={[1, 12, 8]} />
          <meshStandardMaterial color="#66783E" roughness={0.95} metalness={0.0} flatShading />
        </mesh>
      ))}

      {/* 360° Mountain Ring */}
      {mountains.map((m, idx) => (
        <mesh
          key={`mtn-${idx}`}
          position={[m.x, m.height * 0.45, m.z]}
          rotation={[0, m.rot, 0]}
        >
          <coneGeometry args={[m.radius, m.height, 6]} />
          <meshStandardMaterial color={m.color} roughness={0.92} metalness={0.02} flatShading />
        </mesh>
      ))}

      <RainSystem weather={weather} />
      <Clouds weather={weather} phase={phase} />
    </>
  );
}

function Clouds({ weather, phase }: { weather: WeatherType; phase: TimePhase }) {
  const groupRef = useRef<THREE.Group>(null);
  const count = weather === 'heavy_storm' ? 14 : weather === 'light_rain' ? 12 : weather === 'cloudy' ? 10 : 6;
  const isStorm = weather === 'heavy_storm' || weather === 'light_rain';
  const cloudColor =
    phase === 'night'
      ? isStorm
        ? '#1e293b'
        : '#334155'
      : weather === 'heavy_storm'
        ? '#475569'
        : weather === 'light_rain' || weather === 'cloudy'
          ? '#94a3b8'
          : phase === 'evening'
            ? '#fed7aa'
            : '#f8fafc';

  const clouds = useMemo(
    () =>
      Array.from({ length: 14 }, (_, i) => ({
        x: ((i * 29) % 140) - 70,
        y: 34 + (i % 4) * 3.5,
        z: ((i * 23) % 80) - 44,
        scale: 1.4 + (i % 3) * 0.6,
        speed: 0.45 + (i % 4) * 0.12,
      })),
    [],
  );

  useFrame((_, delta) => {
    if (!groupRef.current) return;
    groupRef.current.children.forEach((child, idx) => {
      const c = clouds[idx];
      if (!c) return;
      child.position.x += c.speed * delta;
      if (child.position.x > 78) child.position.x = -78;
    });
  });

  return (
    <group ref={groupRef}>
      {clouds.slice(0, count).map((c, idx) => (
        <group key={`cloud-${idx}`} position={[c.x, c.y, c.z]} scale={c.scale}>
          <mesh position={[0, 0, 0]}>
            <sphereGeometry args={[2.6, 10, 8]} />
            <meshStandardMaterial color={cloudColor} roughness={0.95} transparent opacity={isStorm ? 0.92 : 0.82} />
          </mesh>
          <mesh position={[-2.1, -0.4, 0.3]}>
            <sphereGeometry args={[1.9, 10, 8]} />
            <meshStandardMaterial color={cloudColor} roughness={0.95} transparent opacity={isStorm ? 0.92 : 0.82} />
          </mesh>
          <mesh position={[2.2, -0.3, -0.2]}>
            <sphereGeometry args={[2.0, 10, 8]} />
            <meshStandardMaterial color={cloudColor} roughness={0.95} transparent opacity={isStorm ? 0.92 : 0.82} />
          </mesh>
        </group>
      ))}
    </group>
  );
}
