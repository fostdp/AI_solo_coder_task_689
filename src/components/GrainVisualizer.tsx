import React, { useRef, useEffect } from 'react';
import { GrainDirection, GrainSample } from '../utils/AncientTypographyModel';

interface GrainVisualizerProps {
  currentGrain: GrainSample | null;
  grainDirection: GrainDirection | null;
  isCarving: boolean;
  width?: number;
  height?: number;
}

const GrainVisualizer: React.FC<GrainVisualizerProps> = ({
  currentGrain,
  grainDirection,
  isCarving,
  width = 200,
  height = 120
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animRef = useRef<number>(0);
  const timeRef = useRef<number>(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d')!;
    canvas.width = width;
    canvas.height = height;

    const draw = () => {
      timeRef.current += 0.02;
      const t = timeRef.current;

      ctx.fillStyle = '#1a0f05';
      ctx.fillRect(0, 0, width, height);

      const dir = grainDirection || 'mixed';
      const grainAngle = currentGrain?.angle || 0;
      const intensity = currentGrain?.intensity || 0.8;

      const lineCount = 12;
      for (let i = 0; i < lineCount; i++) {
        const baseY = (i + 0.5) * (height / lineCount);
        ctx.beginPath();
        for (let x = 0; x < width; x += 2) {
          const wave = Math.sin(x * 0.03 + t + i * 0.5) * (3 + intensity * 5);
          const angleWave = Math.sin(grainAngle) * x * 0.01;
          const y = baseY + wave + angleWave;
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }

        let lineColor: string;
        if (dir === 'along') lineColor = 'rgba(74, 222, 128, 0.4)';
        else if (dir === 'cross') lineColor = 'rgba(248, 113, 113, 0.5)';
        else lineColor = 'rgba(251, 191, 36, 0.4)';

        ctx.strokeStyle = lineColor;
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }

      const centerX = width / 2;
      const centerY = height / 2;
      const arrowLen = 30;

      ctx.save();
      ctx.beginPath();
      ctx.arc(centerX, centerY, 35, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(10, 5, 0, 0.7)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(180, 140, 80, 0.5)';
      ctx.lineWidth = 1;
      ctx.stroke();

      const angle = grainAngle + (isCarving ? t * 0.3 : 0);
      ctx.beginPath();
      ctx.moveTo(centerX - Math.cos(angle) * arrowLen, centerY - Math.sin(angle) * arrowLen);
      ctx.lineTo(centerX + Math.cos(angle) * arrowLen, centerY + Math.sin(angle) * arrowLen);

      let arrowColor: string;
      if (dir === 'along') arrowColor = '#4ade80';
      else if (dir === 'cross') arrowColor = '#f87171';
      else arrowColor = '#fbbf24';

      ctx.strokeStyle = arrowColor;
      ctx.lineWidth = 2.5;
      ctx.stroke();

      const tipX = centerX + Math.cos(angle) * arrowLen;
      const tipY = centerY + Math.sin(angle) * arrowLen;
      ctx.beginPath();
      ctx.moveTo(tipX, tipY);
      ctx.lineTo(tipX - Math.cos(angle - 0.4) * 8, tipY - Math.sin(angle - 0.4) * 8);
      ctx.moveTo(tipX, tipY);
      ctx.lineTo(tipX - Math.cos(angle + 0.4) * 8, tipY - Math.sin(angle + 0.4) * 8);
      ctx.stroke();

      ctx.fillStyle = 'rgba(200, 180, 140, 0.9)';
      ctx.font = '10px sans-serif';
      ctx.textAlign = 'center';
      const label = dir === 'along' ? '顺纹' : dir === 'cross' ? '横纹' : '斜纹';
      ctx.fillText(label, centerX, centerY + 48);
      ctx.restore();

      if (isCarving) {
        animRef.current = requestAnimationFrame(draw);
      }
    };

    draw();

    return () => {
      if (animRef.current) cancelAnimationFrame(animRef.current);
    };
  }, [currentGrain, grainDirection, isCarving, width, height]);

  return (
    <div className="bg-amber-950 rounded-lg p-3 border-2 border-amber-700">
      <div className="text-amber-300 text-xs mb-2 text-center" style={{ fontFamily: 'STKaiti, KaiTi, serif' }}>
        木纹方向
      </div>
      <canvas
        ref={canvasRef}
        className="mx-auto rounded"
        style={{ width, height }}
      />
      <div className="flex justify-center gap-3 mt-2 text-xs">
        <span className="flex items-center gap-1">
          <span className="w-3 h-0.5 bg-green-400 inline-block" /> 顺纹
        </span>
        <span className="flex items-center gap-1">
          <span className="w-3 h-0.5 bg-red-400 inline-block" /> 横纹
        </span>
        <span className="flex items-center gap-1">
          <span className="w-3 h-0.5 bg-yellow-400 inline-block" /> 斜纹
        </span>
      </div>
    </div>
  );
};

export default GrainVisualizer;
