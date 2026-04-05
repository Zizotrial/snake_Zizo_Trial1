import React, { useMemo, useRef, useState, useEffect } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrthographicCamera, MapControls, SoftShadows, Environment, Outlines, Html } from '@react-three/drei';
import * as THREE from 'three';
import { BuildingType, Grid, Unit, UnitType } from '../types';
import { BUILDINGS, GRID_SIZE, BUILDING_MAX_HEALTH } from '../constants';

const boxGeo = new THREE.BoxGeometry(1, 1, 1);
const domeGeo = new THREE.SphereGeometry(0.5, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2);
const cylinderGeo = new THREE.CylinderGeometry(0.5, 0.5, 1, 16);

const AncientBuilding = ({ type, color }: { type: BuildingType; color: string }) => {
  // Richer materials with slight roughness and metalness
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.3, metalness: 0.1 });
  const stoneMat = new THREE.MeshStandardMaterial({ color: '#e5e7eb', roughness: 0.8 });
  const goldMat = new THREE.MeshStandardMaterial({ color: '#fbbf24', roughness: 0.2, metalness: 0.8 });

  switch (type) {
    case BuildingType.TownCenter:
      return (
        <group position={[0, 0, 0]}>
          {/* Base Ziggurat Layer */}
          <mesh geometry={boxGeo} material={stoneMat} scale={[0.95, 0.2, 0.95]} position={[0, 0.1, 0]} castShadow receiveShadow />
          {/* Second Layer */}
          <mesh geometry={boxGeo} material={stoneMat} scale={[0.7, 0.3, 0.7]} position={[0, 0.35, 0]} castShadow receiveShadow />
          {/* Main Dome */}
          <mesh geometry={domeGeo} material={mat} scale={[0.6, 0.5, 0.6]} position={[0, 0.5, 0]} castShadow />
          <mesh geometry={cylinderGeo} material={goldMat} scale={[0.05, 0.3, 0.05]} position={[0, 0.85, 0]} />
          
          {/* Corner Minarets */}
          {[[-0.35, -0.35], [0.35, -0.35], [-0.35, 0.35], [0.35, 0.35]].map((pos, i) => (
            <group key={i} position={[pos[0], 0.1, pos[1]]}>
              <mesh geometry={cylinderGeo} material={stoneMat} scale={[0.15, 0.6, 0.15]} position={[0, 0.3, 0]} castShadow />
              <mesh geometry={domeGeo} material={mat} scale={[0.15, 0.15, 0.15]} position={[0, 0.6, 0]} castShadow />
            </group>
          ))}
        </group>
      );
    case BuildingType.Barracks:
      return (
        <group>
          {/* Courtyard Base */}
          <mesh geometry={boxGeo} material={stoneMat} scale={[0.9, 0.15, 0.9]} position={[0, 0.075, 0]} castShadow />
          {/* Main Hall */}
          <mesh geometry={boxGeo} material={stoneMat} scale={[0.4, 0.5, 0.8]} position={[-0.2, 0.4, 0]} castShadow />
          {/* Roof */}
          <mesh geometry={cylinderGeo} material={mat} scale={[0.8, 0.4, 0.4]} position={[-0.2, 0.65, 0]} rotation={[0, 0, Math.PI / 2]} castShadow />
          {/* Weapon Racks / Details */}
          <mesh geometry={boxGeo} material={new THREE.MeshStandardMaterial({color: '#78350f'})} scale={[0.1, 0.3, 0.4]} position={[0.3, 0.3, 0]} castShadow />
        </group>
      );
    case BuildingType.Farm:
      return (
        <group position={[0, 0.05, 0]}>
          <mesh rotation={[-Math.PI / 2, 0, 0]} castShadow receiveShadow>
            <planeGeometry args={[0.9, 0.9]} />
            <meshStandardMaterial color="#65a30d" roughness={1} />
          </mesh>
          {/* Crops */}
          {[-0.2, 0, 0.2].map((x, i) => (
            <mesh key={i} geometry={boxGeo} material={new THREE.MeshStandardMaterial({color: '#facc15'})} scale={[0.05, 0.1, 0.8]} position={[x, 0.05, 0]} castShadow />
          ))}
        </group>
      );
    case BuildingType.GoldMine:
      return (
        <group>
          <mesh geometry={boxGeo} material={stoneMat} scale={[0.8, 0.4, 0.8]} position={[0, 0.2, 0]} castShadow />
          <mesh geometry={boxGeo} material={goldMat} scale={[0.2, 0.2, 0.2]} position={[0.2, 0.4, 0.2]} castShadow />
          <mesh geometry={boxGeo} material={goldMat} scale={[0.15, 0.15, 0.15]} position={[-0.2, 0.35, -0.1]} castShadow />
        </group>
      );
    case BuildingType.LumberCamp:
      return (
        <group>
          <mesh geometry={boxGeo} material={stoneMat} scale={[0.7, 0.3, 0.7]} position={[0, 0.15, 0]} castShadow />
          <mesh geometry={cylinderGeo} material={new THREE.MeshStandardMaterial({color: '#78350f'})} scale={[0.1, 0.6, 0.1]} position={[0, 0.3, 0]} castShadow />
          <mesh geometry={domeGeo} material={new THREE.MeshStandardMaterial({color: '#166534'})} scale={[0.4, 0.4, 0.4]} position={[0, 0.6, 0]} castShadow />
        </group>
      );
    default: return null;
  }
};

const Villager = ({ start, end }: { start: [number, number], end: [number, number] }) => {
  const meshRef = useRef<THREE.Mesh>(null);
  const [progress, setProgress] = useState(0);
  const speed = useMemo(() => 0.002 + Math.random() * 0.003, []);

  useFrame(() => {
    setProgress(p => (p + speed) % 1);
    if (meshRef.current) {
      const x = start[0] + (end[0] - start[0]) * progress;
      const z = start[1] + (end[1] - start[1]) * progress;
      meshRef.current.position.set(x, 0.1, z);
      // Simple bounce animation
      meshRef.current.position.y = 0.1 + Math.abs(Math.sin(progress * Math.PI * 15)) * 0.05;
    }
  });

  return (
    <mesh ref={meshRef} castShadow>
      <boxGeometry args={[0.08, 0.15, 0.08]} />
      <meshStandardMaterial color="#fca5a5" />
    </mesh>
  );
};

const VillagerSystem = ({ grid }: { grid: Grid }) => {
  const buildings = useMemo(() => {
    const list: [number, number][] = [];
    grid.forEach((row, y) => row.forEach((tile, x) => {
      if (tile.buildingType !== BuildingType.None) list.push([x, y]);
    }));
    return list;
    // Only re-calculate when building types change (not health/progress)
  }, [grid.map(row => row.map(t => t.buildingType).join(',')).join('|')]);

  if (buildings.length < 2) return null;

  return (
    <group>
      {Array.from({ length: Math.min(buildings.length * 3, 15) }).map((_, i) => {
        const start = buildings[i % buildings.length];
        const end = buildings[(i + 1) % buildings.length];
        return <Villager key={i} start={start} end={end} />;
      })}
    </group>
  );
};

const UnitModel = ({ unit }: { unit: Unit }) => {
  const color = unit.type === UnitType.Soldier ? '#3b82f6' : '#ef4444';
  const scale = unit.type === UnitType.Soldier ? 0.12 : 0.15;
  const healthPercent = Math.max(0, unit.health / 50);
  
  return (
    <group position={[unit.position[0], 0.1, unit.position[1]]}>
      <mesh castShadow>
        <boxGeometry args={[scale, scale * 2, scale]} />
        <meshStandardMaterial color={color} />
      </mesh>
      {/* Simple weapon */}
      <mesh position={[scale * 0.6, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.01, 0.01, scale * 2]} />
        <meshStandardMaterial color="#94a3b8" />
      </mesh>
      {/* 3D Health bar (much faster than Html) */}
      <group position={[0, scale * 2.5, 0]}>
        <mesh>
          <planeGeometry args={[0.4, 0.05]} />
          <meshBasicMaterial color="black" transparent opacity={0.5} />
        </mesh>
        <mesh position={[-(0.4 * (1 - healthPercent)) / 2, 0, 0.01]}>
          <planeGeometry args={[0.4 * healthPercent, 0.05]} />
          <meshBasicMaterial color={unit.type === UnitType.Soldier ? '#3b82f6' : '#ef4444'} />
        </mesh>
      </group>
    </group>
  );
};

const Ground = ({ onTileClick }: { onTileClick: (x: number, y: number) => void }) => {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const color = useMemo(() => new THREE.Color(), []);

  const palette = useMemo(() => [
    '#86efac', // light green
    '#4ade80', // medium green
    '#22c55e', // dark green
    '#16a34a', // darker green
    '#bbf7d0', // very light green
  ], []);

  useEffect(() => {
    if (!meshRef.current) return;
    let i = 0;
    const seed = 12345; // Constant seed for consistent look
    const random = (s: number) => {
      const x = Math.sin(s) * 10000;
      return x - Math.floor(x);
    };

    for (let y = 0; y < GRID_SIZE; y++) {
      for (let x = 0; x < GRID_SIZE; x++) {
        const height = 0.05 + random(i * seed) * 0.1;
        dummy.position.set(x, -height / 2, y);
        dummy.scale.set(1, height, 1);
        dummy.updateMatrix();
        meshRef.current.setMatrixAt(i, dummy.matrix);
        
        const colorHex = palette[Math.floor(random(i * seed + 1) * palette.length)];
        meshRef.current.setColorAt(i, color.set(colorHex));
        i++;
      }
    }
    meshRef.current.instanceMatrix.needsUpdate = true;
    if (meshRef.current.instanceColor) meshRef.current.instanceColor.needsUpdate = true;
  }, [dummy, color, palette]);

  return (
    <instancedMesh 
      ref={meshRef} 
      args={[undefined, undefined, GRID_SIZE * GRID_SIZE]} 
      receiveShadow
      castShadow
      onClick={(e) => {
        e.stopPropagation();
        const { instanceId } = e;
        if (instanceId !== undefined) {
          const x = instanceId % GRID_SIZE;
          const y = Math.floor(instanceId / GRID_SIZE);
          onTileClick(x, y);
        }
      }}
    >
      <boxGeometry args={[1, 1, 1]} />
      <meshStandardMaterial roughness={0.8} />
    </instancedMesh>
  );
};

const Cloud = ({ position }: { position: [number, number, number] }) => {
  return (
    <group position={position}>
      <mesh position={[0, 0, 0]}>
        <sphereGeometry args={[1.5, 7, 7]} />
        <meshStandardMaterial color="white" roughness={1} />
      </mesh>
      <mesh position={[1.2, -0.2, 0.5]}>
        <sphereGeometry args={[1, 7, 7]} />
        <meshStandardMaterial color="white" roughness={1} />
      </mesh>
      <mesh position={[-1, -0.3, -0.5]}>
        <sphereGeometry args={[1.2, 7, 7]} />
        <meshStandardMaterial color="white" roughness={1} />
      </mesh>
    </group>
  );
};

export default function IsoMap({ grid, units, onTileClick }: { grid: Grid; units: Unit[]; onTileClick: (x: number, y: number) => void }) {
  return (
    <div className="absolute inset-0 bg-[#7dd3fc]">
      <Canvas shadows dpr={[1, 1.5]}>
        <OrthographicCamera makeDefault zoom={45} position={[20, 20, 20]} />
        <MapControls enableRotate={false} />
        
        <ambientLight intensity={0.6} />
        <directionalLight 
          position={[15, 25, 10]} 
          intensity={1.5} 
          castShadow 
          shadow-mapSize={[512, 512]}
          shadow-camera-left={-10}
          shadow-camera-right={10}
          shadow-camera-top={10}
          shadow-camera-bottom={-10}
        />
        <Environment preset="apartment" />

        <Cloud position={[-10, 8, -5]} />
        <Cloud position={[8, 10, -12]} />
        <Cloud position={[15, 7, 5]} />

        <group position={[-GRID_SIZE / 2, 0, -GRID_SIZE / 2]}>
          <Ground onTileClick={onTileClick} />
          
          {grid.map((row, y) => row.map((tile, x) => {
            if (tile.buildingType === BuildingType.None) return null;
            
            return (
              <group key={`${x}-${y}`} position={[x, 0.1, y]}>
                <AncientBuilding type={tile.buildingType} color={BUILDINGS[tile.buildingType].color} />
                
                {tile.health < BUILDING_MAX_HEALTH && (
                  <group position={[0, 1.2, 0]}>
                    <mesh>
                      <planeGeometry args={[0.6, 0.08]} />
                      <meshBasicMaterial color="black" transparent opacity={0.5} />
                    </mesh>
                    <mesh position={[-(0.6 * (1 - tile.health / BUILDING_MAX_HEALTH)) / 2, 0, 0.01]}>
                      <planeGeometry args={[0.6 * (tile.health / BUILDING_MAX_HEALTH), 0.08]} />
                      <meshBasicMaterial color="#22c55e" />
                    </mesh>
                  </group>
                )}

                {tile.trainingProgress !== undefined && (
                  <group position={[0, 1.4, 0]}>
                    <mesh>
                      <planeGeometry args={[0.8, 0.1]} />
                      <meshBasicMaterial color="black" transparent opacity={0.5} />
                    </mesh>
                    <mesh position={[-(0.8 * (1 - tile.trainingProgress / 100)) / 2, 0, 0.01]}>
                      <planeGeometry args={[0.8 * (tile.trainingProgress / 100), 0.1]} />
                      <meshBasicMaterial color="#60a5fa" />
                    </mesh>
                  </group>
                )}
                
                {tile.buildingType === BuildingType.Barracks && tile.trainingProgress === undefined && (
                  <Html position={[0, 1.5, 0]} center transform scale={0.08}>
                    <div className="px-3 py-1 bg-green-600/90 text-white text-[24px] font-black rounded-full border-4 border-white shadow-xl whitespace-nowrap pointer-events-none uppercase italic tracking-tighter">
                      Ready
                    </div>
                  </Html>
                )}
              </group>
            );
          }))}
          
          <VillagerSystem grid={grid} />
          {units.map(unit => (
            <UnitModel key={unit.id} unit={unit} />
          ))}
        </group>
        <SoftShadows size={10} samples={8} />
      </Canvas>
    </div>
  );
}
