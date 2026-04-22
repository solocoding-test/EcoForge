import type { Organism } from '$lib/types';
import { distanceSquared } from './math';

export class SpatialGrid {
	private cellSize: number;
	private grid: Map<string, Set<string>>;
	private organismCells: Map<string, string>;
	
	constructor(cellSize: number) {
		this.cellSize = cellSize;
		this.grid = new Map();
		this.organismCells = new Map();
	}
	
	private getCellKey(x: number, y: number): string {
		const cellX = Math.floor(x / this.cellSize);
		const cellY = Math.floor(y / this.cellSize);
		return `${cellX},${cellY}`;
	}
	
	private getCellKeysInRadius(x: number, y: number, radius: number): string[] {
		const keys: string[] = [];
		const minCellX = Math.floor((x - radius) / this.cellSize);
		const maxCellX = Math.floor((x + radius) / this.cellSize);
		const minCellY = Math.floor((y - radius) / this.cellSize);
		const maxCellY = Math.floor((y + radius) / this.cellSize);
		
		for (let cy = minCellY; cy <= maxCellY; cy++) {
			for (let cx = minCellX; cx <= maxCellX; cx++) {
				keys.push(`${cx},${cy}`);
			}
		}
		
		return keys;
	}
	
	insert(organism: Organism): void {
		this.remove(organism.id);
		
		const key = this.getCellKey(organism.x, organism.y);
		if (!this.grid.has(key)) {
			this.grid.set(key, new Set());
		}
		this.grid.get(key)!.add(organism.id);
		this.organismCells.set(organism.id, key);
	}
	
	remove(organismId: string): void {
		const oldKey = this.organismCells.get(organismId);
		if (oldKey) {
			const cell = this.grid.get(oldKey);
			if (cell) {
				cell.delete(organismId);
				if (cell.size === 0) {
					this.grid.delete(oldKey);
				}
			}
			this.organismCells.delete(organismId);
		}
	}
	
	update(organism: Organism): void {
		const oldKey = this.organismCells.get(organism.id);
		const newKey = this.getCellKey(organism.x, organism.y);
		
		if (oldKey !== newKey) {
			this.remove(organism.id);
			this.insert(organism);
		}
	}
	
	queryRadius(
		x: number,
		y: number,
		radius: number,
		organisms: Map<string, Organism>,
		excludeId?: string
	): Organism[] {
		const results: Organism[] = [];
		const radiusSquared = radius * radius;
		const cellKeys = this.getCellKeysInRadius(x, y, radius);
		
		for (const key of cellKeys) {
			const cell = this.grid.get(key);
			if (cell) {
				for (const id of cell) {
					if (excludeId && id === excludeId) continue;
					
					const organism = organisms.get(id);
					if (organism && organism.isAlive) {
						const distSq = distanceSquared(x, y, organism.x, organism.y);
						if (distSq <= radiusSquared) {
							results.push(organism);
						}
					}
				}
			}
		}
		
		return results;
	}
	
	queryRadiusIds(
		x: number,
		y: number,
		radius: number,
		excludeId?: string
	): string[] {
		const results: string[] = [];
		const radiusSquared = radius * radius;
		const cellKeys = this.getCellKeysInRadius(x, y, radius);
		
		for (const key of cellKeys) {
			const cell = this.grid.get(key);
			if (cell) {
				for (const id of cell) {
					if (excludeId && id === excludeId) continue;
					results.push(id);
				}
			}
		}
		
		return results;
	}
	
	clear(): void {
		this.grid.clear();
		this.organismCells.clear();
	}
	
	getCellSize(): number {
		return this.cellSize;
	}
	
	getStats(): { occupiedCells: number; totalOrganisms: number } {
		let totalOrganisms = 0;
		for (const cell of this.grid.values()) {
			totalOrganisms += cell.size;
		}
		return {
			occupiedCells: this.grid.size,
			totalOrganisms
		};
	}
}

export class QuadtreeNode {
	x: number;
	y: number;
	width: number;
	height: number;
	maxObjects: number;
	maxLevels: number;
	level: number;
	objects: string[];
	nodes: QuadtreeNode[] | null;
	
	constructor(
		x: number,
		y: number,
		width: number,
		height: number,
		level: number = 0,
		maxObjects: number = 10,
		maxLevels: number = 5
	) {
		this.x = x;
		this.y = y;
		this.width = width;
		this.height = height;
		this.level = level;
		this.maxObjects = maxObjects;
		this.maxLevels = maxLevels;
		this.objects = [];
		this.nodes = null;
	}
	
	split(): void {
		const subWidth = this.width / 2;
		const subHeight = this.height / 2;
		const x = this.x;
		const y = this.y;
		
		this.nodes = [
			new QuadtreeNode(x + subWidth, y, subWidth, subHeight, this.level + 1, this.maxObjects, this.maxLevels),
			new QuadtreeNode(x, y, subWidth, subHeight, this.level + 1, this.maxObjects, this.maxLevels),
			new QuadtreeNode(x, y + subHeight, subWidth, subHeight, this.level + 1, this.maxObjects, this.maxLevels),
			new QuadtreeNode(x + subWidth, y + subHeight, subWidth, subHeight, this.level + 1, this.maxObjects, this.maxLevels)
		];
	}
	
	getIndex(objX: number, objY: number): number {
		const verticalMidpoint = this.x + this.width / 2;
		const horizontalMidpoint = this.y + this.height / 2;
		
		const topQuadrant = objY < horizontalMidpoint;
		const bottomQuadrant = objY >= horizontalMidpoint;
		
		if (objX < verticalMidpoint) {
			if (topQuadrant) {
				return 1;
			} else if (bottomQuadrant) {
				return 2;
			}
		} else if (objX >= verticalMidpoint) {
			if (topQuadrant) {
				return 0;
			} else if (bottomQuadrant) {
				return 3;
			}
		}
		
		return -1;
	}
	
	insert(id: string, objX: number, objY: number): boolean {
		if (this.nodes !== null) {
			const index = this.getIndex(objX, objY);
			if (index !== -1) {
				return this.nodes[index].insert(id, objX, objY);
			}
		}
		
		this.objects.push(id);
		
		if (this.objects.length > this.maxObjects && this.level < this.maxLevels) {
			if (this.nodes === null) {
				this.split();
			}

			const nodes = this.nodes;
			if (nodes !== null) {
				let i = 0;
				while (i < this.objects.length) {
					const index = this.getIndex(objX, objY);
					if (index !== -1) {
						nodes[index].insert(this.objects[i], objX, objY);
						this.objects.splice(i, 1);
					} else {
						i++;
					}
				}
			}
		}
		
		return true;
	}
	
	retrieve(
		returnIds: Set<string>,
		x: number,
		y: number,
		radius: number,
		organisms: Map<string, Organism>
	): Set<string> {
		const index = this.getIndex(x, y);
		if (index !== -1 && this.nodes !== null) {
			this.nodes[index].retrieve(returnIds, x, y, radius, organisms);
		}
		
		for (const id of this.objects) {
			const org = organisms.get(id);
			if (org) {
				const dx = org.x - x;
				const dy = org.y - y;
				if (dx * dx + dy * dy <= radius * radius) {
					returnIds.add(id);
				}
			}
		}
		
		return returnIds;
	}
	
	clear(): void {
		this.objects = [];
		
		if (this.nodes !== null) {
			for (const node of this.nodes) {
				node.clear();
			}
			this.nodes = null;
		}
	}
}
