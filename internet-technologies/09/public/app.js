async function loadBooks() {
  const res = await fetch('/api/books');
  const books = await res.json();
  const tbody = document.querySelector('#booksTable tbody');
  tbody.innerHTML = '';
  books.forEach(book => {
    tbody.innerHTML += `
      <tr>
        <td>${book.id}</td>
        <td>${book.title}</td>
        <td>${book.author || '-'}</td>
        <td>${book.year || '-'}</td>
        <td>${book.available ? '✅ Да' : '❌ Нет'}</td>
      </tr>`;
  });
}

async function addBatch() {
  const books = [
    { title: 'Мастер и Маргарита', author: 'Булгаков', year: 1967, available: true },
    { title: 'Преступление и наказание', author: 'Достоевский', year: 1866, available: true },
    { title: 'Война и мир', author: 'Толстой', year: 1869, available: false }
  ];
  const res = await fetch('/api/books/batch', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(books)
  });
  const data = await res.json();
  document.getElementById('result').innerText = res.ok
    ? `✅ ${data.message}`
    : `❌ Ошибка: ${data.error}`;
  loadBooks();
}

async function addBadBatch() {
  // Отправляем книгу без названия — транзакция должна откатиться
  const books = [
    { title: 'Хорошая книга', author: 'Автор', available: true },
    { author: 'Без названия' } // нет title — вызовет ROLLBACK
  ];
  const res = await fetch('/api/books/batch', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(books)
  });
  const data = await res.json();
  document.getElementById('result').innerText = res.ok
    ? `✅ ${data.message}`
    : `❌ Ошибка (транзакция откатилась): ${data.error}`;
  loadBooks();
}

loadBooks();