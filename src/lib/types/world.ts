export enum TerrainType {
	Water = 'water',
	Plain = 'plain',
	Mountain = 'mountain'
}

export interface TerrainCell {
	type: TerrainType;
	elevation: number;
	walkable: boolean;
}

export interface FoodSource {
	id: string;
	x: number;
	y: number;
	amount: number;
	maxAmount: number;
	regenerationRate: number;
	type: 'plant' | 'animal';
}

export interface WaterSource {
	id: string;
	x: number;
	y: number;
	amount: number;
	maxAmount: number;
	regenerationRate: number;
}

export interface WorldConfig {
	width: number;
	height: number;
	terrainSeed: number;
	foodRegenerationRate: number;
	maxFoodPerCell: number;
	mutationRate: number;
	crossOverRate: number;
}

export interface WorldSnapshot {
	tick: number;
	terrain: TerrainCell[][];
	foodSources: FoodSource[];
	waterSources: WaterSource[];
	config: WorldConfig;
}

export interface WorldDiff {
	tick: number;
	terrainChanges: Map<string, TerrainCell>;
	foodChanges: Map<string, Partial<FoodSource>>;
	waterChanges: Map<string, Partial<WaterSource>>;
}

export interface PopulationDensityCell {
	count: number;
	meanFitness: number;
}

export interface PopulationDensity {
	width: number;
	height: number;
	cells: PopulationDensityCell[][];
}
