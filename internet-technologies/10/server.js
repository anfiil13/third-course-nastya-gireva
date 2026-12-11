const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const app = express();
const PORT = 3000;

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

const db = new sqlite3.Database('./data.db');

db.serialize(() => {
  db.run(`CREATE TABLE IF NOT EXISTS books (
    id INTEGER PRIMARY KEY AUTOINCREMENT, 
    title TEXT NOT NULL, 
    author TEXT, 
    year INTEGER, 
    available INTEGER DEFAULT 1
  )`);
});

// GET /api/books — список с пагинацией и фильтрами
app.get('/api/books', (req, res) => {
  const { q, available, sort = 'id', order = 'ASC', limit = 10, offset = 0 } = req.query;
  let query = 'SELECT * FROM books WHERE 1=1';
  const params = [];

  if (q) { query += ' AND title LIKE ?'; params.push(`%${q}%`); }
  if (available !== undefined) { query += ' AND available = ?'; params.push(available === 'true' ? 1 : 0); }

  const allowedSort = ['id', 'title', 'author', 'year'];
  const safeSort = allowedSort.includes(sort) ? sort : 'id';
  const safeOrder = order.toUpperCase() === 'DESC' ? 'DESC' : 'ASC';

  query += ` ORDER BY ${safeSort} ${safeOrder} LIMIT ? OFFSET ?`;
  params.push(parseInt(limit), parseInt(offset));

  db.all(query, params, (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    db.get('SELECT COUNT(*) as count FROM books', (err, result) => {
      res.json({ books: rows, total: result.count, limit: parseInt(limit), offset: parseInt(offset) });
    });
  });
});

// GET /api/books/:id — одна книга
app.get('/api/books/:id', (req, res) => {
  db.get('SELECT * FROM books WHERE id = ?', [req.params.id], (err, row) => {
    if (err) return res.status(500).json({ error: err.message });
    if (!row) return res.status(404).json({ error: 'Книга не найдена' });
    res.json(row);
  });
});

// POST /api/books — добавить книгу
app.post('/api/books', (req, res) => {
  const { title, author, year, available } = req.body;
  if (!title || typeof title !== 'string' || title.trim() === '') {
    return res.status(400).json({ error: 'Название обязательно и должно быть строкой' });
  }
  db.run(
    'INSERT INTO books (title, author, year, available) VALUES (?, ?, ?, ?)',
    [title.trim(), author || '', year || null, available ? 1 : 0],
    function (err) {
      if (err) return res.status(500).json({ error: err.message });
      res.status(201).json({ id: this.lastID, title, author, year, available });
    }
  );
});

// POST /api/books/batch — пакетное добавление с транзакцией
app.post('/api/books/batch', (req, res) => {
  const books = req.body;
  if (!Array.isArray(books)) return res.status(400).json({ error: 'Ожидается массив книг' });
  if (books.length === 0) return res.status(400).json({ error: 'Массив пуст' });

  db.serialize(() => {
    db.run('BEGIN TRANSACTION');
    const stmt = db.prepare('INSERT INTO books (title, author, year, available) VALUES (?, ?, ?, ?)');
    let hasError = false;

    for (const book of books) {
      if (!book.title) { hasError = true; break; }
      stmt.run(book.title, book.author || '', book.year || null, book.available ? 1 : 0);
    }
    stmt.finalize();

    if (hasError) {
      db.run('ROLLBACK', () => res.status(400).json({ error: 'Транзакция отменена' }));
    } else {
      db.run('COMMIT', () => res.status(201).json({ message: `Добавлено ${books.length} книг` }));
    }
  });
});

// PATCH /api/books/:id — обновление
app.patch('/api/books/:id', (req, res) => {
  const { title, author, year, available } = req.body;
  const fields = [];
  const params = [];
  if (title !== undefined) { fields.push('title = ?'); params.push(title); }
  if (author !== undefined) { fields.push('author = ?'); params.push(author); }
  if (year !== undefined) { fields.push('year = ?'); params.push(year); }
  if (available !== undefined) { fields.push('available = ?'); params.push(available ? 1 : 0); }

  if (fields.length === 0) return res.status(400).json({ error: 'Нет полей для обновления' });

  params.push(req.params.id);
  db.run(`UPDATE books SET ${fields.join(', ')} WHERE id = ?`, params, function (err) {
    if (err) return res.status(500).json({ error: err.message });
    if (this.changes === 0) return res.status(404).json({ error: 'Книга не найдена' });
    res.json({ updated: this.changes });
  });
});

// DELETE /api/books/:id — удаление
app.delete('/api/books/:id', (req, res) => {
  db.run('DELETE FROM books WHERE id = ?', [req.params.id], function (err) {
    if (err) return res.status(500).json({ error: err.message });
    if (this.changes === 0) return res.status(404).json({ error: 'Книга не найдена' });
    res.status(204).send();
  });
});

module.exports = app;
if (require.main === module) {
  app.listen(PORT, () => console.log(`Server running at http://localhost:${PORT}`));
}