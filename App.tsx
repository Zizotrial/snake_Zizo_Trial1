import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Grid, BuildingType, Resources, AIGoal, NewsItem, Unit, UnitType } from './types';
import { GRID_SIZE, BUILDINGS, TICK_RATE_MS, SOLDIER_TRAIN_COST, BUILDING_MAX_HEALTH, UNIT_MAX_HEALTH, TRAINING_TIME_MS } from './constants';
import IsoMap from './components/IsoMap';
import { Wheat, Trees, Coins, Castle, Swords, Sprout, Pickaxe, Trash2, LucideIcon, Scroll, Newspaper, CheckCircle2, ShieldAlert, Users, RefreshCcw } from 'lucide-react';
import { generateCityGoal, generateNewsEvent } from './services/geminiService';

const IconMap: Record<string, LucideIcon> = {
  Wheat,
  Trees,
  Coins,
  Castle,
  Swords,
  Sprout,
  Pickaxe,
  Trash2
};

export default function App() {
  const [resources, setResources] = useState<Resources>({ food: 500, wood: 500, gold: 100 });
  const [selectedTool, setSelectedTool] = useState<BuildingType>(BuildingType.TownCenter);
  const [grid, setGrid] = useState<Grid>(() => 
    Array.from({ length: GRID_SIZE }, (_, y) => 
      Array.from({ length: GRID_SIZE }, (_, x) => ({ x, y, buildingType: BuildingType.None, variant: 0, health: BUILDING_MAX_HEALTH }))
    )
  );
  const [units, setUnits] = useState<Unit[]>([]);
  const [goal, setGoal] = useState<AIGoal | null>(null);
  const [news, setNews] = useState<NewsItem[]>([]);
  const [isInvasionActive, setIsInvasionActive] = useState(false);
  const [enemiesDefeated, setEnemiesDefeated] = useState(0);
  const [difficultyLevel, setDifficultyLevel] = useState(1);
  const [isGameOver, setIsGameOver] = useState(false);
  const gridRef = useRef(grid);
  const gameStartTime = useRef(Date.now());
  const lastInvasionTime = useRef(Date.now());

  useEffect(() => {
    const diffTimer = setInterval(() => {
      const elapsedMinutes = Math.floor((Date.now() - gameStartTime.current) / 60000);
      setDifficultyLevel(1 + elapsedMinutes);
    }, 10000);
    return () => clearInterval(diffTimer);
  }, []);

  useEffect(() => {
    gridRef.current = grid;
  }, [grid]);

  // Game Over Check
  useEffect(() => {
    if (isGameOver) return;
    
    const checkTimer = setInterval(() => {
      const soldierCount = units.filter(u => u.type === UnitType.Soldier).length;
      const buildingCount = grid.flat().filter(t => t.buildingType !== BuildingType.None).length;
      const elapsedSeconds = (Date.now() - gameStartTime.current) / 1000;
      
      // Grace period of 180 seconds to build first barracks and train first soldier
      if (elapsedSeconds > 180 && soldierCount === 0) {
        setIsGameOver(true);
        setNews(prev => [{ id: Date.now().toString(), text: "CRITICAL FAILURE: All our troops have fallen! The village has been overrun.", type: 'negative' as const }, ...prev].slice(0, 5));
      }

      // Grace period of 1 second to build the first building
      if (elapsedSeconds > 1 && buildingCount === 0) {
        setIsGameOver(true);
        setNews(prev => [{ id: Date.now().toString(), text: "CRITICAL FAILURE: Our civilization has no foundations! The village is lost.", type: 'negative' as const }, ...prev].slice(0, 5));
      }
    }, 2000);
    
    return () => clearInterval(checkTimer);
  }, [units, grid, isGameOver]);

  const resetGame = () => {
    setResources({ food: 500, wood: 500, gold: 100 });
    setGrid(Array.from({ length: GRID_SIZE }, (_, y) => 
      Array.from({ length: GRID_SIZE }, (_, x) => ({ x, y, buildingType: BuildingType.None, variant: 0, health: BUILDING_MAX_HEALTH }))
    ));
    setUnits([]);
    setGoal(null);
    setNews([]);
    setIsInvasionActive(false);
    setEnemiesDefeated(0);
    setDifficultyLevel(1);
    setIsGameOver(false);
    gameStartTime.current = Date.now();
    lastInvasionTime.current = Date.now();
  };

  // Game Loop: Gather Resources
  useEffect(() => {
    const timer = setInterval(() => {
      if (isGameOver) return;
      setResources(prev => {
        const next = { ...prev };
        gridRef.current.flat().forEach(tile => {
          const prod = BUILDINGS[tile.buildingType].production;
          if (prod.food) next.food += prod.food;
          if (prod.wood) next.wood += prod.wood;
          if (prod.gold) next.gold += prod.gold;
        });
        return next;
      });
    }, TICK_RATE_MS);
    return () => clearInterval(timer);
  }, []);

  // Main Game Tick (Combat, Movement, Training)
  useEffect(() => {
    const tickTimer = setInterval(() => {
      if (isGameOver) return;
      const now = Date.now();
      const elapsedMinutes = (now - gameStartTime.current) / 60000;
      const difficultyFactor = 1 + (elapsedMinutes * 0.2); // +20% power per minute

      // 1. Update Units (Combat & Movement)
      setUnits(prevUnits => {
        const nextUnits = prevUnits.map(u => ({ ...u, position: [...u.position] as [number, number] }));
        const enemies = nextUnits.filter(u => u.type === UnitType.Enemy);
        const soldiers = nextUnits.filter(u => u.type === UnitType.Soldier);

        // Move Soldiers towards nearest enemy
        soldiers.forEach(s => {
          if (enemies.length > 0) {
            const nearestEnemy = enemies.reduce((prev, curr) => {
              const d1 = Math.hypot(prev.position[0] - s.position[0], prev.position[1] - s.position[1]);
              const d2 = Math.hypot(curr.position[0] - s.position[0], curr.position[1] - s.position[1]);
              return d1 < d2 ? prev : curr;
            });

            const dx = nearestEnemy.position[0] - s.position[0];
            const dy = nearestEnemy.position[1] - s.position[1];
            const dist = Math.hypot(dx, dy);

            if (dist > 0.5) {
              s.position[0] += (dx / dist) * 0.12;
              s.position[1] += (dy / dist) * 0.12;
            } else {
              // Attack enemy
              nearestEnemy.health -= 10;
            }
          }
        });

        // Move Enemies towards nearest building or soldier
        const buildingDamage: Record<string, number> = {};
        enemies.forEach(e => {
          const buildings = gridRef.current.flat().filter(t => t.buildingType !== BuildingType.None);
          const targets: { x: number, y: number, isBuilding: boolean, ref?: Unit }[] = [
            ...buildings.map(b => ({ x: b.x, y: b.y, isBuilding: true })),
            ...soldiers.map(s => ({ x: s.position[0], y: s.position[1], isBuilding: false, ref: s }))
          ];

          if (targets.length > 0) {
            const nearestTarget = targets.reduce((prev, curr) => {
              const d1 = Math.hypot(prev.x - e.position[0], prev.y - e.position[1]);
              const d2 = Math.hypot(curr.x - e.position[0], curr.y - e.position[1]);
              return d1 < d2 ? prev : curr;
            });

            const dx = nearestTarget.x - e.position[0];
            const dy = nearestTarget.y - e.position[1];
            const dist = Math.hypot(dx, dy);

            if (dist > 0.5) {
              e.position[0] += (dx / dist) * 0.1;
              e.position[1] += (dy / dist) * 0.1;
            } else {
              if (nearestTarget.isBuilding) {
                // Collect building damage
                const key = `${nearestTarget.x},${nearestTarget.y}`;
                buildingDamage[key] = (buildingDamage[key] || 0) + 5 * difficultyFactor;
              } else if (nearestTarget.ref) {
                // Attack soldier
                nearestTarget.ref.health -= 8 * difficultyFactor;
              }
            }
          }
        });

        // 2. Update Training Progress & Apply Building Damage
        setGrid(prevGrid => {
          let spawned = false;
          const nextGrid = prevGrid.map(row => row.map(tile => {
            let nextTile = { ...tile };
            
            // Apply damage
            const key = `${tile.x},${tile.y}`;
            if (buildingDamage[key]) {
              nextTile.health -= buildingDamage[key];
              if (nextTile.health <= 0) {
                const oldName = BUILDINGS[nextTile.buildingType].name;
                nextTile.buildingType = BuildingType.None;
                nextTile.health = BUILDING_MAX_HEALTH;
                nextTile.trainingProgress = undefined;
                setNews(prev => [{ id: Date.now().toString(), text: `Our ${oldName} has been destroyed!`, type: 'negative' as const }, ...prev].slice(0, 5));
              }
            }

            // Update training
            if (nextTile.buildingType === BuildingType.Barracks && nextTile.trainingProgress !== undefined && nextTile.trainingProgress < 100) {
              const nextProgress = nextTile.trainingProgress + (100 / (TRAINING_TIME_MS / 100));
              if (nextProgress >= 100) {
                spawned = true;
                setUnits(prev => [...prev, {
                  id: `soldier-${Date.now()}-${Math.random()}`,
                  type: UnitType.Soldier,
                  position: [nextTile.x, nextTile.y],
                  health: UNIT_MAX_HEALTH
                }]);
                nextTile.trainingProgress = undefined;
              } else {
                nextTile.trainingProgress = nextProgress;
              }
            }

            return nextTile;
          }));
          
          if (spawned) {
            setNews(prev => [{ id: Date.now().toString(), text: "A soldier has completed training!", type: 'positive' as const }, ...prev].slice(0, 5));
          }
          return nextGrid;
        });

        // Remove dead units
        const deadEnemies = nextUnits.filter(u => u.type === UnitType.Enemy && u.health <= 0);
        if (deadEnemies.length > 0) {
          setEnemiesDefeated(prev => prev + deadEnemies.length);
        }

        return nextUnits.filter(u => u.health > 0);
      });
    }, 100);

    return () => clearInterval(tickTimer);
  }, [isGameOver]);

  // Invasion Spawner
  useEffect(() => {
    const invasionCheck = setInterval(() => {
      if (isGameOver) return;
      const now = Date.now();
      const elapsedMinutes = (now - gameStartTime.current) / 60000;
      
      // Base delay is 45s, reduces by 5s per minute, minimum 15s
      const currentInvasionDelay = Math.max(15000, 45000 - (elapsedMinutes * 5000));
      
      if (now - lastInvasionTime.current > currentInvasionDelay && !isInvasionActive) {
        setIsInvasionActive(true);
        lastInvasionTime.current = now;
        
        setNews(prev => [{ id: Date.now().toString(), text: "INVASION! Enemies are approaching from the borders!", type: 'warning' as const }, ...prev].slice(0, 5));

        // Base 3-6 enemies, +1 enemy per minute
        const numEnemies = 3 + Math.floor(Math.random() * 3) + Math.floor(elapsedMinutes);
        const newEnemies: Unit[] = Array.from({ length: numEnemies }).map((_, i) => {
          const side = Math.floor(Math.random() * 4);
          let x = 0, y = 0;
          if (side === 0) { x = Math.random() * GRID_SIZE; y = 0; }
          else if (side === 1) { x = GRID_SIZE; y = Math.random() * GRID_SIZE; }
          else if (side === 2) { x = Math.random() * GRID_SIZE; y = GRID_SIZE; }
          else { x = 0; y = Math.random() * GRID_SIZE; }

          return {
            id: `enemy-${Date.now()}-${i}`,
            type: UnitType.Enemy,
            position: [x, y],
            health: UNIT_MAX_HEALTH + (elapsedMinutes * 10) // +10 HP per minute
          };
        });

        setUnits(prev => [...prev, ...newEnemies]);
      }

      // Check if invasion is over
      setUnits(prev => {
        const enemiesLeft = prev.filter(u => u.type === UnitType.Enemy).length;
        if (enemiesLeft === 0 && isInvasionActive) {
          setIsInvasionActive(false);
          setNews(prevNews => [{ id: Date.now().toString(), text: "The invaders have been repelled!", type: 'positive' as const }, ...prevNews].slice(0, 5));
        }
        return prev;
      });

    }, 5000);

    return () => clearInterval(invasionCheck);
  }, [isInvasionActive]);

  // AI Advisor: Goals and News
  useEffect(() => {
    const fetchGoal = async () => {
      const newGoal = await generateCityGoal(resources, grid);
      if (newGoal) setGoal(newGoal);
    };
    if (!goal) fetchGoal();

    const newsTimer = setInterval(async () => {
      const event = await generateNewsEvent(resources, null, difficultyLevel);
      if (event) setNews(prev => [event, ...prev].slice(0, 5));
    }, 15000);

    return () => clearInterval(newsTimer);
  }, [goal, resources, grid, difficultyLevel]);

  // Goal Checking
  useEffect(() => {
    if (!goal || goal.completed) return;

    let isMet = false;
    if (goal.targetType === 'building_count' && goal.buildingType) {
      const count = grid.flat().filter(t => t.buildingType === goal.buildingType).length;
      if (count >= goal.targetValue) isMet = true;
    } else if (goal.targetType === 'enemy_defeat') {
      if (enemiesDefeated >= goal.targetValue) isMet = true;
    } else {
      const val = resources[goal.targetType as keyof Resources];
      if (val >= goal.targetValue) isMet = true;
    }

    if (isMet) {
      setGoal(prev => prev ? { ...prev, completed: true } : null);
      setResources(prev => ({
        food: prev.food + (goal.reward.food || 0),
        wood: prev.wood + (goal.reward.wood || 0),
        gold: prev.gold + (goal.reward.gold || 0),
      }));
      // Clear goal after 5 seconds
      setTimeout(() => setGoal(null), 5000);
    }
  }, [grid, resources, goal, enemiesDefeated]);

  const handleTileClick = (x: number, y: number) => {
    if (isGameOver) return;
    const tile = grid[y][x];
    
    // If clicking on a Barracks, train a soldier
    if (tile.buildingType === BuildingType.Barracks) {
      if (tile.trainingProgress !== undefined) {
        setNews(prev => [{ id: Date.now().toString(), text: "This barracks is already training a soldier!", type: 'neutral' as const }, ...prev].slice(0, 5));
        return;
      }
      if (resources.food >= SOLDIER_TRAIN_COST.food && resources.gold >= SOLDIER_TRAIN_COST.gold) {
        setResources(prev => ({
          ...prev,
          food: prev.food - SOLDIER_TRAIN_COST.food,
          gold: prev.gold - SOLDIER_TRAIN_COST.gold
        }));
        setGrid(prevGrid => {
          const nextGrid = [...prevGrid];
          nextGrid[y][x] = { ...tile, trainingProgress: 0 };
          return nextGrid;
        });
        setNews(prev => [{ id: Date.now().toString(), text: "Training started at the barracks...", type: 'neutral' as const }, ...prev].slice(0, 5));
      } else {
        setNews(prev => [{ id: Date.now().toString(), text: "Not enough resources to train a soldier!", type: 'warning' as const }, ...prev].slice(0, 5));
      }
      return;
    }

    const config = BUILDINGS[selectedTool];
    
    // Check if affordable
    if (resources.food >= config.costs.food && resources.wood >= config.costs.wood && resources.gold >= config.costs.gold) {
      setResources(prev => ({
        food: prev.food - config.costs.food,
        wood: prev.wood - config.costs.wood,
        gold: prev.gold - config.costs.gold
      }));
      
      const newGrid = [...grid];
      newGrid[y][x] = { ...newGrid[y][x], buildingType: selectedTool, health: BUILDING_MAX_HEALTH };
      setGrid(newGrid);
    }
  };

  const soldierCount = units.filter(u => u.type === UnitType.Soldier).length;
  const enemyCount = units.filter(u => u.type === UnitType.Enemy).length;

  return (
    <div className="w-screen h-screen overflow-hidden font-serif">
      <IsoMap grid={grid} units={units} onTileClick={handleTileClick} />
      
      {/* Top Resource Bar */}
      <div className="absolute top-0 left-0 w-full p-4 flex gap-8 bg-black/60 backdrop-blur-md text-white border-b border-yellow-600/50 shadow-lg z-10">
        <div className="flex items-center gap-2 px-3 py-1 bg-white/5 rounded-full border border-white/10">
          <Wheat size={18} className="text-green-400" />
          <span className="text-green-400 font-bold tabular-nums">{resources.food}</span>
        </div>
        <div className="flex items-center gap-2 px-3 py-1 bg-white/5 rounded-full border border-white/10">
          <Trees size={18} className="text-orange-400" />
          <span className="text-orange-400 font-bold tabular-nums">{resources.wood}</span>
        </div>
        <div className="flex items-center gap-2 px-3 py-1 bg-white/5 rounded-full border border-white/10">
          <Coins size={18} className="text-yellow-400" />
          <span className="text-yellow-400 font-bold tabular-nums">{resources.gold}</span>
        </div>
        <div className="flex items-center gap-2 px-3 py-1 bg-red-900/20 rounded-full border border-red-500/30">
          <ShieldAlert size={18} className="text-red-500" />
          <span className="text-red-500 font-bold tabular-nums">Difficulty: {difficultyLevel}</span>
        </div>
        <div className="flex items-center gap-2 px-3 py-1 bg-orange-900/20 rounded-full border border-orange-500/30">
          <Swords size={18} className="text-orange-500" />
          <span className="text-orange-500 font-bold tabular-nums">{enemiesDefeated} Defeated</span>
        </div>
        <div className="flex items-center gap-2 px-3 py-1 bg-white/5 rounded-full border border-white/10 ml-auto">
          <Users size={18} className="text-blue-400" />
          <span className="text-blue-400 font-bold tabular-nums">{soldierCount}</span>
        </div>
        {enemyCount > 0 && (
          <div className="flex items-center gap-2 px-3 py-1 bg-red-900/40 rounded-full border border-red-500/50 animate-pulse">
            <ShieldAlert size={18} className="text-red-500" />
            <span className="text-red-500 font-bold tabular-nums">{enemyCount}</span>
          </div>
        )}
      </div>

      {/* Side Advisor Panel */}
      <div className="absolute top-20 right-6 w-72 flex flex-col gap-4 z-10">
        {/* Current Goal */}
        {goal && (
          <div className={`p-4 rounded-2xl border-2 backdrop-blur-xl transition-all duration-500 ${
            goal.completed ? 'bg-green-900/40 border-green-500/50' : 'bg-slate-900/80 border-yellow-600/30'
          }`}>
            <div className="flex items-center gap-2 mb-2 text-yellow-500 font-black text-xs uppercase tracking-widest">
              <Scroll size={14} />
              Tribal Mandate
            </div>
            <p className="text-sm text-slate-200 leading-relaxed italic">"{goal.description}"</p>
            <div className="mt-3 flex items-center justify-between">
              <div className="text-[10px] font-bold text-slate-400 uppercase">Reward:</div>
              <div className="flex gap-2 text-[10px] font-bold text-green-400">
                {goal.reward.food && <span>🌾{goal.reward.food}</span>}
                {goal.reward.wood && <span>🪵{goal.reward.wood}</span>}
                {goal.reward.gold && <span>💰{goal.reward.gold}</span>}
              </div>
            </div>
            {goal.completed && (
              <div className="mt-2 flex items-center gap-2 text-green-400 text-xs font-bold animate-pulse">
                <CheckCircle2 size={14} /> Goal Fulfilled!
              </div>
            )}
          </div>
        )}

        {/* News Feed */}
        <div className="p-4 bg-slate-900/60 backdrop-blur-md rounded-2xl border border-white/10 max-h-64 overflow-hidden">
          <div className="flex items-center gap-2 mb-3 text-slate-400 font-black text-[10px] uppercase tracking-widest">
            <Newspaper size={12} />
            Village Chronicles
          </div>
          <div className="flex flex-col gap-3">
            {news.map(item => (
              <div key={item.id} className={`text-xs leading-snug p-2 rounded-lg border-l-2 ${
                item.type === 'positive' ? 'text-green-200 border-green-500 bg-green-500/5' :
                item.type === 'negative' ? 'text-red-200 border-red-500 bg-red-500/5' :
                'text-slate-300 border-slate-500 bg-slate-500/5'
              }`}>
                {item.text}
              </div>
            ))}
            {news.length === 0 && <div className="text-xs text-slate-500 italic">The fires burn low... quiet nights.</div>}
          </div>
        </div>
      </div>

      {/* Bottom Building Menu */}
      <div className="absolute bottom-6 left-1/2 -translate-x-1/2 flex gap-3 p-3 bg-slate-900/95 rounded-3xl border-2 border-yellow-700 shadow-2xl backdrop-blur-sm">
        {Object.values(BuildingType).map(type => {
          const config = BUILDINGS[type];
          const Icon = IconMap[config.icon];
          return (
            <button 
              key={type}
              onClick={() => !isGameOver && setSelectedTool(type)}
              disabled={isGameOver}
              className={`group relative flex flex-col items-center gap-1 px-4 py-3 rounded-2xl transition-all duration-300 ${
                selectedTool === type 
                ? 'bg-yellow-600 text-white scale-110 shadow-lg shadow-yellow-900/40' 
                : 'bg-slate-800/50 text-slate-400 hover:bg-slate-800 hover:text-slate-200'
              } ${isGameOver ? 'opacity-50 cursor-not-allowed' : ''}`}
            >
              {Icon && <Icon size={20} className={selectedTool === type ? 'text-white' : 'text-slate-500 group-hover:text-slate-300'} />}
              <span className="text-[10px] font-black uppercase tracking-tighter">{config.name}</span>
              
              {/* Tooltip for costs */}
              {type !== BuildingType.None && (
                <div className="absolute bottom-full mb-4 left-1/2 -translate-x-1/2 opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity duration-300">
                  <div className="bg-slate-900 text-white text-[10px] p-2 rounded-lg border border-slate-700 shadow-xl whitespace-nowrap flex flex-col gap-1">
                    <div className="font-bold text-yellow-500 mb-1">{config.name}</div>
                    {config.costs.food > 0 && <div className="flex items-center gap-1">🌾 {config.costs.food}</div>}
                    {config.costs.wood > 0 && <div className="flex items-center gap-1">🪵 {config.costs.wood}</div>}
                    {config.costs.gold > 0 && <div className="flex items-center gap-1">💰 {config.costs.gold}</div>}
                    {type === BuildingType.Barracks && (
                      <div className="mt-2 pt-2 border-t border-slate-700 text-blue-400">
                        <div className="font-bold">Train Soldier:</div>
                        <div>🌾 {SOLDIER_TRAIN_COST.food} 💰 {SOLDIER_TRAIN_COST.gold}</div>
                      </div>
                    )}
                    <div className="text-slate-400 italic mt-1">{config.description}</div>
                  </div>
                </div>
              )}
            </button>
          );
        })}
      </div>

      {/* Game Over Modal */}
      {isGameOver && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-xl animate-in fade-in duration-700">
          <div className="max-w-md w-full p-8 bg-slate-900 rounded-[3rem] border-4 border-red-600/50 shadow-[0_0_100px_rgba(220,38,38,0.3)] text-center transform animate-in zoom-in-95 duration-500">
            <div className="w-24 h-24 bg-red-600/20 rounded-full flex items-center justify-center mx-auto mb-6 border-2 border-red-500/50">
              <ShieldAlert size={48} className="text-red-500 animate-pulse" />
            </div>
            <h2 className="text-4xl font-black text-white mb-2 uppercase tracking-tighter italic">Village Overrun</h2>
            <p className="text-slate-400 mb-8 leading-relaxed">
              Your defenses have crumbled. Without soldiers to hold the line, the ancient metropolis has fallen into ruin.
            </p>
            
            <div className="grid grid-cols-2 gap-4 mb-8">
              <div className="bg-white/5 p-4 rounded-2xl border border-white/10">
                <div className="text-[10px] font-bold text-slate-500 uppercase mb-1">Difficulty Reached</div>
                <div className="text-2xl font-black text-white italic">{difficultyLevel}</div>
              </div>
              <div className="bg-white/5 p-4 rounded-2xl border border-white/10">
                <div className="text-[10px] font-bold text-slate-500 uppercase mb-1">Enemies Defeated</div>
                <div className="text-2xl font-black text-orange-500 italic">{enemiesDefeated}</div>
              </div>
            </div>

            <button 
              onClick={resetGame}
              className="w-full py-4 bg-gradient-to-r from-red-600 to-orange-600 hover:from-red-500 hover:to-orange-500 text-white font-black rounded-2xl transition-all duration-300 flex items-center justify-center gap-3 shadow-lg shadow-red-900/40 group"
            >
              <RefreshCcw size={20} className="group-hover:rotate-180 transition-transform duration-500" />
              REBUILD CIVILIZATION
            </button>
          </div>
        </div>
      )}
    </div>
  );
}