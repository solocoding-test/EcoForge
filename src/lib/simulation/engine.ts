import type {
	Organism,
	OrganismSnapshot,
	OrganismDiff,
	OrganismDetailResponse,
	SimulationConfig,
	SimulationStats,
	DiffBatch,
	WorldSnapshot,
	SnapshotPayload,
	BehaviorState,
	Sex,
	Genome
} from '$lib/types';
import { BehaviorState as BehaviorStateEnum, Sex as SexEnum } from '$lib/types';
import { World } from './world';
import { PhylogenyManager } from './phylogeny';
import { SpatialGrid } from '$lib/utils/spatialIndex';
import { PRNG, generateId, breed, distance, distanceSquared, clamp } from '$lib/utils';

const DEFAULT_SIMULATION_CONFIG: SimulationConfig = {
	width: 200,
	height: 200,
	terrainSeed: Date.now(),
	foodRegenerationRate: 0.1,
	maxFoodPerCell: 100,
	mutationRate: 0.05,
	crossOverRate: 0.5,
	tickRate: 30,
	maxOrganisms: 5000,
	initialPopulation: 100,
	sharedMemory: false
};

export class SimulationEngine {
	private _world: World;
	private _organisms: Map<string, Organism>;
	private _deadOrganisms: Map<string, Organism>;
	private _spatialIndex: SpatialGrid;
	private _phylogeny: PhylogenyManager;
	private _prng: PRNG;
	
	private _config: SimulationConfig;
	private _tick: number;
	private _isRunning: boolean;
	private _isPaused: boolean;
	
	private _stats: SimulationStats;
	private _history: Array<{ tick: number; population: number; meanFitness: number }>;
	private _organismHistory: Map<string, OrganismSnapshot>;
	
	constructor(config: Partial<SimulationConfig> = {}) {
		this._config = { ...DEFAULT_SIMULATION_CONFIG, ...config };
		this._prng = new PRNG(this._config.terrainSeed);
		
		this._world = new World(this._config);
		this._organisms = new Map();
		this._deadOrganisms = new Map();
		this._spatialIndex = new SpatialGrid(20);
		this._phylogeny = new PhylogenyManager();
		
		this._tick = 0;
		this._isRunning = false;
		this._isPaused = false;
		
		this._stats = this.createEmptyStats();
		this._history = [];
		this._organismHistory = new Map();
		
		this.initializePopulation();
	}
	
	private createEmptyStats(): SimulationStats {
		return {
			tick: 0,
			elapsedTime: 0,
			population: {
				total: 0,
				bySpecies: new Map(),
				bornThisTick: 0,
				diedThisTick: 0
			},
			energy: {
				total: 0,
				mean: 0,
				std: 0
			},
			genetics: {
				diversity: 0,
				meanFitness: 0
			},
			phylogeny: {
				extantSpecies: 0,
				extinctSpecies: 0,
				totalSpecies: 0,
				eventsThisTick: []
			}
		};
	}
	
	private initializePopulation(): void {
		const rootGenome = {
			...this._prng.choose([
				{ speed: 1.0, metabolicRate: 0.1, herbivoryPreference: 0.7, carnivoryPreference: 0.3 },
				{ speed: 1.5, metabolicRate: 0.15, herbivoryPreference: 0.3, carnivoryPreference: 0.7 },
				{ speed: 0.8, metabolicRate: 0.05, herbivoryPreference: 1.0, carnivoryPreference: 0.0 }
			]),
			id: 'root_genome',
			perceptionRadius: 5,
			reproductionThreshold: 150,
			matingPreference: 0.5,
			aggression: 0.2,
			explorationBias: 0,
			bodySize: 1.0
		};
		
		const rootSpecies = this._phylogeny.createRootSpecies(rootGenome);
		
		for (let i = 0; i < this._config.initialPopulation; i++) {
			this.spawnOrganism(rootSpecies.id, rootGenome);
		}
	}

	private spawnOrganism(
		speciesId: string,
		baseGenome?: Genome,
		parent1?: Organism,
		parent2?: Organism
	): Organism {
		let genome: Genome;
		if (parent1 && parent2) {
			genome = breed(
				parent1.genome,
				parent2.genome,
				this._config.mutationRate,
				0.1,
				this._config.crossOverRate,
				undefined,
				this._prng
			);
		} else if (baseGenome) {
			genome = {
				...baseGenome,
				id: generateId()
			};
		} else {
			genome = {
				id: generateId(),
				speed: 1.0,
				perceptionRadius: 5,
				metabolicRate: 0.1,
				herbivoryPreference: 0.7,
				carnivoryPreference: 0.3,
				reproductionThreshold: 150,
				matingPreference: 0.5,
				aggression: 0.2,
				explorationBias: 0,
				bodySize: 1.0
			};
		}
		
		let x: number;
		let y: number;
		
		if (parent1) {
			x = parent1.x + this._prng.nextFloat(-5, 5);
			y = parent1.y + this._prng.nextFloat(-5, 5);
		} else {
			do {
				x = this._prng.nextFloat(10, this._config.width - 10);
				y = this._prng.nextFloat(10, this._config.height - 10);
			} while (!this._world.isWalkable(x, y));
		}
		
		const walkable = this._world.findNearestWalkable(x, y);
		if (walkable) {
			x = walkable.x;
			y = walkable.y;
		}
		
		const organism: Organism = {
			id: generateId(),
			speciesId,
			x,
			y,
			genome,
			energy: this._prng.nextFloat(50, 100),
			maxEnergy: 200 + genome.bodySize * 50,
			age: 0,
			maxAge: this._prng.nextInt(200, 500),
			sex: this._prng.next() < 0.5 ? SexEnum.Male : SexEnum.Female,
			generation: parent1 ? Math.max(parent1.generation, parent2?.generation || 0) + 1 : 0,
			parentIds: parent1 && parent2 ? [parent1.id, parent2.id] : null,
			birthTick: this._tick,
			deathTick: null,
			isAlive: true,
			isReadyToMate: false,
			currentState: BehaviorStateEnum.Idle,
			behaviorLog: [],
			targetX: null,
			targetY: null,
			targetOrganismId: null
		};
		
		if (parent1 && parent2) {
			organism.speciesId = this._phylogeny.determineSpecies(organism, parent1, parent2);
		}
		
		this._organisms.set(organism.id, organism);
		this._spatialIndex.insert(organism);
		this._phylogeny.registerOrganism(organism);
		this._organismHistory.set(organism.id, this.createSnapshot(organism));
		
		return organism;
	}
	
	private createSnapshot(org: Organism): OrganismSnapshot {
		return {
			id: org.id,
			speciesId: org.speciesId,
			x: org.x,
			y: org.y,
			genome: { ...org.genome },
			energy: org.energy,
			maxEnergy: org.maxEnergy,
			age: org.age,
			maxAge: org.maxAge,
			sex: org.sex,
			generation: org.generation,
			parentIds: org.parentIds,
			birthTick: org.birthTick,
			isAlive: org.isAlive,
			currentState: org.currentState
		};
	}
	
	step(): DiffBatch {
		if (this._isPaused) {
			return this.createEmptyDiffBatch();
		}
		
		this._tick++;
		
		const diffs: OrganismDiff[] = [];
		const newOrganisms: OrganismSnapshot[] = [];
		const deadOrganisms: string[] = [];
		let bornThisTick = 0;
		let diedThisTick = 0;
		
		for (const organism of this._organisms.values()) {
			if (!organism.isAlive) continue;
			
			const changes: OrganismDiff['changes'] = {};
			
			this.processMetabolism(organism, changes);
			
			if (!organism.isAlive) {
				diedThisTick++;
				deadOrganisms.push(organism.id);
				continue;
			}
			
			this.processBehavior(organism, changes);
			
			changes.age = organism.age + 1;
			organism.age++;
			
			if (organism.age >= organism.maxAge) {
				this.killOrganism(organism, 'old_age');
				diedThisTick++;
				deadOrganisms.push(organism.id);
				continue;
			}
			
			if (Object.keys(changes).length > 0) {
				diffs.push({ id: organism.id, changes });
			}
		}
		
		const readyToMate = Array.from(this._organisms.values()).filter(
			(o) => o.isAlive && o.isReadyToMate && o.sex === SexEnum.Female
		);
		
		for (const female of readyToMate) {
			if (this._organisms.size >= this._config.maxOrganisms) break;
			
			const nearbyMales = this._spatialIndex
				.queryRadius(
					female.x,
					female.y,
					female.genome.perceptionRadius,
					this._organisms,
					female.id
				)
				.filter((o) => o.isAlive && o.sex === SexEnum.Male && o.isReadyToMate);
			
			if (nearbyMales.length > 0) {
				const male = this._prng.choose(nearbyMales);
				
				female.energy -= 30;
				male.energy -= 20;
				female.isReadyToMate = false;
				male.isReadyToMate = false;
				
				const child = this.spawnOrganism(female.speciesId, undefined, female, male);
				newOrganisms.push(this.createSnapshot(child));
				bornThisTick++;
				
				diffs.push({
					id: female.id,
					changes: { energy: female.energy, isReadyToMate: false, currentState: BehaviorStateEnum.Idle }
				});
				diffs.push({
					id: male.id,
					changes: { energy: male.energy, isReadyToMate: false, currentState: BehaviorStateEnum.Idle }
				});
			}
		}
		
		for (const deadId of deadOrganisms) {
			const org = this._organisms.get(deadId);
			if (org) {
				this._spatialIndex.remove(deadId);
				this._phylogeny.unregisterOrganism(org, this._tick);
				this._deadOrganisms.set(deadId, org);
				this._organisms.delete(deadId);
			}
		}
		
		this._world.regenerateResources();
		
		this.updateStats(bornThisTick, diedThisTick);
		
		const extantSpecies = this._phylogeny.getExtantSpecies();
		const allSpecies = this._phylogeny.getAllSpecies();
		
		return {
			tick: this._tick,
			organismDiffs: diffs,
			worldDiffs: {
				tick: this._tick,
				terrainChanges: new Map(),
				foodChanges: new Map(),
				waterChanges: new Map()
			},
			newOrganisms,
			deadOrganisms,
			newSpecies: [],
			extinctSpecies: allSpecies.filter((s) => s.isExtinct).map((s) => s.id)
		};
	}
	
	private processMetabolism(organism: Organism, changes: OrganismDiff['changes']): void {
		const baseMetabolism = organism.genome.metabolicRate * organism.genome.bodySize;
		organism.energy -= baseMetabolism;
		
		if (organism.energy <= 0) {
			this.killOrganism(organism, 'starvation');
			changes.isAlive = false;
			changes.deathTick = this._tick;
			return;
		}
		
		if (organism.energy >= organism.genome.reproductionThreshold && organism.age > 50) {
			organism.isReadyToMate = true;
			changes.isReadyToMate = true;
		}
		
		changes.energy = organism.energy;
	}
	
	private processBehavior(organism: Organism, changes: OrganismDiff['changes']): void {
		const perceptionRadius = organism.genome.perceptionRadius;
		const speed = organism.genome.speed;
		
		const nearbyFood = this._world.getFoodSourcesInRadius(organism.x, organism.y, perceptionRadius);
		const nearbyWater = this._world.getWaterSourcesInRadius(organism.x, organism.y, perceptionRadius);
		const nearbyOrganisms = this._spatialIndex.queryRadius(
			organism.x,
			organism.y,
			perceptionRadius,
			this._organisms,
			organism.id
		);
		
		let bestAction: BehaviorState = BehaviorStateEnum.Idle;
		let targetX: number | null = null;
		let targetY: number | null = null;
		let targetOrganismId: string | null = null;
		
		const fitness = organism.energy / organism.maxEnergy;
		const needsFood = fitness < 0.7;
		const needsWater = fitness < 0.5;
		
		if (needsFood && nearbyFood.length > 0) {
			let bestFood = nearbyFood[0];
			let bestScore = -Infinity;
			
			for (const food of nearbyFood) {
				const dist = distance(organism.x, organism.y, food.x, food.y);
				const score = (food.amount / (dist + 1)) * organism.genome.herbivoryPreference;
				
				if (score > bestScore) {
					bestScore = score;
					bestFood = food;
				}
			}
			
			if (bestScore > 0) {
				bestAction = BehaviorStateEnum.Foraging;
				targetX = bestFood.x;
				targetY = bestFood.y;
			}
		}
		
		if (organism.genome.carnivoryPreference > 0.3 && nearbyOrganisms.length > 0) {
			for (const other of nearbyOrganisms) {
				if (other.genome.bodySize < organism.genome.bodySize * 0.7) {
					const dist = distanceSquared(organism.x, organism.y, other.x, other.y);
					if (dist <= 4) {
						organism.energy += other.energy * 0.5;
						this.killOrganism(other, 'predation');
					} else if (organism.genome.aggression > 0.5) {
						bestAction = BehaviorStateEnum.Attacking;
						targetX = other.x;
						targetY = other.y;
						targetOrganismId = other.id;
					}
				}
			}
		}
		
		if (organism.isReadyToMate && nearbyOrganisms.length > 0) {
			const oppositeSex = nearbyOrganisms.filter(
				(o) => o.sex !== organism.sex && o.isReadyToMate
			);
			
			if (oppositeSex.length > 0) {
				const potentialMate = oppositeSex[0];
				bestAction = BehaviorStateEnum.Mating;
				targetX = potentialMate.x;
				targetY = potentialMate.y;
				targetOrganismId = potentialMate.id;
			}
		}
		
		if (bestAction === BehaviorStateEnum.Idle) {
			if (organism.genome.explorationBias > 0) {
				const angle = this._prng.nextFloat(0, Math.PI * 2);
				targetX = organism.x + Math.cos(angle) * 10;
				targetY = organism.y + Math.sin(angle) * 10;
				bestAction = BehaviorStateEnum.Moving;
			}
		}
		
		if (targetX !== null && targetY !== null) {
			const dx = targetX - organism.x;
			const dy = targetY - organism.y;
			const dist = Math.sqrt(dx * dx + dy * dy);
			
			if (dist > 0) {
				const moveX = (dx / dist) * speed;
				const moveY = (dy / dist) * speed;
				const newX = organism.x + moveX;
				const newY = organism.y + moveY;
				
				if (this._world.isWalkable(newX, newY)) {
					organism.x = clamp(newX, 0, this._config.width - 1);
					organism.y = clamp(newY, 0, this._config.height - 1);
					
					organism.energy -= speed * 0.1;
					
					changes.x = organism.x;
					changes.y = organism.y;
					changes.energy = organism.energy;
					
					this._spatialIndex.update(organism);
				}
			}
			
			if (dist <= 2) {
				if (bestAction === BehaviorStateEnum.Foraging && nearbyFood.length > 0) {
					for (const food of nearbyFood) {
						const foodDist = distance(organism.x, organism.y, food.x, food.y);
						if (foodDist <= 2) {
							const consumed = this._world.consumeFood(food.id, 20);
							organism.energy += consumed * 2;
							changes.energy = organism.energy;
							break;
						}
					}
				}
			}
		}
		
		organism.currentState = bestAction;
		changes.currentState = bestAction;
		
		if (organism.behaviorLog.length > 50) {
			organism.behaviorLog.shift();
		}
	}
	
	private killOrganism(organism: Organism, cause: string): void {
		organism.isAlive = false;
		organism.deathTick = this._tick;
		
		const snapshot = this._organismHistory.get(organism.id);
		if (snapshot) {
			snapshot.isAlive = false;
		}
	}
	
	private createEmptyDiffBatch(): DiffBatch {
		return {
			tick: this._tick,
			organismDiffs: [],
			worldDiffs: {
				tick: this._tick,
				terrainChanges: new Map(),
				foodChanges: new Map(),
				waterChanges: new Map()
			},
			newOrganisms: [],
			deadOrganisms: [],
			newSpecies: [],
			extinctSpecies: []
		};
	}
	
	private updateStats(bornThisTick: number, diedThisTick: number): void {
		const organisms = Array.from(this._organisms.values()).filter((o) => o.isAlive);
		
		this._stats.tick = this._tick;
		this._stats.population.total = organisms.length;
		this._stats.population.bornThisTick = bornThisTick;
		this._stats.population.diedThisTick = diedThisTick;
		
		this._stats.population.bySpecies = new Map();
		for (const org of organisms) {
			const count = this._stats.population.bySpecies.get(org.speciesId) || 0;
			this._stats.population.bySpecies.set(org.speciesId, count + 1);
		}
		
		if (organisms.length > 0) {
			const energies = organisms.map((o) => o.energy);
			const meanEnergy = energies.reduce((a, b) => a + b, 0) / energies.length;
			const variance = energies.reduce((a, b) => a + (b - meanEnergy) ** 2, 0) / energies.length;
			
			this._stats.energy.total = energies.reduce((a, b) => a + b, 0);
			this._stats.energy.mean = meanEnergy;
			this._stats.energy.std = Math.sqrt(variance);
			
			const fitnesses = organisms.map((o) => o.energy / o.maxEnergy);
			this._stats.genetics.meanFitness = fitnesses.reduce((a, b) => a + b, 0) / fitnesses.length;
			
			if (organisms.length >= 2) {
				let totalDistance = 0;
				let pairCount = 0;
				for (let i = 0; i < organisms.length; i++) {
					for (let j = i + 1; j < organisms.length; j++) {
						const dx = organisms[i].genome.speed - organisms[j].genome.speed;
						const dy = organisms[i].genome.metabolicRate - organisms[j].genome.metabolicRate;
						totalDistance += Math.sqrt(dx * dx + dy * dy);
						pairCount++;
					}
				}
				this._stats.genetics.diversity = pairCount > 0 ? totalDistance / pairCount : 0;
			}
		}
		
		const extantSpecies = this._phylogeny.getExtantSpecies();
		const allSpecies = this._phylogeny.getAllSpecies();
		const lastEvents = this._phylogeny.getEventsSince(this._tick - 1);
		
		this._stats.phylogeny.extantSpecies = extantSpecies.length;
		this._stats.phylogeny.extinctSpecies = allSpecies.length - extantSpecies.length;
		this._stats.phylogeny.totalSpecies = allSpecies.length;
		this._stats.phylogeny.eventsThisTick = lastEvents;
		
		this._history.push({
			tick: this._tick,
			population: organisms.length,
			meanFitness: this._stats.genetics.meanFitness
		});
		
		if (this._history.length > 1000) {
			this._history = this._history.slice(-1000);
		}
	}
	
	getOrganismDetail(organismId: string): OrganismDetailResponse | null {
		const organism = this._organisms.get(organismId) || this._deadOrganisms.get(organismId);
		if (!organism) return null;
		
		const ancestors: OrganismSnapshot[] = [];
		let current = organism;
		let depth = 0;
		
		while (current.parentIds && depth < 10) {
			const parentId = current.parentIds[0];
			const parentSnapshot = this._organismHistory.get(parentId);
			if (parentSnapshot) {
				ancestors.push(parentSnapshot);
				const parentOrg = this._deadOrganisms.get(parentId);
				if (parentOrg) {
					current = parentOrg;
				} else {
					break;
				}
			} else {
				break;
			}
			depth++;
		}
		
		return {
			organism,
			ancestors,
			descendants: []
		};
	}
	
	getSnapshot(): SnapshotPayload {
		return {
			world: {
				tick: this._tick,
				terrain: this._world.terrain,
				foodSources: Array.from(this._world.foodSources.values()),
				waterSources: Array.from(this._world.waterSources.values()),
				config: this._config
			},
			organisms: Array.from(this._organisms.values()).map((o) => this.createSnapshot(o)),
			species: this._phylogeny.getAllSpecies(),
			phylogeneticTree: this._phylogeny.buildPhylogeneticTree(),
			stats: { ...this._stats },
			config: { ...this._config }
		};
	}
	
	start(): void {
		this._isRunning = true;
		this._isPaused = false;
	}
	
	pause(): void {
		this._isPaused = true;
	}
	
	resume(): void {
		this._isPaused = false;
	}
	
	stop(): void {
		this._isRunning = false;
		this._isPaused = true;
	}
	
	reset(): void {
		this._config.terrainSeed = Date.now();
		this._prng = new PRNG(this._config.terrainSeed);
		
		this._organisms.clear();
		this._deadOrganisms.clear();
		this._spatialIndex.clear();
		this._organismHistory.clear();
		this._tick = 0;
		this._isRunning = false;
		this._isPaused = false;
		this._stats = this.createEmptyStats();
		this._history = [];
		
		this._phylogeny = new PhylogenyManager();
		this._world = new World(this._config);
		this.initializePopulation();
	}
	
	updateConfig(config: Partial<SimulationConfig>): void {
		this._config = { ...this._config, ...config };
		
		if (config.mutationRate !== undefined) {
			this._config.mutationRate = clamp(config.mutationRate, 0, 1);
		}
		if (config.foodRegenerationRate !== undefined) {
			this._config.foodRegenerationRate = clamp(config.foodRegenerationRate, 0, 10);
		}
	}
	
	get organisms(): Map<string, Organism> {
		return this._organisms;
	}
	
	get world(): World {
		return this._world;
	}
	
	get phylogeny(): PhylogenyManager {
		return this._phylogeny;
	}
	
	get stats(): SimulationStats {
		return this._stats;
	}
	
	get history(): Array<{ tick: number; population: number; meanFitness: number }> {
		return this._history;
	}
	
	get tick(): number {
		return this._tick;
	}
	
	get isRunning(): boolean {
		return this._isRunning;
	}
	
	get isPaused(): boolean {
		return this._isPaused;
	}
	
	get config(): SimulationConfig {
		return { ...this._config };
	}
}
