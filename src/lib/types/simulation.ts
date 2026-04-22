import type { Organism, OrganismDiff, OrganismSnapshot } from './organism';
import type { WorldConfig, WorldDiff, WorldSnapshot } from './world';
import type { Species, PhylogeneticTree, SpeciesEvent } from './phylogeny';

export interface SimulationStats {
	tick: number;
	elapsedTime: number;
	
	population: {
		total: number;
		bySpecies: Map<string, number>;
		bornThisTick: number;
		diedThisTick: number;
	};
	
	energy: {
		total: number;
		mean: number;
		std: number;
	};
	
	genetics: {
		diversity: number;
		meanFitness: number;
	};
	
	phylogeny: {
		extantSpecies: number;
		extinctSpecies: number;
		totalSpecies: number;
		eventsThisTick: SpeciesEvent[];
	};
}

export interface SimulationConfig extends WorldConfig {
	tickRate: number;
	maxOrganisms: number;
	initialPopulation: number;
	sharedMemory: boolean;
}

export interface SimulationState {
	running: boolean;
	paused: boolean;
	tick: number;
	config: SimulationConfig;
	
	stats: SimulationStats;
}

export enum WorkerMessageType {
	Init = 'init',
	Start = 'start',
	Pause = 'pause',
	Stop = 'stop',
	Reset = 'reset',
	SetConfig = 'set_config',
	GetSnapshot = 'get_snapshot',
	LoadSnapshot = 'load_snapshot',
	Snapshot = 'snapshot',
	StateUpdate = 'state_update',
	OrganismDiffs = 'organism_diffs',
	WorldDiffs = 'world_diffs',
	StatsUpdate = 'stats_update',
	PhylogenyUpdate = 'phylogeny_update',
	OrganismDetail = 'organism_detail',
	GetOrganismDetail = 'get_organism_detail',
	Error = 'error'
}

export interface WorkerMessage {
	type: WorkerMessageType;
	payload?: unknown;
}

export interface InitPayload {
	config: SimulationConfig;
	sharedBuffer?: SharedArrayBuffer;
}

export interface SetConfigPayload {
	config: Partial<SimulationConfig>;
}

export interface SnapshotPayload {
	world: WorldSnapshot;
	organisms: OrganismSnapshot[];
	species: Species[];
	phylogeneticTree: PhylogeneticTree;
	stats: SimulationStats;
	config: SimulationConfig;
}

export interface OrganismDetailPayload {
	organismId: string;
}

export interface OrganismDetailResponse {
	organism: Organism;
	ancestors: OrganismSnapshot[];
	descendants: OrganismSnapshot[];
}

export interface DiffBatch {
	tick: number;
	organismDiffs: OrganismDiff[];
	worldDiffs: WorldDiff;
	newOrganisms: OrganismSnapshot[];
	deadOrganisms: string[];
	newSpecies: Species[];
	extinctSpecies: string[];
}
