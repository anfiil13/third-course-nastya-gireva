async function loadBooks() {
  try {
    const res = await fetch('/api/books');
    if (!res.ok) throw new Error('Ошибка сети');
    const data = await res.json();
    const books = data.books || data; // Поддержка и формата с пагинацией, и простого массива
    
    const tbody = document.querySelector('#booksTable tbody');
    tbody.innerHTML = '';

    if (books.length === 0) {
      tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;">Список пуст. Добавьте книгу!</td></tr>';
      return;
    }

    books.forEach(book => {
      tbody.innerHTML += `
        <tr>
          <td>${book.id}</td>
          <td>${book.title}</td>
          <td>${book.author || '-'}</td>
          <td>${book.year || '-'}</td>
          <td>${book.available ? '✅' : '❌'}</td>
          <td>
            <button onclick="deleteBook(${book.id})" style="background:#dc2626; color:white; border:none; padding:4px 8px; border-radius:4px; cursor:pointer;">Удалить</button>
          </td>
        </tr>`;
    });
    document.getElementById('result').innerText = `Загружено книг: ${books.length}`;
    document.getElementById('result').style.borderLeftColor = '#2563eb';
  } catch (err) {
    console.error('Ошибка загрузки:', err);
    document.getElementById('result').innerText = '❌ Ошибка загрузки данных. Проверьте, запущен ли сервер.';
    document.getElementById('result').style.borderLeftColor = '#dc2626';
  }
}

async function addBook() {
  const title = prompt('Название книги:');
  if (!title || title.trim() === '') {
    alert('Название обязательно!');
    return;
  }
  const author = prompt('Автор:') || '';
  const yearInput = prompt('Год:') || '2024';
  const year = parseInt(yearInput);

  try {
    const res = await fetch('/api/books', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: title.trim(), author, year, available: true })
    });
    
    const data = await res.json();
    
    if (res.ok) {
      document.getElementById('result').innerText = `✅ Книга "${data.title}" успешно добавлена!`;
      document.getElementById('result').style.borderLeftColor = '#16a34a';
      loadBooks(); // Перезагружаем список сразу после добавления
    } else {
      document.getElementById('result').innerText = '❌ Ошибка: ' + (data.error || 'Неизвестная ошибка');
      document.getElementById('result').style.borderLeftColor = '#dc2626';
    }
  } catch (err) {
    console.error('Ошибка добавления:', err);
    document.getElementById('result').innerText = '❌ Ошибка соединения с сервером';
  }
}

async function deleteBook(id) {
  if (!confirm('Удалить эту книгу?')) return;
  try {
    const res = await fetch(`/api/books/${id}`, { method: 'DELETE' });
    if (res.ok || res.status === 204) {
      loadBooks();
    } else {
      alert('Не удалось удалить');
    }
  } catch (err) {
    console.error(err);
  }
}

loadBooks();