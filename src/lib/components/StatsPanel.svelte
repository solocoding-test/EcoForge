<script lang="ts">
	import type { SimulationStats } from '$lib/types';

	let {
		stats = $bindable<SimulationStats | null>(null),
		tick = $bindable(0)
	}: {
		stats?: SimulationStats | null;
		tick?: number;
	} = $props();
</script>

<div class="space-y-3 rounded-lg border border-gray-700 bg-gray-800 p-4">
	<h3 class="text-lg font-semibold text-white">实时统计</h3>

	{#if stats}
		<div class="grid grid-cols-2 gap-4">
			<div>
				<div class="block text-sm text-gray-400">Tick</div>
				<p class="text-2xl font-bold text-white">{tick.toLocaleString()}</p>
			</div>
			<div>
				<div class="block text-sm text-gray-400">总种群</div>
				<p class="text-2xl font-bold text-white">{stats.population.total.toLocaleString()}</p>
			</div>
			<div>
				<div class="block text-sm text-gray-400">本 tick 出生</div>
				<p class="text-lg text-green-400">+{stats.population.bornThisTick}</p>
			</div>
			<div>
				<div class="block text-sm text-gray-400">本 tick 死亡</div>
				<p class="text-lg text-red-400">-{stats.population.diedThisTick}</p>
			</div>
			<div>
				<div class="block text-sm text-gray-400">平均能量</div>
				<p class="text-lg text-white">{stats.energy.mean.toFixed(1)} ± {stats.energy.std.toFixed(1)}</p>
			</div>
			<div>
				<div class="block text-sm text-gray-400">总能量</div>
				<p class="text-lg text-white">{Math.round(stats.energy.total).toLocaleString()}</p>
			</div>
			<div>
				<div class="block text-sm text-gray-400">平均适应度</div>
				<div class="flex items-center gap-2">
					<div class="h-2 flex-1 rounded-full bg-gray-700">
						<div
							class="h-full rounded-full bg-emerald-500"
							style="width: {stats.genetics.meanFitness * 100}%;"
						></div>
					</div>
					<span class="text-sm text-white">{(stats.genetics.meanFitness * 100).toFixed(1)}%</span>
				</div>
			</div>
			<div>
				<div class="block text-sm text-gray-400">遗传多样性</div>
				<p class="text-lg text-white">{stats.genetics.diversity.toFixed(3)}</p>
			</div>
		</div>

		<div class="border-t border-gray-700 pt-4">
			<h4 class="mb-2 text-sm font-medium text-gray-300">物种统计</h4>
			<div class="grid grid-cols-3 gap-4">
				<div>
					<div class="block text-sm text-gray-400">现存物种</div>
					<p class="text-lg text-emerald-400">{stats.phylogeny.extantSpecies}</p>
				</div>
				<div>
					<div class="block text-sm text-gray-400">已灭绝</div>
					<p class="text-lg text-red-400">{stats.phylogeny.extinctSpecies}</p>
				</div>
				<div>
					<div class="block text-sm text-gray-400">总计</div>
					<p class="text-lg text-white">{stats.phylogeny.totalSpecies}</p>
				</div>
			</div>
		</div>

		{#if stats.phylogeny.eventsThisTick.length > 0}
			<div class="border-t border-gray-700 pt-4">
				<h4 class="mb-2 text-sm font-medium text-gray-300">事件</h4>
				<div class="max-h-32 overflow-y-auto space-y-1">
					{#each stats.phylogeny.eventsThisTick as event}
						<div
							class="flex items-center gap-2 rounded bg-gray-900 px-2 py-1 text-xs"
						>
							<span
								class="rounded px-1 py-0.5 font-medium"
								class:bg-blue-500={event.type === 'speciation'}
								class:bg-red-500={event.type === 'extinction'}
								class:bg-yellow-500={event.type === 'bottleneck'}
								class:bg-purple-500={event.type === 'adaptive_radiation'}
							>
								{event.type === 'speciation' ? '新物种' :
								 event.type === 'extinction' ? '灭绝' :
								 event.type === 'bottleneck' ? '瓶颈' : '辐射'}
							</span>
							<span class="text-gray-300">{event.description}</span>
						</div>
					{/each}
				</div>
			</div>
		{/if}
	{:else}
		<div class="flex h-32 items-center justify-center">
			<p class="text-gray-500">等待仿真启动...</p>
		</div>
	{/if}
</div>
