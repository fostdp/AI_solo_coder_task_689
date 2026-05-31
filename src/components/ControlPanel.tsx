import React from 'react';

interface ControlPanelProps {
  character: string;
  fontSize: number;
  depth: number;
  isCarving: boolean;
  isPaused: boolean;
  isComplete: boolean;
  onCharacterChange: (char: string) => void;
  onFontSizeChange: (size: number) => void;
  onDepthChange: (depth: number) => void;
  onStart: () => void;
  onPause: () => void;
  onReset: () => void;
  onSave: () => void;
}

const ControlPanel: React.FC<ControlPanelProps> = ({
  character,
  fontSize,
  depth,
  isCarving,
  isPaused,
  isComplete,
  onCharacterChange,
  onFontSizeChange,
  onDepthChange,
  onStart,
  onPause,
  onReset,
  onSave
}) => {
  const defaultChars = ['木', '活', '字', '印', '刷', '刻', '雕', '版'];

  return (
    <div className="bg-gradient-to-b from-amber-900 to-amber-950 p-6 rounded-xl shadow-2xl border-4 border-amber-800">
      <h2 className="text-xl font-bold text-amber-200 mb-6 text-center" style={{ fontFamily: 'STKaiti, KaiTi, serif' }}>
        雕刻参数
      </h2>

      <div className="space-y-6">
        <div>
          <label className="block text-amber-300 text-sm mb-2" style={{ fontFamily: 'STKaiti, KaiTi, serif' }}>
            选择文字
          </label>
          <div className="grid grid-cols-4 gap-2 mb-3">
            {defaultChars.map((char) => (
              <button
                key={char}
                onClick={() => !isCarving && onCharacterChange(char)}
                disabled={isCarving}
                className={`p-2 text-lg rounded-lg transition-all duration-200 ${
                  character === char
                    ? 'bg-amber-600 text-white shadow-lg scale-105'
                    : 'bg-amber-800 text-amber-200 hover:bg-amber-700'
                } ${isCarving ? 'opacity-50 cursor-not-allowed' : ''}`}
                style={{ fontFamily: 'STKaiti, KaiTi, serif' }}
              >
                {char}
              </button>
            ))}
          </div>
          <input
            type="text"
            value={character}
            onChange={(e) => onCharacterChange(e.target.value.slice(-1))}
            disabled={isCarving}
            maxLength={1}
            className="w-full px-4 py-2 bg-amber-950 border-2 border-amber-700 rounded-lg text-amber-200 text-center text-2xl focus:outline-none focus:border-amber-500 disabled:opacity-50"
            style={{ fontFamily: 'STKaiti, KaiTi, serif' }}
            placeholder="或输入单字"
          />
        </div>

        <div>
          <label className="block text-amber-300 text-sm mb-2" style={{ fontFamily: 'STKaiti, KaiTi, serif' }}>
            字体大小: <span className="text-amber-100 font-bold">{fontSize}px</span>
          </label>
          <input
            type="range"
            min="12"
            max="72"
            value={fontSize}
            onChange={(e) => onFontSizeChange(Number(e.target.value))}
            disabled={isCarving}
            className="w-full h-3 bg-amber-950 rounded-lg appearance-none cursor-pointer disabled:opacity-50"
            style={{
              background: `linear-gradient(to right, #d97706 0%, #d97706 ${((fontSize - 12) / 60) * 100}%, #451a03 ${((fontSize - 12) / 60) * 100}%, #451a03 100%)`
            }}
          />
          <div className="flex justify-between text-xs text-amber-500 mt-1">
            <span>12px</span>
            <span>72px</span>
          </div>
        </div>

        <div>
          <label className="block text-amber-300 text-sm mb-2" style={{ fontFamily: 'STKaiti, KaiTi, serif' }}>
            刻刀深度: <span className="text-amber-100 font-bold">{depth.toFixed(1)}mm</span>
          </label>
          <input
            type="range"
            min="0.1"
            max="2.0"
            step="0.1"
            value={depth}
            onChange={(e) => onDepthChange(Number(e.target.value))}
            disabled={isCarving}
            className="w-full h-3 bg-amber-950 rounded-lg appearance-none cursor-pointer disabled:opacity-50"
            style={{
              background: `linear-gradient(to right, #d97706 0%, #d97706 ${((depth - 0.1) / 1.9) * 100}%, #451a03 ${((depth - 0.1) / 1.9) * 100}%, #451a03 100%)`
            }}
          />
          <div className="flex justify-between text-xs text-amber-500 mt-1">
            <span>浅 0.1mm</span>
            <span>深 2.0mm</span>
          </div>
        </div>

        <div className="pt-4 border-t border-amber-800">
          <div className="grid grid-cols-2 gap-3">
            {!isCarving || isPaused ? (
              <button
                onClick={onStart}
                className="col-span-2 py-3 bg-gradient-to-r from-green-700 to-green-600 text-white rounded-lg font-bold shadow-lg hover:from-green-600 hover:to-green-500 transition-all duration-200 transform hover:scale-105 active:scale-95"
                style={{ fontFamily: 'STKaiti, KaiTi, serif' }}
              >
                {isComplete ? '重新雕刻' : isPaused ? '继续雕刻' : '开始雕刻'}
              </button>
            ) : (
              <button
                onClick={onPause}
                className="col-span-2 py-3 bg-gradient-to-r from-yellow-700 to-yellow-600 text-white rounded-lg font-bold shadow-lg hover:from-yellow-600 hover:to-yellow-500 transition-all duration-200 transform hover:scale-105 active:scale-95"
                style={{ fontFamily: 'STKaiti, KaiTi, serif' }}
              >
                暂停
              </button>
            )}
            <button
              onClick={onReset}
              className="py-2 bg-gradient-to-r from-red-800 to-red-700 text-white rounded-lg font-bold shadow-lg hover:from-red-700 hover:to-red-600 transition-all duration-200 transform hover:scale-105 active:scale-95"
              style={{ fontFamily: 'STKaiti, KaiTi, serif' }}
            >
              重置
            </button>
            <button
              onClick={onSave}
              disabled={!isComplete}
              className={`py-2 rounded-lg font-bold shadow-lg transition-all duration-200 transform active:scale-95 ${
                isComplete
                  ? 'bg-gradient-to-r from-blue-700 to-blue-600 text-white hover:from-blue-600 hover:to-blue-500 hover:scale-105'
                  : 'bg-gray-700 text-gray-400 cursor-not-allowed'
              }`}
              style={{ fontFamily: 'STKaiti, KaiTi, serif' }}
            >
              保存
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ControlPanel;
