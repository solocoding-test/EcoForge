import { PRNG } from './random';

export class PerlinNoise {
	private permutation: number[];
	
	constructor(seed: number = Date.now()) {
		const prng = new PRNG(seed);
		this.permutation = new Array(512);
		
		const p = new Array(256);
		for (let i = 0; i < 256; i++) {
			p[i] = i;
		}
		
		for (let i = 255; i > 0; i--) {
			const j = prng.nextInt(0, i);
			[p[i], p[j]] = [p[j], p[i]];
		}
		
		for (let i = 0; i < 512; i++) {
			this.permutation[i] = p[i & 255];
		}
	}
	
	private fade(t: number): number {
		return t * t * t * (t * (t * 6 - 15) + 10);
	}
	
	private grad(hash: number, x: number, y: number): number {
		const h = hash & 3;
		const u = h < 2 ? x : y;
		const v = h < 2 ? y : x;
		return ((h & 1) === 0 ? u : -u) + ((h & 2) === 0 ? v : -v);
	}
	
	private lerp(t: number, a: number, b: number): number {
		return a + t * (b - a);
	}
	
	noise2D(x: number, y: number): number {
		const X = Math.floor(x) & 255;
		const Y = Math.floor(y) & 255;
		
		x -= Math.floor(x);
		y -= Math.floor(y);
		
		const u = this.fade(x);
		const v = this.fade(y);
		
		const A = this.permutation[X] + Y;
		const AA = this.permutation[A];
		const AB = this.permutation[A + 1];
		const B = this.permutation[X + 1] + Y;
		const BA = this.permutation[B];
		const BB = this.permutation[B + 1];
		
		return this.lerp(
			v,
			this.lerp(u, this.grad(AA, x, y), this.grad(BA, x - 1, y)),
			this.lerp(u, this.grad(AB, x, y - 1), this.grad(BB, x - 1, y - 1))
		);
	}
	
	noise2DOctaves(x: number, y: number, octaves: number, persistence: number = 0.5): number {
		let total = 0;
		let frequency = 1;
		let amplitude = 1;
		let maxValue = 0;
		
		for (let i = 0; i < octaves; i++) {
			total += this.noise2D(x * frequency, y * frequency) * amplitude;
			maxValue += amplitude;
			amplitude *= persistence;
			frequency *= 2;
		}
		
		return total / maxValue;
	}
}

export function generateTerrainNoise(
	width: number,
	height: number,
	seed: number,
	scale: number = 50,
	octaves: number = 4,
	persistence: number = 0.5
): number[][] {
	const noise = new PerlinNoise(seed);
	const terrain: number[][] = [];
	
	for (let y = 0; y < height; y++) {
		terrain[y] = [];
		for (let x = 0; x < width; x++) {
			const value = noise.noise2DOctaves(x / scale, y / scale, octaves, persistence);
			terrain[y][x] = (value + 1) / 2;
		}
	}
	
	return terrain;
}
