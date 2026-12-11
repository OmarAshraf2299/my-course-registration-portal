import { mkdir, writeFile, readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const phase = process.argv[2];
const app = 'http://localhost:3000';
const api = 'http://localhost:8081';
const stateFile = join(tmpdir(), 'smartcoursehub-m4-browser-state.json');
const results = [];
const report = new URL('../results-' + phase + '.json', import.meta.url);
const shots = new URL('../screenshots/' + phase + '/', import.meta.url);
const chrome = 'http://127.0.0.1:9324';
const targets = await (await fetch(chrome + '/json/list')).json();
const target = targets.find(entry => entry.type === 'page');
const socket = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((resolve, reject) => {
    socket.addEventListener('open', resolve, { once: true });
    socket.addEventListener('error', reject, { once: true });
});
const pending = new Map();
let sequence = 0;
socket.addEventListener('message', event => {
    const response = JSON.parse(event.data);
    const callback = pending.get(response.id);
    if (callback) {
        pending.delete(response.id);
        callback(response);
    }
});
const send = (method, params = {}) => new Promise((resolve, reject) => {
    const id = ++sequence;
    pending.set(id, response => response.error ? reject(Error(response.error.message)) : resolve(response.result));
    socket.send(JSON.stringify({ id, method, params }));
});
async function evaluate(expression) {
    const response = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (response.exceptionDetails) throw Error(response.exceptionDetails.text);
    return response.result.value;
}
async function waitFor(expression) {
    for (let i = 0; i < 240; i++) {
        try { if (await evaluate("Boolean(" + expression + ")")) return; } catch {}
        await new Promise(resolve => setTimeout(resolve, 150));
    }
    throw Error('Timed out waiting for ' + expression);
}
async function navigate(path, ready) {
    await send('Page.navigate', { url: app + path });
    await waitFor('location.pathname === ' + JSON.stringify(path) + ' && (' + ready + ')');
}
const find = (selector, label) => '[...document.querySelectorAll(' + JSON.stringify(selector) +
    ')].find(el => el.getClientRects().length && el.textContent.trim() === ' + JSON.stringify(label) + ')';
async function click(selector, label) {
    await waitFor(find(selector, label));
    await evaluate(find(selector, label) + '.click()');
}
async function press(key) {
    const keyCodes = { Escape: 27, Enter: 13 };
    for (const type of ['keyDown', 'keyUp']) {
        await send('Input.dispatchKeyEvent', {
            type, key, code: key, windowsVirtualKeyCode: keyCodes[key],
            ...(type === 'keyDown' && key === 'Enter' && { text: '\r', unmodifiedText: '\r' })
        });
    }
}
async function shot(name) {
    await new Promise(resolve => setTimeout(resolve, 400));
    const { data } = await send('Page.captureScreenshot', { format: 'png' });
    await writeFile(new URL(name + '.png', shots), Buffer.from(data, 'base64'));
}
async function check(name, run) {
    try { results.push({ name, status: 'Passed', actual: await run() }); }
    catch (error) { results.push({ name, status: 'Failed', actual: error.message }); }
}
const assert = (condition, message) => { if (!condition) throw Error(message); };
async function request(path, { method = 'GET', payload, token } = {}) {
    const response = await fetch(api + path, {
        method, headers: { 'Content-Type': 'application/json', ...(token && { Authorization: 'Bearer ' + token }) },
        body: payload && JSON.stringify(payload),
        signal: AbortSignal.timeout(15000),
    });
    return { status: response.status, body: await response.json().catch(() => ({})) };
}
async function loginBrowser(account) {
    await navigate('/login', "document.querySelector('input[type=password]')");
    for (const [selector, value] of [['input[type=email]', account.email], ['input[type=password]', account.password]]) {
        await evaluate(`(() => {
            const input = document.querySelector(${JSON.stringify(selector)});
            Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, ${JSON.stringify(value)});
            input.dispatchEvent(new Event('input', { bubbles: true }));
        })()`);
    }
    await evaluate("document.querySelector('button[type=submit]').click()");
    await waitFor("location.pathname === '/student'");
}
async function viewport(width, height) {
    await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 600 });
}
async function search(value) {
    await evaluate(`(() => {
        const input = document.querySelector('input[type=search]');
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, ${JSON.stringify(value)});
        input.dispatchEvent(new Event('input', { bubbles: true }));
    })()`);
}
async function assertVisibleAction(label) {
    await waitFor(find('button', label));
    const fits = await evaluate(`(() => {
        const button = ${find('button', label)};
        button.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' });
        const rect = button.getBoundingClientRect();
        return rect.left >= 0 && rect.right <= innerWidth &&
            document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2)?.closest('button') === button;
    })()`);
    assert(fits, label + ' is clipped or covered');
    await evaluate("scrollTo({ top: 0, behavior: 'instant' })");
}
const sizes = [[360, 800], [390, 844], [768, 1024], [1024, 768], [1440, 900]];
const browseReady = "document.querySelector('h2')?.textContent.includes('Available Courses') && document.querySelector('tbody tr, .student-section-card')";
const myReady = "document.querySelector('h2')?.textContent.includes('My Courses') && document.querySelector('tbody tr, .student-section-card')";
try {
    await mkdir(shots, { recursive: true });
    await send('Page.enable');
    const seed = phase === 'before' && !process.argv.includes('--resume');
    const account = seed ? {
        name: 'Milestone Four Test Student',
        email: 'm4-' + randomUUID() + '@example.test',
        password: randomUUID(),
    } : JSON.parse(await readFile(stateFile, 'utf8'));
    if (seed) {
        const registration = await request('/api/auth/register', { method: 'POST', payload: { ...account, role: 'STUDENT' } });
        assert(registration.status === 200 && registration.body.data?.role === 'STUDENT', 'Student registration returned HTTP ' + registration.status);
        results.push({ name: 'Live student registration', status: 'Passed', actual: 'HTTP 200, STUDENT' });
        await writeFile(stateFile, JSON.stringify(account));
        const token = registration.body.data.token;
        const response = await request('/api/student/sections/available', { token });
        const section = response.body.data?.find(row => row.availableSeats > 1);
        if (section) {
            const enrollment = await request('/api/student/enrollments', { method: 'POST', token, payload: { sectionId: section.id } });
            results.push({ name: 'Seed My Courses through live enrollment', status: enrollment.status === 200 ? 'Passed' : 'Failed', actual: 'HTTP ' + enrollment.status });
        }
    }
    await evaluate('if (location.origin === ' + JSON.stringify(app) + ') localStorage.clear()');
    await loginBrowser(account);
    results.push({ name: 'Browser student login', status: 'Passed', actual: 'Student dashboard opened' });
    for (const [width, height] of sizes) {
        await viewport(width, height);
        await navigate('/student/courses', browseReady);
        await shot(width + '-browse');
        const browse = await evaluate("({ page: document.documentElement.scrollWidth, table: document.querySelector('.table-responsive')?.scrollWidth, wrapper: document.querySelector('.table-responsive')?.clientWidth, viewport: innerWidth })");
        if (phase !== 'before') {
            await check(width + 'px Browse layout and Enroll action', async () => {
                assert(browse.page <= width, 'Browse overflows horizontally');
                const compact = await evaluate("Boolean(document.querySelector('.student-section-card'))");
                assert(compact === (width < 1200), 'Incorrect section layout');
                await assertVisibleAction('Enroll');
                return compact ? 'Cards, Enroll within viewport' : 'Table, Enroll within viewport';
            });
        }
        if (width < (phase === 'before' ? 992 : 1200)) {
            if (phase === 'before') await evaluate("document.querySelector('.navbar-toggler').click()");
            else {
                await evaluate("document.querySelector('.navbar-toggler').focus()");
                await press('Enter');
            }
        }
        const accountSelector = '.user-menu-toggle';
        await waitFor("document.querySelector('" + accountSelector + "')?.getClientRects().length");
        if (phase === 'before') await evaluate("document.querySelector('" + accountSelector + "').click()");
        else {
            await evaluate("document.querySelector('" + accountSelector + "').focus()");
            await press('Enter');
        }
        await waitFor("document.querySelector('.user-dropdown-menu.show')");
        await shot(width + '-navigation');
        if (phase !== 'before') {
            await check(width + 'px navigation and account accessibility', async () => {
                const menu = await evaluate(`(() => {
                    const button = document.querySelector('.user-menu-toggle');
                    return { button: button.tagName, label: button.getAttribute('aria-label'),
                        expanded: button.getAttribute('aria-expanded'), page: document.documentElement.scrollWidth };
                })()`);
                assert(menu.button === 'BUTTON' && menu.label === 'Account menu' && menu.expanded === 'true', 'Account toggle lacks button semantics');
                assert(menu.page <= width, 'Open navigation overflows horizontally');
                assert(await evaluate(find('.dropdown-item', 'Sign Out') + '.getClientRects().length'), 'Sign Out is hidden');
                const signOut = find('.dropdown-item', 'Sign Out');
                await evaluate(signOut + '.focus()');
                await press('Escape');
                await waitFor("!document.querySelector('.user-dropdown-menu.show')");
                return 'Account opened by Enter, Sign Out visible, Escape closed menu';
            });
        }
        await navigate('/student/enrollments', myReady);
        await shot(width + '-my-courses');
        const my = await evaluate("({ page: document.documentElement.scrollWidth, table: document.querySelector('.table-responsive')?.scrollWidth, wrapper: document.querySelector('.table-responsive')?.clientWidth, viewport: innerWidth })");
        results.push({ name: width + 'px layout measurements', status: 'Observed', browse, my });
        if (phase !== 'before') {
            await check(width + 'px My Courses and Drop cancel', async () => {
                assert(my.page <= width, 'My Courses overflows horizontally');
                assert(await evaluate("Boolean(document.querySelector('.student-section-card'))") === (width < 1200), 'Incorrect enrollment layout');
                await assertVisibleAction('Drop');
                await click('button', 'Drop');
                await waitFor("document.querySelector('[role=dialog]')?.textContent.includes('Confirm Drop')");
                await click('button', 'Cancel');
                await waitFor("!document.querySelector('[role=dialog]')");
                assert(await evaluate(find('button', 'Drop') + '.getClientRects().length'), 'Enrollment did not survive Cancel');
                return 'Drop visible, confirmation opened, Cancel preserved enrollment';
            });
        }
    }
    if (phase !== 'before') {
        await viewport(390, 844);
        await navigate('/student/courses', browseReady);
        const token = await evaluate("localStorage.getItem('token')");
        const listing = await request('/api/student/sections/available', { token });
        const rows = listing.body.data;
        const enrolled = (await request('/api/student/enrollments', { token })).body.data;
        const activeCourses = new Set(rows.filter(row => enrolled.some(entry => entry.sectionId === row.id))
            .map(row => row.courseId));
        const pair = rows.find(row => !activeCourses.has(row.courseId) &&
            rows.some(other => other.courseId === row.courseId && other.id !== row.id &&
                other.schedule !== row.schedule && other.availableSeats > 0));
        const second = pair && rows.find(row => row.courseCode === pair.courseCode && row.id !== pair.id &&
            row.schedule !== pair.schedule && row.availableSeats > 0 && !enrolled.some(entry => entry.sectionId === row.id));
        for (const [field, value] of [
            ['name', rows[0].courseTitle], ['code', rows[0].courseCode], ['instructor', rows[0].instructorName]
        ]) {
            await check('Live mixed-case search by ' + field, async () => {
                const query = '  ' + value.toUpperCase() + '  ';
                await search(query);
                const expected = rows.filter(row => [row.courseCode, row.courseTitle, row.instructorName]
                    .some(text => text?.toUpperCase().includes(value.toUpperCase()))).length;
                const count = await evaluate("document.querySelectorAll('.student-section-card').length");
                assert(expected > 0 && expected === count, 'Expected ' + expected + ' matching sections, found ' + count);
                return count + ' matching sections';
            });
        }
        await check('No results and Clear Search', async () => {
            await search('milestone-four-no-match-' + randomUUID());
            await waitFor("document.querySelector('[role=status]')?.textContent.includes('No courses match')");
            await click('button', 'Clear Search');
            assert(await evaluate("document.activeElement.id === 'student-course-search' && !document.activeElement.value"), 'Search did not clear and regain focus');
            return 'Actionable empty state, restored full list and search focus';
        });
        await check('Same-code details, keyboard dismissal and focus return', async () => {
            assert(pair && second, 'No eligible repeat-code sections in the catalog');
            await search(pair.courseCode);
            for (const [index, row] of [pair, second].entries()) {
                const locator = '[...document.querySelectorAll(".student-course-code")].find(el => el.getAttribute("aria-label") === ' +
                    JSON.stringify('View course details for ' + row.courseCode + ', ' + row.schedule) + ')';
                await waitFor(locator);
                await evaluate(locator + '.focus()');
                await press('Enter');
                await waitFor("document.querySelector('[role=dialog]')");
                const fields = await evaluate("[...document.querySelectorAll('[role=dialog] dd')].map(el => el.textContent)");
                assert(fields[0] === row.courseTitle && fields[1] === row.courseCode && fields[4] === row.instructorName &&
                    fields[5] === row.semester && fields[6] === row.schedule && fields[7] === (row.room || 'Room to be announced') &&
                    fields[8] === row.availableSeats + ' seats left', 'Selected section values differ from API data');
                assert(fields[2] === (row.courseDescription?.trim() || 'No description provided') &&
                    fields[3] === String(row.creditHours ?? 'Credit hours unavailable'), 'Course description or credit hours differ from API data');
                if (index === 1) await shot('390-course-details');
                if (index === 0) await press('Escape');
                else await click('button', 'Close details');
                await waitFor("!document.querySelector('[role=dialog]')");
                assert(await evaluate('document.activeElement === ' + locator), 'Focus did not return to course code');
                assert(await evaluate("document.querySelector('input[type=search]').value") === row.courseCode, 'Search changed after closing');
            }
            return 'Both sections matched their API values, Escape and Close restored focus and kept search';
        });
        if (second) await check('Live enrollment after details and withdrawal', async () => {
            const card = '[...document.querySelectorAll(".student-section-card")].find(el => el.textContent.includes(' +
                JSON.stringify(second.schedule) + ') && el.textContent.includes(' + JSON.stringify(second.courseCode) + '))';
            await evaluate(card + '.querySelector("button:not(.student-course-code)").click()');
            await waitFor("document.querySelector('.alert-success, .alert-danger')");
            assert(await evaluate("document.querySelector('.alert-success')?.textContent.includes('Successfully enrolled')"),
                await evaluate("document.querySelector('.alert-danger')?.textContent") || 'Enrollment did not succeed');
            const active = (await request('/api/student/enrollments', { token })).body.data;
            const entry = active.find(row => row.sectionId === second.id);
            assert(entry, 'API did not show the new enrollment');
            await navigate('/student/enrollments', myReady);
            await evaluate(card + '.querySelector("button").click()');
            await click('button', 'Drop Course');
            await waitFor("document.querySelector('.alert-success')?.textContent.includes('dropped successfully')");
            const all = (await request('/api/student/enrollments/all', { token })).body.data;
            assert(all.some(row => row.id === entry.id && row.status === 'DROPPED'), 'Withdrawal was not recorded');
            const availability = (await request('/api/student/sections/available', { token })).body.data;
            assert(availability.find(row => row.id === second.id).availableSeats === second.availableSeats, 'Seat count did not return to its baseline');
            return 'Enrollment recorded, browser withdrawal persisted as DROPPED';
        });
        else results.push({ name: 'Live enrollment after details and withdrawal', status: 'Not Run', actual: 'No eligible repeat-code section' });
        await check('Live student authorization', async () => {
            const denied = await request('/api/admin/courses', { token });
            const anonymous = await request('/api/student/sections/available');
            assert(denied.status === 403 && anonymous.status === 403, 'Expected both restricted calls to return HTTP 403');
            return 'Student blocked from admin API, anonymous caller blocked from student API';
        });
        await check('Browser logout', async () => {
            await evaluate("document.querySelector('.navbar-toggler').click()");
            await waitFor("document.querySelector('.user-menu-toggle')?.getClientRects().length");
            await evaluate("document.querySelector('.user-menu-toggle').click()");
            await click('.dropdown-item', 'Sign Out');
            await waitFor("location.pathname === '/login' && !localStorage.getItem('token') && !localStorage.getItem('user')");
            return 'Redirected to login and removed session from browser storage';
        });
    }
} catch (error) {
    results.push({ name: 'Browser evidence run', status: 'Failed', actual: error.message });
    process.exitCode = 1;
} finally {
    await writeFile(report, JSON.stringify(results, null, 2) + '\n');
    socket.close();
}
