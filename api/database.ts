import initSqlJs, { Database } from 'sql.js';
import fs from 'fs';
import path from 'path';

const DB_PATH = path.join(process.cwd(), 'data', 'carving.db');

let db: Database | null = null;

export async function initDatabase() {
  const SQL = await initSqlJs();
  
  const dataDir = path.dirname(DB_PATH);
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }

  let dbData: Uint8Array | undefined;
  if (fs.existsSync(DB_PATH)) {
    dbData = new Uint8Array(fs.readFileSync(DB_PATH));
  }

  db = new SQL.Database(dbData);

  db.run(`
    CREATE TABLE IF NOT EXISTS characters (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      char TEXT NOT NULL UNIQUE,
      font_size INTEGER DEFAULT 48,
      default_depth REAL DEFAULT 0.8,
      strokes TEXT
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS typeblocks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      character TEXT NOT NULL,
      font_size INTEGER NOT NULL,
      depth REAL NOT NULL,
      grain_seed REAL NOT NULL,
      precision_score REAL DEFAULT 0,
      chipping_risk REAL DEFAULT 0,
      stress_concentration REAL DEFAULT 0,
      stroke_count INTEGER DEFAULT 0,
      avg_stroke_width REAL DEFAULT 0,
      has_fracture INTEGER DEFAULT 0,
      category TEXT DEFAULT 'standard',
      notes TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS snapshots (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      character TEXT NOT NULL,
      font_size INTEGER NOT NULL,
      depth REAL NOT NULL,
      precision REAL,
      chipping_risk REAL,
      image_data TEXT,
      stroke_width REAL,
      block_size REAL,
      carved_area REAL,
      stroke_metrics TEXT,
      stroke_widths TEXT,
      stress_concentration REAL,
      grain_seed REAL,
      chipping_grain_contribution REAL,
      chipping_stress_contribution REAL,
      chipping_width_contribution REAL,
      has_fracture INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  db.run('CREATE INDEX IF NOT EXISTS idx_snapshots_created ON snapshots(created_at)');

  migrateDatabase();

  const chars = db.exec('SELECT COUNT(*) as count FROM characters');
  if (chars[0]?.values[0]?.[0] === 0) {
    const defaultChars = ['木', '活', '字', '印', '刷', '刻', '雕', '版'];
    const stmt = db.prepare('INSERT INTO characters (char, font_size, default_depth) VALUES (?, 48, 0.8)');
    defaultChars.forEach(char => {
      stmt.run([char]);
    });
    stmt.free();
  }

  saveDatabase();
  return db;
}

export function saveDatabase() {
  if (db) {
    const data = db.export();
    const buffer = Buffer.from(data);
    fs.writeFileSync(DB_PATH, buffer);
  }
}

function migrateDatabase() {
  if (!db) return;
  
  const columns = db.exec("PRAGMA table_info(snapshots)");
  const colNames = columns[0]?.values.map(col => col[1]) || [];
  
  const requiredColumns = [
    'stroke_width', 'block_size', 'carved_area', 
    'stroke_metrics', 'stroke_widths', 'stress_concentration',
    'grain_seed', 'chipping_grain_contribution',
    'chipping_stress_contribution', 'chipping_width_contribution',
    'has_fracture'
  ];
  
  const missingColumns = requiredColumns.filter(col => !colNames.includes(col));
  
  if (missingColumns.length > 0) {
    console.log('Migrating database, adding columns:', missingColumns);
    
    if (!colNames.includes('stroke_width')) {
      db.run('ALTER TABLE snapshots ADD COLUMN stroke_width REAL');
    }
    if (!colNames.includes('block_size')) {
      db.run('ALTER TABLE snapshots ADD COLUMN block_size REAL');
    }
    if (!colNames.includes('carved_area')) {
      db.run('ALTER TABLE snapshots ADD COLUMN carved_area REAL');
    }
    if (!colNames.includes('stroke_metrics')) {
      db.run('ALTER TABLE snapshots ADD COLUMN stroke_metrics TEXT');
    }
    if (!colNames.includes('stroke_widths')) {
      db.run('ALTER TABLE snapshots ADD COLUMN stroke_widths TEXT');
    }
    if (!colNames.includes('stress_concentration')) {
      db.run('ALTER TABLE snapshots ADD COLUMN stress_concentration REAL');
    }
    if (!colNames.includes('grain_seed')) {
      db.run('ALTER TABLE snapshots ADD COLUMN grain_seed REAL');
    }
    if (!colNames.includes('chipping_grain_contribution')) {
      db.run('ALTER TABLE snapshots ADD COLUMN chipping_grain_contribution REAL');
    }
    if (!colNames.includes('chipping_stress_contribution')) {
      db.run('ALTER TABLE snapshots ADD COLUMN chipping_stress_contribution REAL');
    }
    if (!colNames.includes('chipping_width_contribution')) {
      db.run('ALTER TABLE snapshots ADD COLUMN chipping_width_contribution REAL');
    }
    if (!colNames.includes('has_fracture')) {
      db.run('ALTER TABLE snapshots ADD COLUMN has_fracture INTEGER DEFAULT 0');
    }
    
    saveDatabase();
    console.log('Database migration completed');
  }
}

export function getDb(): Database {
  if (!db) {
    throw new Error('Database not initialized');
  }
  return db;
}
