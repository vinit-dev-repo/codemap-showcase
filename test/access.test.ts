// Tests of src/access.ts: how a person's decision and the rule written in the code are read into one shape,
// and how the check of who is let in is judged. The check runs against a small local server that stands in for
// the application; nothing leaves 127.0.0.1.

import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, before, describe, it } from 'node:test';
import type { Fact } from '../src/model.ts';
import { checkAccess, codeAccess, mayUse, readAccess, sameAccess, sayAccess } from '../src/access.ts';
import type { Account } from '../src/access.ts';

const endpoint = (verb: string, path: string): Fact => ({ id: `endpoint:${verb} ${path}`, kind: 'endpoint', name: `${verb} ${path}`, attrs: { verb, path } });

describe('who may use an address', () => {
  it('reads a decision and a rule in the code into the same three kinds', () => {
    assert.deepEqual(readAccess('everyone'), { who: 'everyone' });
    assert.deepEqual(readAccess(' Signed in '), { who: 'signedIn' });
    assert.deepEqual(readAccess('librarians, member'), { who: 'roles', roles: ['LIBRARIAN', 'MEMBER'] });
    assert.equal(readAccess(''), undefined);
    assert.deepEqual(codeAccess('permitAll()'), { who: 'everyone' });
    assert.deepEqual(codeAccess('isAuthenticated()'), { who: 'signedIn' });
    assert.deepEqual(codeAccess("hasAnyRole('MEMBER', 'LIBRARIAN')"), { who: 'roles', roles: ['LIBRARIAN', 'MEMBER'] });
    assert.deepEqual(codeAccess("hasRole('ROLE_LIBRARIAN')"), { who: 'roles', roles: ['LIBRARIAN'] });
    assert.equal(codeAccess(undefined), undefined);
    assert.equal(sameAccess(readAccess('librarian'), codeAccess("hasAnyRole('LIBRARIAN')")), true);
    assert.equal(sameAccess(readAccess('librarian'), codeAccess('permitAll()')), false);
    assert.equal(sayAccess(readAccess('librarian, member')), 'only librarian and member');
  });

  it('does not take a rule it cannot read for "allowed"', () => {
    // The rule is kept as text, with no role named, so it never equals a decision silently.
    const odd = codeAccess('@checks.mayAdd(authentication)');
    assert.deepEqual([odd?.roles, odd?.unread], [[], '@checks.mayAdd(authentication)']);
    assert.equal(sameAccess(readAccess('librarian'), odd), false);
  });

  it('says who may use an address, for a nobody, a signed-in person and each role', () => {
    assert.deepEqual([mayUse({ who: 'everyone' }, undefined), mayUse({ who: 'signedIn' }, undefined)], [true, false]);
    assert.deepEqual([mayUse({ who: 'signedIn' }, 'MEMBER'), mayUse({ who: 'roles', roles: ['LIBRARIAN'] }, 'MEMBER')], [true, false]);
  });
});

describe('the check of who is let in', () => {
  const accounts: Account[] = [
    { role: 'MEMBER', name: 'mia', password: 'member-pass' },
    { role: 'LIBRARIAN', name: 'lee', password: 'librarian-pass' },
  ];
  const decided: Record<string, string> = { 'GET /open': 'everyone', 'GET /members': 'signed in', 'GET /admin': 'librarian' };
  const expected = (f: Fact) => readAccess(decided[f.name]);
  const endpoints = Object.keys(decided).map((name) => endpoint(...(name.split(' ') as [string, string])));

  // A stand-in application. `/admin` is open to everyone when `openAdmin` is set, which is the fault the check must find.
  const application = (openAdmin: boolean): Server =>
    createServer((req, res) => {
      let body = '';
      req.on('data', (chunk: Buffer) => (body += chunk));
      req.on('end', () => {
        const role = /session=(\w+)/.exec(req.headers.cookie ?? '')?.[1];
        if (req.method === 'POST' && req.url === '/login') {
          const form = new URLSearchParams(body);
          const user = accounts.find((a) => a.name === form.get('username') && a.password === form.get('password'));
          if (!user) return void res.writeHead(401).end();
          res.writeHead(302, { Location: '/', 'Set-Cookie': `session=${user.role.toLowerCase()}; Path=/` });
          return void res.end();
        }
        if (req.url === '/open') return void res.writeHead(200).end('open');
        if (req.url === '/members') return void res.writeHead(role ? 200 : 401).end();
        // Refused as 401 for nobody and 403 for someone who is signed in but may not use it.
        if (openAdmin || role === 'librarian') return void res.writeHead(200).end();
        res.writeHead(role ? 403 : 401).end();
      });
    });

  let server: Server | undefined;
  let base = '';
  before(async () => {
    server = application(false);
    await new Promise<void>((done) => server?.listen(0, '127.0.0.1', done));
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });
  after(() => new Promise<void>((done) => server?.close(() => done())));

  it('finds that who is let in matches what was decided', async () => {
    const check = await checkAccess(base, endpoints, expected, accounts);
    assert.equal(check.ok, true, check.summary);
    assert.equal(check.lines.length, endpoints.length * 3);
    assert.match(check.summary, /matches what was decided, in all 9 calls/);
  });

  it('finds an address that lets in people it was not decided for', async () => {
    const open = application(true);
    await new Promise<void>((done) => open.listen(0, '127.0.0.1', done));
    try {
      const check = await checkAccess(`http://127.0.0.1:${(open.address() as AddressInfo).port}`, endpoints, expected, accounts);
      assert.equal(check.ok, false);
      const wrong = check.lines.filter((l) => !l.ok);
      assert.deepEqual(wrong.map((l) => [l.endpoint, l.as, l.should, l.letIn]), [
        ['GET /admin', 'nobody (not signed in)', false, true],
        ['GET /admin', 'a member', false, true],
      ]);
      assert.match(check.summary, /does not match what was decided, in 2 of 9 calls/);
    } finally {
      await new Promise<void>((done) => open.close(() => done()));
    }
  });

  it('says so when an account the tool made cannot sign in, instead of counting it as a pass', async () => {
    const check = await checkAccess(base, endpoints, expected, [{ role: 'MEMBER', name: 'mia', password: 'wrong' }, accounts[1]]);
    assert.equal(check.ok, false);
    assert.match(check.summary, /^The tool could not sign in as a member/);
  });

  it('tries nothing when nobody has decided who may use an address', async () => {
    const check = await checkAccess(base, endpoints, () => undefined, accounts);
    assert.deepEqual([check.ok, check.lines.length], [true, 0]);
    assert.equal(check.summary, 'Nobody has decided who may use any address, so nothing was tried.');
  });
});
