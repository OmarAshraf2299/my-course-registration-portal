// Builds report/Milestone6_Test_Report.html from the saved test results, so the report always matches the run.
// Usage: node make-test-report.mjs   (then print the HTML to PDF with Chrome)
import { readFile, writeFile } from 'node:fs/promises';

const base = new URL('../', import.meta.url);
const read = p => readFile(new URL(p, base), 'utf8');
const run = JSON.parse(await read('test-results/regression-results.json'));
const maven = await read('test-results/maven-suite-summary.txt');
const react = await read('test-results/react-suite-summary.txt');
const css = (await read('report/Milestone6_Final_Report.html')).match(/<style>[\s\S]*?<\/style>/)[0];
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const code = s => esc(s).replace(/"([^"]{2,90})"/g, '&ldquo;$1&rdquo;');

const cases = run.results.filter(r => r.id.startsWith('RT-'));
const setup = run.results.find(r => r.id === 'SETUP');
const when = new Date(run.ranAt).toISOString().replace('T', ' ').slice(0, 16) + ' UTC';
const classes = [...maven.matchAll(/Tests run: (\d+), Failures: (\d+), Errors: (\d+), Skipped: (\d+), Time elapsed: ([\d.]+) s -- in io\.khadijah\.smartcoursehub\.(\w+)/g)]
    .map(m => ({ name: m[6], run: +m[1], fail: +m[2] + +m[3], skip: +m[4] }));
const mavenTotal = maven.match(/Tests run: (\d+), Failures: (\d+), Errors: (\d+), Skipped: (\d+)\s*$/m);
const suites = [...react.matchAll(/PASS (\S+)/g)].map(m => m[1]);
const reactTests = react.match(/Tests:\s+(\d+) passed, (\d+) total/);
const tests = [...react.matchAll(/✓ (.+?)(?: \(\d+ ms\))?$/gm)].map(m => m[1].trim());

const page = (n, kicker, title, body) => `<section class="page"><div class="running">SMARTCOURSEHUB / SOFTWARE MAINTENANCE</div>
  <div class="kicker">${kicker}</div><h1>${title}</h1>${body}
  <div class="footer">Milestone 6 | Test Report | ${n}</div></section>`;
const caseRows = list => list.map(r => `<tr><td><b>${r.id}</b></td><td>${esc(r.area)}</td><td>${esc(r.name)}</td><td>${code(r.expected)}</td><td>${code(r.actual)}</td><td class="${r.status === 'Passed' ? 'ok' : ''}" style="${r.status === 'Passed' ? '' : 'color:#9b1c1c;font-weight:700'}">${r.status}</td></tr>`).join('\n');
const caseTable = list => `<table class="cases"><tr><th style="width:7%">ID</th><th style="width:11%">Area</th><th style="width:21%">Test case</th><th style="width:22%">Expected</th><th>Actual</th><th style="width:8%">Status</th></tr>${caseRows(list)}</table>`;
const areas = [...new Set(cases.map(c => c.area))].map(a => ({ a, n: cases.filter(c => c.area === a).length, p: cases.filter(c => c.area === a && c.status === 'Passed').length }));
const shots = [
    ['RT-02-wrong-password', 'RT-02 wrong password'], ['RT-13-open-seats-filter', 'RT-13 semester + open seats'],
    ['RT-17a-confirm-drop', 'RT-17 withdraw: confirm drop'], ['RT-21-promoted', 'RT-21 promoted from waiting list'],
    ['RT-24-course-created', 'RT-24 admin creates a course'], ['RT-28-student-disabled', 'RT-28 admin disables a student'],
    ['RT-29-session-ended-notice', 'RT-29 disabled student signed out'], ['RT-30-deactivated-login', 'RT-30 disabled student cannot sign in']];

const html = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>SmartCourseHub - Milestone 6 - Test Report</title>
${css.replace('</style>', '  table.cases { font-size: 7.6pt; } table.cases td { padding: 1mm 1.6mm; } .shots { display:flex; flex-wrap:wrap; gap:4mm; justify-content:center; } .shots figure { width: 86mm; }\n</style>')}
</head><body>
${page(1, 'Software Maintenance | Milestone 6 | Test Report', 'Regression Test Report - release v1.0.0', `
  <p class="sub">SmartCourseHub | Final quality assurance before handover</p>
  <div class="team"><b>TEAM MEMBERS</b> &nbsp; Omar Ashraf &middot; Amr Wael &middot; Miral Adel &middot; Eman Ayman &middot; Moamen Mohamed</div>
  <div class="stats">
    <div class="stat"><b>${run.passed} / ${run.total}</b><span>Documented regression cases</span></div>
    <div class="stat"><b>${mavenTotal[1] - mavenTotal[2] - mavenTotal[3]} / ${mavenTotal[1]}</b><span>Backend tests (${classes.length} classes)</span></div>
    <div class="stat"><b>${reactTests[1]} / ${reactTests[2]}</b><span>Website tests (${suites.length} suites)</span></div>
    <div class="stat"><b>0</b><span>Open defects</span></div>
  </div>
  <h2>Scope</h2>
  <p>The guide asks for a documented regression suite covering <b>login, search, registration, withdrawal, waiting list and administrator
  workflows</b>. We added enrollment, the security fixes from Milestones 3-6 and phone/tablet layout, because they are the parts most
  likely to break when the code around them changes. Each case below has an ID, the expected result, the actual result seen in this run,
  and Passed/Failed.</p>
  <h2>Test environment</h2>
  <table>
    <tr><th style="width:26%">Item</th><th>Value</th></tr>
    <tr><td>Code under test</td><td>Branch <code>milestone6-final-qa-and-handover</code> (release <code>v1.0.0</code>)</td></tr>
    <tr><td>Run</td><td>${when}, Windows 11, Java 21 runtime, Node 25</td></tr>
    <tr><td>Backend</td><td>Production JAR, profile <code>local</code> (in-memory H2, MySQL mode), fresh database, port 8091</td></tr>
    <tr><td>Website</td><td>Production build served on port 3100</td></tr>
    <tr><td>Browser</td><td>Google Chrome (headless), 1440 x 900; 390 x 844 phone and 768 x 1024 tablet for RT-35/36</td></tr>
    <tr><td>Accounts</td><td>Seeded local admin and instructors; new synthetic students per run (random passwords, never stored)</td></tr>
    <tr><td>Test data</td><td>${esc(setup.actual)}</td></tr>
    <tr><td>Tool</td><td><code>tools/m6-regression-suite.mjs</code>; results in <code>test-results/regression-results.json</code> and <code>.md</code></td></tr>
  </table>
  <h2>Results by area</h2>
  <table><tr><th>Area</th><th>Cases</th><th>Passed</th><th>Failed</th></tr>
  ${areas.map(x => `<tr><td>${x.a}</td><td>${x.n}</td><td class="ok">${x.p}</td><td>${x.n - x.p}</td></tr>`).join('')}
  <tr><td><b>Total</b></td><td><b>${run.total}</b></td><td class="ok">${run.passed}</td><td><b>${run.failed}</b></td></tr></table>`)}
${page(2, 'Regression cases 1 / 2', 'Login, registration, search, enrollment, withdrawal', caseTable(cases.slice(0, 18)))}
${page(3, 'Regression cases 2 / 2', 'Waiting list, administrator, security, compatibility', caseTable(cases.slice(18)))}
${page(4, 'Defects and limitations', 'Unresolved defects, limitations and BUG-05 evidence', `
  <h2>Unresolved defects</h2>
  <p>None. Every case passed and no defect found during Milestone 6 is still open. Earlier runs during development failed twice, both because of
  the test itself, not the application, and were fixed in the script: RT-26 asked for capacity 0, which the minimum-capacity rule rejects before
  the enrolled-count rule (the test now uses 2 students and capacity 1), and the seed data has no single-section course, so rows are now picked
  by course code plus section name.</p>
  <h2>Limitations of this test run</h2>
  <ul class="small">
    <li>Run on H2 (profile <code>local</code>), not MySQL. MySQL behaviour was verified manually in IntelliJ (sign-up, enroll, drop) and by the Milestone 3 live checks.</li>
    <li>Phone and tablet sizes are browser emulation, not real devices; screen readers not tested.</li>
    <li>Java 17 runtime not available; Java 21 runs the Java 17 build.</li>
  </ul>
  <h2>BUG-05 before / after (same script, Milestone 5 server vs Milestone 6 server)</h2>
  <table><tr><th>Step</th><th style="width:16%">Before (M5)</th><th style="width:30%">After (M6)</th></tr>
  <tr><td>Student signs in, reads My Courses</td><td>200</td><td>200</td></tr>
  <tr><td>Admin disables the account</td><td>200</td><td>200</td></tr>
  <tr><td>Same old login: read My Courses</td><td style="color:#9b1c1c;font-weight:700">200</td><td class="ok">401 "Your session is no longer valid..."</td></tr>
  <tr><td>Same old login: enroll in section 1</td><td style="color:#9b1c1c;font-weight:700">200 "Enrollment successful"</td><td class="ok">401</td></tr>
  <tr><td>Broken login token</td><td>403, no message</td><td class="ok">401 with the message</td></tr>
  <tr><td>Fresh sign-in of the disabled account</td><td>400 "Account is deactivated"</td><td>400 "Account is deactivated"</td></tr></table>
  <p class="small">Source: <code>test-results/bug05-before-after.md</code>, produced by <code>tools/bug05-before-after.mjs</code>.</p>`)}
${page(5, 'Automated suites', 'Backend and website tests', `
  <div class="cols"><div>
  <h2>Backend - <code>mvnw test</code> (${mavenTotal[1]} tests)</h2>
  <table><tr><th>Class</th><th>Tests</th><th>Failed</th></tr>
  ${classes.map(c => `<tr><td><code>${c.name}</code></td><td>${c.run}</td><td>${c.fail}</td></tr>`).join('')}
  <tr><td><b>Total</b></td><td><b>${mavenTotal[1]}</b></td><td><b>${+mavenTotal[2] + +mavenTotal[3]}</b></td></tr></table>
  </div><div>
  <h2>Website - <code>npm test</code> (${reactTests[2]} tests)</h2>
  <table><tr><th>Suite</th><th>Result</th></tr>
  ${suites.sort().map(s => `<tr><td><code>${s.replace('src/', '')}</code></td><td class="ok">PASS</td></tr>`).join('')}</table>
  </div></div>
`)}
${page(6, 'Appendix', 'Screenshots from the regression run', `<p class="sub">All screenshots of the run are in <code>screenshots/</code>; a selection:</p>
  <div class="shots">${shots.map(([f, c]) => `<figure><div class="cap">${c}</div><div class="crop" style="width:86mm;height:47mm"><img src="../screenshots/${f}.png" style="width:86mm"></div></figure>`).join('')}</div>`)}
</body></html>`;
await writeFile(new URL('report/Milestone6_Test_Report.html', base), html);
console.log('written: report/Milestone6_Test_Report.html', cases.length, 'cases,', classes.length, 'classes,', suites.length, 'suites,', tests.length, 'react tests listed');
