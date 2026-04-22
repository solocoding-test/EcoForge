<script lang="ts">
	import { onMount, onDestroy, tick } from 'svelte';
	import { CanvasRenderer } from '$lib/renderer';
	import type {
		OrganismSnapshot,
		TerrainCell,
		FoodSource,
		WaterSource,
		PopulationDensity
	} from '$lib/types';

	let canvas: HTMLCanvasElement;
	let renderer: CanvasRenderer | null = null;

	let {
		terrain = [],
		organisms = [],
		foodSources = [],
		waterSources = [],
		populationDensity = null,
		worldWidth = 200,
		worldHeight = 200,
		showHeatmap = false,
		onOrganismClick = null,
		onOrganismHover = null
	}: {
		terrain?: TerrainCell[][];
		organisms?: OrganismSnapshot[];
		foodSources?: FoodSource[];
		waterSources?: WaterSource[];
		populationDensity?: PopulationDensity | null;
		worldWidth?: number;
		worldHeight?: number;
		showHeatmap?: boolean;
		onOrganismClick?: ((id: string) => void) | null;
		onOrganismHover?: ((id: string | null) => void) | null;
	} = $props();

	onMount(async () => {
		await tick();
		if (canvas) {
			renderer = new CanvasRenderer(canvas);
			renderer.setWorldSize(worldWidth, worldHeight);
			renderer.setTerrain(terrain);
			renderer.setOrganisms(organisms);
			renderer.setFoodSources(foodSources);
			renderer.setWaterSources(waterSources);
			renderer.setPopulationDensity(populationDensity);
			renderer.setConfig({ showHeatmap });

			if (onOrganismClick) {
				renderer.setOnOrganismClick(onOrganismClick);
			}
			if (onOrganismHover) {
				renderer.setOnOrganismHover(onOrganismHover);
			}

			renderer.startAnimation();
			renderer.render();
		}
	});

	onDestroy(() => {
		if (renderer) {
			renderer.destroy();
			renderer = null;
		}
	});

	$effect(() => {
		if (renderer) {
			renderer.setTerrain(terrain);
		}
	});

	$effect(() => {
		if (renderer) {
			renderer.setOrganisms(organisms);
		}
	});

	$effect(() => {
		if (renderer) {
			renderer.setFoodSources(foodSources);
		}
	});

	$effect(() => {
		if (renderer) {
			renderer.setWaterSources(waterSources);
		}
	});

	$effect(() => {
		if (renderer) {
			renderer.setPopulationDensity(populationDensity);
		}
	});

	$effect(() => {
		if (renderer) {
			renderer.setConfig({ showHeatmap });
		}
	});
</script>

<div class="relative overflow-auto rounded-lg border border-gray-700 bg-gray-900" style="min-width: 800px; min-height: 800px;">
	<canvas bind:this={canvas}></canvas>
</div>
