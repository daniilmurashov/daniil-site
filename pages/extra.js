import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { db, all, get, run } from '../db.js';
import { route, page, h, form, redirect, need, LANG, ymd } from '../lib.js';

for (const c of ['placement TEXT', 'interests TEXT', 'club INTEGER DEFAULT 0']) try { db.exec('ALTER TABLE users ADD COLUMN ' + c); } catch {}

// question | correct | wrong | wrong ; six per level
const BANK = `She ___ to school every day.|goes|go|going
I ___ TV when you called.|was watching|watched|am watching
There isn't ___ milk left.|much|many|a few
This bag is ___ than mine.|heavier|more heavy|heaviest
We ___ to Cork last weekend.|went|have gone|go
I'm interested ___ history.|in|on|for
I ___ here since 2020.|have lived|live|am living
If it rains, we ___ at home.|will stay|would stay|stayed
You ___ wear a uniform; it's optional.|don't have to|mustn't|shouldn't
She asked me where I ___.|lived|do live|did I live
I'm looking forward to ___ you.|seeing|see|saw
He's the man ___ car was stolen.|whose|who|which
If I had known, I ___ you.|would have told|would tell|had told
The bridge ___ since May.|has been repaired|has repaired|is repairing
I wish I ___ more free time.|had|have|will have
She must ___ the train; she's still not here.|have missed|miss|had missed
Despite ___ tired, he kept working.|being|he was|of being
They put ___ the meeting until Friday.|off|out|up
Not only ___ late, but he was also rude.|was he|he was|he had been
I'd rather you ___ that.|didn't do|don't do|not do
___ the weather, the match would have gone ahead.|Had it not been for|If it was not for|Unless it was
The report is said ___ serious flaws.|to contain|that it contains|containing
Her argument doesn't hold ___.|water|ground|weight
He was on the ___ of resigning.|verge|edge of point|side
Little ___ that the decision would backfire.|did they suspect|they suspected|they did suspect
It's high time the law ___.|was changed|is changed|will change
The minister's reply was deliberately ___, committing to nothing.|noncommittal|unequivocal|forthright
So ___ the evidence that the case collapsed.|flimsy was|was flimsy|flimsy it was
She dismissed the claim as ___ nonsense.|arrant|errant|apparent
Far be it from me ___, but the plan is flawed.|to criticise|criticising|that I criticise`.split('\n').map(l => l.split('|'));
const LEVELS = ['A2', 'B1', 'B2', 'C1', 'C2'];

route('GET', '/test', null, ctx => page(ctx, 'Level test', h`<h1>English placement test</h1>
<p>30 questions, about 15 minutes. No translator. Choose "Not sure" instead of guessing. This checks grammar and vocabulary; speaking is checked in your free trial.</p>
<p>Prefer an official-style test? <a href="https://www.efset.org" target="_blank" rel="noopener">EF SET</a> · <a href="https://www.cambridgeenglish.org/test-your-english/" target="_blank" rel="noopener">Cambridge</a></p>
${form(ctx, '/test', h`${BANK.map(([q, ...o], i) => h`<fieldset class="card q-item"><legend>${i + 1}. ${q}</legend>${[0, 1, 2].map(k => (k + i) % 3).map(v => h`<label><input type="radio" name="q${i}" value="${v}" required> ${o[v]}</label>`)}<label><input type="radio" name="q${i}" value="x"> Not sure</label></fieldset>`)}<button>See my level</button>`)}`));

route('POST', '/test', null, ctx => {
  const per = LEVELS.map((_, l) => BANK.slice(l * 6, l * 6 + 6).filter((_, i) => ctx.body['q' + (l * 6 + i)] === '0').length);
  let passed = 0; while (passed < 5 && per[passed] >= 4) passed++;
  const level = passed ? LEVELS[passed - 1] : 'Below A2', total = per.reduce((a, b) => a + b);
  const saved = ctx.user?.role === 'student';
  if (saved) run('UPDATE users SET placement=? WHERE id=?', `${level} (${total}/30)`, ctx.user.id);
  return page(ctx, 'Your level', h`<h1>Your level: ${level}</h1><p>${total}/30. ${per.map((n, i) => `${LEVELS[i]}: ${n}/6`).join(' · ')}</p>
  <p>${saved ? 'Saved. Daniil can see it.' : 'Create an account and take the test once while logged in, so Daniil can see your result.'}</p><a class="btn" href="${saved ? '/me/book' : '/signup'}">${saved ? 'Book your trial' : 'Sign up'}</a>`);
});

const TOPICS = { Technology: 'AI should mark school exams', Sport: 'Professional athletes are overpaid', 'Film and music': 'Streaming has made art worse', Science: 'Space exploration is worth the cost', Business: 'A four-day week should be standard', Society: 'Voting should be compulsory' };

route('GET', '/club', null, ctx => {
  const u = ctx.user?.role === 'student' ? ctx.user : null;
  const mine = (u?.interests || '').split(', ');
  const table = all("SELECT COALESCE(u.nick,substr(u.name,1,1)||'.') nick,u.rating,COUNT(d.id) played,COALESCE(SUM(d.winner=p.side),0) wins FROM users u LEFT JOIN debaters p ON p.user_id=u.id LEFT JOIN debates d ON d.id=p.debate_id AND d.status='done' WHERE u.club=1 GROUP BY u.id ORDER BY u.rating DESC");
  return page(ctx, 'Debate club', h`<h1>Debate club</h1><p class="lead">Group sessions for competitive debating. Daniil judges, corrects and gives each speaker written feedback.</p>
  ${u ? form(ctx, '/club', h`<b>Topics you enjoy</b>${Object.keys(TOPICS).map(t => h`<label><input type="checkbox" name="topic" value="${t}" ${mine.includes(t) ? 'checked' : ''}> ${t}</label>`)}<label><input type="checkbox" name="club" ${u.club ? 'checked' : ''}> Join the club and show my nickname and rating publicly (under 18: ask a parent first)</label><button>Save</button>`, 'card q-item') : ctx.user ? '' : h`<p><a class="btn" href="/signup">Sign up to join</a></p>`}
  <h2>League table</h2>${table.length ? h`<div class="card scroll"><table><tr><th>#</th><th>Speaker</th><th>Rating</th><th>W / played</th></tr>${table.map((r, i) => h`<tr><td>${i + 1}</td><td>${r.nick}</td><td>${r.rating}</td><td>${r.wins} / ${r.played}</td></tr>`)}</table></div>` : h`<p>The first members will appear here.</p>`}`);
});
route('POST', '/club', 'student', ctx => {
  run('UPDATE users SET interests=?,club=? WHERE id=?', ctx.many('topic').filter(t => TOPICS[t]).join(', '), ctx.body.club ? 1 : 0, ctx.user.id);
  return redirect('/club', 'Saved.');
});

route('GET', '/admin/roster', 'teacher', ctx => page(ctx, 'Roster', h`<h1>Roster</h1><p><a class="btn" href="/admin/backup">Download a backup</a></p>${all("SELECT * FROM users WHERE role='student' ORDER BY name").map(u => h`<div class="card"><b><a href="/admin/student/${u.id}">${u.name}</a></b> ${u.club ? h`<span class="badge">club</span>` : ''}<p>${u.email}${u.parent_email ? ` · parent: ${u.parent_email}` : ''}<br>Test: ${u.placement || 'not taken'}<br>Interests: ${u.interests || 'not chosen'}</p>${(u.interests || '').split(', ').filter(t => TOPICS[t]).map(t => h`<div>Motion idea: ${TOPICS[t]}</div>`)}</div>`)}`));

export function homeExtras() {
  const n = q => get(q).n;
  const done = [[n("SELECT COUNT(*) n FROM users WHERE role='student'"), 'students'], [n("SELECT COUNT(*) n FROM bookings WHERE status='done'"), 'lessons taught'], [n("SELECT COUNT(*) n FROM homework WHERE status<>'set'"), 'homework completed'], [n("SELECT COUNT(*) n FROM debates WHERE status='done'"), 'debates judged']].filter(([v]) => v);
  const plan = [['A2', 'Speak in full sentences about your day'], ['B1', 'Tell stories and give reasons'], ['B2', 'Build and defend an argument'], ['C1', 'Control register and rebut under pressure'], ['C2', 'Persuade with precision']];
  return h`<section><h2>How I take you from A2 to fluency</h2><ol class="route">${plan.map(([l, t]) => h`<li><b>${l}</b>${t}</li>`)}</ol>
  <p class="actions"><a class="btn" href="/test">Take the 30-question level test</a><a class="btn ghost" href="/club">Debate club and league</a></p>
  ${done.length ? h`<h2>Our progress so far</h2><div class="grid">${done.map(([v, t]) => h`<div class="card"><div class="big">${v}</div>${t}</div>`)}</div>` : ''}</section>`;
}

route('GET', '/me/words', 'student', ctx => {
  const cards = all('SELECT vocab FROM notes WHERE user_id=? ORDER BY id DESC', ctx.user.id).flatMap(n => (n.vocab || '').split(/[\n;,]+/)).map(w => w.trim()).filter(Boolean)
    .map(w => { const [a, ...b] = w.split(/\s*(?:=| - )\s*/); return [a, b.join(' ') || 'Say it in a sentence of your own']; });
  return page(ctx, 'Words', h`<h1>Your words</h1>${cards.length ? h`<div id="deck" data-cards="${JSON.stringify(cards)}"><p></p><button type="button" class="flip" aria-live="polite"><span></span><span></span></button><div class="actions"><button type="button" class="ghost" data-a="again">Again</button><button type="button" data-a="got">Got it</button></div></div>` : h`<p>Words from your lessons appear here as flashcards after your first lesson note.</p>`}`);
});

route('GET', '/admin/assign', 'teacher', ctx => page(ctx, 'Assign homework', h`<h1>Assign homework</h1>${form(ctx, '/admin/assign', h`<label>Title<input name="title" required></label><label>Task<textarea name="task" required></textarea></label><label>Due<input type="date" name="due"></label>
  <b>Students</b>${all("SELECT id,name,level FROM users WHERE role='student' ORDER BY level,name").map(u => h`<label><input type="checkbox" name="to" value="${u.id}"> ${u.name} (${u.level})</label>`)}<button>Assign homework</button>`, 'card q-item')}`));
route('POST', '/admin/assign', 'teacher', ctx => {
  const { title, task, due } = ctx.body, ids = ctx.many('to').map(Number).filter(id => get("SELECT 1 FROM users WHERE id=? AND role='student'", id));
  need(title && task && ids.length, 'Add a title, a task and at least one student.');
  for (const id of ids) run('INSERT INTO homework(user_id,title,task,due) VALUES(?,?,?,?)', id, title, task, due || '');
  return redirect('/admin/assign', `Homework assigned to ${ids.length}.`);
});

route('GET', '/admin/backup', 'teacher', () => {
  const dir = mkdtempSync(join(tmpdir(), 'bk-')), file = join(dir, 'site.db');
  try { db.prepare('VACUUM INTO ?').run(file); return { file: readFileSync(file), type: 'application/octet-stream', name: `site-backup-${ymd(Date.now())}.db` }; }
  finally { rmSync(dir, { recursive: true, force: true }); }
});
