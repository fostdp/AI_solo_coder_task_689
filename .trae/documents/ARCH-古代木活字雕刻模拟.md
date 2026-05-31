# 古代木活字雕刻模拟 - 技术架构文档

## 1. 架构设计

```mermaid
graph TB
    subgraph "前端层"
        A["React + Vite"] --> B["Canvas雕刻引擎"]
        A --> C["参数控制面板"]
        A --> D["数据展示面板"]
        B --> E["雕刻动画系统"]
        B --> F["木材纹理渲染"]
    end
    
    subgraph "后端层"
        G["Node.js + Express"] --> H["RESTful API"]
        H --> I["字模管理接口"]
        H --> J["快照存储接口"]
    end
    
    subgraph "数据层"
        K["SQLite数据库"] --> L["字模参数表"]
        K --> M["雕刻快照表"]
    end
    
    C --> H
    D --> H
```

## 2. 技术栈说明

- **前端框架**：React@18 + Vite@5
- **样式方案**：TailwindCSS@3 + CSS Modules
- **图形渲染**：HTML5 Canvas 2D API
- **后端服务**：Node.js + Express@4
- **数据库**：SQLite3
- **HTTP客户端**：Axios
- **动画库**：原生requestAnimationFrame

## 3. 目录结构

```
project/
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── Canvas/
│   │   │   │   ├── CarvingCanvas.jsx
│   │   │   │   ├── CarvingEngine.js
│   │   │   │   └── WoodTexture.js
│   │   │   ├── ControlPanel/
│   │   │   │   ├── FontSizeSlider.jsx
│   │   │   │   ├── DepthSlider.jsx
│   │   │   │   └── CharacterSelector.jsx
│   │   │   ├── DataPanel/
│   │   │   │   ├── PrecisionMeter.jsx
│   │   │   │   └── RiskIndicator.jsx
│   │   │   └── Gallery/
│   │   │       └── SnapshotGallery.jsx
│   │   ├── hooks/
│   │   │   └── useCarving.js
│   │   ├── utils/
│   │   │   ├── carvingPhysics.js
│   │   │   └── strokeParser.js
│   │   ├── App.jsx
│   │   └── main.jsx
│   └── package.json
├── backend/
│   ├── src/
│   │   ├── routes/
│   │   │   ├── characters.js
│   │   │   └── snapshots.js
│   │   ├── models/
│   │   │   └── database.js
│   │   └── server.js
│   └── package.json
└── README.md
```

## 4. 核心算法

### 4.1 雕刻物理模型
```javascript
// 简化切削模型
function calculateCarving(depth, angle, woodHardness) {
  const effectiveDepth = depth * Math.sin(angle);
  const resistance = woodHardness * effectiveDepth;
  const precision = 1 - (resistance * 0.1 + Math.random() * 0.05);
  return { effectiveDepth, precision };
}

// 崩边风险评估
function calculateChippingRisk(depth, speed, woodGrain) {
  const baseRisk = depth * 0.3 + speed * 0.2;
  const grainFactor = woodGrain === 'cross' ? 1.5 : 0.8;
  return Math.min(1, baseRisk * grainFactor);
}
```

### 4.2 木材纹理生成
- 使用Perlin噪声算法生成自然木纹
- 木材硬度根据纹理方向变化
- 雕刻深度影响像素颜色明度

## 5. API接口定义

### 5.1 字模参数接口

| 方法 | 路径 | 描述 |
|------|------|------|
| GET | /api/characters | 获取所有字模列表 |
| GET | /api/characters/:id | 获取单个字模详情 |
| POST | /api/characters | 保存自定义字模参数 |

**响应示例：**
```typescript
interface Character {
  id: number;
  char: string;
  fontSize: number;
  defaultDepth: number;
  strokes: number[][];
}
```

### 5.2 雕刻快照接口

| 方法 | 路径 | 描述 |
|------|------|------|
| GET | /api/snapshots | 获取所有快照列表 |
| POST | /api/snapshots | 保存雕刻快照 |
| DELETE | /api/snapshots/:id | 删除快照 |

**响应示例：**
```typescript
interface Snapshot {
  id: number;
  character: string;
  fontSize: number;
  depth: number;
  precision: number;
  chippingRisk: number;
  imageData: string;
  createdAt: string;
}
```

## 6. 数据库设计

### 6.1 ER图

```mermaid
erDiagram
    CHARACTERS {
        INTEGER id PK
        TEXT char
        INTEGER font_size
        REAL default_depth
        TEXT strokes
    }
    
    SNAPSHOTS {
        INTEGER id PK
        TEXT character
        INTEGER font_size
        REAL depth
        REAL precision
        REAL chipping_risk
        TEXT image_data
        TEXT created_at
    }
```

### 6.2 DDL语句

```sql
CREATE TABLE IF NOT EXISTS characters (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  char TEXT NOT NULL UNIQUE,
  font_size INTEGER DEFAULT 48,
  default_depth REAL DEFAULT 0.8,
  strokes TEXT
);

CREATE TABLE IF NOT EXISTS snapshots (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  character TEXT NOT NULL,
  font_size INTEGER NOT NULL,
  depth REAL NOT NULL,
  precision REAL,
  chipping_risk REAL,
  image_data TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_snapshots_created ON snapshots(created_at);
```

### 6.3 初始化数据

```sql
INSERT INTO characters (char, font_size, default_depth) VALUES
('木', 48, 0.8),
('活', 48, 0.8),
('字', 48, 0.8),
('印', 48, 0.8),
('刷', 48, 0.8);
```

## 7. 性能优化

- Canvas分层渲染（背景层、雕刻层、动画层）
- 离屏Canvas预渲染木材纹理
- requestAnimationFrame控制动画帧率
- 图像数据压缩存储（base64缩略图）
- 数据库查询分页和索引优化
