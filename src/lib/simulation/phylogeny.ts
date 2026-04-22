import type { Organism, Genome, Species, PhylogeneticTree, PhylogeneticNode, PhylogeneticEdge, SpeciesEvent } from '$lib/types';
import { calculateGenomeDistance, areSameSpecies, generateGenomeId } from '$lib/utils/genetics';
import { generateColor } from '$lib/utils/math';
import { PRNG } from '$lib/utils/random';
import * as dagre from 'dagre';

export class PhylogenyManager {
	private _species: Map<string, Species>;
	private _organisms: Map<string, Organism>;
	private _events: SpeciesEvent[];
	private _tree: PhylogeneticTree | null;
	private _prng: PRNG;
	private _speciationThreshold: number;
	private _nextSpeciesId: number;
	private _colorHue: number;
	
	constructor() {
		this._species = new Map();
		this._organisms = new Map();
		this._events = [];
		this._tree = null;
		this._prng = new PRNG();
		this._speciationThreshold = 0.3;
		this._nextSpeciesId = 0;
		this._colorHue = 0;
	}
	
	createRootSpecies(representativeGenome: Genome): Species {
		const speciesId = `s${this._nextSpeciesId++}`;
		const color = generateColor(this._colorHue);
		this._colorHue = (this._colorHue + 0.1) % 1;
		
		const species: Species = {
			id: speciesId,
			name: `Species ${speciesId}`,
			representativeGenomeId: representativeGenome.id,
			parentSpeciesId: null,
			emergenceTick: 0,
			extinctionTick: null,
			population: 0,
			maxPopulation: 0,
			isExtinct: false,
			color
		};
		
		this._species.set(speciesId, species);
		this._tree = null;
		
		this._events.push({
			tick: 0,
			type: 'speciation',
			speciesId,
			description: `Root species ${species.name} emerged`
		});
		
		return species;
	}
	
	determineSpecies(organism: Organism, parent1?: Organism, parent2?: Organism): string {
		if (parent1 && parent2) {
			const parent1Species = this._species.get(parent1.speciesId);
			const parent2Species = this._species.get(parent2.speciesId);
			
			if (parent1Species && parent2Species && parent1.speciesId === parent2.speciesId) {
				if (!this.areSameSpeciesAsRepresentative(organism.genome, parent1Species)) {
					return this.createNewSpecies(organism, parent1Species);
				}
				return parent1.speciesId;
			}
			
			if (parent1Species && this.areSameSpeciesAsRepresentative(organism.genome, parent1Species)) {
				return parent1.speciesId;
			}
			if (parent2Species && this.areSameSpeciesAsRepresentative(organism.genome, parent2Species)) {
				return parent2.speciesId;
			}
		}
		
		let bestMatch: string | null = null;
		let bestDistance = Infinity;
		
		for (const [speciesId, species] of this._species.entries()) {
			if (species.isExtinct) continue;
			
			const representativeOrg = this.findOrganismByGenomeId(species.representativeGenomeId);
			if (representativeOrg) {
				const distance = calculateGenomeDistance(organism.genome, representativeOrg.genome);
				if (distance < bestDistance) {
					bestDistance = distance;
					bestMatch = speciesId;
				}
			}
		}
		
		if (bestMatch && bestDistance < this._speciationThreshold) {
			return bestMatch;
		}
		
		return this.createNewSpecies(organism);
	}
	
	private areSameSpeciesAsRepresentative(genome: Genome, species: Species): boolean {
		const representativeOrg = this.findOrganismByGenomeId(species.representativeGenomeId);
		if (!representativeOrg) return true;
		
		return areSameSpecies(genome, representativeOrg.genome, this._speciationThreshold);
	}
	
	private findOrganismByGenomeId(genomeId: string): Organism | undefined {
		for (const org of this._organisms.values()) {
			if (org.genome.id === genomeId) {
				return org;
			}
		}
		return undefined;
	}
	
	private createNewSpecies(organism: Organism, parentSpecies?: Species): string {
		const speciesId = `s${this._nextSpeciesId++}`;
		const color = generateColor(this._colorHue);
		this._colorHue = (this._colorHue + 0.1) % 1;
		
		const species: Species = {
			id: speciesId,
			name: `Species ${speciesId}`,
			representativeGenomeId: organism.genome.id,
			parentSpeciesId: parentSpecies?.id || null,
			emergenceTick: organism.birthTick,
			extinctionTick: null,
			population: 1,
			maxPopulation: 1,
			isExtinct: false,
			color
		};
		
		this._species.set(speciesId, species);
		this._tree = null;
		
		if (parentSpecies) {
			this._events.push({
				tick: organism.birthTick,
				type: 'speciation',
				speciesId,
				description: `New species ${species.name} diverged from ${parentSpecies.name}`
			});
		}
		
		return speciesId;
	}
	
	registerOrganism(organism: Organism): void {
		this._organisms.set(organism.id, organism);
		
		const species = this._species.get(organism.speciesId);
		if (species) {
			species.population++;
			species.maxPopulation = Math.max(species.maxPopulation, species.population);
			
			if (species.isExtinct) {
				species.isExtinct = false;
				species.extinctionTick = null;
			}
		}
		
		this._tree = null;
	}
	
	unregisterOrganism(organism: Organism, currentTick: number): void {
		const species = this._species.get(organism.speciesId);
		if (species) {
			species.population--;
			
			if (species.population <= 0 && !species.isExtinct) {
				species.isExtinct = true;
				species.extinctionTick = currentTick;
				
				this._events.push({
					tick: currentTick,
					type: 'extinction',
					speciesId: species.id,
					description: `Species ${species.name} went extinct`
				});
			}
		}
		
		this._tree = null;
	}
	
	getSpecies(speciesId: string): Species | undefined {
		return this._species.get(speciesId);
	}
	
	getAllSpecies(): Species[] {
		return Array.from(this._species.values());
	}
	
	getExtantSpecies(): Species[] {
		return Array.from(this._species.values()).filter((s) => !s.isExtinct);
	}
	
	getEventsSince(tick: number): SpeciesEvent[] {
		return this._events.filter((e) => e.tick >= tick);
	}
	
	buildPhylogeneticTree(): PhylogeneticTree {
		if (this._tree) {
			return this._tree;
		}
		
		const g = new dagre.graphlib.Graph();
		g.setGraph({ rankdir: 'LR', ranksep: 80, nodesep: 40 });
		g.setDefaultEdgeLabel(() => ({}));
		
		const speciesArray = Array.from(this._species.values());
		
		for (const species of speciesArray) {
			const width = 60 + (species.name.length * 8);
			const height = 40;
			
			g.setNode(species.id, { width, height, species });
		}
		
		for (const species of speciesArray) {
			if (species.parentSpeciesId) {
				g.setEdge(species.parentSpeciesId, species.id);
			}
		}
		
		dagre.layout(g);
		
		const nodes = new Map<string, PhylogeneticNode>();
		const edges: PhylogeneticEdge[] = [];
		
		g.nodes().forEach((nodeId: string) => {
			const node = g.node(nodeId) as { x: number; y: number; width: number; height: number; species: Species };
			const species = node.species as Species;

			const childrenIds = g.successors(nodeId) || [];
			const parents = g.predecessors(nodeId) || [];

			nodes.set(nodeId, {
				id: nodeId,
				speciesId: species.id,
				x: node.x,
				y: node.y,
				width: node.width,
				height: node.height,
				parentId: parents.length > 0 ? parents[0] : null,
				childrenIds,
				emergenceTick: species.emergenceTick,
				extinctionTick: species.extinctionTick,
				population: species.population,
				isExtinct: species.isExtinct,
				color: species.color
			});
		});

		g.edges().forEach((e: { v: string; w: string }) => {
			const fromNode = g.node(e.v) as { x: number; y: number; width: number; height: number };
			const toNode = g.node(e.w) as { x: number; y: number; width: number; height: number };
			
			edges.push({
				fromId: e.v,
				toId: e.w,
				points: [
					{ x: fromNode.x + fromNode.width / 2, y: fromNode.y },
					{ x: toNode.x - toNode.width / 2, y: toNode.y }
				]
			});
		});
		
		let rootNodeId = '';
		let maxDepth = 0;
		
		for (const species of speciesArray) {
			if (!species.parentSpeciesId) {
				rootNodeId = species.id;
				break;
			}
		}
		
		const visited = new Set<string>();
		const queue: [string, number][] = [[rootNodeId, 0]];
		
		while (queue.length > 0) {
			const [nodeId, depth] = queue.shift()!;
			if (visited.has(nodeId)) continue;
			visited.add(nodeId);
			
			maxDepth = Math.max(maxDepth, depth);
			
			const node = nodes.get(nodeId);
			if (node) {
				for (const childId of node.childrenIds) {
					queue.push([childId, depth + 1]);
				}
			}
		}
		
		this._tree = {
			nodes,
			edges,
			rootNodeId,
			maxDepth,
			totalNodes: nodes.size
		};
		
		return this._tree;
	}
	
	get speciationThreshold(): number {
		return this._speciationThreshold;
	}
	
	set speciationThreshold(value: number) {
		this._speciationThreshold = value;
		this._tree = null;
	}
}
