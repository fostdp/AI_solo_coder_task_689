import { Router } from 'express';
import { getDb, saveDatabase } from '../database';

const router = Router();

router.get('/', (req, res) => {
  try {
    const db = getDb();
    const limit = parseInt(req.query.limit as string) || 20;
    const result = db.exec(
      `SELECT * FROM snapshots ORDER BY created_at DESC LIMIT ${limit}`
    );
    
    if (result.length === 0) {
      return res.json([]);
    }

    const snapshots = result[0].values.map(row => ({
      id: row[0],
      character: row[1],
      fontSize: row[2],
      depth: row[3],
      precision: row[4],
      chippingRisk: row[5],
      imageData: row[6],
      strokeWidth: row[7],
      blockSize: row[8],
      carvedArea: row[9],
      strokeMetrics: row[10] ? JSON.parse(row[10]) : null,
      strokeWidths: row[11] ? JSON.parse(row[11]) : null,
      stressConcentration: row[12],
      grainSeed: row[13],
      chippingGrainContribution: row[14],
      chippingStressContribution: row[15],
      chippingWidthContribution: row[16],
      hasFracture: row[17] === 1,
      createdAt: row[18]
    }));

    res.json(snapshots);
  } catch (error) {
    console.error('Error fetching snapshots:', error);
    res.status(500).json({ error: 'Failed to fetch snapshots' });
  }
});

router.post('/', (req, res) => {
  try {
    const { 
      character, fontSize, depth, precision, chippingRisk, imageData,
      strokeWidth, blockSize, carvedArea, strokeMetrics, strokeWidths,
      stressConcentration, grainSeed,
      chippingGrainContribution, chippingStressContribution, chippingWidthContribution,
      hasFracture
    } = req.body;
    
    const db = getDb();
    
    const stmt = db.prepare(
      `INSERT INTO snapshots 
       (character, font_size, depth, precision, chipping_risk, image_data, 
        stroke_width, block_size, carved_area, stroke_metrics, stroke_widths,
        stress_concentration, grain_seed,
        chipping_grain_contribution, chipping_stress_contribution, chipping_width_contribution,
        has_fracture) 
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    
    stmt.run([
      character, fontSize, depth, precision, chippingRisk, imageData,
      strokeWidth || null, blockSize || null, carvedArea || null,
      strokeMetrics ? JSON.stringify(strokeMetrics) : null,
      strokeWidths ? JSON.stringify(strokeWidths) : null,
      stressConcentration || null, grainSeed || null,
      chippingGrainContribution || null, chippingStressContribution || null,
      chippingWidthContribution || null,
      hasFracture ? 1 : 0
    ]);
    stmt.free();
    
    saveDatabase();
    
    const id = db.exec('SELECT last_insert_rowid() as id')[0].values[0][0];
    res.status(201).json({ 
      id, character, fontSize, depth, precision, chippingRisk, imageData,
      strokeWidth, blockSize, carvedArea, strokeMetrics, strokeWidths,
      stressConcentration, grainSeed,
      chippingGrainContribution, chippingStressContribution, chippingWidthContribution,
      hasFracture,
      createdAt: new Date().toISOString()
    });
  } catch (error) {
    console.error('Error creating snapshot:', error);
    res.status(500).json({ error: 'Failed to create snapshot' });
  }
});

router.delete('/:id', (req, res) => {
  try {
    const db = getDb();
    const stmt = db.prepare('DELETE FROM snapshots WHERE id = ?');
    const result = stmt.run([req.params.id]);
    stmt.free();
    saveDatabase();
    if (result.changes === 0) {
      return res.status(404).json({ error: 'Snapshot not found' });
    }
    res.json({ message: 'Snapshot deleted successfully' });
  } catch (error) {
    console.error('Error deleting snapshot:', error);
    res.status(500).json({ error: 'Failed to delete snapshot' });
  }
});

export default router;
