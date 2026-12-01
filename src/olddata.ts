// What a change puts at stake in the data that is already there (step 36).
//
// A drawing can take a column away, give it another kind, or say that it must be filled from now on. Each of these
// touches rows the application has already written. The start check has such rows at hand for a moment: it starts the
// application as it was, uses it, and then starts the changed application on the same database. In between, this file
// counts, for each such column, how many rows held a value in it. Only a count is read, never a value.
//
// It can count where the tool started a throwaway database server itself (PostgreSQL, MySQL, Oracle). A database of
// documents, and one that lives in memory, are not counted; the check then says nothing about it.

import type { RunningDatabase } from './database.ts';
import type { Sketch } from './model.ts';

export type Stake = { table: string; column: string; why: 'away' | 'must' | 'kind' };

/** The columns of a drawing whose data is at stake, and why. */
export function columnsAtStake(sketch: Sketch | undefined): Stake[] {
  const out: Stake[] = [];
  for (const r of sketch?.removeColumns ?? []) out.push({ table: r.tableName, column: r.name, why: 'away' });
  for (const c of sketch?.changeColumns ?? []) {
    if (c.to.required && !c.was?.required) out.push({ table: c.tableName, column: c.name, why: 'must' });
    if (c.was && c.to.kind !== c.was.kind) out.push({ table: c.tableName, column: c.name, why: 'kind' });
  }
  return out;
}

// How one question is put to each database's own command-line program, inside its container.
const ASK: Record<string, (sql: string) => { args: string[]; input?: string }> = {
  postgresql: (sql) => ({ args: ['psql', '-q', '-t', '-A', '-U', 'app', '-d', 'app', '-c', sql] }),
  mysql: (sql) => ({ args: ['mysql', '-h', '127.0.0.1', '-uapp', '-p{password}', '-N', '-B', 'app', '-e', sql] }),
  oracle: (sql) => ({ args: ['sqlplus', '-s', 'app/{password}@//localhost/FREEPDB1'], input: `set heading off feedback off pagesize 0\n${sql};\nexit\n` }),
};
const PLAIN = /^[A-Za-z][A-Za-z0-9_$]*$/;

/** What is said about one column, from how many rows there were and how many held a value in it. */
export function sayHeld(s: Stake, total: number, filled: number): string {
  const rows = (n: number): string => `${n} ${n === 1 ? 'row' : 'rows'}`;
  if (!total) return `Before the change the table ${s.table} held no rows in this check (no try fills it), so nothing can be said about the data in ${s.column}.`;
  if (s.why === 'away') return filled ? `Before the change, ${filled} of ${rows(total)} of ${s.table} held a value in ${s.column}. That data is gone now.` : `Before the change, none of the ${rows(total)} of ${s.table} held a value in ${s.column}: no data was lost in this check.`;
  if (s.why === 'must') return total - filled ? `Before the change, ${total - filled} of ${rows(total)} of ${s.table} had nothing in ${s.column}, which must be filled from now on. The start on this data shows whether the change file gave them a value first.` : `Before the change, every one of the ${rows(total)} of ${s.table} held a value in ${s.column}, so "must be filled" was not put to the test on a row without one.`;
  return filled ? `Before the change, ${filled} of ${rows(total)} of ${s.table} held a value in ${s.column}, which is carried over into its new kind. The start on this data shows whether that works.` : `Before the change, none of the ${rows(total)} of ${s.table} held a value in ${s.column}, so carrying data over into the new kind was not put to the test.`;
}

/**
 * Counts, for each column at stake, the rows of its table and the rows that hold a value in it, in the running
 * throwaway database. Gives one plain sentence for each. A column that cannot be counted is said so, not left out.
 */
export function countHeld(db: Pick<RunningDatabase, 'inside'>, key: string | undefined, stake: Stake[]): string[] {
  const ask = ASK[key ?? ''];
  const out: string[] = [];
  for (const s of stake) {
    if (!ask) {
      out.push(`How many rows held a value in ${s.column} of ${s.table} before the change was not counted: the tool can count only in PostgreSQL, MySQL and Oracle.`);
      continue;
    }
    if (!PLAIN.test(s.table) || !PLAIN.test(s.column)) continue;
    const q = ask(`select count(*), count(${s.column}) from ${s.table}`);
    const r = db.inside(q.args, q.input);
    const numbers = r.ok ? (r.text.match(/\d+/g) ?? []).map(Number) : [];
    if (numbers.length < 2) {
      out.push(`How many rows held a value in ${s.column} of ${s.table} before the change could not be counted (${r.text.split(/\r?\n/).filter((l) => l.trim()).pop()?.slice(0, 160) ?? 'the database gave no answer'}).`);
      continue;
    }
    out.push(sayHeld(s, numbers[numbers.length - 2], numbers[numbers.length - 1]));
  }
  return [...new Set(out)];
}
