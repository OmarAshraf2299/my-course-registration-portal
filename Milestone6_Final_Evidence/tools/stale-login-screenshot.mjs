// One screenshot: what a student sees when the browser still holds a login the server no longer accepts
// (e.g. JWT_SECRET changed between runs). Run once against the Milestone 5 website (before) and once against
// the Milestone 6 website (after):   node stale-login-screenshot.mjs http://localhost:3100 BEFORE-m5-stale-login
import { spawn } from 'node:child_process';
import { writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const app = process.argv[2] || 'http://localhost:3100';
const name = process.argv[3] || 'stale-login';
const port = 9336;
const chrome = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', ['--headless=new', '--remote-debugging-port=' + port,
    '--user-data-dir=' + join(tmpdir(), 'stale-' + Date.now()), '--no-first-run', '--disable-gpu', '--hide-scrollbars', 'about:blank'], { stdio: 'ignore' });
let target;
for (let i = 0; i < 80 && !target; i++) {
    try { target = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find(t => t.type === 'page'); }
    catch { await new Promise(r => setTimeout(r, 250)); }
}
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise(r => { ws.onopen = r; });
let seq = 0; const pending = new Map();
ws.onmessage = e => { const m = JSON.parse(e.data); pending.get(m.id)?.(m.result); pending.delete(m.id); };
const send = (method, params = {}) => new Promise(r => { const id = ++seq; pending.set(id, r); ws.send(JSON.stringify({ id, method, params })); });
const sleep = ms => new Promise(r => setTimeout(r, ms));
await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url: app + '/login' });
await sleep(1500);
// a signed-in student whose token the server cannot verify any more
await send('Runtime.evaluate', { expression: `localStorage.setItem('token', 'old-token-from-another-secret');
    localStorage.setItem('user', JSON.stringify({ id: 999, name: 'Omar Student', email: 'student@example.test', role: 'STUDENT' }))` });
await send('Page.navigate', { url: app + '/student/courses' });
await sleep(3500);
const where = (await send('Runtime.evaluate', { expression: 'location.pathname', returnByValue: true })).result.value;
const { data } = await send('Page.captureScreenshot', { format: 'png' });
await writeFile(new URL('../screenshots/' + name + '.png', import.meta.url), Buffer.from(data, 'base64'));
console.log(name + ': ended on ' + where);
ws.close(); chrome.kill(); process.exit(0);
