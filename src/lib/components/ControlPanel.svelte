<script lang="ts">
	import type { SimulationConfig } from '$lib/types';

	let {
		config = $bindable<SimulationConfig>({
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
		}),
		isRunning = $bindable(false),
		isPaused = $bindable(false),
		onStart,
		onPause,
		onResume,
		onStop,
		onReset,
		onConfigChange,
		onSaveSnapshot,
		onLoadSnapshot
	}: {
		config?: SimulationConfig;
		isRunning?: boolean;
		isPaused?: boolean;
		onStart: () => void;
		onPause: () => void;
		onResume: () => void;
		onStop: () => void;
		onReset: () => void;
		onConfigChange: (config: Partial<SimulationConfig>) => void;
		onSaveSnapshot: () => void;
		onLoadSnapshot: () => void;
	} = $props();
</script>

<div class="space-y-4 rounded-lg border border-gray-700 bg-gray-800 p-4">
	<h3 class="text-lg font-semibold text-white">控制面板</h3>

	<div class="flex flex-wrap gap-2">
		{#if !isRunning}
			<button
				onclick={onStart}
				class="rounded bg-green-600 px-4 py-2 text-white hover:bg-green-700 transition-colors"
			>
				开始
			</button>
		{:else if isPaused}
			<button
				onclick={onResume}
				class="rounded bg-green-600 px-4 py-2 text-white hover:bg-green-700 transition-colors"
			>
				继续
			</button>
		{:else}
			<button
				onclick={onPause}
				class="rounded bg-yellow-600 px-4 py-2 text-white hover:bg-yellow-700 transition-colors"
			>
				暂停
			</button>
		{/if}

		{#if isRunning}
			<button
				onclick={onStop}
				class="rounded bg-red-600 px-4 py-2 text-white hover:bg-red-700 transition-colors"
			>
				停止
			</button>
		{/if}

		<button
			onclick={onReset}
			class="rounded bg-gray-600 px-4 py-2 text-white hover:bg-gray-700 transition-colors"
		>
			重置
		</button>
	</div>

	<div class="border-t border-gray-700 pt-4">
		<h4 class="mb-3 text-sm font-medium text-gray-300">仿真参数</h4>
		<div class="space-y-3">
			<div>
				<div class="block text-sm text-gray-400">
					突变率: {config.mutationRate.toFixed(3)}
				</div>
				<input
					type="range"
					min="0"
					max="0.5"
					step="0.001"
					value={config.mutationRate}
					oninput={(e) =>
						onConfigChange({ mutationRate: parseFloat((e.target as HTMLInputElement).value) })}
					class="w-full"
				/>
			</div>

			<div>
				<div class="block text-sm text-gray-400">
					食物再生速率: {config.foodRegenerationRate.toFixed(2)}
				</div>
				<input
					type="range"
					min="0"
					max="5"
					step="0.1"
					value={config.foodRegenerationRate}
					oninput={(e) =>
						onConfigChange({
							foodRegenerationRate: parseFloat((e.target as HTMLInputElement).value)
						})}
					class="w-full"
				/>
			</div>

			<div>
				<div class="block text-sm text-gray-400">
					最大生物数量: {config.maxOrganisms}
				</div>
				<input
					type="range"
					min="100"
					max="10000"
					step="100"
					value={config.maxOrganisms}
					oninput={(e) =>
						onConfigChange({ maxOrganisms: parseInt((e.target as HTMLInputElement).value) })}
					class="w-full"
				/>
			</div>
		</div>
	</div>

	<div class="border-t border-gray-700 pt-4">
		<h4 class="mb-3 text-sm font-medium text-gray-300">快照管理</h4>
		<div class="flex gap-2">
			<button
				onclick={onSaveSnapshot}
				class="rounded bg-blue-600 px-4 py-2 text-sm text-white hover:bg-blue-700 transition-colors"
			>
				保存
			</button>
			<button
				onclick={onLoadSnapshot}
				class="rounded bg-blue-600 px-4 py-2 text-sm text-white hover:bg-blue-700 transition-colors"
			>
				加载
			</button>
		</div>
	</div>
</div>
