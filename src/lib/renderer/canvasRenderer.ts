import type {
	OrganismSnapshot,
	TerrainCell,
	TerrainType,
	FoodSource,
	WaterSource,
	PopulationDensity,
	BehaviorState
} from '$lib/types';
import { BehaviorState as BehaviorStateEnum, TerrainType as TerrainTypeEnum } from '$lib/types';

interface RenderConfig {
	cellSize: number;
	organismRadius: number;
	showTerrain: boolean;
	showFood: boolean;
	showWater: boolean;
	showOrganisms: boolean;
	showHeatmap: boolean;
}

const DEFAULT_RENDER_CONFIG: RenderConfig = {
	cellSize: 4,
	organismRadius: 3,
	showTerrain: true,
	showFood: true,
	showWater: true,
	showOrganisms: true,
	showHeatmap: false
};

const TERRAIN_COLORS: Record<TerrainType, string> = {
	[TerrainTypeEnum.Water]: '#1a5276',
	[TerrainTypeEnum.Plain]: '#27ae60',
	[TerrainTypeEnum.Mountain]: '#7f8c8d'
};

const BEHAVIOR_COLORS: Record<BehaviorState, string> = {
	[BehaviorStateEnum.Idle]: '#95a5a6',
	[BehaviorStateEnum.Foraging]: '#f39c12',
	[BehaviorStateEnum.Moving]: '#3498db',
	[BehaviorStateEnum.Mating]: '#e91e63',
	[BehaviorStateEnum.Attacking]: '#e74c3c',
	[BehaviorStateEnum.Fleeing]: '#9b59b6'
};

export class CanvasRenderer {
	private canvas: HTMLCanvasElement;
	private ctx: CanvasRenderingContext2D;
	private config: RenderConfig;
	
	private worldWidth: number = 200;
	private worldHeight: number = 200;
	
	private terrain: TerrainCell[][] = [];
	private organisms: Map<string, OrganismSnapshot> = new Map();
	private foodSources: FoodSource[] = [];
	private waterSources: WaterSource[] = [];
	private populationDensity: PopulationDensity | null = null;
	
	private hoveredOrganismId: string | null = null;
	private selectedOrganismId: string | null = null;
	
	private onOrganismClick: ((organismId: string) => void) | null = null;
	private onOrganismHover: ((organismId: string | null) => void) | null = null;
	
	private animationFrameId: number | null = null;
	private isAnimating: boolean = false;
	
	constructor(canvas: HTMLCanvasElement, config: Partial<RenderConfig> = {}) {
		this.canvas = canvas;
		this.ctx = canvas.getContext('2d')!;
		this.config = { ...DEFAULT_RENDER_CONFIG, ...config };
		
		this.setupEventListeners();
	}
	
	private setupEventListeners(): void {
		this.canvas.addEventListener('click', this.handleClick.bind(this));
		this.canvas.addEventListener('mousemove', this.handleMouseMove.bind(this));
		this.canvas.addEventListener('mouseleave', () => {
			this.hoveredOrganismId = null;
			if (this.onOrganismHover) {
				this.onOrganismHover(null);
			}
		});
	}
	
	private handleClick(e: MouseEvent): void {
		const rect = this.canvas.getBoundingClientRect();
		const scaleX = this.canvas.width / rect.width;
		const scaleY = this.canvas.height / rect.height;
		
		const x = (e.clientX - rect.left) * scaleX;
		const y = (e.clientY - rect.top) * scaleY;
		
		const worldX = x / this.config.cellSize;
		const worldY = y / this.config.cellSize;
		
		for (const organism of this.organisms.values()) {
			if (!organism.isAlive) continue;
			
			const dx = organism.x - worldX;
			const dy = organism.y - worldY;
			const dist = Math.sqrt(dx * dx + dy * dy);
			
			if (dist <= this.config.organismRadius * 2) {
				this.selectedOrganismId = organism.id;
				if (this.onOrganismClick) {
					this.onOrganismClick(organism.id);
				}
				return;
			}
		}
		
		this.selectedOrganismId = null;
	}
	
	private handleMouseMove(e: MouseEvent): void {
		const rect = this.canvas.getBoundingClientRect();
		const scaleX = this.canvas.width / rect.width;
		const scaleY = this.canvas.height / rect.height;
		
		const x = (e.clientX - rect.left) * scaleX;
		const y = (e.clientY - rect.top) * scaleY;
		
		const worldX = x / this.config.cellSize;
		const worldY = y / this.config.cellSize;
		
		let foundId: string | null = null;
		
		for (const organism of this.organisms.values()) {
			if (!organism.isAlive) continue;
			
			const dx = organism.x - worldX;
			const dy = organism.y - worldY;
			const dist = Math.sqrt(dx * dx + dy * dy);
			
			if (dist <= this.config.organismRadius * 2) {
				foundId = organism.id;
				break;
			}
		}
		
		if (foundId !== this.hoveredOrganismId) {
			this.hoveredOrganismId = foundId;
			if (this.onOrganismHover) {
				this.onOrganismHover(foundId);
			}
		}
	}
	
	setWorldSize(width: number, height: number): void {
		this.worldWidth = width;
		this.worldHeight = height;
		this.resizeCanvas();
	}
	
	private resizeCanvas(): void {
		const dpr = window.devicePixelRatio || 1;
		this.canvas.width = this.worldWidth * this.config.cellSize * dpr;
		this.canvas.height = this.worldHeight * this.config.cellSize * dpr;
		this.canvas.style.width = `${this.worldWidth * this.config.cellSize}px`;
		this.canvas.style.height = `${this.worldHeight * this.config.cellSize}px`;
		this.ctx.scale(dpr, dpr);
	}
	
	setTerrain(terrain: TerrainCell[][]): void {
		this.terrain = terrain;
	}
	
	setOrganisms(organisms: OrganismSnapshot[]): void {
		const newIds = new Set<string>();
		for (const org of organisms) {
			if (org.isAlive) {
				this.organisms.set(org.id, org);
				newIds.add(org.id);
			}
		}
		
		for (const id of this.organisms.keys()) {
			if (!newIds.has(id)) {
				this.organisms.delete(id);
			}
		}
	}
	
	setFoodSources(foodSources: FoodSource[]): void {
		this.foodSources = foodSources;
	}
	
	setWaterSources(waterSources: WaterSource[]): void {
		this.waterSources = waterSources;
	}
	
	setPopulationDensity(density: PopulationDensity | null): void {
		this.populationDensity = density;
	}
	
	setConfig(config: Partial<RenderConfig>): void {
		this.config = { ...this.config, ...config };
	}
	
	startAnimation(): void {
		if (this.isAnimating) return;
		this.isAnimating = true;
		this.animate();
	}
	
	stopAnimation(): void {
		this.isAnimating = false;
		if (this.animationFrameId) {
			cancelAnimationFrame(this.animationFrameId);
			this.animationFrameId = null;
		}
	}
	
	private animate(): void {
		if (!this.isAnimating) return;
		
		this.render();
		this.animationFrameId = requestAnimationFrame(() => this.animate());
	}
	
	render(): void {
		const { ctx, config, worldWidth, worldHeight } = this;
		const cellSize = config.cellSize;
		
		ctx.clearRect(0, 0, worldWidth * cellSize, worldHeight * cellSize);
		
		if (config.showHeatmap && this.populationDensity) {
			this.renderHeatmap();
		} else if (config.showTerrain) {
			this.renderTerrain();
		} else {
			ctx.fillStyle = '#1a1a2e';
			ctx.fillRect(0, 0, worldWidth * cellSize, worldHeight * cellSize);
		}
		
		if (config.showWater) {
			this.renderWaterSources();
		}
		
		if (config.showFood) {
			this.renderFoodSources();
		}
		
		if (config.showOrganisms) {
			this.renderOrganisms();
		}
		
		if (this.selectedOrganismId) {
			this.renderSelectedOrganism();
		}
		
		if (this.hoveredOrganismId && this.hoveredOrganismId !== this.selectedOrganismId) {
			this.renderHoveredOrganism();
		}
	}
	
	private renderTerrain(): void {
		const { ctx, terrain, config, worldWidth, worldHeight } = this;
		const cellSize = config.cellSize;
		
		for (let y = 0; y < worldHeight && y < terrain.length; y++) {
			for (let x = 0; x < worldWidth && x < (terrain[y]?.length || 0); x++) {
				const cell = terrain[y]?.[x];
				if (!cell) continue;
				
				ctx.fillStyle = TERRAIN_COLORS[cell.type];
				ctx.fillRect(x * cellSize, y * cellSize, cellSize, cellSize);
				
				if (cell.type === TerrainTypeEnum.Plain) {
					const brightness = 0.7 + cell.elevation * 0.3;
					ctx.fillStyle = `rgba(0, 0, 0, ${(1 - brightness) * 0.2})`;
					ctx.fillRect(x * cellSize, y * cellSize, cellSize, cellSize);
				}
			}
		}
	}
	
	private renderHeatmap(): void {
		if (!this.populationDensity) return;
		
		const { ctx, config, worldWidth, worldHeight } = this;
		const cellSize = config.cellSize;
		const density = this.populationDensity;
		
		const gridCellSizeX = worldWidth / density.width;
		const gridCellSizeY = worldHeight / density.height;
		
		let maxCount = 0;
		for (let y = 0; y < density.height; y++) {
			for (let x = 0; x < density.width; x++) {
				maxCount = Math.max(maxCount, density.cells[y][x].count);
			}
		}
		
		for (let y = 0; y < density.height; y++) {
			for (let x = 0; x < density.width; x++) {
				const cell = density.cells[y][x];
				const intensity = maxCount > 0 ? cell.count / maxCount : 0;
				
				const r = Math.floor(intensity * 255);
				const g = Math.floor((1 - intensity) * 100);
				const b = Math.floor((1 - intensity) * 255);
				
				ctx.fillStyle = `rgba(${r}, ${g}, ${b}, 0.7)`;
				ctx.fillRect(
					x * gridCellSizeX * cellSize,
					y * gridCellSizeY * cellSize,
					gridCellSizeX * cellSize,
					gridCellSizeY * cellSize
				);
			}
		}
	}
	
	private renderFoodSources(): void {
		const { ctx, config, foodSources } = this;
		const cellSize = config.cellSize;
		
		for (const food of foodSources) {
			if (food.amount <= 0) continue;
			
			const ratio = food.amount / food.maxAmount;
			const radius = 2 + ratio * 3;
			
			ctx.fillStyle = '#8B4513';
			ctx.beginPath();
			ctx.arc(
				food.x * cellSize + cellSize / 2,
				food.y * cellSize + cellSize / 2,
				radius * cellSize / 4,
				0,
				Math.PI * 2
			);
			ctx.fill();
		}
	}
	
	private renderWaterSources(): void {
		const { ctx, config, waterSources } = this;
		const cellSize = config.cellSize;
		
		for (const water of waterSources) {
			if (water.amount <= 0) continue;
			
			const ratio = water.amount / water.maxAmount;
			
			ctx.fillStyle = `rgba(52, 152, 219, ${0.3 + ratio * 0.4})`;
			ctx.fillRect(
				water.x * cellSize,
				water.y * cellSize,
				cellSize,
				cellSize
			);
		}
	}
	
	private renderOrganisms(): void {
		const { ctx, config, organisms } = this;
		const cellSize = config.cellSize;
		
		for (const organism of organisms.values()) {
			if (!organism.isAlive) continue;
			
			const x = organism.x * cellSize;
			const y = organism.y * cellSize;
			const radius = config.organismRadius * organism.genome?.bodySize || 1;
			
			const energyRatio = organism.energy / organism.maxEnergy;
			const baseColor = BEHAVIOR_COLORS[organism.currentState];
			
			ctx.fillStyle = baseColor;
			ctx.globalAlpha = 0.5 + energyRatio * 0.5;
			
			ctx.beginPath();
			ctx.arc(x, y, radius * cellSize / 4, 0, Math.PI * 2);
			ctx.fill();
			
			ctx.globalAlpha = 1;
			ctx.strokeStyle = energyRatio > 0.5 ? '#2ecc71' : '#e74c3c';
			ctx.lineWidth = 1;
			ctx.stroke();
		}
	}
	
	private renderSelectedOrganism(): void {
		if (!this.selectedOrganismId) return;
		
		const organism = this.organisms.get(this.selectedOrganismId);
		if (!organism) return;
		
		const { ctx, config } = this;
		const cellSize = config.cellSize;
		
		const x = organism.x * cellSize;
		const y = organism.y * cellSize;
		const radius = config.organismRadius * 2 * (organism.genome?.bodySize || 1);
		
		ctx.strokeStyle = '#f1c40f';
		ctx.lineWidth = 2;
		ctx.beginPath();
		ctx.arc(x, y, radius * cellSize / 4, 0, Math.PI * 2);
		ctx.stroke();
		
		const perceptionRadius = (organism.genome?.perceptionRadius || 5) * cellSize;
		ctx.strokeStyle = 'rgba(241, 196, 15, 0.3)';
		ctx.lineWidth = 1;
		ctx.setLineDash([5, 5]);
		ctx.beginPath();
		ctx.arc(x, y, perceptionRadius, 0, Math.PI * 2);
		ctx.stroke();
		ctx.setLineDash([]);
	}
	
	private renderHoveredOrganism(): void {
		if (!this.hoveredOrganismId) return;
		
		const organism = this.organisms.get(this.hoveredOrganismId);
		if (!organism) return;
		
		const { ctx, config } = this;
		const cellSize = config.cellSize;
		
		const x = organism.x * cellSize;
		const y = organism.y * cellSize;
		const radius = config.organismRadius * 1.5 * (organism.genome?.bodySize || 1);
		
		ctx.strokeStyle = '#3498db';
		ctx.lineWidth = 1.5;
		ctx.beginPath();
		ctx.arc(x, y, radius * cellSize / 4, 0, Math.PI * 2);
		ctx.stroke();
	}
	
	setOnOrganismClick(callback: (organismId: string) => void): void {
		this.onOrganismClick = callback;
	}
	
	setOnOrganismHover(callback: (organismId: string | null) => void): void {
		this.onOrganismHover = callback;
	}
	
	getSelectedOrganismId(): string | null {
		return this.selectedOrganismId;
	}
	
	clearSelection(): void {
		this.selectedOrganismId = null;
	}
	
	destroy(): void {
		this.stopAnimation();
		this.canvas.removeEventListener('click', this.handleClick.bind(this));
		this.canvas.removeEventListener('mousemove', this.handleMouseMove.bind(this));
	}
}
