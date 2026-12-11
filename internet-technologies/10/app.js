const sqlite3 = require('sqlite3').verbose();

const db = new sqlite3.Database('./data.db');

const sampleBooks = [
  { title: '1984', author: 'Джордж Оруэлл', year: 1949, available: true },
  { title: 'Дюна', author: 'Фрэнк Герберт', year: 1965, available: false },
  { title: 'Хоббит', author: 'Дж. Р. Р. Толкин', year: 1937, available: true },
  { title: 'Мастер и Маргарита', author: 'М. Булгаков', year: 1967, available: true },
  { title: 'Преступление и наказание', author: 'Ф. Достоевский', year: 1866, available: false }
];

db.serialize(() => {
  db.run('CREATE TABLE IF NOT EXISTS books (id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL, author TEXT, year INTEGER, available INTEGER DEFAULT 1)');
  db.run('DELETE FROM books'); // очищаем перед заполнением

  const stmt = db.prepare('INSERT INTO books (title, author, year, available) VALUES (?, ?, ?, ?)');
  sampleBooks.forEach(book => {
    stmt.run(book.title, book.author, book.year, book.available ? 1 : 0);
  });
  stmt.finalize();

  db.close(() => {
    console.log(`✅ База наполнена: ${sampleBooks.length} книг`);
  });
});  