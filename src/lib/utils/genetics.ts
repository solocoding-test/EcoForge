import type { Genome, GenomeConstraints, GenomeNumericKey } from '$lib/types';
import { DEFAULT_GENOME, DEFAULT_GENOME_CONSTRAINTS, GENOME_KEYS } from '$lib/types';
import { clamp } from './math';
import { PRNG } from './random';

export function createGenome(
	baseGenome: Partial<Genome> = {},
	prng: PRNG = new PRNG()
): Genome {
	return {
		...DEFAULT_GENOME,
		...baseGenome,
		id: generateGenomeId(prng)
	};
}

export function generateGenomeId(prng: PRNG): string {
	const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
	let id = '';
	for (let i = 0; i < 12; i++) {
		id += chars[prng.nextInt(0, chars.length - 1)];
	}
	return id;
}

export function mutateGenome(
	genome: Genome,
	mutationRate: number,
	mutationStrength: number = 0.1,
	constraints: GenomeConstraints = DEFAULT_GENOME_CONSTRAINTS,
	prng: PRNG = new PRNG()
): Genome {
	const newGenome: Genome = {
		...genome,
		id: generateGenomeId(prng)
	};

	for (const key of GENOME_KEYS) {
		if (prng.next() < mutationRate) {
			const constraint = constraints[key];
			const currentValue = genome[key];
			const range = constraint.max - constraint.min;
			const mutation = prng.nextNormal(0, mutationStrength * range);
			let newValue = currentValue + mutation;

			newValue = clamp(newValue, constraint.min, constraint.max);

			if (Number.isNaN(newValue)) {
				newValue = currentValue;
			}

			newGenome[key] = newValue;
		}
	}

	return newGenome;
}

export function crossoverGenomes(
	parent1: Genome,
	parent2: Genome,
	crossOverRate: number = 0.5,
	prng: PRNG = new PRNG()
): Genome {
	const newGenome: Genome = {
		...DEFAULT_GENOME,
		id: generateGenomeId(prng)
	};

	for (const key of GENOME_KEYS) {
		if (prng.next() < crossOverRate) {
			newGenome[key] = parent2[key];
		} else {
			newGenome[key] = parent1[key];
		}
	}

	const crossoverPoint = prng.nextInt(0, GENOME_KEYS.length - 1);
	for (let i = 0; i < GENOME_KEYS.length; i++) {
		const key = GENOME_KEYS[i];
		if (i >= crossoverPoint) {
			newGenome[key] = parent2[key];
		}
	}

	return newGenome;
}

export function breed(
	parent1: Genome,
	parent2: Genome,
	mutationRate: number,
	mutationStrength: number = 0.1,
	crossOverRate: number = 0.5,
	constraints: GenomeConstraints = DEFAULT_GENOME_CONSTRAINTS,
	prng: PRNG = new PRNG()
): Genome {
	let childGenome = crossoverGenomes(parent1, parent2, crossOverRate, prng);
	childGenome = mutateGenome(childGenome, mutationRate, mutationStrength, constraints, prng);

	return childGenome;
}

export function calculateGenomeDistance(genome1: Genome, genome2: Genome): number {
	let distance = 0;
	let count = 0;

	for (const key of GENOME_KEYS) {
		const constraint = DEFAULT_GENOME_CONSTRAINTS[key];
		const range = constraint.max - constraint.min;

		if (range > 0) {
			const normalizedDiff = Math.abs(genome1[key] - genome2[key]) / range;
			distance += normalizedDiff;
			count++;
		}
	}

	return count > 0 ? distance / count : 0;
}

export function areSameSpecies(
	genome1: Genome,
	genome2: Genome,
	speciationThreshold: number = 0.3
): boolean {
	const distance = calculateGenomeDistance(genome1, genome2);
	return distance < speciationThreshold;
}

export function calculateGeneticDiversity(genomes: Genome[]): number {
	if (genomes.length < 2) return 0;

	let totalDistance = 0;
	let pairCount = 0;

	for (let i = 0; i < genomes.length; i++) {
		for (let j = i + 1; j < genomes.length; j++) {
			totalDistance += calculateGenomeDistance(genomes[i], genomes[j]);
			pairCount++;
		}
	}

	return pairCount > 0 ? totalDistance / pairCount : 0;
}

export function getGenomeForDisplay(genome: Genome): Array<{
	key: string;
	label: string;
	value: number;
	min: number;
	max: number;
}> {
	const labels: Record<GenomeNumericKey, string> = {
		speed: '移动速度',
		perceptionRadius: '感知半径',
		metabolicRate: '代谢率',
		herbivoryPreference: '植食偏好',
		carnivoryPreference: '肉食偏好',
		reproductionThreshold: '繁殖阈值',
		matingPreference: '交配偏好',
		aggression: '攻击性',
		explorationBias: '探索偏好',
		bodySize: '体型大小'
	};

	return GENOME_KEYS.map((key) => ({
		key,
		label: labels[key] || key,
		value: genome[key],
		min: DEFAULT_GENOME_CONSTRAINTS[key].min,
		max: DEFAULT_GENOME_CONSTRAINTS[key].max
	}));
}
