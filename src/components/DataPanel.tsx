import React from 'react';
import { ChippingEvaluation, StressEvaluation, StrokeMetrics, GrainDirection } from '../utils/AncientTypographyModel';

interface DataPanelProps {
  precision: number;
  chipping: ChippingEvaluation;
  stress: StressEvaluation;
  currentStroke: number;
  totalStrokes: number;
  isCarving: boolean;
  isComplete: boolean;
  strokeMetrics: StrokeMetrics;
  hasFracture: boolean;
  currentGrainDirection: GrainDirection | null;
}

const DataPanel: React.FC<DataPanelProps> = ({
  precision,
  chipping,
  stress,
  currentStroke,
  totalStrokes,
  isCarving,
  isComplete,
  strokeMetrics,
  hasFracture,
  currentGrainDirection
}) => {
  const getRiskColor = (level: string) => {
    switch (level) {
      case 'low': return 'text-green-400';
      case 'medium': return 'text-yellow-400';
      case 'high': return 'text-orange-400';
      case 'critical': return 'text-red-400';
      default: return 'text-gray-400';
    }
  };

  const getRiskBgColor = (level: string) => {
    switch (level) {
      case 'low': return 'bg-green-500';
      case 'medium': return 'bg-yellow-500';
      case 'high': return 'bg-orange-500';
      case 'critical': return 'bg-red-500';
      default: return 'bg-gray-500';
    }
  };

  const getRiskLabel = (level: string) => {
    switch (level) {
      case 'low': return '低风险';
      case 'medium': return '中风险';
      case 'high': return '高风险';
      case 'critical': return '极高风险';
      default: return '未知';
    }
  };

  const getGrainLabel = (d: GrainDirection) => {
    switch (d) {
      case 'along': return '顺纹';
      case 'cross': return '横纹';
      case 'mixed': return '斜纹';
    }
  };

  const getGrainColor = (d: GrainDirection) => {
    switch (d) {
      case 'along': return 'text-green-400';
      case 'cross': return 'text-red-400';
      case 'mixed': return 'text-yellow-400';
    }
  };

  const getStressLevel = (s: number) => {
    if (s < 2.0) return { label: '低', color: 'text-green-400', bg: 'bg-green-500' };
    if (s < 3.0) return { label: '中', color: 'text-yellow-400', bg: 'bg-yellow-500' };
    if (s < 4.0) return { label: '高', color: 'text-orange-400', bg: 'bg-orange-500' };
    return { label: '极高', color: 'text-red-400', bg: 'bg-red-500' };
  };

  const grainDir = currentGrainDirection || 'mixed';
  const progress = totalStrokes > 0 ? (currentStroke / totalStrokes) * 100 : 0;
  const stressLevel = getStressLevel(stress.concentration);

  return (
    <div className="bg-gradient-to-b from-amber-900 to-amber-950 p-5 rounded-xl shadow-2xl border-4 border-amber-800">
      <h2 className="text-lg font-bold text-amber-200 mb-4 text-center" style={{ fontFamily: 'STKaiti, KaiTi, serif' }}>
        活字雕刻数据
      </h2>

      <div className="space-y-4">
        <div className="bg-amber-950 rounded-lg p-3 border-2 border-amber-700">
          <div className="flex items-center justify-between mb-2">
            <span className="text-amber-300 text-sm" style={{ fontFamily: 'STKaiti, KaiTi, serif' }}>雕刻精度</span>
            <span className={`text-2xl font-bold ${
              precision >= 90 ? 'text-green-400' : precision >= 70 ? 'text-yellow-400' : precision >= 50 ? 'text-orange-400' : 'text-red-400'
            }`}>{precision}%</span>
          </div>
          <div className="h-3 bg-amber-900 rounded-full overflow-hidden">
            <div className={`h-full transition-all duration-300 rounded-full ${
              precision >= 90 ? 'bg-gradient-to-r from-green-600 to-green-400' :
              precision >= 70 ? 'bg-gradient-to-r from-yellow-600 to-yellow-400' :
              precision >= 50 ? 'bg-gradient-to-r from-orange-600 to-orange-400' :
              'bg-gradient-to-r from-red-600 to-red-400'
            }`} style={{ width: `${precision}%` }} />
          </div>
        </div>

        <div className="bg-amber-950 rounded-lg p-3 border-2 border-amber-700">
          <div className="flex items-center justify-between mb-2">
            <span className="text-amber-300 text-sm" style={{ fontFamily: 'STKaiti, KaiTi, serif' }}>崩边风险</span>
            <span className={`text-lg font-bold ${getRiskColor(chipping.level)}`}>{getRiskLabel(chipping.level)}</span>
          </div>
          <div className="flex items-center gap-1 mb-2">
            {['low', 'medium', 'high', 'critical'].map((level) => (
              <div key={level} className={`flex-1 h-3 rounded transition-all duration-300 ${getRiskBgColor(level)} ${
                chipping.level === level ||
                (chipping.level === 'medium' && level === 'low') ||
                (chipping.level === 'high' && ['low', 'medium'].includes(level)) ||
                (chipping.level === 'critical' && ['low', 'medium', 'high'].includes(level))
                  ? 'opacity-100' : 'opacity-30'
              }`} />
            ))}
          </div>
          <div className="text-amber-400 text-xs mb-2" style={{ fontFamily: 'STKaiti, KaiTi, serif' }}>
            风险值: {(chipping.risk * 100).toFixed(0)}%
          </div>
          <div className="space-y-1 pt-2 border-t border-amber-700">
            <div className="flex justify-between text-xs">
              <span className="text-amber-500">木纹方向:</span>
              <span className={getGrainColor(grainDir)}>{getGrainLabel(grainDir)}</span>
            </div>
            <div className="flex justify-between text-xs">
              <span className="text-amber-500">纹理贡献:</span>
              <span className="text-red-300">{(chipping.grainContribution * 100).toFixed(0)}%</span>
            </div>
            <div className="flex justify-between text-xs">
              <span className="text-amber-500">应力贡献:</span>
              <span className="text-orange-300">{(chipping.stressContribution * 100).toFixed(0)}%</span>
            </div>
            <div className="flex justify-between text-xs">
              <span className="text-amber-500">笔宽贡献:</span>
              <span className="text-yellow-300">{(chipping.widthContribution * 100).toFixed(0)}%</span>
            </div>
            {grainDir === 'cross' && (
              <div className="text-red-400 text-xs mt-1">⚠️ 横纹切削易崩边</div>
            )}
          </div>
        </div>

        <div className="bg-amber-950 rounded-lg p-3 border-2 border-amber-700">
          <div className="flex items-center justify-between mb-2">
            <span className="text-amber-300 text-sm" style={{ fontFamily: 'STKaiti, KaiTi, serif' }}>应力集中</span>
            <span className={`text-lg font-bold ${stressLevel.color}`}>{stressLevel.label}</span>
          </div>
          <div className="flex items-center gap-1 mb-2">
            {[1, 2, 3, 4, 5].map((level) => (
              <div key={level} className={`flex-1 h-3 rounded transition-all duration-300 ${
                stress.concentration >= level ? getStressLevel(level).bg : 'bg-amber-900'
              }`} />
            ))}
          </div>
          <div className="text-amber-400 text-xs" style={{ fontFamily: 'STKaiti, KaiTi, serif' }}>
            系数: {stress.concentration.toFixed(2)}
            {stress.concentration > 3.0 && <span className="text-orange-400 ml-2">⚠️ 小字易断裂</span>}
          </div>
        </div>

        <div className="bg-amber-950 rounded-lg p-3 border-2 border-amber-700">
          <div className="flex items-center justify-between mb-2">
            <span className="text-amber-300 text-sm" style={{ fontFamily: 'STKaiti, KaiTi, serif' }}>雕刻进度</span>
            <span className="text-amber-200 font-bold">{currentStroke} / {totalStrokes || '-'}</span>
          </div>
          <div className="h-3 bg-amber-900 rounded-full overflow-hidden">
            <div className="h-full bg-gradient-to-r from-amber-600 to-amber-400 transition-all duration-300 rounded-full"
              style={{ width: `${progress}%` }} />
          </div>
          <div className="mt-1 text-center">
            {isCarving && <span className="text-amber-400 text-sm animate-pulse" style={{ fontFamily: 'STKaiti, KaiTi, serif' }}>🔨 雕刻第 {currentStroke + 1} 笔...</span>}
            {isComplete && <span className="text-green-400 text-sm font-bold" style={{ fontFamily: 'STKaiti, KaiTi, serif' }}>✨ 雕刻完成！</span>}
            {!isCarving && !isComplete && <span className="text-amber-500 text-sm" style={{ fontFamily: 'STKaiti, KaiTi, serif' }}>点击「开始雕刻」</span>}
          </div>
        </div>

        {hasFracture && (
          <div className="bg-red-900 bg-opacity-50 rounded-lg p-2 border-2 border-red-500 text-center animate-pulse">
            <div className="text-red-300 text-sm font-bold" style={{ fontFamily: 'STKaiti, KaiTi, serif' }}>⚠️ 检测到木材断裂！</div>
            <div className="text-red-400 text-xs mt-1" style={{ fontFamily: 'STKaiti, KaiTi, serif' }}>建议增大字号或减小刻刀深度</div>
          </div>
        )}

        <div className="grid grid-cols-2 gap-2">
          <div className="bg-amber-950 rounded-lg p-2 border-2 border-amber-700 text-center">
            <div className="text-amber-400 text-xs" style={{ fontFamily: 'STKaiti, KaiTi, serif' }}>平均笔宽</div>
            <div className="text-amber-200 font-bold">{strokeMetrics.avgWidth ? `${strokeMetrics.avgWidth.toFixed(1)}px` : '-'}</div>
          </div>
          <div className="bg-amber-950 rounded-lg p-2 border-2 border-amber-700 text-center">
            <div className="text-amber-400 text-xs" style={{ fontFamily: 'STKaiti, KaiTi, serif' }}>笔画间距</div>
            <div className="text-amber-200 font-bold">{strokeMetrics.avgSpacing ? `${strokeMetrics.avgSpacing.toFixed(1)}px` : '-'}</div>
          </div>
        </div>

        {isComplete && (
          <div className="bg-amber-950 rounded-lg p-2 border-2 border-amber-600">
            <div className="text-amber-300 text-xs mb-1 text-center" style={{ fontFamily: 'STKaiti, KaiTi, serif' }}>📊 活字质量评估</div>
            <div className="space-y-0.5 text-xs">
              <div className="flex justify-between">
                <span className="text-amber-500">笔宽范围:</span>
                <span className="text-amber-300">{strokeMetrics.minWidth.toFixed(1)}~{strokeMetrics.maxWidth.toFixed(1)}px</span>
              </div>
              <div className="flex justify-between">
                <span className="text-amber-500">笔画密度:</span>
                <span className="text-amber-300">{strokeMetrics.density.toFixed(2)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-amber-500">应力集中:</span>
                <span className={stressLevel.color}>{stress.concentration.toFixed(2)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-amber-500">断裂概率:</span>
                <span className={stress.fractureProbability > 0.1 ? 'text-red-400' : 'text-green-400'}>
                  {(stress.fractureProbability * 100).toFixed(1)}%
                </span>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default DataPanel;
