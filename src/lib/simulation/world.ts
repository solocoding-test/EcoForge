import type {
	TerrainCell,
	TerrainType,
	FoodSource,
	WaterSource,
	WorldConfig,
	Organism,
	PopulationDensity,
	PopulationDensityCell
} from '$lib/types';
import { generateTerrainNoise } from '$lib/utils';
import { PRNG } from '$lib/utils/random';
import { clamp } from '$lib/utils/math';

const DEFAULT_CONFIG: WorldConfig = {
	width: 200,
	height: 200,
	terrainSeed: Date.now(),
	foodRegenerationRate: 0.1,
	maxFoodPerCell: 100,
	mutationRate: 0.05,
	crossOverRate: 0.5
};

export class World {
	private _width: number;
	private _height: number;
	private _terrain: TerrainCell[][];
	private _foodSources: Map<string, FoodSource>;
	private _waterSources: Map<string, WaterSource>;
	private _config: WorldConfig;
	private _prng: PRNG;
	
	constructor(config: Partial<WorldConfig> = {}) {
		this._config = { ...DEFAULT_CONFIG, ...config };
		this._width = this._config.width;
		this._height = this._config.height;
		this._prng = new PRNG(this._config.terrainSeed);
		
		this._terrain = this.generateTerrain();
		this._foodSources = new Map();
		this._waterSources = new Map();
		
		this.initializeResources();
	}
	
	private generateTerrain(): TerrainCell[][] {
		const noise = generateTerrainNoise(this._width, this._height, this._config.terrainSeed, 40, 4, 0.5);
		const terrain: TerrainCell[][] = [];
		
		for (let y = 0; y < this._height; y++) {
			terrain[y] = [];
			for (let x = 0; x < this._width; x++) {
				const value = noise[y][x];
				let type: TerrainType;
				let walkable: boolean;
				
				if (value < 0.25) {
					type = 'water' as TerrainType;
					walkable = false;
				} else if (value < 0.8) {
					type = 'plain' as TerrainType;
					walkable = true;
				} else {
					type = 'mountain' as TerrainType;
					walkable = false;
				}
				
				terrain[y][x] = {
					type,
					elevation: value,
					walkable
				};
			}
		}
		
		return terrain;
	}
	
	private initializeResources(): void {
		for (let y = 0; y < this._height; y++) {
			for (let x = 0; x < this._width; x++) {
				const cell = this._terrain[y][x];
				
				if (cell.type === 'plain' && this._prng.next() < 0.05) {
					const foodId = `food_${x}_${y}`;
					this._foodSources.set(foodId, {
						id: foodId,
						x,
						y,
						amount: this._prng.nextFloat(20, this._config.maxFoodPerCell),
						maxAmount: this._config.maxFoodPerCell,
						regenerationRate: this._config.foodRegenerationRate,
						type: 'plant'
					});
				}
				
				if (cell.type === 'water' && this._prng.next() < 0.2) {
					const waterId = `water_${x}_${y}`;
					this._waterSources.set(waterId, {
						id: waterId,
						x,
						y,
						amount: 100,
						maxAmount: 100,
						regenerationRate: 0.5
					});
				}
			}
		}
	}
	
	isWalkable(x: number, y: number): boolean {
		const gridX = Math.floor(x);
		const gridY = Math.floor(y);
		
		if (gridX < 0 || gridX >= this._width || gridY < 0 || gridY >= this._height) {
			return false;
		}
		
		return this._terrain[gridY][gridX].walkable;
	}
	
	getTerrainAt(x: number, y: number): TerrainCell {
		const gridX = Math.max(0, Math.min(this._width - 1, Math.floor(x)));
		const gridY = Math.max(0, Math.min(this._height - 1, Math.floor(y)));
		return this._terrain[gridY][gridX];
	}
	
	findNearestWalkable(x: number, y: number, maxRadius: number = 20): { x: number; y: number } | null {
		if (this.isWalkable(x, y)) {
			return { x, y };
		}
		
		for (let radius = 1; radius <= maxRadius; radius++) {
			for (let dx = -radius; dx <= radius; dx++) {
				for (let dy = -radius; dy <= radius; dy++) {
					if (Math.abs(dx) === radius || Math.abs(dy) === radius) {
						const checkX = x + dx;
						const checkY = y + dy;
						if (this.isWalkable(checkX, checkY)) {
							return { x: checkX, y: checkY };
						}
					}
				}
			}
		}
		
		return null;
	}
	
	getFoodSourcesInRadius(x: number, y: number, radius: number): FoodSource[] {
		const results: FoodSource[] = [];
		
		for (const food of this._foodSources.values()) {
			if (food.amount > 0) {
				const dx = food.x - x;
				const dy = food.y - y;
				if (dx * dx + dy * dy <= radius * radius) {
					results.push(food);
				}
			}
		}
		
		return results;
	}
	
	getWaterSourcesInRadius(x: number, y: number, radius: number): WaterSource[] {
		const results: WaterSource[] = [];
		
		for (const water of this._waterSources.values()) {
			if (water.amount > 0) {
				const dx = water.x - x;
				const dy = water.y - y;
				if (dx * dx + dy * dy <= radius * radius) {
					results.push(water);
				}
			}
		}
		
		return results;
	}
	
	consumeFood(foodId: string, amount: number): number {
		const food = this._foodSources.get(foodId);
		if (!food) return 0;
		
		const consumed = Math.min(amount, food.amount);
		food.amount -= consumed;
		return consumed;
	}
	
	regenerateResources(): void {
		for (const food of this._foodSources.values()) {
			food.amount = clamp(
				food.amount + food.regenerationRate,
				0,
				food.maxAmount
			);
		}
		
		for (const water of this._waterSources.values()) {
			water.amount = clamp(
				water.amount + water.regenerationRate,
				0,
				water.maxAmount
			);
		}
	}
	
	calculatePopulationDensity(organisms: Map<string, Organism>, gridSize: number = 10): PopulationDensity {
		const densityWidth = Math.ceil(this._width / gridSize);
		const densityHeight = Math.ceil(this._height / gridSize);
		
		const cells: PopulationDensityCell[][] = [];
		
		for (let y = 0; y < densityHeight; y++) {
			cells[y] = [];
			for (let x = 0; x < densityWidth; x++) {
				cells[y][x] = { count: 0, meanFitness: 0 };
			}
		}
		
		for (const org of organisms.values()) {
			if (!org.isAlive) continue;
			
			const dx = Math.floor(org.x / gridSize);
			const dy = Math.floor(org.y / gridSize);
			
			if (dx >= 0 && dx < densityWidth && dy >= 0 && dy < densityHeight) {
				cells[dy][dx].count++;
				const fitness = org.energy / org.maxEnergy;
				cells[dy][dx].meanFitness += fitness;
			}
		}
		
		for (let y = 0; y < densityHeight; y++) {
			for (let x = 0; x < densityWidth; x++) {
				if (cells[y][x].count > 0) {
					cells[y][x].meanFitness /= cells[y][x].count;
				}
			}
		}
		
		return {
			width: densityWidth,
			height: densityHeight,
			cells
		};
	}
	
	get width(): number {
		return this._width;
	}
	
	get height(): number {
		return this._height;
	}
	
	get terrain(): TerrainCell[][] {
		return this._terrain;
	}
	
	get foodSources(): Map<string, FoodSource> {
		return this._foodSources;
	}
	
	get waterSources(): Map<string, WaterSource> {
		return this._waterSources;
	}
	
	get config(): WorldConfig {
		return { ...this._config };
	}
}
