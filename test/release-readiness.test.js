import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
test('server does not expose document storage as static directories', () => {
  const source = read('backend/server.js');
  assert.doesNotMatch(source, /app\.use\s*\(\s*['"]\/(uploads|temp|projects)['"]\s*,\s*express\.static/);
});
test('npm test runs a real test runner', () => {
  const pkg = JSON.parse(read('package.json'));
  assert.match(pkg.scripts.test, /node --test/);
});
