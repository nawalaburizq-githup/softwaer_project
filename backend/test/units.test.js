import test from 'node:test';
import assert from 'node:assert/strict';
import { parseCsvLine, validateBooks } from '../src/services/csv.js';

test('handles quotes and optional ISBN', () => {
  assert.deepEqual(parseCsvLine('1002,"Java, ""Core""",25'), ['1002', 'Java, "Core"', '25']);
  assert.equal(validateBooks(['اسم الكتاب,اسم الدكتور','الرياضيات,سعيد']).valid[0].isbn, null);
  assert.equal(validateBooks(['Math,Teacher']).validRows, 1);
});

test('reports invalid and duplicate rows, including existing books', () => {
  const r = validateBooks(['title,doctorName,isbn', 'Math,Sam,9780131103627', 'Math,Sam,',
    'Duplicate,Sam,9780131103627','Bad,Sam,abc','Design,Joe,','Bad,,','"bad,data,'],
    [{title:'Design',doctor_name:'Joe'}]);
  assert.equal(r.validRows, 1);
  assert.equal(r.failedRows, 6);
});
test('rejects obsolete price import and header-only uploads', () => {
  assert.throws(() => validateBooks(['isbn,title,price','1,A,10']));
  assert.throws(() => validateBooks(['title,doctorName']));
});
