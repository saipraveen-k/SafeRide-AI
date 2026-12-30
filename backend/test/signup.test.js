// Runs without a database: saving a user and looking one up are replaced.
process.env.JWT_SECRET = 'test-secret';
const { test, before, after } = require('node:test');
const assert = require('node:assert');
const express = require('express');
const User = require('../models/User');

let server, url;
before(async () => {
  User.findOne = async () => null;
  User.create = async (fields) => new User(fields);
  User.prototype.save = async function () { return this; };
  server = express().use(express.json()).use('/api/auth', require('../routes/auth')).listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  url = `http://127.0.0.1:${server.address().port}/api/auth/signup`;
});
after(() => server.close());

const signup = (role) =>
  fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Eve', email: 'eve@example.com', phone: '9876543210', password: 'secret1', role })
  });

test("signing up can't create an admin", async () => {
  assert.equal((await signup('admin')).status, 400);
});

test('users and providers can sign up', async () => {
  assert.equal((await signup(undefined)).status, 201);
  assert.equal((await signup('provider')).status, 201);
});
