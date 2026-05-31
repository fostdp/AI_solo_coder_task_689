import React from 'react';
import { Trash2 } from 'lucide-react';

export interface StrokeWidthRecord {
  strokeIndex: number;
  width: number;
  avgGrainDirection: string;
  grainContribution: number;
}

export interface Snapshot {
  id: number;
  character: string;
  fontSize: number;
  depth: number;
  precision: number;
  chippingRisk: number;
  imageData: string;
  strokeWidth?: number;
  blockSize?: number;
  carvedArea?: number;
  strokeMetrics?: any;
  strokeWidths?: StrokeWidthRecord[];
  stressConcentration?: number;
  grainSeed?: number;
  chippingGrainContribution?: number;
  chippingStressContribution?: number;
  chippingWidthContribution?: number;
  hasFracture?: boolean;
  createdAt: string;
}

interface SnapshotGalleryProps {
  snapshots: Snapshot[];
  onDelete: (id: number) => void;
  onLoad: (snapshot: Snapshot) => void;
}

const SnapshotGallery: React.FC<SnapshotGalleryProps> = ({
  snapshots,
  onDelete,
  onLoad
}) => {
  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr);
    return date.toLocaleDateString('zh-CN', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  return (
    <div className="bg-gradient-to-b from-amber-900 to-amber-950 p-6 rounded-xl shadow-2xl border-4 border-amber-800 mt-6">
      <h2 className="text-xl font-bold text-amber-200 mb-6 text-center" style={{ fontFamily: 'STKaiti, KaiTi, serif' }}>
        雕刻作品收藏
      </h2>

      {snapshots.length === 0 ? (
        <div className="text-center py-8 text-amber-500" style={{ fontFamily: 'STKaiti, KaiTi, serif' }}>
          <div className="text-4xl mb-2">📜</div>
          <p>暂无保存的作品</p>
          <p className="text-sm mt-1">完成雕刻后点击「保存」添加作品</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4 max-h-80 overflow-y-auto pr-2">
          {snapshots.map((snapshot) => (
            <div
              key={snapshot.id}
              className="relative group bg-amber-950 rounded-lg p-3 border-2 border-amber-700 hover:border-amber-500 transition-all duration-200 cursor-pointer"
              onClick={() => onLoad(snapshot)}
            >
              <div className="aspect-square rounded-md overflow-hidden bg-amber-900 mb-2">
                <img
                  src={snapshot.imageData}
                  alt={`雕刻 ${snapshot.character}`}
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="text-center">
                <div className="text-2xl text-amber-200" style={{ fontFamily: 'STKaiti, KaiTi, serif' }}>
                  {snapshot.character}
                </div>
                <div className="text-xs text-amber-500 mt-1">
                  {formatDate(snapshot.createdAt)}
                </div>
                <div className="flex flex-wrap justify-center gap-1 mt-1 text-xs">
                  <span className={`px-2 py-0.5 rounded ${
                    snapshot.precision >= 80 ? 'bg-green-900 text-green-300' :
                    snapshot.precision >= 60 ? 'bg-yellow-900 text-yellow-300' :
                    'bg-red-900 text-red-300'
                  }`}>
                    {snapshot.precision}%
                  </span>
                  {snapshot.strokeWidth && (
                    <span className="px-2 py-0.5 rounded bg-blue-900 text-blue-300">
                      {snapshot.strokeWidth.toFixed(1)}px
                    </span>
                  )}
                  {snapshot.hasFracture && (
                    <span className="px-2 py-0.5 rounded bg-red-900 text-red-300 animate-pulse">
                      断裂
                    </span>
                  )}
                </div>
                {snapshot.chippingGrainContribution !== undefined && snapshot.chippingGrainContribution > 0 && (
                  <div className="text-xs text-amber-500 mt-1">
                    纹理崩边: {(snapshot.chippingGrainContribution * 100).toFixed(0)}%
                  </div>
                )}
                {snapshot.strokeWidths && snapshot.strokeWidths.length > 0 && (
                  <div className="text-xs text-amber-500">
                    {snapshot.strokeWidths.length}笔 最细{Math.min(...snapshot.strokeWidths.map(s => s.width)).toFixed(1)}px
                  </div>
                )}
              </div>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onDelete(snapshot.id);
                }}
                className="absolute top-1 right-1 p-1 bg-red-800 text-white rounded opacity-0 group-hover:opacity-100 transition-opacity duration-200 hover:bg-red-700"
              >
                <Trash2 size={14} />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default SnapshotGallery;
