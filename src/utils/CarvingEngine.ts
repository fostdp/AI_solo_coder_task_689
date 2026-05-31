import { Stroke, Point, generateStrokesFromChar, interpolateStroke } from './strokeParser';
import {
  WoodGrainField,
  CuttingModel,
  StressModel,
  ChippingModel,
  computeStrokeMetrics,
  computeOverallPrecision,
  createParticle,
  updateParticle,
  Particle,
  GrainDirection,
  GrainSample,
  CuttingEvaluation,
  ChippingEvaluation,
  StressEvaluation,
  StrokeWidthRecord,
  TypeBlockSnapshot,
  StrokeMetrics
} from './AncientTypographyModel';

export interface CarvingState {
  character: string;
  fontSize: number;
  depth: number;
  isCarving: boolean;
  isPaused: boolean;
  isComplete: boolean;
  currentStrokeIndex: number;
  currentPointIndex: number;
  strokes: Stroke[];
  carvedPoints: Set<string>;
  precision: number;
  chipping: ChippingEvaluation;
  stress: StressEvaluation;
  strokeResults: CuttingEvaluation[];
  strokeWidths: StrokeWidthRecord[];
  strokeMetrics: StrokeMetrics;
  hasFracture: boolean;
  currentGrain: GrainSample | null;
}

export class CarvingEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private woodGrainCanvas: HTMLCanvasElement;
  private woodGrainCtx: CanvasRenderingContext2D;

  private grainField: WoodGrainField;
  private cuttingModel: CuttingModel;
  private stressModel: StressModel;
  private chippingModel: ChippingModel;

  private state: CarvingState;
  private particles: Particle[] = [];
  private animationId: number | null = null;
  private onStateChange: ((state: CarvingState) => void) | null = null;
  private grainLines: Array<{ x1: number; y1: number; x2: number; y2: number; opacity: number }> = [];
  private chiselTrail: Array<{ x: number; y: number; age: number; maxAge: number }> = [];
  private chippingEdges: Array<{ x: number; y: number; size: number; angle: number; life: number }> = [];
  private fractureCracks: Array<{ points: Array<{ x: number; y: number }>; width: number }> = [];
  private strokeChippingHistory: Array<{ strokeIndex: number; risk: number; grainContribution: number; stressContribution: number; widthContribution: number }> = [];

  private readonly CANVAS_WIDTH = 400;
  private readonly CANVAS_HEIGHT = 400;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.canvas.width = this.CANVAS_WIDTH;
    this.canvas.height = this.CANVAS_HEIGHT;
    this.ctx = canvas.getContext('2d')!;

    this.woodGrainCanvas = document.createElement('canvas');
    this.woodGrainCanvas.width = this.CANVAS_WIDTH;
    this.woodGrainCanvas.height = this.CANVAS_HEIGHT;
    this.woodGrainCtx = this.woodGrainCanvas.getContext('2d')!;

    this.grainField = new WoodGrainField();
    this.cuttingModel = new CuttingModel();
    this.stressModel = new StressModel();
    this.chippingModel = new ChippingModel();

    this.state = this.createInitialState();
    this.generateWoodGrain();
    this.grainLines = this.grainField.generateGrainLineData(this.CANVAS_WIDTH, this.CANVAS_HEIGHT);
  }

  private createInitialState(): CarvingState {
    return {
      character: '木',
      fontSize: 48,
      depth: 0.8,
      isCarving: false,
      isPaused: false,
      isComplete: false,
      currentStrokeIndex: 0,
      currentPointIndex: 0,
      strokes: [],
      carvedPoints: new Set(),
      precision: 0,
      chipping: {
        risk: 0, level: 'low',
        grainContribution: 0, stressContribution: 0, widthContribution: 0
      },
      stress: { concentration: 1.0, fractureProbability: 0, densityFactor: 1.0, fontFactor: 1.0 },
      strokeResults: [],
      strokeWidths: [],
      strokeMetrics: { avgWidth: 0, minWidth: 0, maxWidth: 0, strokeCount: 0, avgSpacing: 0, density: 0 },
      hasFracture: false,
      currentGrain: null
    };
  }

  private generateWoodGrain() {
    const textureData = this.grainField.generateTextureData(this.CANVAS_WIDTH, this.CANVAS_HEIGHT);
    this.woodGrainCtx.putImageData(textureData, 0, 0);
  }

  setCharacter(char: string) {
    if (this.state.isCarving) return;
    this.state.character = char || '木';
    this.resetCarving();
  }

  setFontSize(size: number) {
    if (this.state.isCarving) return;
    this.state.fontSize = Math.max(12, Math.min(72, size));
    this.resetCarving();
  }

  setDepth(depth: number) {
    if (this.state.isCarving) return;
    this.state.depth = Math.max(0.1, Math.min(2.0, depth));
  }

  private generateStrokes() {
    this.state.strokes = generateStrokesFromChar(
      this.state.character,
      this.state.fontSize,
      this.CANVAS_WIDTH,
      this.CANVAS_HEIGHT
    );
    this.state.strokeMetrics = computeStrokeMetrics(this.state.strokes, this.CANVAS_WIDTH);
    this.state.stress = this.stressModel.evaluate(
      this.state.strokes, this.state.fontSize, this.state.depth, this.CANVAS_WIDTH
    );
    this.state.strokeWidths = this.state.strokes.map((s, i) => ({
      strokeIndex: i,
      width: s.widthProfile.avgWidth,
      avgGrainDirection: 'mixed' as GrainDirection,
      grainContribution: 0
    }));
  }

  setOnStateChange(callback: (state: CarvingState) => void) {
    this.onStateChange = callback;
  }

  private notifyStateChange() {
    if (this.onStateChange) {
      this.onStateChange({ ...this.state, carvedPoints: new Set(this.state.carvedPoints) });
    }
  }

  startCarving() {
    if (this.state.isCarving && !this.state.isPaused) return;
    if (!this.state.isPaused) {
      this.resetCarving();
      this.generateStrokes();
    }
    this.state.isCarving = true;
    this.state.isPaused = false;
    this.notifyStateChange();
    this.animate();
  }

  pauseCarving() {
    this.state.isPaused = true;
    this.notifyStateChange();
    if (this.animationId) {
      cancelAnimationFrame(this.animationId);
      this.animationId = null;
    }
  }

  resetCarving() {
    if (this.animationId) {
      cancelAnimationFrame(this.animationId);
      this.animationId = null;
    }
    this.state = {
      ...this.createInitialState(),
      character: this.state.character,
      fontSize: this.state.fontSize,
      depth: this.state.depth
    };
    this.particles = [];
    this.chiselTrail = [];
    this.chippingEdges = [];
    this.fractureCracks = [];
    this.strokeChippingHistory = [];
    this.notifyStateChange();
    this.render();
  }

  private animate() {
    if (!this.state.isCarving || this.state.isPaused) return;
    this.carveStep();
    this.render();
    if (!this.state.isComplete) {
      this.animationId = requestAnimationFrame(() => this.animate());
    }
  }

  private getStrokeAngle(stroke: Stroke, pointIndex: number): number {
    if (stroke.points.length < 2) return 0;
    const p1 = stroke.points[Math.max(0, pointIndex - 1)];
    const p2 = stroke.points[Math.min(stroke.points.length - 1, pointIndex + 1)];
    if (!p1 || !p2) return 0;
    return Math.atan2(p2.y - p1.y, p2.x - p1.x);
  }

  private carveStep() {
    if (this.state.currentStrokeIndex >= this.state.strokes.length) {
      this.state.isCarving = false;
      this.state.isComplete = true;
      this.doTrimming();
      this.notifyStateChange();
      return;
    }

    const stroke = this.state.strokes[this.state.currentStrokeIndex];
    const interpolatedPoints = interpolateStroke(stroke, 80);

    if (this.state.currentPointIndex >= interpolatedPoints.length) {
      const midIdx = Math.floor(stroke.points.length / 2);
      const midPoint = stroke.points[midIdx] || stroke.points[0];
      const strokeAngle = this.getStrokeAngle(stroke, 0);
      const grain = this.grainField.sampleAtAngle(midPoint.x, midPoint.y, strokeAngle);

      const result = this.cuttingModel.evaluate(
        this.state.depth, 0.5, stroke.widthProfile.avgWidth, grain
      );
      this.state.strokeResults.push(result);

      this.state.strokeWidths[this.state.currentStrokeIndex] = {
        strokeIndex: this.state.currentStrokeIndex,
        width: stroke.widthProfile.avgWidth,
        avgGrainDirection: grain.direction,
        grainContribution: this.grainField.grainFactor(grain.direction)
      };

      this.strokeChippingHistory.push({
        strokeIndex: this.state.currentStrokeIndex,
        risk: this.state.chipping.risk,
        grainContribution: this.state.chipping.grainContribution,
        stressContribution: this.state.chipping.stressContribution,
        widthContribution: this.state.chipping.widthContribution
      });

      this.state.precision = computeOverallPrecision(this.state.strokeResults);
      this.state.currentStrokeIndex++;
      this.state.currentPointIndex = 0;
      this.notifyStateChange();
      return;
    }

    const point = interpolatedPoints[this.state.currentPointIndex];
    const strokeAngle = this.getStrokeAngle(stroke, this.state.currentPointIndex);
    const grain = this.grainField.sampleAtAngle(point.x, point.y, strokeAngle);
    this.state.currentGrain = grain;

    this.carvePoint(point, stroke.widthProfile.avgWidth, grain.direction);

    this.chiselTrail.push({ x: point.x, y: point.y, age: 0, maxAge: 30 });

    const complexity = Math.min(3, stroke.points.length / 15);

    this.state.chipping = this.chippingModel.evaluate(
      this.state.depth, 0.5, stroke.widthProfile.avgWidth,
      complexity, grain, this.state.stress
    );

    const fractureProb = this.stressModel.computeFractureWithGrain(
      this.state.stress, this.state.depth, grain.direction
    );

    let particleCount = 3;
    let isFracture = false;

    if (this.state.chipping.risk > 0.3) {
      const edgeCount = Math.floor(this.state.chipping.risk * 3);
      for (let i = 0; i < edgeCount; i++) {
        this.chippingEdges.push({
          x: point.x + (Math.random() - 0.5) * stroke.widthProfile.avgWidth * 1.5,
          y: point.y + (Math.random() - 0.5) * stroke.widthProfile.avgWidth * 1.5,
          size: 1 + this.state.chipping.risk * 3,
          angle: grain.angle + (Math.random() - 0.5) * Math.PI,
          life: 1
        });
      }
    }

    if (Math.random() < fractureProb) {
      this.state.hasFracture = true;
      particleCount = 8;
      isFracture = true;
      this.createFractureGap(point, stroke.widthProfile.avgWidth);
      this.createFractureCrack(point, stroke.widthProfile.avgWidth);
    }

    for (let i = 0; i < particleCount; i++) {
      this.particles.push(createParticle(point.x, point.y, isFracture));
    }

    this.state.currentPointIndex++;
  }

  private createFractureGap(center: Point, radius: number) {
    const fractureRadius = radius * 1.5;
    for (let dy = -fractureRadius; dy <= fractureRadius; dy++) {
      for (let dx = -fractureRadius; dx <= fractureRadius; dx++) {
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist <= fractureRadius && Math.random() < 0.3) {
          const x = Math.floor(center.x + dx);
          const y = Math.floor(center.y + dy);
          this.state.carvedPoints.add(`${x},${y}`);
        }
      }
    }
  }

  private createFractureCrack(center: Point, width: number) {
    const numBranches = 2 + Math.floor(Math.random() * 3);
    for (let b = 0; b < numBranches; b++) {
      const angle = Math.random() * Math.PI * 2;
      const length = width * (1.5 + Math.random() * 3);
      const points: Array<{ x: number; y: number }> = [{ x: center.x, y: center.y }];
      let cx = center.x, cy = center.y;
      const steps = Math.floor(length / 3);
      for (let i = 0; i < steps; i++) {
        const wobble = (Math.random() - 0.5) * 1.5;
        cx += Math.cos(angle + wobble) * 3;
        cy += Math.sin(angle + wobble) * 3;
        points.push({ x: cx, y: cy });
      }
      this.fractureCracks.push({ points, width: 1 + Math.random() * 1.5 });
    }
  }

  private carvePoint(point: Point, strokeWidth: number, grainDirection: GrainDirection) {
    const radius = Math.max(2, strokeWidth / 2);
    const grainMod = grainDirection === 'cross' ? 1.2 : grainDirection === 'mixed' ? 1.1 : 1.0;
    const effectiveRadius = radius * grainMod;

    for (let dy = -effectiveRadius; dy <= effectiveRadius; dy++) {
      for (let dx = -effectiveRadius; dx <= effectiveRadius; dx++) {
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist <= effectiveRadius) {
          const x = Math.floor(point.x + dx);
          const y = Math.floor(point.y + dy);
          this.state.carvedPoints.add(`${x},${y}`);
        }
      }
    }
  }

  private doTrimming() {
    const trimChance = 1 - this.state.chipping.risk * 0.5;
    const pointsToRemove: string[] = [];

    this.state.carvedPoints.forEach(key => {
      const [x, y] = key.split(',').map(Number);
      const neighbors = [
        `${x + 1},${y}`, `${x - 1},${y}`,
        `${x},${y + 1}`, `${x},${y - 1}`
      ];
      const carvedNeighbors = neighbors.filter(n => this.state.carvedPoints.has(n)).length;
      if (carvedNeighbors === 1 && Math.random() > trimChance) {
        pointsToRemove.push(key);
      }
    });

    pointsToRemove.forEach(key => this.state.carvedPoints.delete(key));
    if (this.state.strokeResults.length > 0) {
      this.state.precision = Math.min(100, this.state.precision + 5);
    }
  }

  private render() {
    this.ctx.drawImage(this.woodGrainCanvas, 0, 0);
    this.renderGrainLines();
    this.renderCarvedArea();
    this.renderChippingEdges();
    this.renderFractureCracks();
    this.renderChiselTrail();
    this.renderParticles();
    this.renderChisel();
    this.renderFractureIndicator();
    this.renderWoodBorder();
    this.renderGrainDirectionCompass();
  }

  private renderGrainLines() {
    this.ctx.save();
    for (const line of this.grainLines) {
      this.ctx.beginPath();
      this.ctx.moveTo(line.x1, line.y1);
      this.ctx.lineTo(line.x2, line.y2);
      this.ctx.strokeStyle = `rgba(90, 60, 30, ${line.opacity})`;
      this.ctx.lineWidth = 0.5;
      this.ctx.stroke();
    }
    this.ctx.restore();
  }

  private renderChiselTrail() {
    this.chiselTrail = this.chiselTrail.filter(t => {
      t.age++;
      return t.age < t.maxAge;
    });

    this.ctx.save();
    for (const t of this.chiselTrail) {
      const alpha = 1 - t.age / t.maxAge;
      this.ctx.beginPath();
      this.ctx.arc(t.x, t.y, 1.5, 0, Math.PI * 2);
      this.ctx.fillStyle = `rgba(192, 192, 192, ${alpha * 0.3})`;
      this.ctx.fill();
    }
    this.ctx.restore();
  }

  private renderChippingEdges() {
    this.chippingEdges = this.chippingEdges.filter(e => {
      e.life -= 0.005;
      return e.life > 0;
    });

    this.ctx.save();
    for (const edge of this.chippingEdges) {
      this.ctx.save();
      this.ctx.translate(edge.x, edge.y);
      this.ctx.rotate(edge.angle);
      this.ctx.beginPath();
      this.ctx.moveTo(-edge.size, 0);
      this.ctx.lineTo(0, -edge.size * 0.5);
      this.ctx.lineTo(edge.size, 0);
      this.ctx.lineTo(0, edge.size * 0.5);
      this.ctx.closePath();
      this.ctx.fillStyle = `rgba(80, 45, 15, ${edge.life * 0.6})`;
      this.ctx.fill();
      this.ctx.restore();
    }
    this.ctx.restore();
  }

  private renderFractureCracks() {
    if (this.fractureCracks.length === 0) return;
    this.ctx.save();
    for (const crack of this.fractureCracks) {
      if (crack.points.length < 2) continue;
      this.ctx.beginPath();
      this.ctx.moveTo(crack.points[0].x, crack.points[0].y);
      for (let i = 1; i < crack.points.length; i++) {
        this.ctx.lineTo(crack.points[i].x, crack.points[i].y);
      }
      this.ctx.strokeStyle = 'rgba(40, 20, 5, 0.8)';
      this.ctx.lineWidth = crack.width;
      this.ctx.lineCap = 'round';
      this.ctx.lineJoin = 'round';
      this.ctx.stroke();

      this.ctx.strokeStyle = 'rgba(200, 50, 20, 0.3)';
      this.ctx.lineWidth = crack.width + 2;
      this.ctx.stroke();
    }
    this.ctx.restore();
  }

  private renderGrainDirectionCompass() {
    const grain = this.state.currentGrain;
    if (!grain || !this.state.isCarving) return;

    const cx = this.CANVAS_WIDTH - 40;
    const cy = 40;
    const len = 18;

    this.ctx.save();
    this.ctx.beginPath();
    this.ctx.arc(cx, cy, 24, 0, Math.PI * 2);
    this.ctx.fillStyle = 'rgba(30, 15, 5, 0.6)';
    this.ctx.fill();
    this.ctx.strokeStyle = 'rgba(180, 140, 80, 0.6)';
    this.ctx.lineWidth = 1;
    this.ctx.stroke();

    const angle = grain.angle;
    this.ctx.beginPath();
    this.ctx.moveTo(cx - Math.cos(angle) * len, cy - Math.sin(angle) * len);
    this.ctx.lineTo(cx + Math.cos(angle) * len, cy + Math.sin(angle) * len);
    const dirColor = grain.direction === 'along' ? '#4ade80' : grain.direction === 'cross' ? '#f87171' : '#fbbf24';
    this.ctx.strokeStyle = dirColor;
    this.ctx.lineWidth = 2.5;
    this.ctx.stroke();

    this.ctx.beginPath();
    this.ctx.arc(cx + Math.cos(angle) * len, cy + Math.sin(angle) * len, 3, 0, Math.PI * 2);
    this.ctx.fillStyle = dirColor;
    this.ctx.fill();

    this.ctx.fillStyle = 'rgba(200, 180, 140, 0.8)';
    this.ctx.font = '8px sans-serif';
    this.ctx.textAlign = 'center';
    const dirLabel = grain.direction === 'along' ? '顺' : grain.direction === 'cross' ? '横' : '斜';
    this.ctx.fillText(dirLabel, cx, cy + 35);
    this.ctx.restore();
  }

  private renderCarvedArea() {
    const carvedImageData = this.ctx.getImageData(0, 0, this.CANVAS_WIDTH, this.CANVAS_HEIGHT);
    const data = carvedImageData.data;
    const grainDir = this.state.currentGrain?.direction || 'mixed';

    this.state.carvedPoints.forEach(key => {
      const [x, y] = key.split(',').map(Number);
      if (x < 0 || x >= this.CANVAS_WIDTH || y < 0 || y >= this.CANVAS_HEIGHT) return;

      const [r, g, b] = this.grainField.getCarvedPixelColor(
        x, y, this.state.depth, this.state.stress.concentration, grainDir
      );

      const idx = (y * this.CANVAS_WIDTH + x) * 4;
      const chipNoise = (Math.random() - 0.5) * this.state.chipping.risk * 40;
      const grainNoise = grainDir === 'cross' ? (Math.random() - 0.5) * 20 : 0;

      data[idx] = Math.max(0, Math.min(255, r + chipNoise + grainNoise));
      data[idx + 1] = Math.max(0, Math.min(255, g + chipNoise + grainNoise));
      data[idx + 2] = Math.max(0, Math.min(255, b + chipNoise + grainNoise));
      data[idx + 3] = 255;
    });

    this.ctx.putImageData(carvedImageData, 0, 0);
  }

  private renderParticles() {
    this.particles = this.particles.filter(p => {
      const alive = updateParticle(p);
      if (alive) {
        this.ctx.beginPath();
        this.ctx.arc(p.x, p.y, p.size * p.life, 0, Math.PI * 2);
        this.ctx.fillStyle = p.color;
        this.ctx.globalAlpha = p.life;
        this.ctx.fill();
        this.ctx.globalAlpha = 1;
      }
      return alive;
    });
  }

  private renderChisel() {
    if (!this.state.isCarving || this.state.strokes.length === 0) return;
    const stroke = this.state.strokes[this.state.currentStrokeIndex];
    if (!stroke) return;

    const interpolatedPoints = interpolateStroke(stroke, 80);
    const point = interpolatedPoints[Math.min(this.state.currentPointIndex, interpolatedPoints.length - 1)];
    if (!point) return;

    const strokeAngle = this.getStrokeAngle(stroke, this.state.currentPointIndex);
    const chiselAngle = strokeAngle + Math.PI / 4;

    this.ctx.save();
    this.ctx.translate(point.x, point.y);
    this.ctx.rotate(chiselAngle);

    this.ctx.fillStyle = '#6B3A1F';
    this.ctx.fillRect(-4, -28, 8, 30);

    for (let i = 0; i < 3; i++) {
      this.ctx.fillStyle = `rgba(100, 60, 20, ${0.3 + i * 0.1})`;
      this.ctx.fillRect(-4 + i * 3, -28 + i * 8, 2, 8);
    }

    const gradient = this.ctx.createLinearGradient(-6, 2, 6, 2);
    gradient.addColorStop(0, '#909090');
    gradient.addColorStop(0.3, '#D0D0D0');
    gradient.addColorStop(0.7, '#E8E8E8');
    gradient.addColorStop(1, '#A0A0A0');
    this.ctx.fillStyle = gradient;
    this.ctx.beginPath();
    this.ctx.moveTo(-6, 2); this.ctx.lineTo(6, 2);
    this.ctx.lineTo(2, 14); this.ctx.lineTo(-2, 14);
    this.ctx.closePath(); this.ctx.fill();

    this.ctx.fillStyle = '#C8C8C8';
    this.ctx.beginPath();
    this.ctx.moveTo(-2, 14); this.ctx.lineTo(2, 14);
    this.ctx.lineTo(0, 22);
    this.ctx.closePath(); this.ctx.fill();

    const grain = this.state.currentGrain;
    if (grain) {
      const sparkChance = grain.direction === 'cross' ? 0.4 : 0.15;
      if (Math.random() < sparkChance) {
        const sparkAngle = chiselAngle + Math.PI + (Math.random() - 0.5);
        const sparkLen = 3 + Math.random() * 6;
        this.ctx.beginPath();
        this.ctx.moveTo(0, 18);
        this.ctx.lineTo(
          Math.cos(sparkAngle) * sparkLen,
          18 + Math.sin(sparkAngle) * sparkLen
        );
        this.ctx.strokeStyle = 'rgba(255, 200, 50, 0.8)';
        this.ctx.lineWidth = 1;
        this.ctx.stroke();
      }
    }

    this.ctx.restore();
  }

  private renderFractureIndicator() {
    if (!this.state.hasFracture || !this.state.isCarving) return;
    this.ctx.save();
    this.ctx.globalAlpha = 0.5 + Math.sin(Date.now() * 0.01) * 0.3;
    this.ctx.fillStyle = '#FF0000';
    this.ctx.font = 'bold 16px STKaiti, KaiTi, serif';
    this.ctx.textAlign = 'center';
    this.ctx.fillText('⚠️ 木材断裂!', this.CANVAS_WIDTH / 2, 30);
    this.ctx.restore();
  }

  private renderWoodBorder() {
    this.ctx.save();

    this.ctx.strokeStyle = '#2C1810';
    this.ctx.lineWidth = 10;
    this.ctx.strokeRect(3, 3, this.CANVAS_WIDTH - 6, this.CANVAS_HEIGHT - 6);

    this.ctx.strokeStyle = '#5D4037';
    this.ctx.lineWidth = 2;
    this.ctx.strokeRect(12, 12, this.CANVAS_WIDTH - 24, this.CANVAS_HEIGHT - 24);

    this.ctx.strokeStyle = '#4A3228';
    this.ctx.lineWidth = 1;
    this.ctx.strokeRect(15, 15, this.CANVAS_WIDTH - 30, this.CANVAS_HEIGHT - 30);

    const cornerLen = 20;
    const inset = 14;
    this.ctx.strokeStyle = '#8B7355';
    this.ctx.lineWidth = 1.5;
    const corners = [
      [inset, inset], [this.CANVAS_WIDTH - inset, inset],
      [inset, this.CANVAS_HEIGHT - inset], [this.CANVAS_WIDTH - inset, this.CANVAS_HEIGHT - inset]
    ];
    for (const [cx, cy] of corners) {
      const sx = cx < this.CANVAS_WIDTH / 2 ? 1 : -1;
      const sy = cy < this.CANVAS_HEIGHT / 2 ? 1 : -1;
      this.ctx.beginPath();
      this.ctx.moveTo(cx + sx * cornerLen, cy);
      this.ctx.lineTo(cx, cy);
      this.ctx.lineTo(cx, cy + sy * cornerLen);
      this.ctx.stroke();
    }

    this.ctx.restore();
  }

  renderInitial() { this.render(); }

  getState(): CarvingState {
    return { ...this.state, carvedPoints: new Set(this.state.carvedPoints) };
  }

  getImageData(): string {
    return this.canvas.toDataURL('image/png');
  }

  getSnapshot(): TypeBlockSnapshot {
    return {
      character: this.state.character,
      fontSize: this.state.fontSize,
      depth: this.state.depth,
      precision: this.state.precision,
      stress: this.state.stress,
      chipping: this.state.chipping,
      strokeWidths: this.state.strokeWidths,
      grainSeed: this.grainField.getSeed(),
      hasFracture: this.state.hasFracture,
      carvedArea: this.state.carvedPoints.size,
      blockSize: this.CANVAS_WIDTH
    };
  }

  getChippingHistory() {
    return this.strokeChippingHistory;
  }

  destroy() {
    if (this.animationId) cancelAnimationFrame(this.animationId);
  }
}
