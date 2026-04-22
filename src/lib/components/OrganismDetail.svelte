<script lang="ts">
	import type { Organism, OrganismDetailResponse, Species } from '$lib/types';
	import { getGenomeForDisplay } from '$lib/utils';

	let {
		organismDetail = null,
		species = new Map<string, Species>()
	}: {
		organismDetail?: OrganismDetailResponse | null;
		species?: Map<string, Species>;
	} = $props();

	let organism = $derived(organismDetail?.organism ?? null);
	let speciesInfo = $derived(organism ? species.get(organism.speciesId) : null);

	const behaviorLabels: Record<string, string> = {
		idle: '空闲',
		foraging: '觅食',
		moving: '移动',
		mating: '交配',
		attacking: '攻击',
		fleeing: '逃跑'
	};

	const sexLabels: Record<number, string> = {
		0: '雄性',
		1: '雌性'
	};

	let genomeDisplay = $derived(organism ? getGenomeForDisplay(organism.genome) : []);
</script>

{#if organism}
	<div class="space-y-4 rounded-lg border border-gray-700 bg-gray-800 p-4">
		<div class="flex items-center justify-between">
			<h3 class="text-lg font-semibold text-white">个体详情</h3>
			{#if speciesInfo}
				<span
					class="rounded px-2 py-1 text-sm"
					style="background-color: {speciesInfo.color}; color: white;"
				>
					{speciesInfo.name}
				</span>
			{/if}
		</div>

		<div class="grid grid-cols-2 gap-4">
			<div>
				<div class="block text-sm text-gray-400">ID</div>
				<p class="text-white">{organism.id.substring(0, 12)}...</p>
			</div>
			<div>
				<div class="block text-sm text-gray-400">状态</div>
				<p class="text-white">{behaviorLabels[organism.currentState] || organism.currentState}</p>
			</div>
			<div>
				<div class="block text-sm text-gray-400">能量</div>
				<div class="flex items-center gap-2">
					<div class="h-2 flex-1 rounded-full bg-gray-700">
						<div
							class="h-full rounded-full transition-all"
							style="width: {(organism.energy / organism.maxEnergy) * 100}%; background-color: {organism.energy > organism.maxEnergy * 0.5 ? '#2ecc71' : '#e74c3c'};"
						></div>
					</div>
					<span class="text-sm text-white">{Math.round(organism.energy)}/{organism.maxEnergy}</span>
				</div>
			</div>
			<div>
				<div class="block text-sm text-gray-400">年龄</div>
				<p class="text-white">{organism.age} / {organism.maxAge}</p>
			</div>
			<div>
				<div class="block text-sm text-gray-400">性别</div>
				<p class="text-white">{sexLabels[organism.sex]}</p>
			</div>
			<div>
				<div class="block text-sm text-gray-400">世代</div>
				<p class="text-white">{organism.generation}</p>
			</div>
			<div>
				<div class="block text-sm text-gray-400">位置</div>
				<p class="text-white">({Math.round(organism.x)}, {Math.round(organism.y)})</p>
			</div>
			<div>
				<div class="block text-sm text-gray-400">出生 tick</div>
				<p class="text-white">{organism.birthTick}</p>
			</div>
		</div>

		{#if organism.parentIds}
			<div class="border-t border-gray-700 pt-4">
				<h4 class="mb-2 text-sm font-medium text-gray-300">祖先</h4>
				<div class="flex gap-4">
					<div>
						<div class="block text-sm text-gray-400">父代 1</div>
						<p class="text-white">{organism.parentIds[0].substring(0, 12)}...</p>
					</div>
					<div>
						<div class="block text-sm text-gray-400">父代 2</div>
						<p class="text-white">{organism.parentIds[1].substring(0, 12)}...</p>
					</div>
				</div>
			</div>
		{/if}

		<div class="border-t border-gray-700 pt-4">
			<h4 class="mb-3 text-sm font-medium text-gray-300">基因组</h4>
			<div class="max-h-64 overflow-y-auto">
				<table class="w-full text-sm">
					<thead>
						<tr class="border-b border-gray-700">
							<th class="py-2 text-left text-gray-400">属性</th>
							<th class="py-2 text-left text-gray-400">值</th>
							<th class="py-2 text-left text-gray-400">范围</th>
						</tr>
					</thead>
					<tbody>
						{#each genomeDisplay as gene}
							<tr class="border-b border-gray-700/50">
								<td class="py-2 text-white">{gene.label}</td>
								<td class="py-2">
									<div class="flex items-center gap-2">
										<div class="h-1.5 flex-1 rounded-full bg-gray-700">
											<div
												class="h-full rounded-full bg-blue-500"
												style="width: {((gene.value - gene.min) / (gene.max - gene.min)) * 100}%;"
											></div>
										</div>
										<span class="min-w-[60px] text-right text-white">
											{gene.value.toFixed(2)}
										</span>
									</div>
								</td>
								<td class="py-2 text-gray-400">
									{gene.min.toFixed(1)} - {gene.max.toFixed(1)}
								</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		</div>
	</div>
{:else}
	<div class="flex h-64 items-center justify-center rounded-lg border border-gray-700 bg-gray-800">
		<p class="text-gray-500">点击一个生物以查看详情</p>
	</div>
{/if}
