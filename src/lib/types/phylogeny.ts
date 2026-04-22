export interface Species {
	id: string;
	name: string;
	representativeGenomeId: string;
	
	parentSpeciesId: string | null;
	emergenceTick: number;
	extinctionTick: number | null;
	
	population: number;
	maxPopulation: number;
	
	isExtinct: boolean;
	color: string;
}

export interface PhylogeneticNode {
	id: string;
	speciesId: string;
	
	x: number;
	y: number;
	width: number;
	height: number;
	
	parentId: string | null;
	childrenIds: string[];
	
	emergenceTick: number;
	extinctionTick: number | null;
	
	population: number;
	isExtinct: boolean;
	color: string;
}

export interface PhylogeneticTree {
	nodes: Map<string, PhylogeneticNode>;
	edges: PhylogeneticEdge[];
	rootNodeId: string;
	maxDepth: number;
	totalNodes: number;
}

export interface PhylogeneticEdge {
	fromId: string;
	toId: string;
	points: { x: number; y: number }[];
}

export interface SpeciesEvent {
	tick: number;
	type: 'speciation' | 'extinction' | 'bottleneck' | 'adaptive_radiation';
	speciesId: string;
	description: string;
}
