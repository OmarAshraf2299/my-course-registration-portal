// Milestone 6 documented regression suite (headless Chrome over the DevTools protocol + API calls).
//
// Covers login, registration, search, enrollment/withdrawal, waiting list, administrator workflows and the
// security fixes from earlier milestones. Every case records ID, area, expected result, actual result and status.
//
// Usage:  node m6-regression-suite.mjs [app-url] [api-url]
//         defaults: http://localhost:3100 (built website) and http://localhost:8091 (Spring Boot, profile "local")
//
// Uses the seeded local accounts of the H2 "local" profile (admin@smartcoursehub.com / admin123 and the seeded
// instructors' password123, both from DataInitializer) and synthetic students whose random passwords live in
// memory for this run only. Never point it at a real (MySQL) database: it changes capacities and adds users.
// Writes screenshots to ../screenshots and results to ../test-results (JSON + Markdown).
import { spawn } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const app = process.argv[2] || 'http://localhost:3100';
const api = process.argv[3] || 'http://localhost:8091';
const port = 9335;
const shotDir = new URL('../screenshots/', import.meta.url);
const resultDir = new URL('../test-results/', import.meta.url);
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
const newAccount = name => ({ name, email: 'm6-' + name.toLowerCase().replace(/\W+/g, '-') + '-' + randomUUID().slice(0, 8) + '@example.test', password: randomUUID() });
async function newStudent(name) {
    const account = newAccount(name);
    const r = await request('/api/auth/register', { method: 'POST', payload: { ...account, role: 'STUDENT' } });
    assert(r.status === 200, 'register failed for ' + name);
    return { ...account, id: r.body.data.userId ?? r.body.data.id, token: r.body.data.token };
}
const enroll = (token, sectionId) => request('/api/student/enrollments', { method: 'POST', token, payload: { sectionId } });
const joinWl = (token, sectionId) => request('/api/student/waitlist', { method: 'POST', token, payload: { sectionId } });
const myEnrollments = async token => (await request('/api/student/enrollments', { token })).body.data;
let adminToken;
const section = async id => (await request('/api/admin/sections/' + id, { token: adminToken })).body.data;

// ------------------------------------------------------------------ browser
const profile = join(tmpdir(), 'm6-chrome-' + Date.now());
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
async function open(path) {
    await send('Page.navigate', { url: app + path });
    await waitFor(`document.readyState === 'complete'`);
}
async function go(path, ready) {
    await open(path);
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
// clicks the button with `buttonText` inside the visible table row that contains every string in `rowText`
async function clickInRow(rowText, buttonText) {
    const sel = `[...document.querySelectorAll('tr')].filter(tr => tr.getClientRects().length && ${JSON.stringify(rowText)}.every(t => tr.textContent.includes(t)))
        .map(tr => [...tr.querySelectorAll('button')].find(b => b.textContent.trim() === ${JSON.stringify(buttonText)})).find(Boolean)`;
    await waitFor(sel, buttonText + ' in row ' + rowText.join(' / ')); await evaluate(sel + '.click()'); await sleep(400);
}
async function typeInto(selector, value) {
    await evaluate(`document.querySelector(${JSON.stringify(selector)}).focus()`);
    await evaluate(`document.querySelector(${JSON.stringify(selector)}).select?.()`);
    await send('Input.insertText', { text: value });
    await sleep(150);
}
const pageText = () => evaluate('document.body.innerText');
const path = () => evaluate('location.pathname');

async function check(id, area, name, expected, fn) {
    try { results.push({ id, area, name, expected, status: 'Passed', actual: await fn() }); }
    catch (e) { results.push({ id, area, name, expected, status: 'Failed', actual: e.message.split('\n')[0] }); }
    const r = results.at(-1);
    console.log(`${r.status.padEnd(7)} ${id} ${name} -> ${r.actual}`);
}
async function signOutBrowser() {
    if (!(await evaluate('location.href')).startsWith(app)) await open('/login');
    await evaluate('localStorage.clear(); sessionStorage.clear()');
}
async function uiLogin(email, password, home) {
    await signOutBrowser();
    await go('/login', `document.querySelector('input[type=email]')`);
    await typeInto('input[type=email]', email);
    await typeInto('input[placeholder="Enter your password"]', password);
    await evaluate(`document.querySelector('button[type=submit]').click()`);
    if (home) await waitFor(`location.pathname === ${JSON.stringify(home)}`, home);
}
const browseReady = `document.querySelector('#student-course-search') && document.querySelector('[role=status]')`;
async function browseFor(text) {
    await go('/student/courses', browseReady);
    await typeInto('#student-course-search', text);
    await sleep(500);
}
const visibleRows = code => evaluate(`[...document.querySelectorAll('tbody tr')].filter(tr => tr.getClientRects().length && tr.textContent.includes(${JSON.stringify(code)})).length`);

await mkdir(shotDir, { recursive: true });
await mkdir(resultDir, { recursive: true });
await send('Page.enable');
await send('Runtime.enable');
await viewport(1440, 900);

try {
    // ---------------------------------------------------------------- setup through the API
    adminToken = await login('admin@smartcoursehub.com', 'admin123');
    assert(adminToken, 'seeded local admin login failed');
    const sections = (await request('/api/admin/sections', { token: adminToken })).body.data.sort((a, b) => a.id - b.id);
    const perCourse = sections.reduce((m, s) => m.set(s.courseId, (m.get(s.courseId) || 0) + 1), new Map());
    // sections are told apart by course code + section name ("Section A - TBD"), since every course has 2-4 sections
    const free = sections.filter(s => s.enrolledCount === 0 && s.instructorName && s.schedule);
    const O = free[0];                                                                   // open section: enroll / withdraw
    const F = free.find(s => s.courseId !== O.courseId && s.semester === O.semester);  // made full: waiting list
    const T = free.find(s => s.courseId !== O.courseId && s.courseId !== F.courseId);   // course with two sections
    const T2 = sections.find(s => s.courseId === T.courseId && s.id !== T.id);
    assert(O && F && T && T2, 'could not pick test sections');
    const instructor = (await request('/api/admin/users/instructors', { token: adminToken })).body.data[0];

    const filler = await newStudent('Filler');
    assert((await request('/api/admin/sections/' + F.id, { method: 'PUT', token: adminToken, payload: { capacity: 1 } })).status === 200, 'capacity 1');
    assert((await enroll(filler.token, F.id)).status === 200, 'filler enroll');
    results.push({ id: 'SETUP', area: 'Setup', name: 'Test data', expected: '-', status: 'Recorded',
        actual: `open section ${O.courseCode} ${O.schedule} (#${O.id}); full section ${F.courseCode} ${F.schedule} (#${F.id}, capacity 1, filled); course ${T.courseCode} sections #${T.id} and #${T2.id}` });

    // ================================================================ LOGIN
    const amira = await newStudent('Amira Student');
    await check('RT-01', 'Login', 'Student signs in with valid credentials', 'Student dashboard opens (/student)', async () => {
        await uiLogin(amira.email, amira.password, '/student');
        await waitFor(`document.querySelector('.welcome-name')`);
        await shot('RT-01-student-login-dashboard');
        return 'landed on /student, welcome shows "' + (await evaluate(`document.querySelector('.welcome-name').textContent`)) + '"';
    });
    await check('RT-02', 'Login', 'Wrong password is refused', 'Stays on /login with "Invalid email or password"', async () => {
        await uiLogin(amira.email, 'wrong-' + randomUUID().slice(0, 6));
        await waitFor(`document.querySelector('.alert-danger')`);
        const text = await evaluate(`document.querySelector('.alert-danger').textContent.trim()`);
        assert(text.includes('Invalid email or password') && (await path()) === '/login', text);
        await shot('RT-02-wrong-password');
        return 'still on /login, message "' + text + '"';
    });
    await check('RT-03', 'Login', 'Administrator signs in', 'Admin dashboard (/admin) with "Dashboard Overview"', async () => {
        await uiLogin('admin@smartcoursehub.com', 'admin123', '/admin');
        await waitFor(visible('h2', 'Dashboard Overview'));
        await shot('RT-03-admin-dashboard');
        return 'landed on /admin';
    });
    await check('RT-04', 'Login', 'Instructor signs in', 'Instructor dashboard (/instructor)', async () => {
        await uiLogin(instructor.email, 'password123', '/instructor');
        await waitFor(visible('h2', 'Instructor Dashboard'));
        await shot('RT-04-instructor-dashboard');
        return 'landed on /instructor as ' + instructor.name;
    });
    await check('RT-05', 'Login', 'Sign out, then open a protected page', 'Sent to /login', async () => {
        await uiLogin(amira.email, amira.password, '/student');
        await clickLabel('Account menu');
        await click('.dropdown-item, button, a', 'Sign Out');
        await waitFor(`location.pathname === '/login'`);
        await open('/student/courses');
        await waitFor(`location.pathname === '/login'`);
        return 'signed out; /student/courses redirected to /login';
    });
    await check('RT-06', 'Login', 'Student opens an admin page', 'Redirected to the student dashboard', async () => {
        await uiLogin(amira.email, amira.password, '/student');
        await open('/admin/users');
        await waitFor(`location.pathname === '/student'`);
        return '/admin/users -> /student';
    });

    // ================================================================ REGISTRATION
    const basel = newAccount('Basel Student');
    await check('RT-07', 'Registration', 'Register a new student through the form', 'Account created, student dashboard opens', async () => {
        await signOutBrowser();
        await go('/register', `document.querySelector('input[placeholder="John Doe"]')`);
        await typeInto('input[placeholder="John Doe"]', basel.name);
        await typeInto('input[placeholder="you@example.com"]', basel.email);
        await typeInto('input[placeholder="Min. 6 characters"]', basel.password);
        await typeInto('input[placeholder="Confirm password"]', basel.password);
        await shot('RT-07a-register-form');
        await evaluate(`document.querySelector('button[type=submit]').click()`);
        await waitFor(`location.pathname === '/student'`);
        await shot('RT-07b-registered-dashboard');
        basel.token = await login(basel.email, basel.password);
        assert(basel.token, 'new account cannot sign in through the API');
        return 'registered and landed on /student; API login works';
    });
    await check('RT-08', 'Registration', 'Passwords do not match', 'Form shows "Passwords do not match"; no account', async () => {
        const x = newAccount('Mismatch');
        await signOutBrowser();
        await go('/register', `document.querySelector('input[placeholder="John Doe"]')`);
        await typeInto('input[placeholder="John Doe"]', x.name);
        await typeInto('input[placeholder="you@example.com"]', x.email);
        await typeInto('input[placeholder="Min. 6 characters"]', x.password);
        await typeInto('input[placeholder="Confirm password"]', x.password + 'x');
        await evaluate(`document.querySelector('button[type=submit]').click()`);
        await waitFor(visible('.alert-danger', 'Passwords do not match'));
        await shot('RT-08-password-mismatch');
        assert(!(await login(x.email, x.password)), 'account was created');
        return 'message shown, account not created';
    });
    await check('RT-09', 'Registration', 'Register an e-mail that already exists', '400 "Email already registered"', async () => {
        const r = await request('/api/auth/register', { method: 'POST', payload: { ...newAccount('Dup'), email: basel.email, role: 'STUDENT' } });
        assert(r.status === 400 && r.body.message === 'Email already registered', r.status + ' ' + r.body?.message);
        return '400 "' + r.body.message + '"';
    });
    await check('RT-10', 'Registration', 'Public sign-up asks for the ADMIN role (M3 BUG-01)', '400, no admin created', async () => {
        const x = newAccount('Would-be admin');
        const r = await request('/api/auth/register', { method: 'POST', payload: { ...x, role: 'ADMIN' } });
        assert(r.status === 400 && !(await login(x.email, x.password)), r.status + ' ' + r.body?.message);
        return '400 "' + r.body.message + '"';
    });

    // ================================================================ SEARCH
    await uiLogin(basel.email, basel.password, '/student');
    await check('RT-11', 'Search', 'Search by course code', 'Only sections of that course are listed', async () => {
        await browseFor(O.courseCode);
        const rows = await evaluate(`[...document.querySelectorAll('tbody tr')].filter(tr => tr.getClientRects().length).map(tr => tr.textContent)`);
        assert(rows.length >= 1 && rows.every(t => t.includes(O.courseCode)), JSON.stringify(rows.length));
        await shot('RT-11-search-by-code');
        return rows.length + ' row(s), all ' + O.courseCode;
    });
    await check('RT-12', 'Search', 'Search by instructor name', 'Sections taught by that instructor are listed', async () => {
        await browseFor(O.instructorName);
        assert((await visibleRows(O.courseCode)) >= 1, 'section not found');
        return '"' + O.instructorName + '" found ' + O.courseCode;
    });
    await check('RT-13', 'Search', 'Semester filter + "open seats only" (M4 MR-05)', 'Full section disappears when the switch is on', async () => {
        await browseFor(F.courseCode);
        await evaluate(`(() => { const s = document.querySelector('#student-semester-filter'); const set = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set; set.call(s, ${JSON.stringify(F.semester)}); s.dispatchEvent(new Event('change', { bubbles: true })); })()`);
        await sleep(400);
        const fullRow = () => evaluate(`[...document.querySelectorAll('tbody tr')].some(tr => tr.getClientRects().length && tr.textContent.includes(${JSON.stringify(F.courseCode)}) && tr.textContent.includes(${JSON.stringify(F.schedule)}))`);
        const before = [await visibleRows(F.courseCode), await fullRow()];
        await evaluate(`document.querySelector('#student-open-seats-filter').click()`);
        await sleep(400);
        const after = [await visibleRows(F.courseCode), await fullRow()];
        await shot('RT-13-open-seats-filter');
        assert(before[1] && !after[1] && after[0] === before[0] - 1, `before ${before}, after ${after}`);
        return `${F.courseCode}: ${before[0]} sections -> ${after[0]}; the full ${F.schedule.split(' - ')[0]} is hidden`;
    });
    await check('RT-14', 'Search', 'Search with no match', 'Helpful "No courses match" message', async () => {
        await browseFor('zzz-no-such-course');
        const t = await pageText();
        assert(t.includes('No courses match'), 'message missing');
        await shot('RT-14-no-match');
        return 'message shown';
    });

    // ================================================================ ENROLLMENT AND WITHDRAWAL
    await check('RT-15', 'Enrollment', 'Enroll in an open section through Browse', 'Success message; seats go down by 1', async () => {
        const before = (await section(O.id)).availableSeats;
        await browseFor(O.courseCode);
        await clickInRow([O.courseCode, O.schedule], 'Enroll');
        await waitFor(visible('.alert', 'Successfully enrolled'));
        await shot('RT-15-enrolled');
        const after = (await section(O.id)).availableSeats;
        assert(after === before - 1, `${before} -> ${after}`);
        return `"Successfully enrolled"; seats ${before} -> ${after}`;
    });
    await check('RT-16', 'Enrollment', 'Enroll in a second section of the same course', '400 "You are already enrolled in a section for this course."', async () => {
        assert((await enroll(basel.token, T.id)).status === 200, 'first section');
        const r = await enroll(basel.token, T2.id);
        assert(r.status === 400 && r.body.message === 'You are already enrolled in a section for this course.', r.status + ' ' + r.body?.message);
        return '400 "' + r.body.message + '"';
    });
    await check('RT-17', 'Withdrawal', 'Withdraw from My Courses (Drop -> Confirm Drop)', 'Course leaves My Courses; seat returned', async () => {
        const before = (await section(O.id)).availableSeats;
        await go('/student/enrollments', visible('h2', 'My Courses'));
        await clickInRow([O.courseCode], 'Drop');
        await waitFor(visible('.modal-title', 'Confirm Drop'));
        await shot('RT-17a-confirm-drop');
        await click('.modal button', 'Drop Course');
        await sleep(900);
        await shot('RT-17b-after-drop');
        const after = (await section(O.id)).availableSeats;
        const still = (await myEnrollments(basel.token)).some(e => e.sectionId === O.id && e.status === 'ENROLLED');
        assert(after === before + 1 && !still, `${before} -> ${after}, still enrolled ${still}`);
        return `dropped; seats ${before} -> ${after}`;
    });
    await check('RT-18', 'Withdrawal', 'Re-enroll after withdrawing', '200; the dropped row is re-used', async () => {
        const r = await enroll(basel.token, O.id);
        const rows = (await request('/api/student/enrollments/all', { token: basel.token })).body.data.filter(e => e.sectionId === O.id);
        assert(r.status === 200 && rows.length === 1 && rows[0].status === 'ENROLLED', r.status + ' rows ' + rows.length);
        return '200; one enrollment row, status ENROLLED';
    });

    // ================================================================ WAITING LIST
    await check('RT-19', 'Waiting list', 'Join the waiting list of a full section (Browse)', 'Badge "On waiting list - position 1 of 1"', async () => {
        await browseFor(F.courseCode);
        await clickLabel('Join the waiting list for ' + F.courseCode);
        await waitFor(visible('.badge, span', 'position 1 of 1'));
        await shot('RT-19-joined-waiting-list');
        return 'position 1 of 1 shown';
    });
    await check('RT-20', 'Waiting list', 'Join the same waiting list twice', '400 "You are already on the waiting list for this section."', async () => {
        const r = await joinWl(basel.token, F.id);
        assert(r.status === 400 && r.body.message === 'You are already on the waiting list for this section.', r.status + ' ' + r.body?.message);
        return '400 "' + r.body.message + '"';
    });
    await check('RT-21', 'Waiting list', 'A student drops the full section', 'First in line is enrolled automatically; capacity kept', async () => {
        const e = (await myEnrollments(filler.token)).find(x => x.sectionId === F.id);
        assert((await request('/api/student/enrollments/' + e.id + '/drop', { method: 'POST', token: filler.token })).status === 200, 'drop');
        const mine = (await myEnrollments(basel.token)).some(x => x.sectionId === F.id && x.status === 'ENROLLED');
        const s = await section(F.id);
        await go('/student/waitlist', visible('h2, h1', 'My Waiting List'));
        await waitFor(visible('td, span, div', 'enrolled automatically'));
        await shot('RT-21-promoted');
        assert(mine && s.enrolledCount === 1 && s.capacity === 1, `enrolled ${mine}, ${s.enrolledCount}/${s.capacity}`);
        return `promoted; section ${s.enrolledCount}/${s.capacity}`;
    });
    await check('RT-22', 'Waiting list', 'Leave a waiting list', 'Entry closed ("You left the waiting list.")', async () => {
        const cara = await newStudent('Cara Student');
        const j = await joinWl(cara.token, F.id);
        assert(j.status === 200, 'join ' + j.status);
        const entry = (await request('/api/student/waitlist', { token: cara.token })).body.data.find(w => w.sectionId === F.id && w.status === 'WAITING');
        const r = await request('/api/student/waitlist/' + entry.id + '/cancel', { method: 'POST', token: cara.token });
        const after = (await request('/api/student/waitlist', { token: cara.token })).body.data.find(w => w.id === entry.id);
        assert(r.status === 200 && after.status === 'CANCELLED', r.status + ' ' + after.status);
        return '200; entry CANCELLED, "' + after.statusNote + '"';
    });
    await check('RT-23', 'Waiting list', 'Withdraw when nobody is waiting', 'Seat is simply freed', async () => {
        const e = (await myEnrollments(basel.token)).find(x => x.sectionId === F.id);
        assert((await request('/api/student/enrollments/' + e.id + '/drop', { method: 'POST', token: basel.token })).status === 200, 'drop');
        const s = await section(F.id);
        assert(s.enrolledCount === 0 && s.availableSeats === 1 && s.waitingCount === 0, JSON.stringify(s));
        return `section ${s.enrolledCount}/${s.capacity}, waiting ${s.waitingCount}`;
    });

    // ================================================================ ADMINISTRATOR
    const code = 'M6-' + randomUUID().slice(0, 4).toUpperCase();
    await uiLogin('admin@smartcoursehub.com', 'admin123', '/admin');
    await check('RT-24', 'Administrator', 'Create a course through Course Management', 'Course appears in the list', async () => {
        await go('/admin/courses', visible('h2', 'Course Management'));
        await click('button', 'Add Course');
        await waitFor(`document.querySelector('input[placeholder="e.g., CS101"]')`);
        await typeInto('input[placeholder="e.g., CS101"]', code);
        await typeInto('input[placeholder="e.g., Introduction to Programming"]', 'Regression Test Course');
        await evaluate(`document.querySelector('.modal button[type=submit]').click()`);
        await sleep(900);
        await typeInto('input[placeholder="Search courses..."]', code);
        await sleep(400);
        await waitFor(visible('td', code));
        await shot('RT-24-course-created');
        return code + ' listed';
    });
    await check('RT-25', 'Administrator', 'Delete that course', 'Course no longer listed', async () => {
        await evaluate('window.confirm = () => true');
        await clickInRow([code], 'Delete');
        await sleep(900);
        const all = (await request('/api/admin/courses', { token: adminToken })).body.data;
        assert(!all.some(c => c.code === code), 'still there');
        return code + ' deleted';
    });
    await check('RT-26', 'Administrator', 'Reduce capacity below the enrolled count', '400 "Cannot reduce capacity below current enrollment count: N"', async () => {
        const extra = await newStudent('Hana Student');
        assert((await enroll(extra.token, O.id)).status === 200, 'second student');
        const s = await section(O.id);
        assert(s.enrolledCount >= 2, 'enrolled ' + s.enrolledCount);
        const r = await request('/api/admin/sections/' + O.id, { method: 'PUT', token: adminToken, payload: { capacity: 1 } });
        assert(r.status === 400 && r.body.message.startsWith('Cannot reduce capacity below current enrollment count'), r.status + ' ' + r.body?.message);
        return `${s.enrolledCount} enrolled, capacity 1 requested: 400 "${r.body.message}"`;
    });
    await check('RT-27', 'Administrator', 'Open the waiting-list viewer of a section', 'Students listed in queue order', async () => {
        const fill = await newStudent('Dana Student');
        const w1 = await newStudent('Eli Student');
        const w2 = await newStudent('Fay Student');
        assert((await enroll(fill.token, F.id)).status === 200, 'fill');
        assert((await joinWl(w1.token, F.id)).status === 200 && (await joinWl(w2.token, F.id)).status === 200, 'joins');
        await go('/admin/sections', visible('h2', 'Section Management'));
        await typeInto('input[placeholder="Search sections..."]', F.courseCode);
        await sleep(400);
        const btn = `[...document.querySelectorAll('tr')].filter(tr => tr.getClientRects().length && tr.textContent.includes(${JSON.stringify(F.courseCode)}) && tr.textContent.includes(${JSON.stringify(F.schedule.split(' - ')[0])}))
            .map(tr => [...tr.querySelectorAll('button')].find(b => (b.getAttribute('aria-label') || '').startsWith('Waiting list for'))).find(Boolean)`;
        await waitFor(btn, 'waiting-list button'); await evaluate(btn + '.click()'); await sleep(400);
        await waitFor(visible('.modal td', 'Fay Student'));
        const order = await evaluate(`[...document.querySelectorAll('.modal tbody tr')].map(tr => tr.textContent)`);
        await shot('RT-27-admin-waiting-list');
        assert(order[0].includes('Eli Student') && order[1].includes('Fay Student'), JSON.stringify(order));
        return '1. Eli Student, 2. Fay Student';
    });

    // ---------------------------------------------------------------- account deactivation (BUG-05)
    const gus = await newStudent('Gus Student');
    await check('RT-28', 'Administrator', 'Disable a student on User Management', 'Status badge changes to Inactive', async () => {
        await uiLogin(gus.email, gus.password, '/student');
        gus.saved = await evaluate(`JSON.stringify({ token: localStorage.getItem('token'), user: localStorage.getItem('user') })`);
        await uiLogin('admin@smartcoursehub.com', 'admin123', '/admin');
        await go('/admin/users', visible('h2', 'User Management'));
        await clickInRow([gus.email], 'Disable');
        await waitFor(`[...document.querySelectorAll('tr')].some(tr => tr.textContent.includes(${JSON.stringify(gus.email)}) && tr.textContent.includes('Inactive'))`);
        // show only students, then bring Gus's row to the middle of the screen once the list has settled
        await evaluate(`(() => { const s = document.querySelector('select'); const set = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set; set.call(s, 'STUDENT'); s.dispatchEvent(new Event('change', { bubbles: true })); })()`);
        await waitFor(`[...document.querySelectorAll('tr')].some(tr => tr.textContent.includes(${JSON.stringify(gus.email)}) && tr.textContent.includes('Inactive')) && ![...document.querySelectorAll('tr')].some(tr => tr.textContent.includes('INSTRUCTOR'))`, 'student filter');
        await sleep(800);
        await evaluate(`(() => { const tr = [...document.querySelectorAll('tr')].find(tr => tr.textContent.includes(${JSON.stringify(gus.email)})); window.scrollTo(0, tr.getBoundingClientRect().top + window.scrollY - 420); })()`);
        await sleep(300);
        await shot('RT-28-student-disabled');
        return gus.name + ' shows Inactive';
    });
    await check('RT-29', 'Security', 'Disabled student\'s open session (M6 BUG-05)', 'Next action signs them out with "Your session is no longer valid..."', async () => {
        await evaluate(`(() => { const s = ${gus.saved}; localStorage.setItem('token', s.token); localStorage.setItem('user', s.user); })()`);
        await open('/student/courses');
        await waitFor(`location.pathname === '/login'`, 'redirect to /login');
        await waitFor(visible('[role=status]', 'no longer valid'));
        await shot('RT-29-session-ended-notice');
        const api401 = (await request('/api/student/enrollments', { token: JSON.parse(gus.saved).token })).status;
        assert(api401 === 401, 'API ' + api401);
        return 'redirected to /login with the notice; API answers 401';
    });
    await check('RT-30', 'Security', 'Disabled student tries to sign in', '"Account is deactivated. Please contact administrator."', async () => {
        await uiLogin(gus.email, gus.password);
        await waitFor(visible('.alert-danger', 'deactivated'));
        await shot('RT-30-deactivated-login');
        return 'refused with the deactivated message';
    });
    await check('RT-31', 'Administrator', 'Enable the student again', 'Student can sign in again', async () => {
        await uiLogin('admin@smartcoursehub.com', 'admin123', '/admin');
        await go('/admin/users', visible('h2', 'User Management'));
        await clickInRow([gus.email], 'Enable');
        await waitFor(`[...document.querySelectorAll('tr')].some(tr => tr.textContent.includes(${JSON.stringify(gus.email)}) && tr.textContent.includes('Active') && !tr.textContent.includes('Inactive'))`);
        await uiLogin(gus.email, gus.password, '/student');
        return 'enabled; signed in to /student';
    });

    // ================================================================ SECURITY AND COMPATIBILITY
    await check('RT-32', 'Security', 'Browser holds an old/broken login (the "Could not load" case)', 'Signed out with a notice instead of an error page', async () => {
        await evaluate(`localStorage.setItem('token', 'old-token-from-another-secret')`);
        await open('/student/courses');
        await waitFor(`location.pathname === '/login'`, 'redirect to /login');
        await waitFor(visible('[role=status]', 'no longer valid'));
        return 'redirected to /login with the notice';
    });
    await check('RT-33', 'Security', 'Student token on an admin endpoint (M5 BUG-04)', '403', async () => {
        const r = await request('/api/admin/users', { token: basel.token });
        assert(r.status === 403, String(r.status));
        return '403' + (r.body?.message ? ' "' + r.body.message + '"' : ' (blocked by the URL rule for /api/admin/**)');
    });
    await check('RT-34', 'Security', 'No token on a student endpoint', '403', async () => {
        const r = await request('/api/student/enrollments');
        assert(r.status === 403, String(r.status));
        return '403';
    });
    await check('RT-35', 'Compatibility', 'Phone width 390 px: Browse page (M4)', 'No sideways scrolling; sections shown as cards', async () => {
        await uiLogin(basel.email, basel.password, '/student');
        await viewport(390, 844);
        await browseFor(O.courseCode);
        const w = await evaluate('[document.documentElement.scrollWidth, window.innerWidth]');
        await shot('RT-35-phone-browse');
        await viewport(1440, 900);
        assert(w[0] <= w[1], `page ${w[0]}px > screen ${w[1]}px`);
        return `page width ${w[0]}px of ${w[1]}px`;
    });
    await check('RT-36', 'Compatibility', 'Tablet width 768 px: My Courses', 'No sideways scrolling', async () => {
        await viewport(768, 1024);
        await go('/student/enrollments', visible('h2', 'My Courses'));
        const w = await evaluate('[document.documentElement.scrollWidth, window.innerWidth]');
        await viewport(1440, 900);
        assert(w[0] <= w[1], `page ${w[0]}px > screen ${w[1]}px`);
        return `page width ${w[0]}px of ${w[1]}px`;
    });
} catch (e) {
    results.push({ id: 'ERROR', area: '-', name: 'Script error', expected: '-', status: 'Failed', actual: e.stack });
} finally {
    socket.close();
    chrome.kill();
    const cases = results.filter(r => r.id.startsWith('RT-'));
    const passed = cases.filter(r => r.status === 'Passed').length;
    const failed = results.filter(r => r.status === 'Failed').length;
    const run = { ranAt: new Date().toISOString(), app, api, passed, failed, total: cases.length, results };
    await writeFile(new URL('regression-results.json', resultDir), JSON.stringify(run, null, 2));
    const md = ['# Milestone 6 regression suite - results', '',
        `Run: ${run.ranAt} | website ${app} | API ${api} (Spring Boot, profile \`local\`, H2) | headless Chrome 1440x900`, '',
        `**${passed} of ${cases.length} passed, ${failed} failed.**`, '',
        '| ID | Area | Test case | Expected | Actual | Status |', '|---|---|---|---|---|---|',
        ...results.map(r => `| ${r.id} | ${r.area} | ${r.name} | ${r.expected} | ${String(r.actual).replace(/\|/g, '/').replace(/\n/g, ' ')} | ${r.status} |`), ''];
    await writeFile(new URL('regression-results.md', resultDir), md.join('\n'));
    console.log(`${passed} passed, ${failed} failed`);
    process.exit(failed ? 1 : 0);
}
