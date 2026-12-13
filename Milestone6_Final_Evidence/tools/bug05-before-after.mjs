// BUG-05 before/after check (API only). Run it against the Milestone 5 server (before) and the Milestone 6
// server (after) with the "local" profile:   node bug05-before-after.mjs http://localhost:8092 "M5 (tag milestone5)"
// A synthetic student signs in, the seeded local admin deactivates the account, and the old token is tried again.
import { randomUUID } from 'node:crypto';

const api = process.argv[2] || 'http://localhost:8091';
const label = process.argv[3] || api;
async function request(path, { method = 'GET', token, payload } = {}) {
    const res = await fetch(api + path, {
        method,
        headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
        body: payload ? JSON.stringify(payload) : undefined
    });
    let body = null;
    try { body = await res.json(); } catch { /* empty */ }
    return { status: res.status, message: body?.message ?? '' };
}
const admin = (await (await fetch(api + '/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'admin@smartcoursehub.com', password: 'admin123' }) })).json()).data.token;
const account = { name: 'Bug05 Student', email: 'bug05-' + randomUUID().slice(0, 8) + '@example.test', password: randomUUID(), role: 'STUDENT' };
const reg = await (await fetch(api + '/api/auth/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(account) })).json();
const token = reg.data.token;
const id = reg.data.userId;

const rows = [];
const row = (step, r) => rows.push(`| ${step} | ${r.status} | ${r.message.replace(/\|/g, '/')} |`);
row('Student reads My Courses with the token from sign-in', await request('/api/student/enrollments', { token }));
row('Admin deactivates the account', await request(`/api/admin/users/${id}/deactivate`, { method: 'POST', token: admin }));
row('Same old token: read My Courses', await request('/api/student/enrollments', { token }));
row('Same old token: enroll in section 1', await request('/api/student/enrollments', { method: 'POST', token, payload: { sectionId: 1 } }));
row('Broken token ("old-token-from-another-secret")', await request('/api/student/enrollments', { token: 'old-token-from-another-secret' }));
row('Fresh sign-in of the deactivated account', await request('/api/auth/login', { method: 'POST', payload: { email: account.email, password: account.password } }));
console.log([`### ${label} - ${api}`, '', '| Step | HTTP | Message |', '|---|---|---|', ...rows, ''].join('\n'));
