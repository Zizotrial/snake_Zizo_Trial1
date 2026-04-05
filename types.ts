export enum UnitType { Villager = 'Villager', Soldier = 'Soldier', Enemy = 'Enemy' }
export enum BuildingType { None = 'None', TownCenter = 'TownCenter', Barracks = 'Barracks', Farm = 'Farm', GoldMine = 'GoldMine', LumberCamp = 'LumberCamp' }

export interface Resources { food: number; wood: number; gold: number; }

export interface Unit {
  id: string;
  type: UnitType;
  position: [number, number];
  target?: [number, number];
  health: number;
}

export interface BuildingConfig {
  type: BuildingType;
  costs: Resources;
  name: string;
  description: string;
  color: string;
  icon: string; // Lucide icon name
  production: Partial<Resources>; // Resources generated per tick
}

export interface TileData { x: number; y: number; buildingType: BuildingType; variant: number; health: number; trainingProgress?: number; }
export type Grid = TileData[][];

export interface AIGoal {
  description: string;
  targetType: 'food' | 'wood' | 'gold' | 'building_count' | 'enemy_defeat';
  targetValue: number;
  buildingType?: BuildingType;
  reward: Partial<Resources>;
  completed: boolean;
}

export interface NewsItem {
  id: string;
  text: string;
  type: 'positive' | 'negative' | 'neutral' | 'warning';
}