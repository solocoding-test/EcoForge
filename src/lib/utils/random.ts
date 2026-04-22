export class PRNG {
	private state: number;
	
	constructor(seed: number = Date.now()) {
		this.state = seed >>> 0;
	}
	
	next(): number {
		this.state = (this.state * 1664525 + 1013904223) >>> 0;
		return this.state / 0xffffffff;
	}
	
	nextInt(min: number, max: number): number {
		return Math.floor(this.next() * (max - min + 1)) + min;
	}
	
	nextFloat(min: number = 0, max: number = 1): number {
		return this.next() * (max - min) + min;
	}
	
	nextNormal(mean: number = 0, std: number = 1): number {
		const u1 = 1 - this.next();
		const u2 = 1 - this.next();
		const z = Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
		return z * std + mean;
	}
	
	shuffle<T>(array: T[]): T[] {
		const result = [...array];
		for (let i = result.length - 1; i > 0; i--) {
			const j = this.nextInt(0, i);
			[result[i], result[j]] = [result[j], result[i]];
		}
		return result;
	}
	
	choose<T>(array: T[]): T {
		if (array.length === 0) {
			throw new Error('Cannot choose from empty array');
		}
		return array[this.nextInt(0, array.length - 1)];
	}
	
	weightedChoose<T>(items: T[], weights: number[]): T {
		if (items.length !== weights.length) {
			throw new Error('Items and weights must have the same length');
		}
		if (items.length === 0) {
			throw new Error('Cannot choose from empty array');
		}
		
		const totalWeight = weights.reduce((sum, w) => sum + Math.max(0, w), 0);
		if (totalWeight === 0) {
			return this.choose(items);
		}
		
		let random = this.next() * totalWeight;
		for (let i = 0; i < items.length; i++) {
			random -= Math.max(0, weights[i]);
			if (random <= 0) {
				return items[i];
			}
		}
		
		return items[items.length - 1];
	}
}

const globalPRNG = new PRNG();

export function random(): number {
	return globalPRNG.next();
}

export function randomInt(min: number, max: number): number {
	return globalPRNG.nextInt(min, max);
}

export function randomFloat(min: number = 0, max: number = 1): number {
	return globalPRNG.nextFloat(min, max);
}

export function randomNormal(mean: number = 0, std: number = 1): number {
	return globalPRNG.nextNormal(mean, std);
}

export function generateId(): string {
	const timestamp = Date.now().toString(36);
	const random = Math.random().toString(36).substring(2, 10);
	return `${timestamp}-${random}`;
}
