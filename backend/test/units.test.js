import test from 'node:test';
import assert from 'node:assert/strict';
import { parseCsvLine, validateBooks } from '../src/services/csv.js';

test('parses quoted CSV fields', () => {
  assert.deepEqual(parseCsvLine('1002,"Java, ""Core""",25'), ['1002', 'Java, "Core"', '25']);
});

test('validates rows, duplicates and existing ISBNs', () => {
  const r = validateBooks([
    'isbn,title,price',
    '9780131103627,C Programming,20',
    '9780131103627,Duplicate,20',
    'abc,Bad ISBN,5',
    '9780262033848,Algorithms,-1',
    '9780201633610,Design Patterns,30',
  ], new Set(['9780201633610']));
  assert.equal(r.totalRows, 5);
  assert.equal(r.validRows, 1);
  assert.equal(r.failedRows, 4);
});

test('rejects files without the required columns', () => {
  assert.throws(() => validateBooks(['name,cost', 'a,1']), /isbn,title,price/);
});
