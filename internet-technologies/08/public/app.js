let offset = 0;
const limit = 10;

async function loadBooks() {
  const q = document.getElementById('search').value;
  const sort = document.getElementById('sort').value;
  const order = document.getElementById('order').value;
  const params = new URLSearchParams({ limit, offset, sort, order });
  if (q) params.append('q', q);
  
  const res = await fetch('/api/books?' + params.toString());
  const data = await res.json();
  
  const tbody = document.querySelector('#booksTable tbody');
  tbody.innerHTML = '';
  data.books.forEach(book => {
    tbody.innerHTML += `<tr><td>${book.id}</td><td>${book.title}</td><td>${book.author || '-'}</td><td>${book.year || '-'}</td><td>${book.available ? 'Да' : 'Нет'}</td></tr>`;
  });
  document.getElementById('pageInfo').innerText = `Страница: ${Math.floor(offset / limit) + 1} (Всего: ${data.total})`;
}

function changeOffset(dir) {
  offset = Math.max(0, offset + dir * limit);
  loadBooks();
}
loadBooks();


