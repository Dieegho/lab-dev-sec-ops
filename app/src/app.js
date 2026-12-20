import express from 'express';
import { DatabaseSync } from 'node:sqlite';

export function openDb(path) {
  const db = new DatabaseSync(path);
  db.exec(
    'CREATE TABLE IF NOT EXISTS notes (id INTEGER PRIMARY KEY, title TEXT NOT NULL, body TEXT NOT NULL)',
  );
  return db;
}

const bad = (res, error) => res.status(400).json({ error });

export function createApp(db) {
  const app = express();
  app.use(express.json());

  app.get('/health', (req, res) => res.json({ status: 'ok' }));

  app.post('/notes', (req, res) => {
    const { title, body } = req.body ?? {};
    if (typeof title !== 'string' || title.length < 1 || title.length > 200) {
      return bad(res, 'title must be a string of 1 to 200 characters');
    }
    if (typeof body !== 'string' || body.length > 5000) {
      return bad(res, 'body must be a string of at most 5000 characters');
    }
    const { lastInsertRowid } = db
      .prepare('INSERT INTO notes (title, body) VALUES (?, ?)')
      .run(title, body);
    res.status(201).json({ id: Number(lastInsertRowid), title, body });
  });

  app.get('/notes', (req, res) => {
    const { q } = req.query;
    if (q === undefined) return res.json(db.prepare('SELECT * FROM notes').all());
    if (typeof q !== 'string') return bad(res, 'q must be a single string');
    // shortcut: % and _ in q act as wildcards, escape them if exact matching is ever needed
    res.json(db.prepare("SELECT * FROM notes WHERE title LIKE '%' || ? || '%'").all(q));
  });

  return app;
}
