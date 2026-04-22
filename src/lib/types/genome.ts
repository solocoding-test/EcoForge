export interface Genome {
	id: string;
	
	speed: number;
	perceptionRadius: number;
	metabolicRate: number;
	herbivoryPreference: number;
	carnivoryPreference: number;
	reproductionThreshold: number;
	matingPreference: number;
	aggression: number;
	explorationBias: number;
	bodySize: number;
}

export interface GenomeConstraints {
	speed: { min: number; max: number };
	perceptionRadius: { min: number; max: number };
	metabolicRate: { min: number; max: number };
	herbivoryPreference: { min: number; max: number };
	carnivoryPreference: { min: number; max: number };
	reproductionThreshold: { min: number; max: number };
	matingPreference: { min: number; max: number };
	aggression: { min: number; max: number };
	explorationBias: { min: number; max: number };
	bodySize: { min: number; max: number };
}

export const DEFAULT_GENOME_CONSTRAINTS: GenomeConstraints = {
	speed: { min: 0.1, max: 5.0 },
	perceptionRadius: { min: 1, max: 20 },
	metabolicRate: { min: 0.01, max: 2.0 },
	herbivoryPreference: { min: 0, max: 1 },
	carnivoryPreference: { min: 0, max: 1 },
	reproductionThreshold: { min: 50, max: 500 },
	matingPreference: { min: 0, max: 1 },
	aggression: { min: 0, max: 1 },
	explorationBias: { min: -1, max: 1 },
	bodySize: { min: 0.5, max: 3.0 }
};

export const DEFAULT_GENOME: Genome = {
	id: '',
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

export type GenomeKey = keyof Genome;

export type GenomeNumericKey = Exclude<GenomeKey, 'id'>;

export const GENOME_KEYS: GenomeNumericKey[] = [
	'speed',
	'perceptionRadius',
	'metabolicRate',
	'herbivoryPreference',
	'carnivoryPreference',
	'reproductionThreshold',
	'matingPreference',
	'aggression',
	'explorationBias',
	'bodySize'
];

export interface GenomeStats {
	mean: number;
	std: number;
	min: number;
	max: number;
}

export interface PopulationGenomeStats {
	[key: string]: GenomeStats;
}
