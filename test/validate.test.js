'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { validateContact } = require('../server/validate');

const good = { name: 'Ayesha', email: 'ayesha@example.com', subject: 'Internship', message: 'Hello, I would like to talk about an internship.' };

test('accepts a complete, valid message', () => {
  const r = validateContact(good);
  assert.equal(r.ok, true);
  assert.deepEqual(r.errors, {});
});

test('trims whitespace and normalises line endings', () => {
  const r = validateContact({ ...good, name: '  Ayesha  ', message: '  line one\r\nline two, long enough  ' });
  assert.equal(r.value.name, 'Ayesha');
  assert.equal(r.value.message, 'line one\nline two, long enough');
});

test('rejects missing and wrongly typed fields', () => {
  const r = validateContact({ name: 5, email: null });
  assert.equal(r.ok, false);
  assert.ok(r.errors.name && r.errors.email && r.errors.subject && r.errors.message);
});

test('rejects a bad email address', () => {
  assert.ok(validateContact({ ...good, email: 'not-an-email' }).errors.email);
});

test('blocks line breaks in single-line fields (email header injection)', () => {
  assert.ok(validateContact({ ...good, subject: 'Hi\r\nBcc: victim@example.com' }).errors.subject);
  assert.ok(validateContact({ ...good, name: 'A\nB' }).errors.name);
  assert.ok(validateContact({ ...good, email: 'a@b.com\r\nBcc: x@y.com' }).errors.email);
});

test('enforces message length limits', () => {
  assert.ok(validateContact({ ...good, message: 'short' }).errors.message);
  assert.ok(validateContact({ ...good, message: 'x'.repeat(2001) }).errors.message);
  assert.equal(validateContact({ ...good, message: 'x'.repeat(2000) }).ok, true);
});

test('does not crash on a non-object body', () => {
  assert.equal(validateContact(undefined).ok, false);
  assert.equal(validateContact('text').ok, false);
});
