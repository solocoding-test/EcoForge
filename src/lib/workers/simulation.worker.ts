/// <reference no-default-lib="true"/>
/// <reference lib="webworker"/>
/// <reference lib="es2020"/>

import { SimulationEngine } from '$lib/simulation';
import type {
	WorkerMessage,
	WorkerMessageType,
	InitPayload,
	SetConfigPayload,
	OrganismDetailPayload,
	SimulationConfig
} from '$lib/types';

const ctx: Worker = self as unknown as Worker;

let engine: SimulationEngine | null = null;
let simulationInterval: number | null = null;
let isInitialized = false;

let tickAccumulator = 0;
let lastRenderTime = 0;
const TICK_DURATION = 1000 / 60;

function sendMessage(type: WorkerMessageType, payload?: unknown): void {
	ctx.postMessage({ type, payload });
}

function handleInit(payload: InitPayload): void {
	if (engine) {
		engine.stop();
	}
	
	engine = new SimulationEngine(payload.config);
	isInitialized = true;
	
	sendMessage('state_update', {
		running: false,
		paused: false,
		tick: 0,
		config: payload.config,
		stats: engine.stats
	});
}

function handleStart(): void {
	if (!engine || !isInitialized) return;
	
	engine.start();
	
	if (simulationInterval) {
		clearInterval(simulationInterval);
	}
	
	let lastTime = performance.now();
	
	function gameLoop() {
		if (!engine) return;
		
		const currentTime = performance.now();
		const deltaTime = currentTime - lastTime;
		lastTime = currentTime;
		
		tickAccumulator += deltaTime;
		
		let ticksThisFrame = 0;
		while (tickAccumulator >= TICK_DURATION && ticksThisFrame < 10) {
			engine.tick();
			tickAccumulator -= TICK_DURATION;
			ticksThisFrame++;
		}
		
		if (ticksThisFrame > 0) {
			const stats = engine.stats;
			
			const organisms = Array.from(engine.organisms.values())
				.filter((o) => o.isAlive)
				.slice(0, 1000);
			
			const snapshot = {
				tick: engine.tick,
				organisms: organisms.map((o) => ({
					id: o.id,
					speciesId: o.speciesId,
					x: o.x,
					y: o.y,
					energy: o.energy,
					maxEnergy: o.maxEnergy,
					age: o.age,
					isAlive: o.isAlive,
					currentState: o.currentState,
					genomeId: o.genome.id
				}))
			};
			
			sendMessage('stats_update', stats);
			sendMessage('organism_diffs', snapshot);
		}
		
		simulationInterval = requestAnimationFrame(gameLoop) as unknown as number;
	}
	
	simulationInterval = requestAnimationFrame(gameLoop) as unknown as number;
}

function handlePause(): void {
	if (!engine) return;
	engine.pause();
}

function handleResume(): void {
	if (!engine) return;
	engine.resume();
}

function handleStop(): void {
	if (engine) {
		engine.stop();
	}
	
	if (simulationInterval) {
		cancelAnimationFrame(simulationInterval);
		simulationInterval = null;
	}
}

function handleReset(): void {
	if (!engine) return;
	engine.reset();
	
	sendMessage('state_update', {
		running: false,
		paused: false,
		tick: 0,
		config: engine.config,
		stats: engine.stats
	});
}

function handleSetConfig(payload: SetConfigPayload): void {
	if (!engine) return;
	engine.updateConfig(payload.config);
}

function handleGetSnapshot(): void {
	if (!engine) return;
	const snapshot = engine.getSnapshot();
	sendMessage('snapshot', snapshot);
}

function handleGetOrganismDetail(payload: OrganismDetailPayload): void {
	if (!engine) return;
	const detail = engine.getOrganismDetail(payload.organismId);
	if (detail) {
		sendMessage('organism_detail', detail);
	}
}

function handleGetPhylogeny(): void {
	if (!engine) return;
	const tree = engine.phylogeny.buildPhylogeneticTree();
	const species = engine.phylogeny.getAllSpecies();
	sendMessage('phylogeny_update', { tree, species });
}

ctx.onmessage = function (e: MessageEvent<WorkerMessage>) {
	const { type, payload } = e.data;
	
	try {
		switch (type) {
			case 'init':
				handleInit(payload as InitPayload);
				break;
			case 'start':
				handleStart();
				break;
			case 'pause':
				handlePause();
				break;
			case 'resume':
				handleResume();
				break;
			case 'stop':
				handleStop();
				break;
			case 'reset':
				handleReset();
				break;
			case 'set_config':
				handleSetConfig(payload as SetConfigPayload);
				break;
			case 'get_snapshot':
				handleGetSnapshot();
				break;
			case 'get_organism_detail':
				handleGetOrganismDetail(payload as OrganismDetailPayload);
				break;
			default:
				console.warn('Unknown message type:', type);
		}
	} catch (error) {
		sendMessage('error', { message: (error as Error).message });
	}
};

ctx.onerror = function (e) {
	sendMessage('error', { message: e.message });
};

export {};
