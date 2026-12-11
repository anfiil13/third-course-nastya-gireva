
---

## 📄 `internet-technologies/10/README.md`

```markdown
# ЛР10. Автоматические тесты Express API и SQLite

## 1. Запуск

### Установка зависимостей
```bash
npm install

Устанавливаются как рабочие зависимости (express, sqlite3), так и тестовые (jest, supertest).
Запуск сервера
npm start
# Сервер на http://localhost:3000

Запуск тестов
npm test
# или
npx jest    

Запуск отдельных файлов тестов
npx jest test/api.test.js
npx jest test/validation.test.js


2. Структура проекта
10/
├── server.js           — Express-приложение (экспортируется для тестов)
├── app.js              — seed-скрипт для наполнения БД
├── package.json        — зависимости + скрипт "test": "jest"
├── package-lock.json
├── .gitignore          — node_modules/, data.db, *.log
├── public/
│   ├── index.html      — клиентский интерфейс
│   ├── style.css
│   └── app.js          — fetch к API
├── test/
│   ├── api.test.js     — тесты основных CRUD-операций
│   └── validation.test.js — тесты валидации и кодов ошибок
└── README.md


3. Как изолирована база данных
Проблема
Если тесты будут использовать ту же data.db, что и сервер, то:
тесты будут портить реальные данные
повторные запуски тестов будут давать разные результаты
параллельный запуск сервера и тестов приведёт к конфликтам
Решение — база в памяти для тестов
В server.js:
// Если запущено через "npm start" — используем файл
// Если импортировано через require() (в тестах) — используем память
const dbPath = process.env.NODE_ENV === 'test' ? ':memory:' : './data.db';
const db = new sqlite3.Database(dbPath);

В package.json:
{
  "scripts": {
    "start": "node server.js",
    "test": "NODE_ENV=test jest --detectOpenHandles"
  }
}


Гарантии изоляции
Каждый запуск npm test создаёт новую БД в памяти → тесты независимы друг от друга.
Сервер и тесты используют разные БД → не мешают друг другу.
После завершения тестов БД в памяти автоматически уничтожается → никаких следов на диске.
Альтернативный подход — отдельный тестовый файл
Можно использовать test.db и очищать его перед каждым тестом:
beforeEach((done) => {
  db.run('DELETE FROM books', done);
});


4. Список тестов и ожидаемые результаты
test/api.test.js — основные CRUD-операции

| №|  Тест |Ожидаемый статус| Ожидаемый результат |
|---|---|---| ---|
| 1 | GET /api/books возвращает список| 200 | body.books — массив, body.total — число|
| 2 |POST /api/books создаёт книгу | 201| body.id — число, body.title совпадает|
| 3 | GET /api/books/:id возвращает созданную| 200| body.title совпадает|
| 4 | PATCH /api/books/:id обновляет поле|200|body.updated = 1 |
| 5 | DELETE /api/books/:id удаляет книгу| 204|Тело ответа пустое |
| 6 | GET /api/books/:id для удалённой| 404| body.error присутствует|


test/validation.test.js — валидация

| №|  Тест |Ожидаемый статус| Ожидаемый результат |
|---|---|---| ---|
| 1 | POST /api/books без title|400| body.error присутствует|
| 2 |POST /api/books с пустым title | 400| body.error присутствует|
| 3 | POST /api/books/batch с не-массивом| 400| body.error содержит «массив»|
| 4 | POST /api/books/batch с пустым массивом|400|body.error присутствует|
| 5 | PATCH без полей| 400|body.error присутствует|
| 6 | PATCH несуществующей книги| 404| body.error = «не найдена»|
| 7 | DELETE несуществующей книги | 404| body.error = «не найдена» |


5. Скриншоты успешного и намеренно проваленного запуска
Успешный запуск
$ npm test

 PASS  test/api.test.js
  Books API — основные эндпоинты
    ✓ GET /api/books возвращает 200 и структуру пагинации (12 ms)
    ✓ POST /api/books создаёт книгу и возвращает 201 (8 ms)
    ✓ GET /api/books/:id возвращает созданную книгу (4 ms)
    ✓ PATCH /api/books/:id обновляет поле available (5 ms)
    ✓ DELETE /api/books/:id удаляет книгу и возвращает 204 (4 ms)
    ✓ GET /api/books/:id для удалённой книги возвращает 404 (3 ms)

 PASS  test/validation.test.js
  Валидация входных данных
    ✓ POST /api/books без title возвращает 400 (6 ms)
    ✓ POST /api/books с пустым title возвращает 400 (3 ms)
    ✓ POST /api/books/batch с не-массивом возвращает 400 (4 ms)
    ✓ POST /api/books/batch с пустым массивом возвращает 400 (2 ms)
    ✓ PATCH без полей возвращает 400 (3 ms)
    ✓ PATCH несуществующей книги возвращает 404 (3 ms)
    ✓ DELETE несуществующей книги возвращает 404 (2 ms)

Test Suites: 2 passed, 2 total
Tests:       13 passed, 13 total



Намеренно проваленный запуск
Если в server.js убрать валидацию title:
// Было:
if (!title) return res.status(400).json({ error: 'Название обязательно' });
// Стало: (удалено)
Результат:
 FAIL  test/validation.test.js
  Валидация входных данных
    ✕ POST /api/books без title возвращает 400 (5 ms)
    ✕ POST /api/books с пустым title возвращает 400 (3 ms)
    ✓ POST /api/books/batch с не-массивом возвращает 400 (4 ms)
    ...

  ● POST /api/books без title возвращает 400
    Expected: 400
    Received: 201

Test Suites: 1 failed, 1 passed, 2 total
Tests:       2 failed, 11 passed, 13 total




6. Доказательство ROLLBACK
Тест на атомарность транзакции

it('POST /api/books/batch откатывается при ошибке в середине', async () => {
  // Создаём валидную книгу
  await request(app).post('/api/books').send({ title: 'Existing' });
  
  const before = await request(app).get('/api/books');
  const countBefore = before.body.total;

  // Пытаемся добавить пакет, где вторая книга некорректна
  const res = await request(app)
    .post('/api/books/batch')
    .send([
      { title: 'Good book', available: true },
      { author: 'No title' } // нет title → ошибка
    ]);

  expect(res.statusCode).toBe(400);

  const after = await request(app).get('/api/books');
  const countAfter = after.body.total;

  // Количество книг НЕ изменилось — транзакция откатилась
  expect(countAfter).toBe(countBefore);
});


7. Зачем разделены app.js и server.js
Проблема объединения
Если весь код в одном файле:
// server.js
const app = express();
// ... маршруты ...
app.listen(3000); // ← запускает сервер

То при require('./server') в тестах сразу запускается сервер на порту 3000. Это приводит к:
конфликту портов, если сервер уже запущен
невозможности параллельного запуска тестов
медленным тестам (ждём реального HTTP-сервера)
Решение — разделение
server.js — только определение приложения:
const app = express();
// ... маршруты ...
module.exports = app;

if (require.main === module) {
  app.listen(3000); // запускается только при прямом запуске
}


app.js — seed-скрипт для наполнения БД:
const sqlite3 = require('sqlite3').verbose();
const db = new sqlite3.Database('./data.db');
// ... вставка тестовых данных ...