import { Router } from 'express';
import { getDb, saveDatabase } from '../database';

const router = Router();

router.get('/', (req, res) => {
  try {
    const db = getDb();
    const result = db.exec('SELECT * FROM characters ORDER BY id');
    
    if (result.length === 0) {
      return res.json([]);
    }

    const characters = result[0].values.map(row => ({
      id: row[0],
      char: row[1],
      fontSize: row[2],
      defaultDepth: row[3],
      strokes: row[4] ? JSON.parse(row[4] as string) : null
    }));

    res.json(characters);
  } catch (error) {
    console.error('Error fetching characters:', error);
    res.status(500).json({ error: 'Failed to fetch characters' });
  }
});

router.get('/:id', (req, res) => {
  try {
    const db = getDb();
    const stmt = db.prepare('SELECT * FROM characters WHERE id = ?');
    const result = stmt.getAsObject([req.params.id]);
    stmt.free();

    if (!result) {
      return res.status(404).json({ error: 'Character not found' });
    }

    res.json({
      ...result,
      strokes: result.strokes ? JSON.parse(result.strokes) : null
    });
  } catch (error) {
    console.error('Error fetching character:', error);
    res.status(500).json({ error: 'Failed to fetch character' });
  }
});

router.post('/', (req, res) => {
  try {
    const { char, fontSize, defaultDepth, strokes } = req.body;
    const db = getDb();
    
    const stmt = db.prepare(
      'INSERT INTO characters (char, font_size, default_depth, strokes) VALUES (?, ?, ?, ?)'
    );
    stmt.run([char, fontSize || 48, defaultDepth || 0.8, JSON.stringify(strokes || [])]);
    stmt.free();
    
    saveDatabase();
    
    const id = db.exec('SELECT last_insert_rowid() as id')[0].values[0][0];
    res.status(201).json({ id, char, fontSize, defaultDepth, strokes });
  } catch (error) {
    console.error('Error creating character:', error);
    res.status(500).json({ error: 'Failed to create character' });
  }
});

export default router;
