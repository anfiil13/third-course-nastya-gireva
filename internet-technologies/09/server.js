const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const app = express();
const PORT = 3000;

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

const db = new sqlite3.Database(':memory:');

db.serialize(() => {
  db.run('CREATE TABLE books (id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL, author TEXT, year INTEGER, available INTEGER DEFAULT 1)');
});

// Обычное добавление одной книги
app.post('/api/books', (req, res) => {
  const { title, author, year, available } = req.body;
  if (!title) return res.status(400).json({ error: 'Название обязательно' });

  db.run(
    'INSERT INTO books (title, author, year, available) VALUES (?, ?, ?, ?)',
    [title, author || '', year || null, available ? 1 : 0],
    function (err) {
      if (err) return res.status(500).json({ error: err.message });
      res.status(201).json({ id: this.lastID, title, author, year, available });
    }
  );
});

// Пакетное добавление с транзакцией
app.post('/api/books/batch', (req, res) => {
  const books = req.body;
  if (!Array.isArray(books)) return res.status(400).json({ error: 'Ожидается массив книг' });
  if (books.length === 0) return res.status(400).json({ error: 'Массив пуст' });

  db.serialize(() => {
    db.run('BEGIN TRANSACTION');
    const stmt = db.prepare('INSERT INTO books (title, author, year, available) VALUES (?, ?, ?, ?)');
    let hasError = false;
    let errorMsg = '';

    for (const book of books) {
      if (!book.title) {
        hasError = true;
        errorMsg = 'У каждой книги должно быть название';
        break;
      }
      stmt.run(book.title, book.author || '', book.year || null, book.available ? 1 : 0, (err) => {
        if (err) { hasError = true; errorMsg = err.message; }
      });
    }
    stmt.finalize();

    if (hasError) {
      db.run('ROLLBACK', () => {
        res.status(400).json({ error: 'Транзакция отменена: ' + errorMsg });
      });
    } else {
      db.run('COMMIT', () => {
        res.status(201).json({ message: `Успешно добавлено ${books.length} книг` });
      });
    }
  });
});

app.get('/api/books', (req, res) => {
  db.all('SELECT * FROM books', (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

module.exports = app;
if (require.main === module) {
  app.listen(PORT, () => console.log(`Server running at http://localhost:${PORT}`));
}