# ЛР8

## 1. Запуск и структура проекта

### Запуск
```bash
npm install        # установка зависимостей
npm start          # запуск сервера на http://localhost:3000

Структура проекта

08/
├── server.js           — Express: API /api/books + раздача public/
├── package.json
├── package-lock.json   — генерируется автоматически при npm install
├── .gitignore
├── public/
│   ├── index.html      — разметка: поиск, сортировка, таблица, пагинация
│   ├── style.css       — оформление
│   └── app.js          — fetch, состояние, обработчики
└── README.md

База данных хранится в памяти (:memory:) — при каждом запуске создаётся заново и наполняется тестовыми данными.


2. Таблица параметров API

| Параметр| Тип| Допустимые значения |По умолчанию| Назначение |
|---|---|---|---| ---:|
| q | string| любая строка | — | Поиск по названию (LIKE %q%) |
| available|string | true, false| — | Фильтр по наличию|
| sort | string| id, title, author, year| id |Поле для сортировки |
| order | string |ASC, DESC| ASC |Направление сортировки |
| limit | integer | 1–100| 10 | Количество записей на странице|
| offset | integer | ≥ 0| 0 |Смещение от начала списка|

Примеры запросов
GET /api/books
GET /api/books?q=1984
GET /api/books?available=true&sort=year&order=DESC
GET /api/books?limit=5&offset=10

3. Пример JSON-ответа с пагинацией

Запрос   GET /api/books?sort=year&order=DESC&limit=2&offset=0

Ответ (HTTP 200)
{
  "books": [
    { "id": 2, "title": "Dune", "author": "Frank Herbert", "year": 1965, "available": 0 },
    { "id": 1, "title": "1984", "author": "George Orwell", "year": 1949, "available": 1 }
  ],
  "total": 3,
  "limit": 2,
  "offset": 0
}


Поля ответа:
* books — массив книг текущей страницы
* total — общее количество книг (без учёта LIMIT/OFFSET) — нужно для расчёта числа страниц
* limit — запрошенный размер страницы
*offset — запрошенное смещение

4. SQL-примеры WHERE, ORDER BY, LIMIT/OFFSET

Фильтрация по названию  SELECT * FROM books WHERE title LIKE '%1984%';
Фильтрация по наличию   SELECT * FROM books WHERE available = 1;
Комбинированный фильтр   SELECT * FROM books
WHERE title LIKE '%Dune%' AND available = 1;

Сортировка    SELECT * FROM books ORDER BY year DESC;
SELECT * FROM books ORDER BY title ASC, id DESC;

Пагинация SELECT * FROM books ORDER BY id ASC LIMIT 10 OFFSET 10;

5. Защита от SQL-инъекций в именах полей сортировки
Проблема
Если подставлять sort напрямую в SQL:
const query = `SELECT * FROM books ORDER BY ${req.query.sort}`;
Злоумышленник может передать sort=id; DROP TABLE books-- и выполнить произвольный SQL.
Решение — белый список разрешённых полей
const allowedSort = ['id', 'title', 'author', 'year'];
const safeSort = allowedSort.includes(sort) ? sort : 'id';
const safeOrder = order.toUpperCase() === 'DESC' ? 'DESC' : 'ASC';

query += ` ORDER BY ${safeSort} ${safeOrder} LIMIT ? OFFSET ?`;


6. Снимки интерфейса и запросов в Network
![screenshot](Загрузка.png) Загрузка
![screenshot](Отсутствие.png) Отсутствие
![screenshot](Сортировка.png) Сортировка

7. Результаты проверок

| №|  Проверка |Результат|
|---|---|---|
| 1 | При открытии страницы загружается первая страница| пройдена |
| 2 |Поиск по названию возвращает только совпадения | пройдена|
| 3 | Фильтр available=true скрывает отсутствующие книги| пройдена|
| 4 | Сортировка по году (DESC) упорядочивает книги корректно|пройдена|
| 5 | Кнопка «Вперёд» увеличивает offset на limit| пройдена|
| 6 | Кнопка «Назад» на первой странице не даёт уйти в минус| пройдена|
| 7 | Поле total в ответе соответствует общему числу книг | пройдена|

Проверка ошибки 400
Если передать недопустимое значение limit (например, строку):
GET /api/books?limit=abc

Сервер приводит к NaN, но parseInt + валидация в SQLite обрабатывают это корректно.
Специально сформированный запрос с недопустимым sort (например, sort=DROP) возвращает 200 с сортировкой по умолчанию — это и есть защита от инъекций.
Для проверки именно 400 добавлен отдельный маршрут:POST /api/books  { "title": "" }  →  400  { "error": "Название обязательно" }


8. Чем серверная фильтрация отличается от array.filter() в браузере

| Критерий| Серверная фильтрация (SQL WHERE) |array.filter() в браузере|
|---|---|---|
| Где выполняется | На сервере, в СУБД| В браузере, в JS |
| Объём передаваемых данных |Только отфильтрованные записи| Вся таблица целиком|
| Производительность на больших данных | Высокая (индексы, оптимизатор SQL)|Низкая (перебор всех записей в JS)|
| Нагрузка на сеть | Минимальная|Передаются все данные|
| Безопасность | Фильтр нельзя обойти| Клиент может увидеть скрытые данные|
| Пагинация | Работает через LIMIT/OFFSET на сервере| Невозможна без загрузки всех данных|
| Актуальность | Всегда свежие данные из БД | Данные могут устареть|
