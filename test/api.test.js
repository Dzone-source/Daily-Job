'use strict';

process.env.NODE_ENV = 'test';
process.env.ALLOW_DEMO_LOGIN = 'true';
process.env.SESSION_SECRET = 'test-session-secret';
process.env.DB_HOST = process.env.DB_HOST || '127.0.0.1';
process.env.DB_PORT = process.env.DB_PORT || '3306';
process.env.DB_USER = process.env.DB_USER || 'choixanh';
process.env.DB_PASSWORD = process.env.DB_PASSWORD || 'change-me-strong-password';
process.env.DB_NAME = process.env.DB_NAME || 'choixanh';
process.env.GOOGLE_CLIENT_ID = '';
process.env.GOOGLE_CLIENT_SECRET = '';

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const { createApp } = require('../src/server');
const db = require('../src/db');

let app;
let agent;

before(async () => {
  await db.waitForDb(10, 500);
  app = createApp();
  agent = request.agent(app);
  const login = await agent.post('/auth/demo').send({ name: 'Minh Anh', role: 'student' });
  assert.equal(login.status, 200);
  await agent.post('/api/reset-demo');
});

after(async () => {
  const store = app && app.get('sessionStore');
  if (store && typeof store.close === 'function') {
    await store.close();
  }
  await db.closePool();
});

test('health endpoint sees MariaDB', async () => {
  const res = await request(app).get('/health');
  assert.equal(res.status, 200);
  assert.equal(res.body.ok, true);
});

test('unauthenticated API is rejected', async () => {
  const res = await request(app).get('/api/dashboard');
  assert.equal(res.status, 401);
});

test('dashboard returns seeded student tasks', async () => {
  const res = await agent.get('/api/dashboard');
  assert.equal(res.status, 200);
  assert.ok(res.body.user);
  assert.equal(res.body.user.name, 'Minh Anh');
  assert.ok(res.body.todayTasks.length >= 5);
  assert.ok(res.body.notes.length >= 1);
  assert.match(res.body.greeting, /Minh Anh/);
});

test('create, complete and delete a task', async () => {
  const created = await agent.post('/api/tasks').send({
    title: 'Viết báo cáo thực tập',
    emoji: '📝',
    startTime: '19:00',
    endTime: '20:00',
  });
  assert.equal(created.status, 201);
  const id = created.body.task.id;
  assert.equal(created.body.task.done, false);

  const patched = await agent.patch('/api/tasks/' + id).send({ done: true });
  assert.equal(patched.status, 200);
  assert.equal(patched.body.task.done, true);
  assert.ok(patched.body.points >= 10);

  const deleted = await agent.delete('/api/tasks/' + id);
  assert.equal(deleted.status, 200);
});

test('notes CRUD', async () => {
  const created = await agent.post('/api/notes').send({ text: 'Nhớ sạc laptop trước khi đi học' });
  assert.equal(created.status, 201);
  const id = created.body.note.id;
  const list = await agent.get('/api/notes');
  assert.ok(list.body.notes.some((n) => n.id === id));
  const del = await agent.delete('/api/notes/' + id);
  assert.equal(del.status, 200);
});

test('events create and list', async () => {
  const created = await agent.post('/api/events').send({
    title: 'Họp CLB',
    allDay: false,
    startTime: '18:00',
    endTime: '19:30',
  });
  assert.equal(created.status, 201);
  const list = await agent.get('/api/events');
  assert.ok(list.body.events.some((e) => e.id === created.body.event.id));
  await agent.delete('/api/events/' + created.body.event.id);
});

test('pomodoro session awards points on completed focus', async () => {
  const before = await agent.get('/api/me');
  const points = before.body.user.points;
  const res = await agent.post('/api/pomodoro').send({
    kind: 'focus',
    durationSeconds: 1500,
    completed: true,
  });
  assert.equal(res.status, 201);
  assert.equal(res.body.points, points + 5);
});

test('task validation', async () => {
  const res = await agent.post('/api/tasks').send({ title: '  ' });
  assert.equal(res.status, 400);
});
