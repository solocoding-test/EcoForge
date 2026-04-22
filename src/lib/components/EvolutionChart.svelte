<script lang="ts">
	import { onMount, onDestroy, tick } from 'svelte';
	import { Chart, registerables, type ChartConfiguration } from 'chart.js';

	Chart.register(...registerables);

	let {
		populationHistory = [],
		speciesCount = { extant: 0, extinct: 0, total: 0 }
	}: {
		populationHistory?: Array<{ tick: number; population: number; meanFitness: number }>;
		speciesCount?: { extant: number; extinct: number; total: number };
	} = $props();

	let populationCanvas: HTMLCanvasElement;
	let fitnessCanvas: HTMLCanvasElement;
	let speciesCanvas: HTMLCanvasElement;

	let populationChart: Chart | null = null;
	let fitnessChart: Chart | null = null;
	let speciesChart: Chart | null = null;

	let chartsInitialized = false;

	$effect(() => {
		if (chartsInitialized && populationHistory.length > 0) {
			updateCharts();
		}
	});

	function updateCharts() {
		if (!populationChart || !fitnessChart || !speciesChart) return;

		const ticks = populationHistory.map((d) => d.tick);
		const populations = populationHistory.map((d) => d.population);
		const fitnesses = populationHistory.map((d) => d.meanFitness);

		populationChart.data.labels = ticks;
		populationChart.data.datasets[0].data = populations;
		populationChart.update();

		fitnessChart.data.labels = ticks;
		fitnessChart.data.datasets[0].data = fitnesses;
		fitnessChart.update();

		speciesChart.data.datasets[0].data = [
			speciesCount.extant,
			speciesCount.extinct
		];
		speciesChart.update();
	}

	function createCharts() {
		const commonOptions = {
			responsive: true,
			maintainAspectRatio: false,
			plugins: {
				legend: {
					labels: {
						color: '#9ca3af'
					}
				}
			},
			scales: {
				x: {
					ticks: { color: '#9ca3af' },
					grid: { color: '#374151' }
				},
				y: {
					ticks: { color: '#9ca3af' },
					grid: { color: '#374151' }
				}
			}
		};

		populationChart = new Chart(populationCanvas, {
			type: 'line',
			data: {
				labels: populationHistory.map((d) => d.tick),
				datasets: [
					{
						label: '种群数量',
						data: populationHistory.map((d) => d.population),
						borderColor: '#3b82f6',
						backgroundColor: 'rgba(59, 130, 246, 0.1)',
						fill: true,
						tension: 0.4,
						pointRadius: 0
					}
				]
			},
			options: {
				...commonOptions,
				plugins: {
					...commonOptions.plugins,
					title: {
						display: true,
						text: '种群数量演化',
						color: '#f3f4f6'
					}
				}
			}
		} as ChartConfiguration);

		fitnessChart = new Chart(fitnessCanvas, {
			type: 'line',
			data: {
				labels: populationHistory.map((d) => d.tick),
				datasets: [
					{
						label: '平均适应度',
						data: populationHistory.map((d) => d.meanFitness),
						borderColor: '#10b981',
						backgroundColor: 'rgba(16, 185, 129, 0.1)',
						fill: true,
						tension: 0.4,
						pointRadius: 0
					}
				]
			},
			options: {
				...commonOptions,
				plugins: {
					...commonOptions.plugins,
					title: {
						display: true,
						text: '平均适应度演化',
						color: '#f3f4f6'
					}
				},
				scales: {
					...commonOptions.scales,
					y: {
						...commonOptions.scales.y,
						min: 0,
						max: 1
					}
				}
			}
		} as ChartConfiguration);

		speciesChart = new Chart(speciesCanvas, {
			type: 'doughnut',
			data: {
				labels: ['现存物种', '已灭绝物种'],
				datasets: [
					{
						data: [speciesCount.extant, speciesCount.extinct],
						backgroundColor: ['#10b981', '#ef4444'],
						borderColor: '#1f2937'
					}
				]
			},
			options: {
				responsive: true,
				maintainAspectRatio: false,
				plugins: {
					...commonOptions.plugins,
					title: {
						display: true,
						text: '物种统计',
						color: '#f3f4f6'
					},
					legend: {
						...commonOptions.plugins.legend,
						position: 'bottom'
					}
				}
			}
		} as ChartConfiguration);

		chartsInitialized = true;
	}

	onMount(async () => {
		await tick();
		createCharts();
	});

	onDestroy(() => {
		populationChart?.destroy();
		fitnessChart?.destroy();
		speciesChart?.destroy();
	});
</script>

<div class="space-y-4 rounded-lg border border-gray-700 bg-gray-800 p-4">
	<h3 class="text-lg font-semibold text-white">演化统计</h3>

	<div class="grid grid-cols-3 gap-4">
		<div class="rounded border border-gray-700 bg-gray-900 p-2" style="height: 250px;">
			<canvas bind:this={populationCanvas}></canvas>
		</div>
		<div class="rounded border border-gray-700 bg-gray-900 p-2" style="height: 250px;">
			<canvas bind:this={fitnessCanvas}></canvas>
		</div>
		<div class="rounded border border-gray-700 bg-gray-900 p-2" style="height: 250px;">
			<canvas bind:this={speciesCanvas}></canvas>
		</div>
	</div>
</div>
