export interface Point {
  x: number;
  y: number;
}

export interface StrokeWidthProfile {
  startWidth: number;
  endWidth: number;
  minWidth: number;
  maxWidth: number;
  avgWidth: number;
  samples: number[];
}

export interface Stroke {
  points: Point[];
  width: number;
  widthProfile: StrokeWidthProfile;
  boundingBox: { minX: number; maxX: number; minY: number; maxY: number };
}

export function generateStrokesFromChar(
  char: string,
  fontSize: number,
  canvasWidth: number,
  canvasHeight: number
): Stroke[] {
  const tempCanvas = document.createElement('canvas');
  tempCanvas.width = canvasWidth;
  tempCanvas.height = canvasHeight;
  const ctx = tempCanvas.getContext('2d');
  if (!ctx) return [];

  ctx.fillStyle = 'white';
  ctx.fillRect(0, 0, canvasWidth, canvasHeight);

  ctx.fillStyle = 'black';
  ctx.font = `bold ${fontSize}px "STKaiti", "KaiTi", "楷体", serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(char, canvasWidth / 2, canvasHeight / 2);

  const imageData = ctx.getImageData(0, 0, canvasWidth, canvasHeight);
  const strokes = extractStrokes(imageData, canvasWidth, canvasHeight);
  return strokes;
}

function extractStrokes(
  imageData: ImageData,
  width: number,
  height: number
): Stroke[] {
  const strokes: Stroke[] = [];
  const visited = new Set<string>();
  const data = imageData.data;

  function getPixel(x: number, y: number): boolean {
    if (x < 0 || x >= width || y < 0 || y >= height) return false;
    const idx = (y * width + x) * 4;
    return data[idx] < 128;
  }

  function measureLocalWidth(cx: number, cy: number): number {
    let left = cx, right = cx;
    while (left > 0 && getPixel(left - 1, cy)) left--;
    while (right < width - 1 && getPixel(right + 1, cy)) right++;
    let top = cy, bottom = cy;
    while (top > 0 && getPixel(cx, top - 1)) top--;
    while (bottom < height - 1 && getPixel(cx, bottom + 1)) bottom++;
    return Math.max(right - left, bottom - top, 1);
  }

  function traceStroke(startX: number, startY: number): Stroke {
    const points: Point[] = [];
    const stack: Point[] = [{ x: startX, y: startY }];
    let minX = width, maxX = 0, minY = height, maxY = 0;

    while (stack.length > 0 && points.length < 500) {
      const point = stack.pop()!;
      const key = `${point.x},${point.y}`;
      if (visited.has(key)) continue;
      if (!getPixel(point.x, point.y)) continue;

      visited.add(key);
      points.push(point);

      minX = Math.min(minX, point.x);
      maxX = Math.max(maxX, point.x);
      minY = Math.min(minY, point.y);
      maxY = Math.max(maxY, point.y);

      const neighbors = [
        { x: point.x + 1, y: point.y },
        { x: point.x - 1, y: point.y },
        { x: point.x, y: point.y + 1 },
        { x: point.x, y: point.y - 1 },
        { x: point.x + 1, y: point.y + 1 },
        { x: point.x - 1, y: point.y - 1 },
        { x: point.x + 1, y: point.y - 1 },
        { x: point.x - 1, y: point.y + 1 }
      ];

      for (const n of neighbors) {
        if (!visited.has(`${n.x},${n.y}`) && getPixel(n.x, n.y)) {
          stack.push(n);
        }
      }
    }

    const simplified = simplifyPoints(points);
    const widthProfile = buildWidthProfile(simplified, measureLocalWidth);
    const overallWidth = Math.max(maxX - minX, maxY - minY, 2);

    return {
      points: simplified,
      width: overallWidth,
      widthProfile,
      boundingBox: { minX, maxX, minY, maxY }
    };
  }

  for (let y = 0; y < height; y += 2) {
    for (let x = 0; x < width; x += 2) {
      if (getPixel(x, y) && !visited.has(`${x},${y}`)) {
        const stroke = traceStroke(x, y);
        if (stroke.points.length > 5) {
          strokes.push(stroke);
        }
      }
    }
  }

  return strokes.sort((a, b) => {
    const aAvgY = a.points.reduce((s, p) => s + p.y, 0) / a.points.length;
    const bAvgY = b.points.reduce((s, p) => s + p.y, 0) / b.points.length;
    return aAvgY - bAvgY;
  });
}

function buildWidthProfile(
  points: Point[],
  measureWidth: (x: number, y: number) => number
): StrokeWidthProfile {
  if (points.length === 0) {
    return { startWidth: 0, endWidth: 0, minWidth: 0, maxWidth: 0, avgWidth: 0, samples: [] };
  }

  const step = Math.max(1, Math.floor(points.length / 10));
  const samples: number[] = [];

  for (let i = 0; i < points.length; i += step) {
    samples.push(measureWidth(points[i].x, points[i].y));
  }

  if (samples.length === 0) {
    const w = measureWidth(points[0].x, points[0].y);
    samples.push(w);
  }

  return {
    startWidth: samples[0],
    endWidth: samples[samples.length - 1],
    minWidth: Math.min(...samples),
    maxWidth: Math.max(...samples),
    avgWidth: samples.reduce((a, b) => a + b, 0) / samples.length,
    samples
  };
}

function simplifyPoints(points: Point[]): Point[] {
  if (points.length <= 20) return points;
  const simplified: Point[] = [];
  const step = Math.ceil(points.length / 30);
  for (let i = 0; i < points.length; i += step) {
    simplified.push(points[i]);
  }
  return simplified;
}

export function interpolateStroke(stroke: Stroke, segments: number = 50): Point[] {
  if (stroke.points.length < 2) return stroke.points;

  const result: Point[] = [];
  const totalLength = calculateStrokeLength(stroke.points);
  const segmentLength = totalLength / segments;

  let accLength = 0;
  let currentPointIndex = 0;

  for (let i = 0; i <= segments; i++) {
    const targetLength = i * segmentLength;

    while (currentPointIndex < stroke.points.length - 1 && accLength < targetLength) {
      const dx = stroke.points[currentPointIndex + 1].x - stroke.points[currentPointIndex].x;
      const dy = stroke.points[currentPointIndex + 1].y - stroke.points[currentPointIndex].y;
      const dist = Math.sqrt(dx * dx + dy * dy);

      if (accLength + dist >= targetLength) {
        const t = (targetLength - accLength) / dist;
        result.push({
          x: stroke.points[currentPointIndex].x + dx * t,
          y: stroke.points[currentPointIndex].y + dy * t
        });
        break;
      }

      accLength += dist;
      currentPointIndex++;
    }

    if (currentPointIndex >= stroke.points.length - 1) {
      result.push(stroke.points[stroke.points.length - 1]);
    }
  }

  return result;
}

function calculateStrokeLength(points: Point[]): number {
  let length = 0;
  for (let i = 0; i < points.length - 1; i++) {
    const dx = points[i + 1].x - points[i].x;
    const dy = points[i + 1].y - points[i].y;
    length += Math.sqrt(dx * dx + dy * dy);
  }
  return length;
}
