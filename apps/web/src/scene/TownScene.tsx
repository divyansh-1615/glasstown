import { OrbitControls } from '@react-three/drei';
import { Canvas } from '@react-three/fiber';
import { Bloom, EffectComposer, Vignette } from '@react-three/postprocessing';
import type { WorldState } from '@glasstown/sim';
import * as THREE from 'three';
import { Buildings } from './Buildings';
import { EmployeeAvatar } from './EmployeeAvatar';
import { Environment } from './Environment';
import { TownProps } from './TownProps';

interface TownSceneProps {
  world: WorldState;
  selectedId: string | null;
  roofCutaway: boolean;
  onSelectEmployee: (id: string) => void;
}

export function TownScene({
  world,
  selectedId,
  roofCutaway,
  onSelectEmployee,
}: TownSceneProps) {
  const isNight = world.phase === 'night';
  const hasLateWorkers = world.employees.some((e) => e.workingLate);

  return (
    <Canvas
      shadows="soft"
      gl={{
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: 1.05,
      }}
      camera={{ position: [0, 26, 38], fov: 42 }}
      className="w-full h-full"
    >
      <Environment phase={world.phase} weather={world.weather} />
      <TownProps isNight={isNight} weather={world.weather} />
      <Buildings
        isNight={isNight}
        hasLateWorkers={hasLateWorkers}
        roofCutaway={roofCutaway}
        employees={world.employees}
      />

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
        minPolarAngle={Math.PI / 7}
        maxPolarAngle={Math.PI / 2.35}
        minDistance={10}
        maxDistance={75}
      />
      <EffectComposer>
        <Bloom mipmapBlur luminanceThreshold={0.9} intensity={0.4} />
        <Vignette darkness={0.35} offset={0.35} />
      </EffectComposer>
    </Canvas>
  );
}
