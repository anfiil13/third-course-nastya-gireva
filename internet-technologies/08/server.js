const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

const db = new sqlite3.Database(':memory:');
db.serialize(() => {
  db.run('CREATE TABLE books (id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT, author TEXT, year INTEGER, available INTEGER)');
  const stmt = db.prepare('INSERT INTO books (title, author, year, available) VALUES (?, ?, ?, ?)');
  stmt.run('1984', 'George Orwell', 1949, 1);
  stmt.run('Dune', 'Frank Herbert', 1965, 0);
  stmt.finalize();
});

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

app.listen(3000, () => console.log('Server running at http://localhost:3000'));

