const request = require('supertest');
const app = require('../server');

describe('Валидация входных данных', () => {
  it('POST /api/books без title возвращает 400', async () => {
    const res = await request(app)
      .post('/api/books')
      .send({ author: 'Автор', year: 2024 });
    expect(res.statusCode).toBe(400);
    expect(res.body).toHaveProperty('error');
  });

  it('POST /api/books с пустым title возвращает 400', async () => {
    const res = await request(app)
      .post('/api/books')
      .send({ title: '   ', author: 'Автор' });
    expect(res.statusCode).toBe(400);
  });

  it('POST /api/books/batch с не-массивом возвращает 400', async () => {
    const res = await request(app)
      .post('/api/books/batch')
      .send({ title: 'Не массив' });
    expect(res.statusCode).toBe(400);
    expect(res.body.error).toMatch(/массив/i);
  });

  it('POST /api/books/batch с пустым массивом возвращает 400', async () => {
    const res = await request(app)
      .post('/api/books/batch')
      .send([]);
    expect(res.statusCode).toBe(400);
  });

  it('PATCH без полей возвращает 400', async () => {
    const res = await request(app)
      .patch('/api/books/99999')
      .send({});
    expect(res.statusCode).toBe(400);
  });

  it('PATCH несуществующей книги возвращает 404', async () => {
    const res = await request(app)
      .patch('/api/books/99999')
      .send({ title: 'Новое название' });
    expect(res.statusCode).toBe(404);
  });

  it('DELETE несуществующей книги возвращает 404', async () => {
    const res = await request(app).delete('/api/books/99999');
    expect(res.statusCode).toBe(404);
  });
});