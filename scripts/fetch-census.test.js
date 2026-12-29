import test from 'node:test';
import assert from 'node:assert/strict';
import { buildTable } from './fetch-census.js';

test('turns Census rows into a zip code table', () => {
  const table = buildTable([
    ['B01003_001E', 'B11001_001E', 'zip code tabulation area'],
    ['19652', '8451', '90210'],
    ['0', '0', '90095'],
    ['-666666666', '-666666666', '00001'],
    ['120', null, '99999'],
  ]);
  assert.deepEqual(table, { 90210: [19652, 8451], 90095: [0, 0], 99999: [120, 0] });
});

test('refuses a response with other columns', () => {
  assert.throws(() => buildTable([['NAME', 'state'], ['California', '06']]), /Unexpected columns/);
});
