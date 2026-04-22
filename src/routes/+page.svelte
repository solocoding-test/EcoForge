<script lang="ts">
	import { onMount, onDestroy } from 'svelte';
	import { SimulationEngine } from '$lib/simulation';
	import type {
		SimulationConfig,
		SimulationStats,
		OrganismSnapshot,
		OrganismDetailResponse,
		Species,
		TerrainCell,
		FoodSource,
		WaterSource,
		PhylogeneticTree as PhylogeneticTreeType
	} from '$lib/types';

	import WorldCanvas from '$lib/components/WorldCanvas.svelte';
	import ControlPanel from '$lib/components/ControlPanel.svelte';
	import OrganismDetail from '$lib/components/OrganismDetail.svelte';
	import StatsPanel from '$lib/components/StatsPanel.svelte';
	import EvolutionChart from '$lib/components/EvolutionChart.svelte';
	import PhylogeneticTreeComponent from '$lib/components/PhylogeneticTree.svelte';

	let activeTab = $state<'world' | 'stats' | 'phylogeny'>('world');
	let showHeatmap = $state(false);

	let engine: SimulationEngine | null = null;
	let isRunning = $state(false);
	let isPaused = $state(false);
	let tick = $state(0);

	let config = $state<SimulationConfig>({
		width: 200,
		height: 200,
		terrainSeed: Date.now(),
		foodRegenerationRate: 0.1,
		maxFoodPerCell: 100,
		mutationRate: 0.05,
		crossOverRate: 0.5,
		tickRate: 60,
		maxOrganisms: 5000,
		initialPopulation: 100,
		sharedMemory: false
	});

	let stats = $state<SimulationStats | null>(null);
	let organisms = $state<OrganismSnapshot[]>([]);
	let species = $state<Map<string, Species>>(new Map());
	let phylogeneticTree = $state<PhylogeneticTreeType | null>(null);
	let selectedOrganismDetail = $state<OrganismDetailResponse | null>(null);
	let populationHistory = $state<
		Array<{ tick: number; population: number; meanFitness: number }>
	>([]);
	let terrain = $state<TerrainCell[][]>([]);
	let foodSources = $state<FoodSource[]>([]);
	let waterSources = $state<WaterSource[]>([]);
	let speciesCount = $state({ extant: 0, extinct: 0, total: 0 });

	let animationFrameId: number | null = null;
	let lastUpdateTime = 0;
	const UPDATE_INTERVAL = 100;

	function gameLoop() {
		if (!engine || !isRunning || isPaused) {
			animationFrameId = requestAnimationFrame(gameLoop);
			return;
		}

		const currentTime = performance.now();

		let ticksThisFrame = 0;
		while (ticksThisFrame < 10) {
			engine.step();
			ticksThisFrame++;

			if (ticksThisFrame >= 1 && currentTime - lastUpdateTime < UPDATE_INTERVAL) {
				break;
			}
		}

		if (currentTime - lastUpdateTime >= UPDATE_INTERVAL) {
			updateUI();
			lastUpdateTime = currentTime;
		}

		animationFrameId = requestAnimationFrame(gameLoop);
	}

	function updateUI() {
		if (!engine) return;

		tick = engine.tick;
		stats = { ...engine.stats };

		terrain = engine.world.terrain.map(row => [...row]);
		foodSources = Array.from(engine.world.foodSources.values()).map(f => ({ ...f }));
		waterSources = Array.from(engine.world.waterSources.values()).map(w => ({ ...w }));
		speciesCount = {
			extant: stats?.phylogeny.extantSpecies ?? 0,
			extinct: stats?.phylogeny.extinctSpecies ?? 0,
			total: stats?.phylogeny.totalSpecies ?? 0
		};

		const aliveOrganisms = Array.from(engine.organisms.values())
			.filter((o) => o.isAlive)
			.slice(0, 2000);

		organisms = aliveOrganisms.map((o) => ({
			id: o.id,
			speciesId: o.speciesId,
			x: o.x,
			y: o.y,
			genome: { ...o.genome },
			energy: o.energy,
			maxEnergy: o.maxEnergy,
			age: o.age,
			maxAge: o.maxAge,
			sex: o.sex,
			generation: o.generation,
			parentIds: o.parentIds,
			birthTick: o.birthTick,
			isAlive: o.isAlive,
			currentState: o.currentState
		}));

		const newSpecies = new Map<string, Species>();
		for (const s of engine.phylogeny.getAllSpecies()) {
			newSpecies.set(s.id, { ...s });
		}
		species = newSpecies;

		try {
			phylogeneticTree = engine.phylogeny.buildPhylogeneticTree();
		} catch (e) {
			// 忽略树构建错误
		}

		if (stats) {
			populationHistory.push({
				tick,
				population: stats.population.total,
				meanFitness: stats.genetics.meanFitness
			});

			if (populationHistory.length > 1000) {
				populationHistory = populationHistory.slice(-1000);
			}
		}
	}

	function handleStart() {
		if (!engine) {
			engine = new SimulationEngine(config);
			updateUI();
		}
		engine.start();
		isRunning = true;
		isPaused = false;
	}

	function handlePause() {
		engine?.pause();
		isPaused = true;
	}

	function handleResume() {
		engine?.resume();
		isPaused = false;
	}

	function handleStop() {
		engine?.stop();
		isRunning = false;
		isPaused = true;
	}

	function handleReset() {
		if (engine) {
			engine.reset();
		}
		
		isRunning = false;
		isPaused = false;
		tick = 0;
		stats = null;
		organisms = [];
		populationHistory = [];
		selectedOrganismDetail = null;
		terrain = [];
		foodSources = [];
		waterSources = [];
		speciesCount = { extant: 0, extinct: 0, total: 0 };
		species = new Map();
		phylogeneticTree = null;
		
		if (engine) {
			updateUI();
		}
	}

	function handleConfigChange(newConfig: Partial<SimulationConfig>) {
		config = { ...config, ...newConfig };
		engine?.updateConfig(newConfig);
	}

	function handleOrganismClick(organismId: string) {
		if (!engine) return;
		selectedOrganismDetail = engine.getOrganismDetail(organismId);
	}

	function handleOrganismHover(_organismId: string | null) {
		// 可以添加悬停效果
	}

	function handleSaveSnapshot() {
		if (!engine) return;
		const snapshot = engine.getSnapshot();
		const json = JSON.stringify(snapshot, (_, v) => {
			if (v instanceof Map) {
				return Array.from(v.entries());
			}
			return v;
		});

		const blob = new Blob([json], { type: 'application/json' });
		const url = URL.createObjectURL(blob);
		const a = document.createElement('a');
		a.href = url;
		a.download = `ecoforge-snapshot-${Date.now()}.json`;
		a.click();
		URL.revokeObjectURL(url);
	}

	function handleLoadSnapshot() {
		alert('加载快照功能可扩展为文件选择器');
	}

	onMount(() => {
		animationFrameId = requestAnimationFrame(gameLoop);
	});

	onDestroy(() => {
		if (animationFrameId !== null) {
			cancelAnimationFrame(animationFrameId);
		}
	});
</script>

<div class="min-h-screen bg-gray-900 text-white">
	<header class="border-b border-gray-700 bg-gray-800 px-6 py-4">
		<div class="flex items-center justify-between">
			<h1 class="text-2xl font-bold bg-gradient-to-r from-green-400 to-blue-500 bg-clip-text text-transparent">
				EcoForge
			</h1>
			<div class="flex items-center gap-4">
				<span class="text-sm text-gray-400">
					Tick: <span class="font-mono text-white">{tick.toLocaleString()}</span>
				</span>
				{#if isRunning}
					<span class="rounded-full bg-green-500/20 px-3 py-1 text-sm text-green-400">
						{isPaused ? '已暂停' : '运行中'}
					</span>
				{/if}
			</div>
		</div>
	</header>

	<main class="flex h-[calc(100vh-73px)]">
		<aside class="w-80 border-r border-gray-700 bg-gray-800 p-4 overflow-y-auto">
			<ControlPanel
				bind:config
				bind:isRunning
				bind:isPaused
				onStart={handleStart}
				onPause={handlePause}
				onResume={handleResume}
				onStop={handleStop}
				onReset={handleReset}
				onConfigChange={handleConfigChange}
				onSaveSnapshot={handleSaveSnapshot}
				onLoadSnapshot={handleLoadSnapshot}
			/>

			<div class="mt-4">
				<StatsPanel bind:stats bind:tick />
			</div>
		</aside>

		<section class="flex-1 overflow-y-auto p-4">
			<div class="mb-4 flex gap-2 border-b border-gray-700">
				<button
					onclick={() => (activeTab = 'world')}
					class="px-4 py-2 text-sm font-medium transition-colors"
					class:border-b-2={activeTab === 'world'}
					class:border-blue-500={activeTab === 'world'}
					class:text-blue-400={activeTab === 'world'}
					class:text-gray-400={activeTab !== 'world'}
				>
					世界视图
				</button>
				<button
					onclick={() => (activeTab = 'stats')}
					class="px-4 py-2 text-sm font-medium transition-colors"
					class:border-b-2={activeTab === 'stats'}
					class:border-blue-500={activeTab === 'stats'}
					class:text-blue-400={activeTab === 'stats'}
					class:text-gray-400={activeTab !== 'stats'}
				>
					演化统计
				</button>
				<button
					onclick={() => (activeTab = 'phylogeny')}
					class="px-4 py-2 text-sm font-medium transition-colors"
					class:border-b-2={activeTab === 'phylogeny'}
					class:border-blue-500={activeTab === 'phylogeny'}
					class:text-blue-400={activeTab === 'phylogeny'}
					class:text-gray-400={activeTab !== 'phylogeny'}
				>
					系统发育树
				</button>
			</div>

			{#if activeTab === 'world'}
				<div class="space-y-4">
					<div class="flex items-center gap-4">
						<label class="flex items-center gap-2 text-sm">
							<input
								type="checkbox"
								checked={showHeatmap}
								onchange={(e) => {
									showHeatmap = (e.target as HTMLInputElement).checked;
								}}
								class="rounded border-gray-600 bg-gray-700"
							/>
							<span class="text-gray-300">显示热力图</span>
						</label>
					</div>

					<div class="overflow-auto">
						<WorldCanvas
							terrain={terrain}
							organisms={organisms}
							foodSources={foodSources}
							waterSources={waterSources}
							worldWidth={config.width}
							worldHeight={config.height}
							showHeatmap={showHeatmap}
							onOrganismClick={handleOrganismClick}
							onOrganismHover={handleOrganismHover}
						/>
					</div>

					<div class="flex flex-wrap gap-4 text-sm">
						<div class="flex items-center gap-1">
							<div class="h-3 w-3 rounded-full bg-gray-500"></div>
							<span class="text-gray-400">空闲</span>
						</div>
						<div class="flex items-center gap-1">
							<div class="h-3 w-3 rounded-full bg-yellow-500"></div>
							<span class="text-gray-400">觅食</span>
						</div>
						<div class="flex items-center gap-1">
							<div class="h-3 w-3 rounded-full bg-blue-500"></div>
							<span class="text-gray-400">移动</span>
						</div>
						<div class="flex items-center gap-1">
							<div class="h-3 w-3 rounded-full bg-pink-500"></div>
							<span class="text-gray-400">交配</span>
						</div>
						<div class="flex items-center gap-1">
							<div class="h-3 w-3 rounded-full bg-red-500"></div>
							<span class="text-gray-400">攻击</span>
						</div>
					</div>
				</div>
			{/if}

			{#if activeTab === 'stats'}
				<EvolutionChart
					populationHistory={populationHistory}
					speciesCount={speciesCount}
				/>

				{#if populationHistory.length > 0}
					<div class="mt-4 grid grid-cols-3 gap-4">
						<div class="rounded border border-gray-700 bg-gray-800 p-4">
							<div class="text-sm text-gray-400">当前种群</div>
							<div class="text-2xl font-bold text-blue-400">
								{populationHistory[populationHistory.length - 1]?.population ?? 0}
							</div>
						</div>
						<div class="rounded border border-gray-700 bg-gray-800 p-4">
							<div class="text-sm text-gray-400">平均适应度</div>
							<div class="text-2xl font-bold text-green-400">
								{((populationHistory[populationHistory.length - 1]?.meanFitness ?? 0) * 100).toFixed(1)}%
							</div>
						</div>
						<div class="rounded border border-gray-700 bg-gray-800 p-4">
							<div class="text-sm text-gray-400">记录点数</div>
							<div class="text-2xl font-bold text-purple-400">
								{populationHistory.length}
							</div>
						</div>
					</div>
				{/if}
			{/if}

			{#if activeTab === 'phylogeny'}
				<PhylogeneticTreeComponent
					tree={phylogeneticTree}
					species={species}
				/>

				{#if species.size > 0}
					<div class="mt-4 max-h-64 overflow-y-auto">
						<h3 class="mb-2 text-sm font-medium text-gray-300">物种列表</h3>
						<div class="grid grid-cols-2 gap-2">
							{#each Array.from(species.values()) as s}
								<div
									class="flex items-center gap-2 rounded border border-gray-700 bg-gray-800 px-3 py-2"
								>
									<div
										class="h-3 w-3 rounded"
										style="background-color: {s.color};"
									></div>
									<span class="text-sm font-medium">{s.name}</span>
									<span class="ml-auto text-xs text-gray-400">
										{s.isExtinct ? '已灭绝' : `${s.population} 个体`}
									</span>
								</div>
							{/each}
						</div>
					</div>
				{/if}
			{/if}
		</section>

		<aside class="w-96 border-l border-gray-700 bg-gray-800 p-4 overflow-y-auto">
			<OrganismDetail
				organismDetail={selectedOrganismDetail}
				species={species}
			/>

			<div class="mt-4 rounded border border-gray-700 bg-gray-900 p-4">
				<h3 class="mb-2 text-sm font-medium text-gray-300">使用提示</h3>
				<ul class="space-y-1 text-xs text-gray-400">
					<li>• 点击"开始"按钮启动仿真</li>
					<li>• 调整突变率和食物再生速率观察影响</li>
					<li>• 点击世界中的个体查看详情</li>
					<li>• 热力图显示种群密度分布</li>
					<li>• 系统发育树展示物种分化历程</li>
				</ul>
			</div>
		</aside>
	</main>
</div>
