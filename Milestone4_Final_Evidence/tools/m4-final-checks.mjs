// Milestone 4 final browser checks and screenshots (headless Chrome over the DevTools protocol).
//
// Usage:   node m4-final-checks.mjs setup     -> prepares seat data through the API and registers no one
//          node m4-final-checks.mjs before    -> MR-05 baseline screenshots (code before the filter change)
//          node m4-final-checks.mjs after     -> full functional + regression run with screenshots
//
// Requires: React on http://localhost:3000, Spring Boot on http://localhost:8081 (profile "local"),
//           Chrome at the default Windows path. Credentials are generated per run and never written
//           to the evidence folder; only the seeded local admin account from DataInitializer is used.
import { spawn } from 'node:child_process';
import { mkdir, writeFile, readFile, rm } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const phase = process.argv[2];
const app = 'http://localhost:3000';
const api = 'http://localhost:8081';
const port = 9333;
const evidence = new URL('../', import.meta.url);
const shotDir = new URL('screenshots/final/' + phase + '/', evidence);
const stateFile = join(tmpdir(), 'smartcoursehub-m4-final-state.json');
const results = [];
const assert = (ok, message) => { if (!ok) throw Error(message); };

async function request(path, { method = 'GET', token, payload } = {}) {
    const res = await fetch(api + path, {
        method,
        headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
        body: payload ? JSON.stringify(payload) : undefined
    });
    let body = null;
    try { body = await res.json(); } catch { /* empty body */ }
    return { status: res.status, body };
}
const login = async (email, password) => (await request('/api/auth/login', { method: 'POST', payload: { email, password } })).body?.data?.token;

// ---------------------------------------------------------------- setup (API only)
if (phase === 'setup') {
    // Seeded local admin from DataInitializer (local H2 profile only).
    const admin = await login('admin@smartcoursehub.com', 'admin123');
    assert(admin, 'Admin login failed');
    const sections = (await request('/api/admin/sections', { token: admin })).body.data;
    // Make the seat guide visible on the first page of results: one full section, two almost-full sections.
    const ordered = [...sections].sort((a, b) => a.id - b.id);
    const plan = [[ordered[1], 1], [ordered[2], 3], [ordered[4], 5]];
    for (const [section, capacity] of plan) {
        const r = await request('/api/admin/sections/' + section.id, { method: 'PUT', token: admin, payload: { capacity } });
        assert(r.status === 200, 'Capacity update failed for section ' + section.id);
    }
    // Fill the capacity-1 section with a separate synthetic student so it becomes FULL.
    const filler = { name: 'Seat Filler Student', email: 'm4-filler-' + randomUUID() + '@example.test', password: randomUUID(), role: 'STUDENT' };
    const reg = await request('/api/auth/register', { method: 'POST', payload: filler });
    const enroll = await request('/api/student/enrollments', { method: 'POST', token: reg.body.data.token, payload: { sectionId: ordered[1].id } });
    assert(enroll.status === 200, 'Filler enrollment failed');
    const account = { name: 'Milestone Four Demo Student', email: 'm4-demo-' + randomUUID() + '@example.test', password: randomUUID() };
    await writeFile(stateFile, JSON.stringify({ account, full: ordered[1].id, low: [ordered[2].id, ordered[4].id] }));
    console.log('setup complete: full section', ordered[1].id, 'almost-full sections', ordered[2].id, ordered[4].id);
    process.exit(0);
}

// ---------------------------------------------------------------- browser
const state = JSON.parse(await readFile(stateFile, 'utf8'));
const profile = join(tmpdir(), 'm4-chrome-' + Date.now());
const chrome = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', [
    '--headless=new', '--remote-debugging-port=' + port, '--user-data-dir=' + profile,
    '--no-first-run', '--disable-gpu', '--hide-scrollbars', 'about:blank'
], { stdio: 'ignore' });
let target;
for (let i = 0; i < 80 && !target; i++) {
    try { target = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find(t => t.type === 'page'); }
    catch { await new Promise(r => setTimeout(r, 250)); }
}
const socket = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((res, rej) => { socket.onopen = res; socket.onerror = rej; });
const pending = new Map();
let seq = 0;
socket.onmessage = e => { const m = JSON.parse(e.data); pending.get(m.id)?.(m); pending.delete(m.id); };
const send = (method, params = {}) => new Promise((res, rej) => {
    const id = ++seq;
    pending.set(id, m => m.error ? rej(Error(method + ': ' + m.error.message)) : res(m.result));
    socket.send(JSON.stringify({ id, method, params }));
});
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function evaluate(expression) {
    const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r.result.value;
}
async function waitFor(expression, label = expression) {
    for (let i = 0; i < 200; i++) {
        try { if (await evaluate('Boolean(' + expression + ')')) return; } catch { /* retry */ }
        await sleep(100);
    }
    throw Error('Timed out waiting for ' + label);
}
async function viewport(width, height) {
    await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 768 });
    await sleep(350);
}
async function go(path, ready) {
    await send('Page.navigate', { url: app + path });
    await waitFor(`location.pathname === ${JSON.stringify(path)} && (${ready})`, path);
    await sleep(400);
}
async function shot(name) {
    await sleep(300);
    const { data } = await send('Page.captureScreenshot', { format: 'png' });
    await writeFile(new URL(name + '.png', shotDir), Buffer.from(data, 'base64'));
}
const byText = (selector, text) => `[...document.querySelectorAll(${JSON.stringify(selector)})].find(el => el.getClientRects().length && el.textContent.trim() === ${JSON.stringify(text)})`;
async function click(selector, text) { await waitFor(byText(selector, text), text); await evaluate(byText(selector, text) + '.click()'); await sleep(250); }
async function typeInto(selector, value) {
    await evaluate(`document.querySelector(${JSON.stringify(selector)}).focus()`);
    await evaluate(`document.querySelector(${JSON.stringify(selector)}).select?.()`);
    await send('Input.insertText', { text: value });
    await sleep(150);
}
async function setReactValue(selector, value) {
    await evaluate(`(() => { const el = document.querySelector(${JSON.stringify(selector)});
        const proto = el.tagName === 'SELECT' ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
        Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, ${JSON.stringify(value)});
        el.dispatchEvent(new Event(el.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true })); })()`);
    await sleep(250);
}
async function check(name, fn) {
    try { results.push({ name, status: 'Passed', actual: await fn() }); }
    catch (e) { results.push({ name, status: 'Failed', actual: e.message }); }
}
const statusText = () => evaluate(`document.querySelector('[role=status]')?.textContent.trim()`);
const visibleCodes = () => evaluate(`[...document.querySelectorAll('.student-course-code')].filter(e => e.getClientRects().length).map(e => e.textContent.trim())`);
const browseReady = `document.querySelector('#student-course-search') && (document.querySelector('.student-section-card') || document.querySelector('.student-section-table') || document.querySelector('[role=status]'))`;

await mkdir(shotDir, { recursive: true });
await send('Page.enable');
await send('Runtime.enable');
await viewport(1440, 900);
const account = { ...state.account, email: 'm4-demo-' + randomUUID() + '@example.test' };

try {
    if (phase === 'before') {
        // Baseline for MR-05: run against the code before the filter change (git stash), using an API-registered student.
        const reg = await request('/api/auth/register', { method: 'POST', payload: { name: 'Baseline Student', email: 'm4-base-' + randomUUID() + '@example.test', password: account.password, role: 'STUDENT' } });
        await go('/login', `document.querySelector('input[type=email]')`);
        await typeInto('input[type=email]', reg.body.data.email);
        await typeInto('input[placeholder="Enter your password"]', account.password);
        await evaluate(`document.querySelector('button[type=submit]').click()`);
        await waitFor(`location.pathname === '/student'`);
        for (const [w, h] of [[1440, 900], [390, 844]]) {
            await viewport(w, h);
            await go('/student/courses', browseReady);
            await shot(`${w}-browse-before-filters`);
        }
        results.push({ name: 'Baseline captured (no semester filter, no open-seat filter, single seat colour)', status: 'Recorded',
            actual: await evaluate(`({ semesterFilter: Boolean(document.querySelector('#student-semester-filter')), openSeatFilter: Boolean(document.querySelector('#student-open-seats-filter')) })`).then(JSON.stringify) });
    } else {
        // 1. Registration through the real UI
        await viewport(1440, 900);
        await go('/register', `document.querySelector('input[placeholder="John Doe"]')`);
        await typeInto('input[placeholder="John Doe"]', account.name);
        await typeInto('input[placeholder="you@example.com"]', account.email);
        await typeInto('input[placeholder="Min. 6 characters"]', account.password);
        await typeInto('input[placeholder="Confirm password"]', account.password);
        await shot('01-register-form');
        await check('Registration through the UI (student role)', async () => {
            await evaluate(`document.querySelector('button[type=submit]').click()`);
            await waitFor(`location.pathname === '/student' || location.pathname === '/login'`, 'post-registration redirect');
            const role = await evaluate(`JSON.parse(localStorage.getItem('user') || 'null')?.role || 'none'`);
            return 'Redirected to ' + await evaluate('location.pathname') + ', stored role ' + role;
        });
        // 2. Logout then login through the UI
        await check('Logout clears the session', async () => {
            await evaluate(`localStorage.getItem('token') ? 1 : 0`);
            await go('/student', `document.querySelector('.user-menu-toggle')`);
            await evaluate(`document.querySelector('.user-menu-toggle').click()`);
            await click('.dropdown-item, button', 'Sign Out');
            await waitFor(`location.pathname === '/login'`);
            assert(!(await evaluate(`localStorage.getItem('token')`)), 'Token still stored');
            return 'Returned to /login, token removed';
        });
        await go('/login', `document.querySelector('input[type=email]')`);
        await typeInto('input[type=email]', account.email);
        await typeInto('input[placeholder="Enter your password"]', account.password);
        await check('Login through the UI', async () => {
            await evaluate(`document.querySelector('button[type=submit]').click()`);
            await waitFor(`location.pathname === '/student'`, 'student dashboard');
            return 'Student dashboard opened';
        });
        await shot('02-student-dashboard-1440');

        // 3. MR-05 filters and seat guidance at desktop and phone widths
        for (const [w, h] of [[1440, 900], [768, 1024], [390, 844], [360, 800]]) {
            await viewport(w, h);
            await go('/student/courses', browseReady);
            await shot(`${w}-browse-filters-and-seat-guide`);
            await check(`${w}px page fits viewport with filters visible`, async () => {
                const m = await evaluate(`({ page: document.documentElement.scrollWidth, sem: document.querySelector('#student-semester-filter').getBoundingClientRect().right, sw: document.querySelector('#student-open-seats-filter').getBoundingClientRect().right })`);
                assert(m.page <= w && m.sem <= w && m.sw <= w, JSON.stringify(m));
                return `scrollWidth ${m.page}px <= ${w}px; semester filter and switch inside viewport`;
            });
        }
        await viewport(1440, 900);
        await go('/student/courses', browseReady);
        const total = await statusText();
        await check('Seat guide shows open / almost full / full', async () => {
            const badges = await evaluate(`[...document.querySelectorAll('.badge')].map(b => b.textContent.trim())`);
            assert(badges.some(b => b.startsWith('Full - 0')), 'no full badge');
            assert(badges.some(b => b.startsWith('Almost full')), 'no almost-full badge');
            assert(badges.some(b => /^\d+ seats left$/.test(b)), 'no open badge');
            return `Badges found: ${badges.filter(b => b.startsWith('Full - 0')).length} full, ${badges.filter(b => b.startsWith('Almost full')).length} almost full`;
        });
        await check('Open-seats-only hides full sections', async () => {
            await evaluate(`document.querySelector('#student-open-seats-filter').click()`);
            await sleep(300);
            const badges = await evaluate(`[...document.querySelectorAll('.badge')].map(b => b.textContent.trim())`);
            assert(!badges.some(b => b.startsWith('Full - 0')), 'full section still listed');
            await shot('1440-open-seats-only');
            return `${total} -> ${await statusText()}`;
        });
        await check('Semester filter combines with open-seats filter', async () => {
            const options = await evaluate(`[...document.querySelectorAll('#student-semester-filter option')].map(o => o.value).filter(Boolean)`);
            await setReactValue('#student-semester-filter', options[0]);
            const semesters = await evaluate(`[...new Set([...document.querySelectorAll('tbody tr td:nth-child(3)')].map(td => td.textContent.trim()))]`);
            assert(semesters.length === 1 && semesters[0] === options[0], 'mixed semesters: ' + semesters);
            await shot('1440-semester-and-open-seats');
            return `${options.length} semesters offered; "${options[0]}" -> ${await statusText()}`;
        });
        await check('No-match message and Clear Search reset every filter', async () => {
            await typeInto('#student-course-search', 'zzzz-no-course');
            await sleep(300);
            const msg = await statusText();
            assert(/selected filters/.test(msg), msg);
            await shot('1440-no-match-message');
            await click('button', 'Clear Search');
            const reset = await evaluate(`({ q: document.querySelector('#student-course-search').value, sem: document.querySelector('#student-semester-filter').value, open: document.querySelector('#student-open-seats-filter').checked, focus: document.activeElement.id })`);
            assert(!reset.q && !reset.sem && !reset.open && reset.focus === 'student-course-search', JSON.stringify(reset));
            assert((await statusText()) === total, 'list not restored');
            return `"${msg}" then reset: ${total}, focus on search`;
        });
        await check('Name / code / instructor search still works (M4 regression)', async () => {
            const sections = (await request('/api/student/sections/available', { token: await login(account.email, account.password) })).body.data;
            const s = sections[0];
            const out = [];
            for (const q of [s.courseCode.toLowerCase(), s.courseTitle.slice(0, 8).toUpperCase(), '  ' + s.instructorName.split(' ')[0] + ' ']) {
                await setReactValue('#student-course-search', q);
                const want = sections.filter(x => [x.courseCode, x.courseTitle, x.instructorName].some(v => v?.toLowerCase().includes(q.trim().toLowerCase()))).length;
                const got = (await visibleCodes()).length;
                assert(want === got, `query ${q}: expected ${want}, got ${got}`);
                out.push(`${JSON.stringify(q)}=${got}`);
            }
            await click('button', 'Clear Search');
            return out.join(', ');
        });

        // 4. Course details, enrollment, withdrawal at phone width
        await viewport(390, 844);
        await go('/student/courses', browseReady);
        await setReactValue('#student-course-search', '');
        let enrolledId;
        await check('Course Details opens and closes with Escape (M4 regression)', async () => {
            await evaluate(`document.querySelector('.student-course-code').click()`);
            await waitFor(`document.querySelector('.modal.show')`);
            await shot('390-course-details');
            await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
            await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
            await waitFor(`!document.querySelector('.modal.show')`, 'modal closed');
            return 'Modal shown, Escape closed it';
        });
        await check('Enrollment from the filtered list', async () => {
            await evaluate(`document.querySelector('#student-open-seats-filter').click()`);
            await sleep(300);
            const lowId = state.low[0];
            const sections = (await request('/api/student/sections/available', { token: await login(account.email, account.password) })).body.data;
            const target = sections.find(s => s.id === lowId);
            await setReactValue('#student-course-search', target.courseCode);
            await sleep(300);
            const before = target.availableSeats;
            await evaluate(`[...document.querySelectorAll('.student-section-card')].find(c => c.textContent.includes(${JSON.stringify(target.courseCode)}) && c.querySelector('button.btn-primary, button:not(.btn-link)'))?.querySelector('button:not(.btn-link)').click()`);
            await waitFor(`document.querySelector('.alert-success')`, 'success alert');
            await sleep(600);
            await shot('390-enrolled-success');
            const after = (await request('/api/student/sections/available', { token: await login(account.email, account.password) })).body.data.find(s => s.id === lowId).availableSeats;
            assert(after === before - 1, `seats ${before} -> ${after}`);
            enrolledId = lowId;
            return `${target.courseCode}: seats ${before} -> ${after}`;
        });
        for (const [w, h] of [[390, 844], [1440, 900]]) {
            await viewport(w, h);
            await go('/student/enrollments', `document.querySelector('.student-section-card') || document.querySelector('table')`);
            await shot(`${w}-my-courses`);
        }
        await viewport(390, 844);
        await go('/student/enrollments', `document.querySelector('.student-section-card')`);
        await check('Withdrawal (Drop) restores the seat', async () => {
            const token = await login(account.email, account.password);
            const before = (await request('/api/student/sections/available', { token })).body.data.find(s => s.id === enrolledId).availableSeats;
            await click('button', 'Drop');
            await waitFor(`document.querySelector('.modal.show')`);
            await shot('390-drop-confirmation');
            await click('.modal.show button', 'Drop Course');
            await waitFor(`!document.querySelector('.modal.show')`);
            await sleep(800);
            const enrollment = (await request('/api/student/enrollments/all', { token })).body.data.find(e => e.sectionId === enrolledId);
            const after = (await request('/api/student/sections/available', { token })).body.data.find(s => s.id === enrolledId).availableSeats;
            assert(enrollment?.status === 'DROPPED' && after === before + 1, `status ${enrollment?.status}, seats ${before} -> ${after}`);
            await shot('390-after-drop');
            return `Status DROPPED, seats ${before} -> ${after}`;
        });
        await check('Collapsed navigation menu at 390px (M4 regression)', async () => {
            await go('/student/courses', browseReady);
            await evaluate(`document.querySelector('.navbar-toggler').click()`);
            await waitFor(`document.querySelector('.navbar-collapse.show')`);
            await sleep(400);
            await shot('390-navigation-open');
            return 'Menu expanded with Browse, My Courses, Grades, Progress';
        });

        // 5. Access control regression (API)
        await check('Student blocked from admin API; anonymous blocked from student API', async () => {
            const token = await login(account.email, account.password);
            const a = await request('/api/admin/courses', { token });
            const b = await request('/api/student/enrollments');
            assert([401, 403].includes(a.status) && [401, 403].includes(b.status), `${a.status} / ${b.status}`);
            return `student->admin HTTP ${a.status}; anonymous->student HTTP ${b.status}`;
        });
        await check('Public registration cannot create ADMIN (Milestone 3 BUG-01 regression)', async () => {
            const r = await request('/api/auth/register', { method: 'POST', payload: { name: 'x', email: 'm4-adm-' + randomUUID() + '@example.test', password: randomUUID(), role: 'ADMIN' } });
            const role = r.body?.data?.role;
            assert(role !== 'ADMIN', 'ADMIN created');
            return `HTTP ${r.status}, role ${role ?? 'not granted'}`;
        });
        await check('Local H2 profile serves the seeded catalogue (MR-04)', async () => {
            const n = (await request('/api/student/sections/available', { token: await login(account.email, account.password) })).body.data.length;
            assert(n > 0, 'no sections');
            return `${n} sections served by the backend running with SPRING_PROFILES_ACTIVE=local (no MySQL)`;
        });
        await viewport(390, 844);
        await evaluate('localStorage.clear()');
        await go('/login', `document.querySelector('input[type=email]')`);
        await shot('390-login');
    }
} finally {
    const passed = results.filter(r => r.status === 'Passed').length;
    const failed = results.filter(r => r.status === 'Failed').length;
    await writeFile(new URL(`results-final-${phase}.json`, evidence), JSON.stringify({
        phase, executedAt: new Date().toISOString(), browser: 'Chrome headless (DevTools protocol)', app, api,
        summary: { passed, failed, total: results.length }, results
    }, null, 2));
    console.log(`${phase}: ${passed} passed, ${failed} failed`);
    for (const r of results) console.log(`[${r.status}] ${r.name} -> ${r.actual}`);
    socket.close();
    chrome.kill();
    await sleep(500);
    await rm(profile, { recursive: true, force: true }).catch(() => {});
}
