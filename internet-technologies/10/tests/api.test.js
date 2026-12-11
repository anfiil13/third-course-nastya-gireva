const request = require('supertest');
const app = require('../server');

describe('Books API — основные эндпоинты', () => {
  let createdId;

  it('GET /api/books возвращает 200 и структуру пагинации', async () => {
    const res = await request(app).get('/api/books');
    expect(res.statusCode).toBe(200);
    expect(res.body).toHaveProperty('books');
    expect(res.body).toHaveProperty('total');
    expect(Array.isArray(res.body.books)).toBe(true);
  });

  it('POST /api/books создаёт книгу и возвращает 201', async () => {
    const res = await request(app)
      .post('/api/books')
      .send({ title: 'Тестовая книга', author: 'Автор', year: 2024, available: true });
    expect(res.statusCode).toBe(201);
    expect(res.body).toHaveProperty('id');
    createdId = res.body.id;
  });

  it('GET /api/books/:id возвращает созданную книгу', async () => {
    const res = await request(app).get(`/api/books/${createdId}`);
    expect(res.statusCode).toBe(200);
    expect(res.body.title).toBe('Тестовая книга');
  });

  it('PATCH /api/books/:id обновляет поле available', async () => {
    const res = await request(app)
      .patch(`/api/books/${createdId}`)
      .send({ available: false });
    expect(res.statusCode).toBe(200);
  });

  it('DELETE /api/books/:id удаляет книгу и возвращает 204', async () => {
    const res = await request(app).delete(`/api/books/${createdId}`);
    expect(res.statusCode).toBe(204);
  });

  it('GET /api/books/:id для удалённой книги возвращает 404', async () => {
    const res = await request(app).get(`/api/books/${createdId}`);
    expect(res.statusCode).toBe(404);
  });
});