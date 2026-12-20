import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createApp, openDb } from '../src/app.js';

let server;
let base;

before(async () => {
  server = createApp(openDb(':memory:')).listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  base = `http://localhost:${server.address().port}`;
});

after(() => server.close());

const post = (body) =>
  fetch(`${base}/notes`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });

test('GET /health returns ok', async () => {
  const res = await fetch(`${base}/health`);
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { status: 'ok' });
});

test('POST /notes creates a note', async () => {
  const res = await post({ title: 'a', body: 'b' });
  assert.equal(res.status, 201);
  const note = await res.json();
  assert.ok(note.id);
  assert.equal(note.title, 'a');
  assert.equal(note.body, 'b');
});

const invalid = {
  'empty title': { title: '', body: 'b' },
  'non-string title': { title: 123, body: 'b' },
  'title over 200 chars': { title: 'x'.repeat(201), body: 'b' },
  'missing body': { title: 'a' },
  'body over 5000 chars': { title: 'a', body: 'x'.repeat(5001) },
};
for (const [name, payload] of Object.entries(invalid)) {
  test(`POST /notes rejects ${name}`, async () => {
    assert.equal((await post(payload)).status, 400);
  });
}

test('POST /notes rejects malformed JSON', async () => {
  assert.equal((await post('{bad')).status, 400);
});

test('GET /notes?q= filters by title', async () => {
  await post({ title: 'groceries', body: 'milk' });
  await post({ title: 'ideas', body: 'lab' });
  const notes = await (await fetch(`${base}/notes?q=gro`)).json();
  assert.deepEqual(notes.map((n) => n.title), ['groceries']);
});

test('GET /notes?q=a&q=b is rejected', async () => {
  assert.equal((await fetch(`${base}/notes?q=a&q=b`)).status, 400);
});

// Security regression (T1): SQL injection in the search must not leak notes.
test('GET /notes does not leak notes through SQL injection', async () => {
  await post({ title: 'secret', body: 'hidden' });
  const res = await fetch(`${base}/notes?q=${encodeURIComponent("' OR '1'='1")}`);
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), []);
});
