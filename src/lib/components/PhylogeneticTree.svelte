<script lang="ts">
	import { onMount, tick } from 'svelte';
	import type { PhylogeneticTree as PhylogeneticTreeType, Species } from '$lib/types';

	let {
		tree = null,
		species = new Map<string, Species>()
	}: {
		tree?: PhylogeneticTreeType | null;
		species?: Map<string, Species>;
	} = $props();

	let canvas: HTMLCanvasElement;
	let ctx: CanvasRenderingContext2D | null = null;

	let viewWidth = 800;
	let viewHeight = 400;
	let scale = 1;
	let offsetX = 0;
	let offsetY = 0;
	let isDragging = false;
	let lastMouseX = 0;
	let lastMouseY = 0;
	let hoveredNodeId: string | null = null;

	$effect(() => {
		if (tree) {
			renderTree();
		}
	});

	function handleMouseDown(e: MouseEvent) {
		isDragging = true;
		lastMouseX = e.clientX;
		lastMouseY = e.clientY;
		canvas.style.cursor = 'grabbing';
	}

	function handleMouseMove(e: MouseEvent) {
		if (isDragging) {
			const dx = e.clientX - lastMouseX;
			const dy = e.clientY - lastMouseY;
			offsetX += dx;
			offsetY += dy;
			lastMouseX = e.clientX;
			lastMouseY = e.clientY;
			renderTree();
		} else {
			const rect = canvas.getBoundingClientRect();
			const mouseX = (e.clientX - rect.left) * (canvas.width / rect.width) - offsetX;
			const mouseY = (e.clientY - rect.top) * (canvas.height / rect.height) - offsetY;

			let foundId: string | null = null;

			if (tree) {
				for (const [id, node] of tree.nodes) {
					if (
						mouseX >= node.x - node.width / 2 &&
						mouseX <= node.x + node.width / 2 &&
						mouseY >= node.y - node.height / 2 &&
						mouseY <= node.y + node.height / 2
					) {
						foundId = id;
						break;
					}
				}
			}

			if (foundId !== hoveredNodeId) {
				hoveredNodeId = foundId;
				renderTree();
			}
		}
	}

	function handleMouseUp() {
		isDragging = false;
		canvas.style.cursor = 'grab';
	}

	function handleWheel(e: WheelEvent) {
		e.preventDefault();
		const delta = e.deltaY > 0 ? 0.9 : 1.1;
		scale *= delta;
		scale = Math.max(0.5, Math.min(3, scale));
		renderTree();
	}

	function renderTree() {
		if (!ctx || !tree) return;

		const dpr = window.devicePixelRatio || 1;
		canvas.width = viewWidth * dpr;
		canvas.height = viewHeight * dpr;
		ctx.scale(dpr, dpr);

		ctx.fillStyle = '#1f2937';
		ctx.fillRect(0, 0, viewWidth, viewHeight);

		ctx.save();
		ctx.translate(offsetX, offsetY);
		ctx.scale(scale, scale);

		for (const edge of tree.edges) {
			const fromNode = tree.nodes.get(edge.fromId);
			const toNode = tree.nodes.get(edge.toId);

			if (!fromNode || !toNode) continue;

			ctx.beginPath();
			ctx.moveTo(fromNode.x + fromNode.width / 2, fromNode.y);
			ctx.lineTo(toNode.x - toNode.width / 2, toNode.y);
			ctx.strokeStyle = '#4b5563';
			ctx.lineWidth = 1;
			ctx.stroke();
		}

		for (const [id, node] of tree.nodes) {
			const speciesInfo = species.get(node.speciesId);
			const isHovered = id === hoveredNodeId;

			ctx.fillStyle = node.isExtinct ? '#374151' : (speciesInfo?.color || '#3b82f6');
			ctx.strokeStyle = isHovered ? '#fbbf24' : '#1f2937';
			ctx.lineWidth = isHovered ? 3 : 1;

			const x = node.x - node.width / 2;
			const y = node.y - node.height / 2;

			ctx.fillRect(x, y, node.width, node.height);
			ctx.strokeRect(x, y, node.width, node.height);

			ctx.fillStyle = 'white';
			ctx.font = '12px sans-serif';
			ctx.textAlign = 'center';
			ctx.textBaseline = 'middle';
			ctx.fillText(
				speciesInfo?.name || node.speciesId,
				node.x,
				node.y
			);

			if (node.isExtinct) {
				ctx.strokeStyle = '#ef4444';
				ctx.lineWidth = 2;
				ctx.beginPath();
				ctx.moveTo(x + 4, y + 4);
				ctx.lineTo(x + node.width - 4, y + node.height - 4);
				ctx.moveTo(x + node.width - 4, y + 4);
				ctx.lineTo(x + 4, y + node.height - 4);
				ctx.stroke();
			}

			ctx.fillStyle = '#9ca3af';
			ctx.font = '10px sans-serif';
			ctx.fillText(
				`${node.population} 个体`,
				node.x,
				node.y + node.height / 2 + 12
			);
		}

		ctx.restore();
	}

	onMount(async () => {
		await tick();
		if (canvas) {
			ctx = canvas.getContext('2d')!;
			renderTree();
		}
	});
</script>

<div class="rounded-lg border border-gray-700 bg-gray-800 p-4">
	<div class="mb-2 flex items-center justify-between">
		<h3 class="text-lg font-semibold text-white">系统发育树</h3>
		<div class="flex items-center gap-4 text-sm text-gray-400">
			<span>拖动平移</span>
			<span>滚轮缩放</span>
		</div>
	</div>

	<div class="flex items-center gap-4 text-sm">
		<div class="flex items-center gap-1">
			<div class="h-3 w-3 rounded bg-gray-600"></div>
			<span class="text-gray-400">已灭绝</span>
		</div>
		<div class="flex items-center gap-1">
			<div class="h-3 w-3 rounded bg-blue-500"></div>
			<span class="text-gray-400">现存</span>
		</div>
	</div>

	<canvas
		bind:this={canvas}
		style="width: 100%; height: 400px;"
		onmousedown={handleMouseDown}
		onmousemove={handleMouseMove}
		onmouseup={handleMouseUp}
		onmouseleave={handleMouseUp}
		onwheel={handleWheel}
		style:cursor="grab"
	></canvas>
</div>
