// Who may use what, proven on the running application.
//
// A person decides on the map who may use each address: everyone, anyone signed in, or people with named roles.
// The AI writes that into the code; the reader reads it back; the gaps list says where the two differ.
// That is still only reading. This file does the rest: it signs in to the started application as each role,
// and as nobody, calls every address, and says who was really let in.
//
// It speaks to the application the way a page does: it keeps the cookies the application gives, and sends
// the application's own token back with every call that changes something (so a call is not refused for
// that reason and mistaken for "not allowed").
// Everything is called on 127.0.0.1 only. The users and their passwords are made up for this one check.

import type { Access, AccessCheck, Fact } from './model.ts';

/** A browser-like visitor to the application: remembers cookies, can sign in, sends the token a page would send. */
export class Visitor {
  private cookies = new Map<string, string>();
  private base: string;
  constructor(base: string) {
    this.base = base;
  }

  private take(response: Response): void {
    for (const line of response.headers.getSetCookie()) {
      const [pair] = line.split(';');
      const at = pair.indexOf('=');
      const name = pair.slice(0, at).trim();
      const value = pair.slice(at + 1).trim();
      if (/max-age=0|expires=thu, 01 jan 1970/i.test(line) || !value) this.cookies.delete(name);
      else this.cookies.set(name, value);
    }
  }

  /** One call. Gives the status, or undefined when the application did not answer. */
  async call(method: string, path: string, form?: Record<string, string>, whole = false): Promise<{ status: number; text: string } | undefined> {
    const headers: Record<string, string> = {};
    if (this.cookies.size) headers.Cookie = [...this.cookies].map(([k, v]) => `${k}=${v}`).join('; ');
    const token = this.cookies.get('XSRF-TOKEN');
    if (token && method !== 'GET') headers['X-XSRF-TOKEN'] = decodeURIComponent(token);
    if (form) headers['Content-Type'] = 'application/x-www-form-urlencoded';
    try {
      const r = await fetch(`${this.base}${path}`, { method, headers, body: form ? new URLSearchParams(form).toString() : undefined, redirect: 'manual', signal: AbortSignal.timeout(15_000) });
      this.take(r);
      // `whole`: the check of personal data looks through all of an answer, not only its beginning.
      const text = await r.text();
      return { status: r.status, text: whole ? text : text.slice(0, 300) };
    } catch {
      return undefined;
    }
  }

  /** Signs in the way the house rules' sign-in page does. True when the application took the name and password. */
  async signIn(name: string, password: string): Promise<boolean> {
    await this.call('GET', '/'); // a first visit, as a page load would be: the application hands out its token
    const r = await this.call('POST', '/login', { username: name, password });
    return !!r && r.status >= 200 && r.status < 400;
  }
}

/** A decision, or what the code says, in a few plain words. */
export function sayAccess(a: Access | undefined): string {
  if (!a) return 'nothing is said';
  if (a.who === 'everyone') return 'everyone';
  if (a.who === 'signedIn') return 'anyone who is signed in';
  return a.roles?.length ? `only ${a.roles.map((r) => r.toLowerCase()).join(' and ')}` : 'nobody';
}

/** What a person typed ("everyone", "signed in", or role names with commas) as a decision; undefined when it is none of these. */
export function readAccess(text: string): Access | undefined {
  const t = text.trim().toLowerCase();
  if (!t) return undefined;
  if (/^(everyone|everybody|anyone|all)$/.test(t)) return { who: 'everyone' };
  if (/^(signed[ -]?in|anyone signed in|any signed[ -]?in (person|user))$/.test(t)) return { who: 'signedIn' };
  const roles = t.split(/[,;]|\band\b/).map((r) => r.trim().replace(/s$/, '').toUpperCase().replace(/[^A-Z0-9_]/g, '_')).filter(Boolean);
  return roles.length && roles.every((r) => /^[A-Z][A-Z0-9_]*$/.test(r)) ? { who: 'roles', roles: [...new Set(roles)].sort() } : undefined;
}

/** What the code says about one address, from the rule written on its method. Undefined when no rule is written there. */
export function codeAccess(rule: string | undefined): Access | undefined {
  if (rule === undefined) return undefined;
  const r = rule.replace(/\s+/g, '');
  if (r === 'permitAll()' || r === 'permitAll') return { who: 'everyone' };
  if (r === 'isAuthenticated()') return { who: 'signedIn' };
  const m = /^has(?:Any)?Role\((.*)\)$/.exec(r);
  if (m) return { who: 'roles', roles: [...new Set(m[1].split(',').map((x) => x.replace(/['"]/g, '').replace(/^ROLE_/, '').toUpperCase()).filter(Boolean))].sort() };
  // A rule the tool cannot read is not taken for "allowed": nobody is named, so it never matches a decision silently.
  return { who: 'roles', roles: [], unread: rule };
}

export const sameAccess = (a: Access | undefined, b: Access | undefined): boolean => !!a && !!b && a.who === b.who && (a.roles ?? []).join(',') === (b.roles ?? []).join(',');

/** May someone with this role (or nobody: undefined) use an address with this rule? */
export const mayUse = (a: Access, role: string | undefined): boolean => a.who === 'everyone' || (a.who === 'signedIn' && !!role) || (a.who === 'roles' && !!role && (a.roles ?? []).includes(role));

export type Account = { role: string; name: string; password: string };

/**
 * Calls every address as nobody and as one made-up person for each role, and says who was let in.
 * "Let in" means anything but "sign in first" (401) or "you may not" (403): an address may still refuse
 * the call for what it was sent (nothing was filled in), and that is not the question here.
 */
export async function checkAccess(base: string, endpoints: Fact[], expected: (f: Fact) => Access | undefined, accounts: Account[]): Promise<AccessCheck> {
  const lines: AccessCheck['lines'] = [];
  const visitors: { role: string | undefined; label: string; v: Visitor }[] = [{ role: undefined, label: 'nobody (not signed in)', v: new Visitor(base) }];
  const trouble: string[] = [];
  for (const a of accounts) {
    const v = new Visitor(base);
    if (await v.signIn(a.name, a.password)) visitors.push({ role: a.role, label: `a ${a.role.toLowerCase()}`, v });
    else trouble.push(`The tool could not sign in as a ${a.role.toLowerCase()} (a person it had asked the application to make for this check).`);
  }
  // The first visit hands out the token; without it a call that changes something is refused before anyone asks who is calling.
  await visitors[0].v.call('GET', '/');
  for (const f of endpoints) {
    const want = expected(f);
    if (!want) continue;
    const verb = String(f.attrs?.verb ?? 'GET').toUpperCase();
    const method = verb === 'ANY' || !verb ? 'GET' : verb;
    const path = String(f.attrs?.path ?? '').replace(/\{[^}]+\}/g, '1');
    for (const who of visitors) {
      const r = await who.v.call(method, path);
      const letIn = !!r && r.status !== 401 && r.status !== 403;
      const should = mayUse(want, who.role);
      lines.push({ endpoint: f.name, as: who.label, should, letIn, status: r?.status, ok: !!r && letIn === should });
    }
  }
  const wrong = lines.filter((l) => !l.ok);
  const summary = trouble.length ? trouble.join(' ') : !lines.length ? 'Nobody has decided who may use any address, so nothing was tried.' : wrong.length ? `Who is let in does not match what was decided, in ${wrong.length} of ${lines.length} calls.` : `Who is let in matches what was decided, in all ${lines.length} calls (each address, as nobody and as each role).`;
  return { ok: !trouble.length && !wrong.length, summary, lines };
}
