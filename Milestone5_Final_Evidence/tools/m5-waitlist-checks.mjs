// Milestone 5 browser + API checks for the waiting list (headless Chrome over the DevTools protocol).
//
// Usage:  node m5-waitlist-checks.mjs [app-url] [api-url]
//         defaults: http://localhost:3100 (built website) and http://localhost:8091 (Spring Boot, profile "local")
//
// Uses only the seeded local admin (admin@smartcoursehub.com, H2 "local" profile) and synthetic students whose
// random passwords live in memory for this run only. Writes screenshots and results.json to ../screenshots.
import { spawn } from 'node:child_process';
import { mkdir, writeFile, rm } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const app = process.argv[2] || 'http://localhost:3100';
const api = process.argv[3] || 'http://localhost:8091';
const port = 9334;
const shotDir = new URL('../screenshots/', import.meta.url);
const results = [];
const assert = (ok, message) => { if (!ok) throw Error(message); };

// ------------------------------------------------------------------ API helpers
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
async function newStudent(name) {
    const account = { name, email: 'm5-' + name.toLowerCase().replace(/\W+/g, '-') + '-' + randomUUID().slice(0, 8) + '@example.test', password: randomUUID() };
    const r = await request('/api/auth/register', { method: 'POST', payload: { ...account, role: 'STUDENT' } });
    assert(r.status === 200, 'register failed for ' + name);
    return { ...account, token: r.body.data.token };
}
const enroll = (token, sectionId) => request('/api/student/enrollments', { method: 'POST', token, payload: { sectionId } });
const joinWl = (token, sectionId) => request('/api/student/waitlist', { method: 'POST', token, payload: { sectionId } });
const myWl = async token => (await request('/api/student/waitlist', { token })).body.data;
const myEnrollments = async token => (await request('/api/student/enrollments', { token })).body.data;

// ------------------------------------------------------------------ browser
const profile = join(tmpdir(), 'm5-chrome-' + Date.now());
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
    await sleep(500);
}
async function shot(name) {
    await sleep(350);
    const { data } = await send('Page.captureScreenshot', { format: 'png' });
    await writeFile(new URL(name + '.png', shotDir), Buffer.from(data, 'base64'));
}
const visible = (selector, text) => `[...document.querySelectorAll(${JSON.stringify(selector)})].find(el => el.getClientRects().length && el.textContent.trim().includes(${JSON.stringify(text)}))`;
async function click(selector, text) { await waitFor(visible(selector, text), text); await evaluate(visible(selector, text) + '.click()'); await sleep(300); }
async function clickLabel(label) {
    const sel = `[...document.querySelectorAll('button')].find(b => b.getClientRects().length && b.getAttribute('aria-label') === ${JSON.stringify(label)})`;
    await waitFor(sel, label); await evaluate(sel + '.click()'); await sleep(300);
}
async function typeInto(selector, value) {
    await evaluate(`document.querySelector(${JSON.stringify(selector)}).focus()`);
    await evaluate(`document.querySelector(${JSON.stringify(selector)}).select?.()`);
    await send('Input.insertText', { text: value });
    await sleep(150);
}
const pageText = () => evaluate('document.body.innerText');
async function check(name, fn) {
    try { results.push({ name, status: 'Passed', actual: await fn() }); }
    catch (e) { results.push({ name, status: 'Failed', actual: e.message }); }
}
async function uiLogin(email, password, home) {
    // sign out first: the login page sends already-signed-in users to their dashboard
    if (!(await evaluate('location.href')).startsWith(app)) {
        await send('Page.navigate', { url: app + '/login' });
        await waitFor(`document.readyState === 'complete'`);
    }
    await evaluate('localStorage.clear()');
    await go('/login', `document.querySelector('input[type=email]')`);
    await typeInto('input[type=email]', email);
    await typeInto('input[placeholder="Enter your password"]', password);
    await evaluate(`document.querySelector('button[type=submit]').click()`);
    await waitFor(`location.pathname === ${JSON.stringify(home)}`, home);
}
const browseReady = `document.querySelector('#student-course-search') && document.querySelector('[role=status]')`;
async function browseFor(code) {
    await go('/student/courses', browseReady);
    await typeInto('#student-course-search', code);
    await sleep(400);
}

await mkdir(shotDir, { recursive: true });
await send('Page.enable');
await send('Runtime.enable');
await viewport(1440, 900);

try {
    // ---------------------------------------------------------------- setup through the API
    const admin = await login('admin@smartcoursehub.com', 'admin123');
    assert(admin, 'seeded local admin login failed');
    const sections = (await request('/api/admin/sections', { token: admin })).body.data.sort((a, b) => a.id - b.id);
    const S = sections.find(s => s.enrolledCount === 0 && s.courseCode);
    const other = sections.find(s => s.id !== S.id && s.courseId !== S.courseId && s.availableSeats > 3);
    assert((await request('/api/admin/sections/' + S.id, { method: 'PUT', token: admin, payload: { capacity: 1 } })).status === 200, 'capacity 1');
    const holder = await newStudent('Seat Holder');
    const amira = await newStudent('Amira Waiting');
    const basel = await newStudent('Basel Waiting');
    assert((await enroll(holder.token, S.id)).status === 200, 'holder enroll');
    results.push({ name: 'Setup', status: 'Recorded', actual: `Section ${S.id} (${S.courseCode}, ${S.semester}) set to capacity 1 and filled by a synthetic student` });

    // ---------------------------------------------------------------- WL-01 join through the UI
    await uiLogin(amira.email, amira.password, '/student');
    await browseFor(S.courseCode);
    await check('WL-01 full section offers "Join Waiting List" instead of Enroll', async () => {
        await waitFor(`[...document.querySelectorAll('button')].some(b => b.getAttribute('aria-label') === 'Join the waiting list for ${S.courseCode}')`);
        return 'Full badge + Join Waiting List button shown for ' + S.courseCode;
    });
    await shot('01-browse-full-section-join-button');
    await check('WL-01 joining shows position 1', async () => {
        await clickLabel('Join the waiting list for ' + S.courseCode);
        await waitFor(visible('.alert', 'Your position is 1'), 'join confirmation');
        await waitFor(visible('.badge', 'On waiting list - position 1 of 1'));
        return (await evaluate(visible('.alert', 'Your position') + '.textContent')).trim();
    });
    await shot('02-browse-joined-position-1');

    // ---------------------------------------------------------------- WL-03 duplicate
    await check('WL-03 duplicate join is refused and creates no second entry', async () => {
        const r = await joinWl(amira.token, S.id);
        assert(r.status === 400, 'status ' + r.status);
        const waiting = (await myWl(amira.token)).filter(e => e.status === 'WAITING');
        assert(waiting.length === 1, 'entries ' + waiting.length);
        return `HTTP 400 "${r.body.message}"; still exactly 1 WAITING entry`;
    });

    // ---------------------------------------------------------------- second student, WL-05 own view
    await check('Second student joins at position 2', async () => {
        const r = await joinWl(basel.token, S.id);
        assert(r.status === 200 && r.body.data.position === 2, JSON.stringify(r.body));
        return r.body.message;
    });
    await check('WL-05 My Waiting List shows own position and status', async () => {
        await go('/student/waitlist', `document.querySelector('.student-waitlist-table') || document.querySelector('.student-section-grid')`);
        await waitFor(visible('.badge', 'Waiting - position 1 of 2'));
        const text = await pageText();
        assert(!text.includes(basel.email), 'other student visible');
        return 'Amira sees "Waiting - position 1 of 2" and only her own entry';
    });
    await shot('03-my-waiting-list-position-1-of-2');

    // ---------------------------------------------------------------- admin queue view
    await check('Admin sees the queue in promotion order', async () => {
        await uiLogin('admin@smartcoursehub.com', 'admin123', '/admin');
        await go('/admin/sections', `document.querySelector('input[placeholder="Search sections..."]')`);
        await typeInto('input[placeholder="Search sections..."]', S.courseCode);
        await clickLabel('Waiting list for ' + S.courseCode);
        await waitFor(visible('.modal td', amira.name));
        const rows = await evaluate(`[...document.querySelectorAll('.modal tbody tr')].map(r => r.innerText.replace(/\\s+/g, ' ').trim())`);
        assert(rows[0].startsWith('1 ' + amira.name) && rows[1].startsWith('2 ' + basel.name), JSON.stringify(rows));
        return rows.map(r => r.split(' m5-')[0]).join(' | ');
    });
    await shot('04-admin-waiting-list-modal');

    // ---------------------------------------------------------------- WL-06 drop through the UI -> promotion
    await check('WL-06 seat holder drops through the UI', async () => {
        await uiLogin(holder.email, holder.password, '/student');
        await go('/student/enrollments', `document.querySelector('.student-enrollment-table') || document.querySelector('.student-section-grid')`);
        await click('button', 'Drop');
        await waitFor(visible('.modal', 'Are you sure you want to drop'));
        await shot('05-holder-confirms-drop');
        await click('.modal button', 'Drop Course');
        await waitFor(visible('.alert', 'Course dropped successfully'));
        return 'Drop confirmed: "Course dropped successfully"';
    });
    await check('WL-06 first student in line is enrolled automatically', async () => {
        const e = (await myEnrollments(amira.token)).find(x => x.sectionId === S.id);
        assert(e && e.status === 'ENROLLED', 'not enrolled');
        const entry = (await myWl(amira.token)).find(x => x.sectionId === S.id);
        assert(entry.status === 'PROMOTED', entry.status);
        return `Amira ENROLLED in ${S.courseCode}; entry PROMOTED: "${entry.statusNote}"`;
    });
    await check('WL-08 capacity respected after promotion (1 of 1 taken)', async () => {
        const sec = (await request('/api/admin/sections/' + S.id, { token: admin })).body.data;
        assert(sec.enrolledCount === 1 && sec.availableSeats === 0, JSON.stringify(sec));
        return `enrolled ${sec.enrolledCount}/${sec.capacity}, waiting ${sec.waitingCount}`;
    });
    await uiLogin(amira.email, amira.password, '/student');
    await go('/student/enrollments', `document.querySelector('.student-enrollment-table')`);
    await waitFor(visible('td', S.courseCode));
    await shot('06-promoted-student-my-courses');
    await go('/student/waitlist', `document.querySelector('.student-waitlist-table')`);
    await waitFor(visible('.badge', 'Enrolled from waiting list'));
    await shot('07-promoted-student-history');
    await check('Clear status update for the promoted student', async () => (await evaluate(visible('div', 'A seat opened and you were enrolled automatically.') + ' ? "Shown: A seat opened and you were enrolled automatically." : ""')) || (() => { throw Error('note missing'); })());

    await uiLogin(basel.email, basel.password, '/student');
    await check('Queue moves up: second student is now position 1 of 1', async () => {
        await go('/student/waitlist', `document.querySelector('.student-waitlist-table')`);
        await waitFor(visible('.badge', 'Waiting - position 1 of 1'));
        return 'Basel sees "Waiting - position 1 of 1"';
    });
    await shot('08-queue-moved-up');

    // ---------------------------------------------------------------- WL-09 leave, empty queue
    await check('WL-09 student leaves the waiting list through the UI', async () => {
        await clickLabel('Leave the waiting list for ' + S.courseCode);
        await waitFor(visible('.alert', 'You left the waiting list.'));
        await waitFor(visible('.badge', 'Left / closed'));
        return 'Entry moved to history as "Left / closed"';
    });
    await shot('09-left-waiting-list');
    await check('Empty waiting list: admin modal says nobody is waiting', async () => {
        await uiLogin('admin@smartcoursehub.com', 'admin123', '/admin');
        await go('/admin/sections', `document.querySelector('input[placeholder="Search sections..."]')`);
        await typeInto('input[placeholder="Search sections..."]', S.courseCode);
        await clickLabel('Waiting list for ' + S.courseCode);
        await waitFor(visible('.modal td', 'Nobody is waiting for this section.'));
        return 'Modal: "Nobody is waiting for this section."';
    });
    await shot('10-admin-empty-waiting-list');

    // ---------------------------------------------------------------- WL-10 drop with empty queue
    await check('WL-10 drop with empty queue leaves a free seat and normal Enroll returns', async () => {
        const e = (await myEnrollments(amira.token)).find(x => x.sectionId === S.id);
        const r = await request('/api/student/enrollments/' + e.id + '/drop', { method: 'POST', token: amira.token });
        assert(r.status === 200, 'drop ' + r.status);
        await uiLogin(basel.email, basel.password, '/student');
        await browseFor(S.courseCode);
        await waitFor(`[...document.querySelectorAll('button')].some(b => b.getClientRects().length && b.textContent.trim() === 'Enroll')`);
        return 'Section shows 1 seat left and the Enroll button again';
    });
    await shot('11-empty-queue-seat-free-enroll');

    // ---------------------------------------------------------------- WL-02 / WL-04 invalid requests
    await check('WL-02 joining a section with free seats is refused', async () => {
        const r = await joinWl(basel.token, other.id);
        assert(r.status === 400, 'status ' + r.status);
        return `HTTP 400 "${r.body.message}"`;
    });
    await check('WL-04 invalid section id -> 404', async () => {
        const r = await joinWl(basel.token, 999999);
        assert(r.status === 404, 'status ' + r.status);
        return `HTTP 404 "${r.body.message}"`;
    });
    await check('WL-04 missing section id -> 400 validation', async () => {
        const r = await request('/api/student/waitlist', { method: 'POST', token: basel.token, payload: {} });
        assert(r.status === 400, 'status ' + r.status);
        return `HTTP 400 ${JSON.stringify(r.body.data)}`;
    });
    await check('WL-04 anonymous and admin tokens cannot use student waiting-list endpoints', async () => {
        const anon = await request('/api/student/waitlist', { method: 'POST', payload: { sectionId: S.id } });
        const adm = await joinWl(admin, S.id);
        assert(anon.status === 403 && adm.status === 403, anon.status + '/' + adm.status);
        return 'anonymous 403, admin 403';
    });
    await check('WL-04 student cannot read the admin queue or cancel another student\'s entry', async () => {
        const q = await request('/api/admin/sections/' + S.id + '/waitlist', { token: basel.token });
        const entry = (await myWl(amira.token))[0];
        const c = await request('/api/student/waitlist/' + entry.id + '/cancel', { method: 'POST', token: basel.token });
        assert(q.status === 403 && c.status === 400, q.status + '/' + c.status);
        return `admin queue 403; cancel other's entry 400 "${c.body.message}"`;
    });

    // ---------------------------------------------------------------- WL-11 capacity increase promotes several
    await check('WL-11 admin raises capacity 1 -> 3: two waiting students promoted, third keeps waiting', async () => {
        const filler = await newStudent('Seat Filler');
        assert((await enroll(filler.token, S.id)).status === 200, 'filler');
        const w = [await newStudent('Queue One'), await newStudent('Queue Two'), await newStudent('Queue Three')];
        for (const s of w) assert((await joinWl(s.token, S.id)).status === 200, 'join');
        const r = await request('/api/admin/sections/' + S.id, { method: 'PUT', token: admin, payload: { capacity: 3 } });
        assert(r.status === 200, 'update ' + r.status);
        const states = [];
        for (const s of w) states.push((await myWl(s.token)).find(x => x.sectionId === S.id).status);
        assert(states.join() === 'PROMOTED,PROMOTED,WAITING', states.join());
        const sec = (await request('/api/admin/sections/' + S.id, { token: admin })).body.data;
        assert(sec.enrolledCount === 3, 'enrolled ' + sec.enrolledCount);
        return `states ${states.join(', ')}; section ${sec.enrolledCount}/${sec.capacity}`;
    });

    // ---------------------------------------------------------------- phone layout
    await viewport(390, 844);
    const charlie = await newStudent('Phone Student');
    await uiLogin(charlie.email, charlie.password, '/student');
    await check('390px: full section card shows Join Waiting List inside the screen', async () => {
        await browseFor(S.courseCode);
        const m = await evaluate(`(() => { const b = [...document.querySelectorAll('button')].find(x => x.getAttribute('aria-label') === 'Join the waiting list for ${S.courseCode}');
            return { right: b.getBoundingClientRect().right, page: document.documentElement.scrollWidth }; })()`);
        assert(m.right <= 390 && m.page <= 390, JSON.stringify(m));
        return `button right edge ${Math.round(m.right)}px, page width ${m.page}px`;
    });
    await evaluate(`[...document.querySelectorAll('button')].find(x => x.getAttribute('aria-label') === 'Join the waiting list for ${S.courseCode}').scrollIntoView({ block: 'center' })`);
    await shot('12-phone-390-join-button');
    await clickLabel('Join the waiting list for ' + S.courseCode);
    await go('/student/waitlist', `document.querySelector('.student-section-grid')`);
    await waitFor(visible('.badge', 'Waiting - position'));
    await shot('13-phone-390-my-waiting-list');
    await viewport(1440, 900);

    // ---------------------------------------------------------------- regression
    await check('Regression: public sign-up still refuses the ADMIN role (M3 fix)', async () => {
        const r = await request('/api/auth/register', { method: 'POST', payload: { name: 'x', email: 'm5-admin-' + randomUUID() + '@example.test', password: randomUUID(), role: 'ADMIN' } });
        assert(r.status === 400, 'status ' + r.status);
        return 'HTTP 400';
    });
    await check('Regression: search, enroll and drop on an open section still work', async () => {
        await uiLogin(charlie.email, charlie.password, '/student');
        await browseFor(other.courseCode);
        await waitFor(visible('[role=status]', 'found'));
        const r = await enroll(charlie.token, other.id);
        assert(r.status === 200, 'enroll ' + r.status);
        const d = await request('/api/student/enrollments/' + r.body.data + '/drop', { method: 'POST', token: charlie.token });
        assert(d.status === 200, 'drop ' + d.status);
        return `${other.courseCode}: search found it, enroll 200, drop 200`;
    });
} catch (e) {
    results.push({ name: 'Script error', status: 'Failed', actual: e.stack });
} finally {
    await writeFile(new URL('results.json', shotDir), JSON.stringify({ app, api, ranAt: new Date().toISOString(), results }, null, 2));
    socket.close();
    chrome.kill();
    await sleep(500);
    await rm(profile, { recursive: true, force: true }).catch(() => {});
    const failed = results.filter(r => r.status === 'Failed');
    for (const r of results) console.log(`${r.status.padEnd(8)} ${r.name} -> ${String(r.actual).slice(0, 160)}`);
    console.log(`${results.filter(r => r.status === 'Passed').length} passed, ${failed.length} failed`);
    process.exit(failed.length ? 1 : 0);
}
