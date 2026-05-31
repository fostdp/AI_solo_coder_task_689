import React, { useRef, useEffect } from 'react';

export interface ChippingHistoryPoint {
  strokeIndex: number;
  risk: number;
  grainContribution: number;
  stressContribution: number;
  widthContribution: number;
}

interface ChippingCurveProps {
  history: ChippingHistoryPoint[];
  currentStrokeIndex: number;
  width?: number;
  height?: number;
}

const ChippingCurve: React.FC<ChippingCurveProps> = ({
  history,
  currentStrokeIndex,
  width = 200,
  height = 160
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d')!;
    canvas.width = width;
    canvas.height = height;

    ctx.fillStyle = '#1a0f05';
    ctx.fillRect(0, 0, width, height);

    const padL = 30, padR = 10, padT = 20, padB = 25;
    const chartW = width - padL - padR;
    const chartH = height - padT - padB;

    ctx.strokeStyle = 'rgba(180, 140, 80, 0.2)';
    ctx.lineWidth = 0.5;
    for (let i = 0; i <= 4; i++) {
      const y = padT + (chartH / 4) * i;
      ctx.beginPath();
      ctx.moveTo(padL, y);
      ctx.lineTo(padL + chartW, y);
      ctx.stroke();
    }

    ctx.fillStyle = 'rgba(180, 140, 80, 0.5)';
    ctx.font = '8px sans-serif';
    ctx.textAlign = 'right';
    for (let i = 0; i <= 4; i++) {
      const y = padT + (chartH / 4) * i;
      const val = (1 - i / 4) * 100;
      ctx.fillText(`${val}%`, padL - 4, y + 3);
    }

    if (history.length === 0) {
      ctx.fillStyle = 'rgba(180, 140, 80, 0.4)';
      ctx.font = '12px STKaiti, KaiTi, serif';
      ctx.textAlign = 'center';
      ctx.fillText('等待雕刻数据...', width / 2, height / 2);
      return;
    }

    const maxIndex = Math.max(history.length, currentStrokeIndex + 1);

    const drawLine = (
      data: number[],
      color: string,
      lineW: number
    ) => {
      if (data.length < 1) return;
      ctx.beginPath();
      ctx.strokeStyle = color;
      ctx.lineWidth = lineW;
      for (let i = 0; i < data.length; i++) {
        const x = padL + (i / Math.max(maxIndex - 1, 1)) * chartW;
        const y = padT + (1 - data[i]) * chartH;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      if (data.length > 0) {
        const lastI = data.length - 1;
        const x = padL + (lastI / Math.max(maxIndex - 1, 1)) * chartW;
        const y = padT + (1 - data[lastI]) * chartH;
        ctx.beginPath();
        ctx.arc(x, y, 3, 0, Math.PI * 2);
        ctx.fillStyle = color;
        ctx.fill();
      }
    };

    drawLine(history.map(h => h.risk), 'rgba(248, 113, 113, 0.9)', 2);
    drawLine(history.map(h => h.grainContribution), 'rgba(248, 113, 113, 0.5)', 1);
    drawLine(history.map(h => h.stressContribution), 'rgba(251, 146, 60, 0.5)', 1);
    drawLine(history.map(h => h.widthContribution), 'rgba(251, 191, 36, 0.5)', 1);

    const curX = padL + (currentStrokeIndex / Math.max(maxIndex - 1, 1)) * chartW;
    ctx.beginPath();
    ctx.moveTo(curX, padT);
    ctx.lineTo(curX, padT + chartH);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 3]);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = 'rgba(180, 140, 80, 0.5)';
    ctx.font = '8px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('笔画序号', padL + chartW / 2, height - 4);

    const legendY = padT - 8;
    const legendItems = [
      { color: 'rgba(248, 113, 113, 0.9)', label: '总风险' },
      { color: 'rgba(248, 113, 113, 0.5)', label: '纹理' },
      { color: 'rgba(251, 146, 60, 0.5)', label: '应力' },
      { color: 'rgba(251, 191, 36, 0.5)', label: '笔宽' }
    ];
    let lx = padL;
    for (const item of legendItems) {
      ctx.fillStyle = item.color;
      ctx.fillRect(lx, legendY - 4, 8, 4);
      ctx.fillStyle = 'rgba(200, 180, 140, 0.6)';
      ctx.font = '7px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(item.label, lx + 10, legendY);
      lx += 40;
    }
  }, [history, currentStrokeIndex, width, height]);

  return (
    <div className="bg-amber-950 rounded-lg p-3 border-2 border-amber-700">
      <div className="text-amber-300 text-xs mb-2 text-center" style={{ fontFamily: 'STKaiti, KaiTi, serif' }}>
        崩边曲线
      </div>
      <canvas
        ref={canvasRef}
        className="mx-auto rounded"
        style={{ width, height }}
      />
    </div>
  );
};

export default ChippingCurve;
