// Tests of src/olddata.ts: which columns of a drawn change have data at stake, and what is said about the rows that
// held a value. The database is replaced by a function that answers as the database's own program would.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { Sketch } from '../src/model.ts';
import { columnsAtStake, countHeld, sayHeld } from '../src/olddata.ts';

const sketch = {
  removeColumns: [{ table: 'table:BOOKS', tableName: 'BOOKS', name: 'SHELF', knows: true }],
  changeColumns: [
    // Renamed only: the data is kept as it is, so nothing is at stake.
    { table: 'table:BOOKS', tableName: 'BOOKS', name: 'TITLE', to: { name: 'HEADING', kind: 'text', required: true }, was: { name: 'TITLE', kind: 'text', required: true } },
    { table: 'table:BOOKS', tableName: 'BOOKS', name: 'YEAR', to: { name: 'YEAR', kind: 'number', required: true }, was: { name: 'YEAR', kind: 'text' } },
  ],
} as Sketch;

describe('data at stake in a change', () => {
  it('lists the columns whose rows a change touches, and why', () => {
    assert.deepEqual(columnsAtStake(sketch), [
      { table: 'BOOKS', column: 'SHELF', why: 'away' },
      { table: 'BOOKS', column: 'YEAR', why: 'must' },
      { table: 'BOOKS', column: 'YEAR', why: 'kind' },
    ]);
    assert.deepEqual(columnsAtStake(undefined), []);
  });

  it('says what a count means, in plain words', () => {
    const [away, must, kind] = columnsAtStake(sketch);
    assert.equal(sayHeld(away, 3, 2), 'Before the change, 2 of 3 rows of BOOKS held a value in SHELF. That data is gone now.');
    assert.equal(sayHeld(away, 3, 0), 'Before the change, none of the 3 rows of BOOKS held a value in SHELF: no data was lost in this check.');
    // No rows means no evidence either way, and the sentence says so instead of reporting zero.
    assert.equal(sayHeld(away, 0, 0), 'Before the change the table BOOKS held no rows in this check (no try fills it), so nothing can be said about the data in SHELF.');
    assert.match(sayHeld(must, 3, 2), /^Before the change, 1 of 3 rows of BOOKS had nothing in YEAR, which must be filled from now on\./);
    assert.match(sayHeld(must, 1, 1), /every one of the 1 row of BOOKS held a value in YEAR, so "must be filled" was not put to the test/);
    assert.match(sayHeld(kind, 3, 2), /^Before the change, 2 of 3 rows of BOOKS held a value in YEAR, which is carried over into its new kind\./);
  });

  it('reads the two numbers of each database program, and says when it cannot', () => {
    const [away] = columnsAtStake(sketch);
    const answers: Record<string, string> = {
      postgresql: '3|2',
      mysql: '3\t2\nmysql: [Warning] Using a password on the command line interface can be insecure.',
      oracle: '\n         3          2\n',
    };
    for (const [key, text] of Object.entries(answers)) {
      assert.deepEqual(countHeld({ inside: () => ({ ok: true, text }) }, key, [away]), ['Before the change, 2 of 3 rows of BOOKS held a value in SHELF. That data is gone now.'], key);
    }
    assert.match(countHeld({ inside: () => ({ ok: false, text: 'ERROR:  relation "books" does not exist' }) }, 'postgresql', [away])[0], /could not be counted \(ERROR: {2}relation "books" does not exist\)/);
    assert.match(countHeld({ inside: () => ({ ok: true, text: '' }) }, 'mongodb', [away])[0], /was not counted: the tool can count only in PostgreSQL, MySQL and Oracle/);
  });

  it('never puts a name that is not a plain name into a question to the database', () => {
    let asked = 0;
    const hostile = [{ table: 'BOOKS; drop table BOOKS', column: 'SHELF', why: 'away' as const }];
    assert.deepEqual(countHeld({ inside: () => (asked++, { ok: true, text: '1|1' }) }, 'postgresql', hostile), []);
    assert.equal(asked, 0);
  });
});
