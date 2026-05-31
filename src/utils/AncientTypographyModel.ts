import { Stroke, Point } from './strokeParser';

export type GrainDirection = 'along' | 'cross' | 'mixed';

export interface GrainSample {
  angle: number;
  intensity: number;
  hardness: number;
  direction: GrainDirection;
}

export interface CuttingEvaluation {
  effectiveDepth: number;
  precision: number;
  resistance: number;
  cuttingForce: number;
  grainAtCut: GrainSample;
}

export interface ChippingEvaluation {
  risk: number;
  level: 'low' | 'medium' | 'high' | 'critical';
  grainContribution: number;
  stressContribution: number;
  widthContribution: number;
}

export interface StressEvaluation {
  concentration: number;
  fractureProbability: number;
  densityFactor: number;
  fontFactor: number;
}

export interface StrokeWidthRecord {
  strokeIndex: number;
  width: number;
  avgGrainDirection: GrainDirection;
  grainContribution: number;
}

export interface TypeBlockSnapshot {
  character: string;
  fontSize: number;
  depth: number;
  precision: number;
  stress: StressEvaluation;
  chipping: ChippingEvaluation;
  strokeWidths: StrokeWidthRecord[];
  grainSeed: number;
  hasFracture: boolean;
  carvedArea: number;
  blockSize: number;
}

export interface StrokeMetrics {
  avgWidth: number;
  minWidth: number;
  maxWidth: number;
  strokeCount: number;
  avgSpacing: number;
  density: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  isFracture: boolean;
}

const WOOD_BASE_HARDNESS = 0.85;
const CARVING_ANGLE = Math.PI / 4;
const GRAIN_ALONG_FACTOR = 0.6;
const GRAIN_CROSS_FACTOR = 1.8;
const GRAIN_MIXED_FACTOR = 1.0;
const STRESS_THRESHOLD = 3.0;

export class WoodGrainField {
  private seed: number;
  private baseAngle: number;

  constructor(seed: number = Math.random() * 1000, baseAngle: number = 0) {
    this.seed = seed;
    this.baseAngle = baseAngle;
  }

  getSeed(): number { return this.seed; }

  sample(x: number, y: number): GrainSample {
    const angle = this.localAngle(x, y);
    const intensity = this.localIntensity(x, y);
    const hardness = this.localHardness(x, y);
    const direction = this.classifyDirection(0, angle);
    return { angle, intensity, hardness, direction };
  }

  sampleAtAngle(x: number, y: number, strokeAngle: number): GrainSample {
    const grainAngle = this.totalAngle(x, y);
    const intensity = this.localIntensity(x, y);
    const hardness = this.localHardness(x, y);
    const direction = this.classifyDirection(strokeAngle, grainAngle);
    return { angle: grainAngle, intensity, hardness, direction };
  }

  classifyDirection(strokeAngle: number, grainAngle: number): GrainDirection {
    const diff = Math.abs(((strokeAngle - grainAngle + Math.PI * 2) % (Math.PI * 2)) % Math.PI);
    const normalized = Math.min(diff, Math.PI - diff);
    if (normalized < Math.PI / 6) return 'along';
    if (normalized > Math.PI / 3) return 'cross';
    return 'mixed';
  }

  grainFactor(direction: GrainDirection): number {
    switch (direction) {
      case 'along': return GRAIN_ALONG_FACTOR;
      case 'cross': return GRAIN_CROSS_FACTOR;
      case 'mixed': return GRAIN_MIXED_FACTOR;
    }
  }

  generateTextureData(width: number, height: number): ImageData {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d')!;
    const imageData = ctx.createImageData(width, height);
    const data = imageData.data;

    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const grain = this.localIntensity(x, y);
        const angle = this.totalAngle(x, y);
        const lineEmphasis = Math.pow(Math.abs(Math.sin(y * 0.15 + angle * 3 + this.seed * 0.1)), 4) * 0.3;
        const idx = (y * width + x) * 4;
        const base = grain;
        data[idx] = Math.min(255, Math.floor(150 + base * 30 + lineEmphasis * 40));
        data[idx + 1] = Math.min(255, Math.floor(105 + base * 20 + lineEmphasis * 25));
        data[idx + 2] = Math.min(255, Math.floor(55 + base * 10 + lineEmphasis * 10));
        data[idx + 3] = 255;
      }
    }
    return imageData;
  }

  generateGrainLineData(width: number, height: number): Array<{ x1: number; y1: number; x2: number; y2: number; opacity: number }> {
    const lines: Array<{ x1: number; y1: number; x2: number; y2: number; opacity: number }> = [];
    const step = 6;
    for (let y = 0; y < height; y += step) {
      for (let x = 0; x < width; x += step) {
        const angle = this.totalAngle(x, y);
        const intensity = this.localIntensity(x, y);
        const len = 3 + intensity * 4;
        const opacity = 0.08 + intensity * 0.12;
        lines.push({
          x1: x, y1: y,
          x2: x + Math.cos(angle) * len,
          y2: y + Math.sin(angle) * len,
          opacity
        });
      }
    }
    return lines;
  }

  getCarvedPixelColor(
    x: number, y: number,
    depth: number, stressLevel: number, grainDirection: GrainDirection
  ): [number, number, number] {
    const grain = this.localIntensity(x, y);
    const depthFactor = 1 - depth * 0.4;
    const stressDarkening = Math.max(0, stressLevel - 1) * 0.1;
    const grainMod = grainDirection === 'cross' ? 0.92 : grainDirection === 'mixed' ? 0.96 : 1.0;

    const r = Math.max(0, Math.floor(139 * grain * depthFactor * (1 - stressDarkening) * grainMod));
    const g = Math.max(0, Math.floor(90 * grain * depthFactor * (1 - stressDarkening * 1.2) * grainMod));
    const b = Math.max(0, Math.floor(43 * grain * depthFactor * (1 - stressDarkening * 1.5) * grainMod));
    return [r, g, b];
  }

  private localAngle(x: number, y: number): number {
    return Math.sin(x * 0.02 + this.seed) * 0.2 + Math.sin(y * 0.03 + this.seed * 0.5) * 0.1;
  }

  private totalAngle(x: number, y: number): number {
    return this.baseAngle + this.localAngle(x, y);
  }

  private localIntensity(x: number, y: number): number {
    const n1 = Math.sin(x * 0.05 + this.seed) * 0.5 + 0.5;
    const n2 = Math.sin(y * 0.03 + this.seed * 0.7) * 0.3 + 0.7;
    const n3 = Math.sin((x + y) * 0.02 + this.seed * 1.3) * 0.2 + 0.8;
    return (n1 + n2 + n3) / 3;
  }

  private localHardness(x: number, y: number): number {
    const grain = this.localIntensity(x, y);
    const angle = this.localAngle(x, y);
    const knotProximity = Math.abs(Math.sin(x * 0.01 + this.seed * 2)) < 0.1 ? 1.3 : 1.0;
    return WOOD_BASE_HARDNESS * grain * knotProximity;
  }
}

export class CuttingModel {
  evaluate(
    depth: number,
    speed: number,
    strokeWidth: number,
    grain: GrainSample
  ): CuttingEvaluation {
    const effectiveDepth = depth * Math.sin(CARVING_ANGLE);
    const grainFactor = new WoodGrainField().grainFactor(grain.direction);
    const crossSection = depth * strokeWidth;
    const shearStrength = grain.hardness * grainFactor;
    const dynamicFactor = 1 + speed * 0.25;
    const cuttingForce = crossSection * shearStrength * dynamicFactor;

    const resistance = cuttingForce * 0.1;
    const basePrecision = 1 - resistance * 0.12 * (grainFactor * 0.8);
    const randomFactor = (Math.random() - 0.5) * 0.08;
    const precision = Math.max(0.3, Math.min(1, basePrecision + randomFactor));

    return { effectiveDepth, precision, resistance, cuttingForce, grainAtCut: grain };
  }
}

export class StressModel {
  evaluate(
    strokes: Array<{ width: number; points: Array<{ x: number; y: number }> }>,
    fontSize: number,
    depth: number,
    canvasSize: number
  ): StressEvaluation {
    if (strokes.length === 0) {
      return { concentration: 1.0, fractureProbability: 0, densityFactor: 1.0, fontFactor: 1.0 };
    }

    const metrics = computeStrokeMetrics(strokes, canvasSize);
    const { avgWidth, minWidth, avgSpacing, strokeCount } = metrics;

    const widthRatio = avgWidth / Math.max(minWidth, 1);
    const fontFactor = Math.max(0.5, 48 / Math.max(fontSize, 12));
    const depthFactor = 1 + depth * 0.3;
    const densityFactor = 1 + (strokeCount / 10) * 0.2;
    const spacingRatio = Math.max(0, (avgSpacing - avgWidth) / Math.max(avgWidth, 1));

    const concentration = Math.min(5.0, Math.max(1.0,
      widthRatio * fontFactor * depthFactor * densityFactor * (1 + spacingRatio * 0.5)
    ));

    let fractureProbability = 0;
    if (concentration > STRESS_THRESHOLD) {
      fractureProbability = Math.min(0.4, (concentration - STRESS_THRESHOLD) * 0.15 * depthFactor);
    }

    return { concentration, fractureProbability, densityFactor, fontFactor };
  }

  computeFractureWithGrain(
    stress: StressEvaluation,
    depth: number,
    grainDirection: GrainDirection
  ): number {
    if (stress.concentration < STRESS_THRESHOLD) return 0;
    const grainWeakening = grainDirection === 'cross' ? 1.5 : grainDirection === 'mixed' ? 1.2 : 1.0;
    const depthFactor = 1 + depth * 0.2;
    return Math.min(0.4, (stress.concentration - STRESS_THRESHOLD) * 0.2 * grainWeakening * depthFactor);
  }
}

export class ChippingModel {
  evaluate(
    depth: number,
    speed: number,
    strokeWidth: number,
    strokeComplexity: number,
    grain: GrainSample,
    stress: StressEvaluation
  ): ChippingEvaluation {
    const grainField = new WoodGrainField();
    const grainFactor = grainField.grainFactor(grain.direction);

    const grainContribution = depth * 0.35 * (grainFactor / GRAIN_CROSS_FACTOR);
    const stressContribution = stress.concentration > STRESS_THRESHOLD
      ? (stress.concentration - STRESS_THRESHOLD) * 0.15
      : 0;
    const widthContribution = strokeWidth < 3 ? 0.15 : strokeWidth < 5 ? 0.08 : 0;

    const baseRisk = depth * 0.35 + speed * 0.25;
    const complexityFactor = 1 + (strokeComplexity - 1) * 0.15;
    const stressFactor = 1 + stressContribution * 2.5;
    const widthFactor = strokeWidth < 3 ? 1.5 : strokeWidth < 5 ? 1.2 : 1.0;

    const fractureRisk = stress.concentration > 4.0
      ? Math.min(0.3, (stress.concentration - 4.0) * 0.15)
      : 0;

    const randomVariation = 0.9 + Math.random() * 0.2;
    const risk = Math.min(1,
      baseRisk * complexityFactor * grainFactor * stressFactor * widthFactor * randomVariation
      + fractureRisk
    );

    let level: 'low' | 'medium' | 'high' | 'critical';
    if (fractureRisk > 0.1) {
      level = 'critical';
    } else if (risk < 0.25) {
      level = 'low';
    } else if (risk < 0.5) {
      level = 'medium';
    } else if (risk < 0.75) {
      level = 'high';
    } else {
      level = 'critical';
    }

    return {
      risk, level,
      grainContribution: Math.round(grainContribution * 100) / 100,
      stressContribution: Math.round(stressContribution * 100) / 100,
      widthContribution: Math.round(widthContribution * 100) / 100,
    };
  }
}

export function computeStrokeMetrics(
  strokes: Array<{ width: number; points: Array<{ x: number; y: number }> }>,
  canvasSize: number = 400
): StrokeMetrics {
  if (strokes.length === 0) {
    return { avgWidth: 0, minWidth: 0, maxWidth: 0, strokeCount: 0, avgSpacing: 0, density: 0 };
  }

  const widths = strokes.map(s => s.width);
  const avgWidth = widths.reduce((a, b) => a + b, 0) / widths.length;
  const minWidth = Math.min(...widths);
  const maxWidth = Math.max(...widths);

  let totalSpacing = 0;
  let spacingCount = 0;

  for (let i = 0; i < strokes.length; i++) {
    for (let j = i + 1; j < strokes.length; j++) {
      const minDist = computeMinStrokeDistance(strokes[i].points, strokes[j].points);
      if (minDist < canvasSize * 0.3) {
        totalSpacing += minDist;
        spacingCount++;
      }
    }
  }

  const avgSpacing = spacingCount > 0 ? totalSpacing / spacingCount : avgWidth * 2;
  const density = strokes.length / (canvasSize * canvasSize) * 10000;

  return { avgWidth, minWidth, maxWidth, strokeCount: strokes.length, avgSpacing, density };
}

function computeMinStrokeDistance(
  pts1: Array<{ x: number; y: number }>,
  pts2: Array<{ x: number; y: number }>
): number {
  let min = Infinity;
  for (const a of pts1) {
    for (const b of pts2) {
      const d = Math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2);
      if (d < min) min = d;
    }
  }
  return min;
}

export function computeOverallPrecision(results: CuttingEvaluation[]): number {
  if (results.length === 0) return 0;
  const avg = results.reduce((s, r) => s + r.precision, 0) / results.length;
  return Math.round(avg * 100);
}

export function createParticle(x: number, y: number, isFracture: boolean = false): Particle {
  const angle = Math.random() * Math.PI * 2;
  const speed = isFracture ? 2 + Math.random() * 4 : 1 + Math.random() * 2;
  return {
    x, y,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed - (isFracture ? 3 : 2),
    life: 1,
    maxLife: isFracture ? 45 + Math.random() * 30 : 30 + Math.random() * 30,
    size: isFracture ? 2 + Math.random() * 4 : 1 + Math.random() * 3,
    color: isFracture
      ? `rgb(${80 + Math.random() * 40}, ${50 + Math.random() * 20}, ${15 + Math.random() * 15})`
      : `rgb(${100 + Math.random() * 50}, ${60 + Math.random() * 30}, ${20 + Math.random() * 20})`,
    isFracture
  };
}

export function updateParticle(p: Particle): boolean {
  p.x += p.vx;
  p.y += p.vy;
  p.vy += 0.1;
  p.life -= 1 / p.maxLife;
  return p.life > 0;
}
