
# ЛР9

## 1. Выбранная бизнес-операция

### Операция: «Оформление заказа»
Пользователь выбирает несколько книг и оформляет заказ. При этом нужно:
1. Создать запись о заказе в таблице `orders`.
2. Добавить все позиции заказа в таблицу `order_items`.
3. Уменьшить количество каждой книги на складе (`available` → `available - quantity`).

### Почему нужны несколько SQL-запросов
Одна операция «оформить заказ» состоит из **N+2 SQL-запросов**:
- 1 запрос — вставка в `orders`
- N запросов — вставка позиций в `order_items` (по одному на каждую книгу)
- N запросов — обновление `available` в `books`

Если между этими запросами произойдёт сбой (ошибка валидации, сбой сети, исключение), система окажется в **несогласованном состоянии**: заказ создан, но товары не списаны — или товары списаны, но заказ не зафиксирован.

**Решение** — обернуть все запросы в **транзакцию**: либо выполняются все, либо не выполняется ни один.

---

## 2. Схема таблиц и ограничения

```sql
CREATE TABLE books (
  id        INTEGER PRIMARY KEY AUTOINCREMENT,
  title     TEXT NOT NULL,
  author    TEXT,
  year      INTEGER,
  available INTEGER DEFAULT 1 CHECK (available >= 0)
);

CREATE TABLE orders (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  total      INTEGER NOT NULL CHECK (total > 0)
);

CREATE TABLE order_items (
  id       INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  book_id  INTEGER NOT NULL REFERENCES books(id),
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  UNIQUE (order_id, book_id)
);

Ограничения (constraints)
CHECK (available >= 0) — нельзя списать больше, чем есть на складе
CHECK (quantity > 0) — количество в заказе должно быть положительным
REFERENCES orders(id) ON DELETE CASCADE — при удалении заказа удаляются его позиции
UNIQUE (order_id, book_id) — одна книга не может встречаться в заказе дважды

3. Формулировка инвариантов
Инвариант — условие, которое должно выполняться всегда после завершения операции.
Для данной бизнес-операции:
И1. Σ order_items.quantity для заказа X = orders.total
И2. books.available ≥ 0 для всех книг
И3. Если заказ создан — все его позиции существуют в order_items
И4. Если заказ НЕ создан — ни одна книга не списана
Нарушение любого инварианта = баг. Транзакция гарантирует, что инварианты не могут быть нарушены даже при сбое в середине операции.


4. Границы транзакции
app.post('/api/orders', (req, res) => {
  const items = req.body; // [{ book_id, quantity }, ...]

  db.serialize(() => {
    // ===== НАЧАЛО ТРАНЗАКЦИИ =====
    db.run('BEGIN TRANSACTION');

    // 1. Создаём заказ
    db.run('INSERT INTO orders (total) VALUES (?)', [items.length], function (err) {
      if (err) return rollback(err);
      const orderId = this.lastID;

      // 2. Вставляем позиции и списываем со склада
      const stmtItem = db.prepare('INSERT INTO order_items (order_id, book_id, quantity) VALUES (?, ?, ?)');
      const stmtStock = db.prepare('UPDATE books SET available = available - ? WHERE id = ? AND available >= ?');

      let hasError = false;
      for (const item of items) {
        stmtItem.run(orderId, item.book_id, item.quantity);
        stmtStock.run(item.quantity, item.book_id, item.quantity, function (err) {
          if (err || this.changes === 0) hasError = true;
        });
      }
      stmtItem.finalize();
      stmtStock.finalize();

      if (hasError) {
        // ===== ОТКАТ =====
        db.run('ROLLBACK', () => {
          res.status(400).json({ error: 'Недостаточно товара на складе, заказ отменён' });
        });
      } else {
        // ===== ФИКСАЦИЯ =====
        db.run('COMMIT', () => {
          res.status(201).json({ message: `Заказ #${orderId} оформлен` });
        });
      }
    });
    // ===== КОНЕЦ ТРАНЗАКЦИИ =====
  });
});

function rollback(err) {
  db.run('ROLLBACK', () => {
    res.status(500).json({ error: 'Транзакция отменена: ' + err.message });
  });
}

Ключевые моменты:
BEGIN TRANSACTION — начало
COMMIT — успешное завершение, все изменения сохраняются
ROLLBACK — откат, все изменения внутри транзакции отменяются
db.serialize() гарантирует последовательное выполнение SQL


5. HTTP-маршрут с примерами ответов
Успешный ответ
POST /api/orders
Body: [
  { "book_id": 1, "quantity": 1 },
  { "book_id": 3, "quantity": 2 }
]

→ 201 Created
{ "message": "Заказ #5 оформлен" }

Ошибочный ответ (недостаточно товара)
POST /api/orders
Body: [
  { "book_id": 1, "quantity": 100 }
]

→ 400 Bad Request
{ "error": "Недостаточно товара на складе, заказ отменён" }

Ошибочный ответ (неверный формат)
POST /api/orders
Body: "не массив"

→ 400 Bad Request
{ "error": "Ожидается массив позиций" }


6. Данные до/после успешной операции и после сбоя
Исходное состояние
books:
  id=1, title='1984',           available=5
  id=2, title='Dune',           available=3
  id=3, title='The Hobbit',     available=2
orders: (пусто)
order_items: (пусто)


После успешного заказа [{book_id:1, qty:1}, {book_id:3, qty:2}]
books:
  id=1, available=4   ← уменьшилось на 1
  id=2, available=3   ← не изменилось
  id=3, available=0   ← уменьшилось на 2
orders:
  id=1, total=2
order_items:
  order_id=1, book_id=1, quantity=1
  order_id=1, book_id=3, quantity=2

После попытки заказа с ошибкой [{book_id:2, qty:10}]
books:
  id=1, available=4   ← НЕ изменилось (откат)
  id=2, available=3   ← НЕ изменилось (откат)
  id=3, available=0   ← НЕ изменилось (откат)
orders: (пусто — заказ не создан)
order_items: (пусто)


7. Подтверждение сохранения данных после перезапуска
Проверка
1. Оформить заказ через интерфейс.
2. Остановить сервер (Ctrl+C).
3. Запустить сервер заново (npm start).
4. Открыть http://localhost:3000 — заказ и изменённое наличие книг сохранены.


8. Скриншоты интерфейса и запросов Network

![screenshot](Добавление.png) - Добавление
![screenshot](Удаление.png) - Удаление


9. Разница между валидацией в браузере, Express и SQLite

| Уровень| Что проверяет |Когда срабатывает| Можно ли обойти|
|---|---|---|---|
| Браузер (JS) | Пустые поля, формат email, длина строки| До отправки запроса|  Да  |
| Express (server.js) |Тип данных, наличие обязательных полей, бизнес-логика| После получения запроса, до SQL| Нет  |
| SQLite (constraints)| Уникальность, CHECK, FOREIGN KEY, NOT NULL| При выполнении SQL| Нет |
