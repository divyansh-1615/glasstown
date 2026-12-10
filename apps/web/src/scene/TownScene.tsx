import { Html, Line, OrbitControls } from '@react-three/drei';
import { Canvas } from '@react-three/fiber';
import { Bloom, EffectComposer, Vignette } from '@react-three/postprocessing';
import type { DialogueTurn, WorldState } from '@glasstown/sim';
import { useEffect, useState } from 'react';
import * as THREE from 'three';
import { Buildings } from './Buildings';
import { EmployeeAvatar } from './EmployeeAvatar';
import { Environment } from './Environment';
import { TownProps } from './TownProps';
import { getEmployeeTargetPosition } from './coordinates';

interface TownSceneProps {
  world: WorldState;
  selectedId: string | null;
  roofCutaway: boolean;
  onSelectEmployee: (id: string) => void;
}

function getRelationshipColor(rel: DialogueTurn['relationship']): string {
  if (rel === 'ally' || rel === 'friend') return '#22c55e';
  if (rel === 'rival') return '#ef4444';
  return '#f8fafc';
}

export function TownScene({
  world,
  selectedId,
  roofCutaway,
  onSelectEmployee,
}: TownSceneProps) {
  const isNight = world.phase === 'night';
  const hasLateWorkers = world.employees.some((e) => e.workingLate);
  const turns = world.activeConversation ?? [];
  const [turnIndex, setTurnIndex] = useState(0);
  const [isTyping, setIsTyping] = useState(false);

  useEffect(() => {
    setTurnIndex(0);
    if (turns.length === 0) {
      setIsTyping(false);
      return;
    }
    setIsTyping(true);
    const typingTimer = setTimeout(() => setIsTyping(false), 800);
    const interval = setInterval(() => {
      setTurnIndex((prev) => {
        const next = (prev + 1) % turns.length;
        setIsTyping(true);
        setTimeout(() => setIsTyping(false), 800);
        return next;
      });
    }, 4500);
    return () => {
      clearTimeout(typingTimer);
      clearInterval(interval);
    };
  }, [world.tick, turns.length]);

  const activeTurn = turns[turnIndex];
  let connectionPoints: [[number, number, number], [number, number, number]] | null = null;
  let isRomanticChat = false;
  if (activeTurn) {
    const sIdx = world.employees.findIndex((e) => e.id === activeTurn.speakerId);
    const lIdx = world.employees.findIndex((e) => e.id === activeTurn.listenerId);
    if (sIdx >= 0 && lIdx >= 0) {
      const p1 = getEmployeeTargetPosition(world.employees[sIdx].location, sIdx);
      const p2 = getEmployeeTargetPosition(world.employees[lIdx].location, lIdx);
      connectionPoints = [
        [p1[0], p1[1] + 0.9, p1[2]],
        [p2[0], p2[1] + 0.9, p2[2]],
      ];
      const prof = world.socialProfiles?.find(
        (p) => p.ownerId === activeTurn.speakerId && p.targetId === activeTurn.listenerId,
      );
      isRomanticChat =
        prof?.relationshipStatus === 'dating' ||
        prof?.relationshipStatus === 'married' ||
        (prof?.affection ?? 0) > 70;
    }
  }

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

      {connectionPoints && activeTurn && (
        <>
          <Line
            points={connectionPoints}
            color={isRomanticChat ? '#f43f5e' : getRelationshipColor(activeTurn.relationship)}
            lineWidth={2.5}
            transparent
            opacity={0.75}
          />
          {isRomanticChat && (
            <Html
              position={[
                (connectionPoints[0][0] + connectionPoints[1][0]) / 2,
                1.65,
                (connectionPoints[0][2] + connectionPoints[1][2]) / 2,
              ]}
              center
              distanceFactor={16}
            >
              <span className="text-sm drop-shadow pointer-events-none select-none">❤️</span>
            </Html>
          )}
        </>
      )}

      {world.employees.map((emp, idx) => {
        const isSpeaker = activeTurn?.speakerId === emp.id;
        return (
          <EmployeeAvatar
            key={emp.id}
            employee={emp}
            index={idx}
            selected={selectedId === emp.id}
            activeDialogue={isSpeaker && !isTyping ? activeTurn.text : undefined}
            isTyping={isSpeaker && isTyping}
            onSelect={() => onSelectEmployee(emp.id)}
          />
        );
      })}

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
