import { BuildingType, BuildingConfig } from './types';

export const GRID_SIZE = 15;
export const TICK_RATE_MS = 2500;
export const SOLDIER_TRAIN_COST = { food: 50, wood: 0, gold: 20 };
export const BUILDING_MAX_HEALTH = 100;
export const UNIT_MAX_HEALTH = 50;
export const TRAINING_TIME_MS = 5000;

export const BUILDINGS: Record<BuildingType, BuildingConfig> = {
  [BuildingType.None]: { 
    type: BuildingType.None, name: 'Clear', description: 'Remove structure', 
    costs: { food: 0, wood: 0, gold: 0 }, color: '#ef4444', icon: 'Trash2', production: {} 
  },
  [BuildingType.TownCenter]: { 
    type: BuildingType.TownCenter, name: 'Town Center', description: '+2 Gold/tick', 
    costs: { food: 0, wood: 200, gold: 0 }, color: '#f8fafc', icon: 'Castle', production: { gold: 2 } 
  },
  [BuildingType.Barracks]: { 
    type: BuildingType.Barracks, name: 'Barracks', description: 'Trains soldiers', 
    costs: { food: 50, wood: 150, gold: 50 }, color: '#991b1b', icon: 'Swords', production: {} 
  },
  [BuildingType.Farm]: { 
    type: BuildingType.Farm, name: 'Farm', description: '+10 Food/tick', 
    costs: { food: 0, wood: 50, gold: 0 }, color: '#84cc16', icon: 'Sprout', production: { food: 10 } 
  },
  [BuildingType.GoldMine]: { 
    type: BuildingType.GoldMine, name: 'Gold Mine', description: '+15 Gold/tick', 
    costs: { food: 20, wood: 100, gold: 0 }, color: '#eab308', icon: 'Pickaxe', production: { gold: 15 } 
  },
  [BuildingType.LumberCamp]: { 
    type: BuildingType.LumberCamp, name: 'Lumber Camp', description: '+12 Wood/tick', 
    costs: { food: 10, wood: 0, gold: 0 }, color: '#78350f', icon: 'Trees', production: { wood: 12 } 
  },
};