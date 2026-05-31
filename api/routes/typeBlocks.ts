import { Router } from 'express';
import { getDb, saveDatabase } from '../database';

const router = Router();

router.get('/', (req, res) => {
  try {
    const db = getDb();
    const result = db.exec('SELECT * FROM typeblocks ORDER BY created_at DESC');

    if (result.length === 0) {
      return res.json([]);
    }

    const blocks = result[0].values.map(row => ({
      id: row[0],
      character: row[1],
      fontSize: row[2],
      depth: row[3],
      grainSeed: row[4],
      precisionScore: row[5],
      chippingRisk: row[6],
      stressConcentration: row[7],
      strokeCount: row[8],
      avgStrokeWidth: row[9],
      hasFracture: row[10] === 1,
      category: row[11],
      notes: row[12],
      createdAt: row[13]
    }));

    res.json(blocks);
  } catch (error) {
    console.error('Error fetching typeblocks:', error);
    res.status(500).json({ error: 'Failed to fetch typeblocks' });
  }
});

router.post('/', (req, res) => {
  try {
    const {
      character, fontSize, depth, grainSeed,
      precisionScore, chippingRisk, stressConcentration,
      strokeCount, avgStrokeWidth, hasFracture, category, notes
    } = req.body;

    const db = getDb();

    const stmt = db.prepare(
      `INSERT INTO typeblocks
       (character, font_size, depth, grain_seed, precision_score, chipping_risk,
        stress_concentration, stroke_count, avg_stroke_width, has_fracture, category, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );

    stmt.run([
      character, fontSize, depth, grainSeed || 0,
      precisionScore || 0, chippingRisk || 0, stressConcentration || 0,
      strokeCount || 0, avgStrokeWidth || 0,
      hasFracture ? 1 : 0, category || 'standard', notes || null
    ]);
    stmt.free();

    saveDatabase();

    const id = db.exec('SELECT last_insert_rowid() as id')[0].values[0][0];
    res.status(201).json({
      id, character, fontSize, depth, grainSeed,
      precisionScore, chippingRisk, stressConcentration,
      strokeCount, avgStrokeWidth, hasFracture, category, notes,
      createdAt: new Date().toISOString()
    });
  } catch (error) {
    console.error('Error creating typeblock:', error);
    res.status(500).json({ error: 'Failed to create typeblock' });
  }
});

router.get('/analysis', (req, res) => {
  try {
    const db = getDb();

    const totalResult = db.exec('SELECT COUNT(*) as count FROM snapshots');
    const totalSnapshots = totalResult.length > 0 ? totalResult[0].values[0][0] : 0;

    if (totalSnapshots === 0) {
      return res.json({
        totalSnapshots: 0,
        avgPrecision: 0,
        avgChippingRisk: 0,
        avgStressConcentration: 0,
        fractureRate: 0,
        precisionByFontSize: [],
        chippingByDepth: [],
        characterStats: [],
        grainAnalysis: { alongCount: 0, crossCount: 0, mixedCount: 0 }
      });
    }

    const precisionResult = db.exec(
      'SELECT AVG(precision) as avg_precision FROM snapshots WHERE precision IS NOT NULL'
    );
    const avgPrecision = precisionResult.length > 0 ? precisionResult[0].values[0][0] : 0;

    const chippingResult = db.exec(
      'SELECT AVG(chipping_risk) as avg_chipping FROM snapshots WHERE chipping_risk IS NOT NULL'
    );
    const avgChippingRisk = chippingResult.length > 0 ? chippingResult[0].values[0][0] : 0;

    const stressResult = db.exec(
      'SELECT AVG(stress_concentration) as avg_stress FROM snapshots WHERE stress_concentration IS NOT NULL'
    );
    const avgStressConcentration = stressResult.length > 0 ? stressResult[0].values[0][0] : 0;

    const fractureResult = db.exec(
      'SELECT COUNT(*) as count FROM snapshots WHERE has_fracture = 1'
    );
    const fractureCount = fractureResult.length > 0 ? fractureResult[0].values[0][0] : 0;
    const fractureRate = fractureCount / totalSnapshots;

    const precisionByFontSize = db.exec(
      `SELECT font_size, AVG(precision) as avg_prec, COUNT(*) as count
       FROM snapshots WHERE precision IS NOT NULL
       GROUP BY font_size ORDER BY font_size`
    );
    const fontSizeData = precisionByFontSize.length > 0
      ? precisionByFontSize[0].values.map(row => ({
          fontSize: row[0], avgPrecision: row[1], count: row[2]
        }))
      : [];

    const chippingByDepth = db.exec(
      `SELECT ROUND(depth, 1) as depth_level, AVG(chipping_risk) as avg_risk, COUNT(*) as count
       FROM snapshots WHERE chipping_risk IS NOT NULL
       GROUP BY depth_level ORDER BY depth_level`
    );
    const depthData = chippingByDepth.length > 0
      ? chippingByDepth[0].values.map(row => ({
          depth: row[0], avgChippingRisk: row[1], count: row[2]
        }))
      : [];

    const charStats = db.exec(
      `SELECT character, AVG(precision) as avg_prec, AVG(chipping_risk) as avg_risk,
              COUNT(*) as count, SUM(has_fracture) as fractures
       FROM snapshots GROUP BY character ORDER BY count DESC LIMIT 20`
    );
    const characterData = charStats.length > 0
      ? charStats[0].values.map(row => ({
          character: row[0], avgPrecision: row[1], avgChippingRisk: row[2],
          count: row[3], fractures: row[4]
        }))
      : [];

    const grainAnalysisResult = db.exec(
      `SELECT stroke_widths FROM snapshots WHERE stroke_widths IS NOT NULL`
    );
    let alongCount = 0, crossCount = 0, mixedCount = 0;
    if (grainAnalysisResult.length > 0) {
      for (const row of grainAnalysisResult[0].values) {
        try {
          const widths = JSON.parse(row[0] as string);
          if (Array.isArray(widths)) {
            for (const w of widths) {
              if (w.avgGrainDirection === 'along') alongCount++;
              else if (w.avgGrainDirection === 'cross') crossCount++;
              else mixedCount++;
            }
          }
        } catch {}
      }
    }

    res.json({
      totalSnapshots,
      avgPrecision: Math.round(avgPrecision * 100) / 100,
      avgChippingRisk: Math.round(avgChippingRisk * 100) / 100,
      avgStressConcentration: Math.round(avgStressConcentration * 100) / 100,
      fractureRate: Math.round(fractureRate * 1000) / 1000,
      precisionByFontSize: fontSizeData,
      chippingByDepth: depthData,
      characterStats: characterData,
      grainAnalysis: { alongCount, crossCount, mixedCount }
    });
  } catch (error) {
    console.error('Error running analysis:', error);
    res.status(500).json({ error: 'Failed to run analysis' });
  }
});

router.delete('/:id', (req, res) => {
  try {
    const db = getDb();
    const stmt = db.prepare('DELETE FROM typeblocks WHERE id = ?');
    const result = stmt.run([req.params.id]);
    stmt.free();
    saveDatabase();
    if (result.changes === 0) {
      return res.status(404).json({ error: 'Typeblock not found' });
    }
    res.json({ message: 'Typeblock deleted successfully' });
  } catch (error) {
    console.error('Error deleting typeblock:', error);
    res.status(500).json({ error: 'Failed to delete typeblock' });
  }
});

export default router;
