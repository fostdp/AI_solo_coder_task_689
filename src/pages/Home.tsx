import React, { useState, useEffect, useRef, useCallback } from 'react';
import axios from 'axios';
import ControlPanel from '../components/ControlPanel';
import DataPanel from '../components/DataPanel';
import SnapshotGallery, { Snapshot } from '../components/SnapshotGallery';
import GrainVisualizer from '../components/GrainVisualizer';
import ChippingCurve, { ChippingHistoryPoint } from '../components/ChippingCurve';
import { CarvingEngine, CarvingState } from '../utils/CarvingEngine';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:3001/api';

const Home: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<CarvingEngine | null>(null);

  const [carvingState, setCarvingState] = useState<CarvingState | null>(null);
  const [snapshots, setSnapshots] = useState<Snapshot[]>([]);
  const [saveMessage, setSaveMessage] = useState<string>('');
  const [chippingHistory, setChippingHistory] = useState<ChippingHistoryPoint[]>([]);

  useEffect(() => {
    if (canvasRef.current) {
      const engine = new CarvingEngine(canvasRef.current);
      engineRef.current = engine;
      engine.renderInitial();
      setCarvingState(engine.getState());

      engine.setOnStateChange((state) => {
        setCarvingState({ ...state });
        if (engineRef.current) {
          setChippingHistory([...engineRef.current.getChippingHistory()]);
        }
      });
    }

    return () => {
      if (engineRef.current) {
        engineRef.current.destroy();
      }
    };
  }, []);

  useEffect(() => {
    fetchSnapshots();
  }, []);

  const fetchSnapshots = async () => {
    try {
      const response = await axios.get(`${API_BASE}/snapshots`);
      setSnapshots(response.data);
    } catch (error) {
      console.error('Failed to fetch snapshots:', error);
    }
  };

  const handleCharacterChange = useCallback((char: string) => {
    if (engineRef.current && char) {
      engineRef.current.setCharacter(char);
      setCarvingState(engineRef.current.getState());
    }
  }, []);

  const handleFontSizeChange = useCallback((size: number) => {
    if (engineRef.current) {
      engineRef.current.setFontSize(size);
      setCarvingState(engineRef.current.getState());
    }
  }, []);

  const handleDepthChange = useCallback((depth: number) => {
    if (engineRef.current) {
      engineRef.current.setDepth(depth);
      setCarvingState(engineRef.current.getState());
    }
  }, []);

  const handleStart = useCallback(() => {
    if (engineRef.current) {
      engineRef.current.startCarving();
    }
  }, []);

  const handlePause = useCallback(() => {
    if (engineRef.current) {
      engineRef.current.pauseCarving();
    }
  }, []);

  const handleReset = useCallback(() => {
    if (engineRef.current) {
      engineRef.current.resetCarving();
      setCarvingState(engineRef.current.getState());
    }
  }, []);

  const handleSave = useCallback(async () => {
    if (!engineRef.current || !carvingState?.isComplete) return;

    try {
      const imageData = engineRef.current.getImageData();
      const snapshot = engineRef.current.getSnapshot();
      const response = await axios.post(`${API_BASE}/snapshots`, {
        character: snapshot.character,
        fontSize: snapshot.fontSize,
        depth: snapshot.depth,
        precision: snapshot.precision,
        chippingRisk: snapshot.chipping.risk,
        imageData,
        strokeWidth: snapshot.strokeWidths.length > 0
          ? snapshot.strokeWidths.reduce((s, w) => s + w.width, 0) / snapshot.strokeWidths.length
          : 0,
        blockSize: snapshot.blockSize,
        carvedArea: snapshot.carvedArea,
        strokeMetrics: carvingState.strokeMetrics,
        strokeWidths: snapshot.strokeWidths,
        stressConcentration: snapshot.stress.concentration,
        grainSeed: snapshot.grainSeed,
        chippingGrainContribution: snapshot.chipping.grainContribution,
        chippingStressContribution: snapshot.chipping.stressContribution,
        chippingWidthContribution: snapshot.chipping.widthContribution,
        hasFracture: snapshot.hasFracture
      });

      setSnapshots(prev => [response.data, ...prev]);
      setSaveMessage('保存成功！尺寸数据已记录');
      setTimeout(() => setSaveMessage(''), 2000);
    } catch (error) {
      console.error('Failed to save snapshot:', error);
      setSaveMessage('保存失败，请重试');
      setTimeout(() => setSaveMessage(''), 2000);
    }
  }, [carvingState]);

  const handleDeleteSnapshot = useCallback(async (id: number) => {
    try {
      await axios.delete(`${API_BASE}/snapshots/${id}`);
      setSnapshots(prev => prev.filter(s => s.id !== id));
    } catch (error) {
      console.error('Failed to delete snapshot:', error);
    }
  }, []);

  const handleLoadSnapshot = useCallback((snapshot: Snapshot) => {
    if (engineRef.current && !carvingState?.isCarving) {
      engineRef.current.setCharacter(snapshot.character);
      engineRef.current.setFontSize(snapshot.fontSize);
      engineRef.current.setDepth(snapshot.depth);
      setCarvingState(engineRef.current.getState());
    }
  }, [carvingState?.isCarving]);

  if (!carvingState) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-amber-100 to-amber-200 flex items-center justify-center">
        <div className="text-amber-800 text-xl" style={{ fontFamily: 'STKaiti, KaiTi, serif' }}>
          加载中...
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-amber-100 via-amber-50 to-amber-100 py-8 px-4">
      <div className="max-w-7xl mx-auto">
        <div className="text-center mb-8">
          <h1 
            className="text-4xl font-bold text-amber-900 mb-2"
            style={{ fontFamily: 'STKaiti, KaiTi, serif' }}
          >
            🏮 古代木活字雕刻模拟 🏮
          </h1>
          <p 
            className="text-amber-700"
            style={{ fontFamily: 'STKaiti, KaiTi, serif' }}
          >
            体验千年传承的活字印刷技艺，感受手工雕刻的魅力
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-3">
            <ControlPanel
              character={carvingState.character}
              fontSize={carvingState.fontSize}
              depth={carvingState.depth}
              isCarving={carvingState.isCarving}
              isPaused={carvingState.isPaused}
              isComplete={carvingState.isComplete}
              onCharacterChange={handleCharacterChange}
              onFontSizeChange={handleFontSizeChange}
              onDepthChange={handleDepthChange}
              onStart={handleStart}
              onPause={handlePause}
              onReset={handleReset}
              onSave={handleSave}
            />
            {saveMessage && (
              <div className="mt-4 p-3 bg-green-800 text-white text-center rounded-lg">
                {saveMessage}
              </div>
            )}
          </div>

          <div className="lg:col-span-6">
            <div className="bg-gradient-to-b from-amber-800 to-amber-900 p-6 rounded-xl shadow-2xl border-4 border-amber-700">
              <div className="flex justify-center">
                <canvas
                  ref={canvasRef}
                  className="rounded-lg shadow-inner"
                  style={{ maxWidth: '100%', height: 'auto' }}
                />
              </div>
              
              <div className="mt-4 text-center">
                <div 
                  className="text-6xl text-amber-300 opacity-20"
                  style={{ fontFamily: 'STKaiti, KaiTi, serif' }}
                >
                  {carvingState.character}
                </div>
              </div>
            </div>

            <div className="mt-4 bg-amber-900 bg-opacity-20 rounded-lg p-4 border-2 border-amber-300 border-opacity-30">
              <h3 
                className="text-amber-800 font-bold mb-2"
                style={{ fontFamily: 'STKaiti, KaiTi, serif' }}
              >
                📖 使用说明
              </h3>
              <ul 
                className="text-amber-700 text-sm space-y-1"
                style={{ fontFamily: 'STKaiti, KaiTi, serif' }}
              >
                <li>• 选择或输入要雕刻的汉字</li>
                <li>• 调整字体大小和刻刀深度参数</li>
                <li>• 点击「开始雕刻」观看雕刻过程</li>
                <li>• 刻刀越深，崩边风险越高</li>
                <li>• 雕刻完成后可保存作品到收藏</li>
              </ul>
            </div>
          </div>

          <div className="lg:col-span-3">
            <DataPanel
              precision={carvingState.precision}
              chipping={carvingState.chipping}
              stress={carvingState.stress}
              currentStroke={carvingState.currentStrokeIndex}
              totalStrokes={carvingState.strokes.length}
              isCarving={carvingState.isCarving}
              isComplete={carvingState.isComplete}
              strokeMetrics={carvingState.strokeMetrics}
              hasFracture={carvingState.hasFracture}
              currentGrainDirection={carvingState.currentGrain?.direction ?? null}
            />
            <div className="mt-4 space-y-4">
              <GrainVisualizer
                currentGrain={carvingState.currentGrain}
                grainDirection={carvingState.currentGrain?.direction ?? null}
                isCarving={carvingState.isCarving}
              />
              <ChippingCurve
                history={chippingHistory}
                currentStrokeIndex={carvingState.currentStrokeIndex}
              />
            </div>
          </div>
        </div>

        <div className="mt-6">
          <SnapshotGallery
            snapshots={snapshots}
            onDelete={handleDeleteSnapshot}
            onLoad={handleLoadSnapshot}
          />
        </div>

        <div className="mt-8 text-center text-amber-600 text-sm">
          <p style={{ fontFamily: 'STKaiti, KaiTi, serif' }}>
            © 2024 古代木活字雕刻模拟 | 传承中华印刷文明
          </p>
        </div>
      </div>
    </div>
  );
};

export default Home;
