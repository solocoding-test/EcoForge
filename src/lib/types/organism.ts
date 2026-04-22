import type { Genome } from './genome';

export enum Sex {
	Male = 0,
	Female = 1
}

export enum BehaviorState {
	Idle = 'idle',
	Foraging = 'foraging',
	Moving = 'moving',
	Mating = 'mating',
	Attacking = 'attacking',
	Fleeing = 'fleeing'
}

export interface Organism {
	id: string;
	speciesId: string;
	
	x: number;
	y: number;
	
	genome: Genome;
	
	energy: number;
	maxEnergy: number;
	age: number;
	maxAge: number;
	sex: Sex;
	generation: number;
	
	parentIds: [string, string] | null;
	birthTick: number;
	deathTick: number | null;
	
	isAlive: boolean;
	isReadyToMate: boolean;
	
	currentState: BehaviorState;
	behaviorLog: BehaviorEntry[];
	
	targetX: number | null;
	targetY: number | null;
	targetOrganismId: string | null;
}

export interface BehaviorEntry {
	tick: number;
	state: BehaviorState;
	targetId: string | null;
	energyDelta: number;
}

export interface OrganismSnapshot {
	id: string;
	speciesId: string;
	x: number;
	y: number;
	genome: Genome;
	energy: number;
	maxEnergy: number;
	age: number;
	maxAge: number;
	sex: Sex;
	generation: number;
	parentIds: [string, string] | null;
	birthTick: number;
	isAlive: boolean;
	currentState: BehaviorState;
}

export interface OrganismDiff {
	id: string;
	changes: Partial<{
		x: number;
		y: number;
		energy: number;
		age: number;
		isAlive: boolean;
		isReadyToMate: boolean;
		currentState: BehaviorState;
		deathTick: number | null;
	}>;
}
