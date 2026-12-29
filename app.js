import { parseText, toText, validate, encode, decode, fromJSON, toJSON, linkAdvice, score, normalize, LIMITS } from './core.js';
const $ = (id) => document.getElementById(id);
const el = (t, text, cls) => { const e = document.createElement(t); if (text != null) e.textContent = text; if (cls) e.className = cls; if (t === 'button') e.type = 'button'; return e; };
const btn = (text, fn, cls) => { const b = el('button', text, cls); b.onclick = fn; return b; };
const L = (i) => 'ABCDEFGH'[i] ?? '?';
const blank = () => ({ q: '', options: ['', ''], answer: -1, why: '' });
const SAMPLE = { title: 'Three quick ones', questions: [
  { q: 'How many sides does a hexagon have?', options: ['Five', 'Six', 'Eight'], answer: 1, why: 'Hex comes from the Greek word for six.' },
  { q: 'What is the chemical symbol for gold?', options: ['Go', 'Ag', 'Au', 'Gd'], answer: 2, why: 'Au is short for aurum, the Latin word for gold. Ag is silver.' },
  { q: 'Which planet is closest to the Sun?', options: ['Mercury', 'Venus', 'Mars'], answer: 0, why: '' }] };
let quiz = SAMPLE, mode = 'form', textErrors = [], shared = null, playing = null;

const draft = { get() { try { const t = localStorage.getItem('quizrs:draft'); return t && fromJSON(t); } catch { return null; } }, set() { try { localStorage.setItem('quizrs:draft', JSON.stringify(quiz)); } catch {} } };
const msg = (t) => { $('msg').textContent = t; };

function changed() { draft.set(); msg(''); clearTimeout(changed.t); changed.t = setTimeout(check, 200); }
function check() {
  const q = normalize(quiz), errs = [...textErrors, ...validate(q)], box = $('check'), n = q.questions.length;
  if (errs.length) { const ul = el('ul'); ul.append(...errs.slice(0, 6).map((e) => el('li', e))); if (errs.length > 6) ul.append(el('li', `And ${errs.length - 6} more.`)); box.replaceChildren(el('strong', 'To finish this quiz'), ul); }
  else box.replaceChildren(el('strong', 'Ready to share'), `${n} question${n === 1 ? '' : 's'}`);
  const url = errs.length ? '' : link(), adv = url && linkAdvice(url.length);
  $('copy').disabled = !url || adv.level === 'stop'; $('size').textContent = adv ? adv.text : '';
  $('tplay').disabled = !!errs.length && !shared; return !errs.length;
}
const link = () => `${location.origin}${location.pathname}#${encode(quiz)}`;

function form() {
  $('title').value = quiz.title;
  $('qs').replaceChildren(...quiz.questions.map((q, i) => {
    const li = el('li'), head = el('div', null, 'qh'), lab = el('label', `Question ${i + 1}`), tools = el('div'), inp = text(q.q, (v) => { q.q = v; }); inp.id = `q${i}`; lab.htmlFor = inp.id;
    const move = (d) => { [quiz.questions[i], quiz.questions[i + d]] = [quiz.questions[i + d], quiz.questions[i]]; form(); changed(); $(`q${i + d}`).focus(); };
    if (i) { const b = btn('Up', () => move(-1), 'small'); b.setAttribute('aria-label', `Move question ${i + 1} up`); tools.append(b); }
    const rm = btn('Remove', () => { quiz.questions.splice(i, 1); form(); changed(); ($(`q${Math.min(i, quiz.questions.length - 1)}`) ?? $('add')).focus(); }, 'small'); rm.setAttribute('aria-label', `Remove question ${i + 1}`); tools.append(rm);
    head.append(lab, tools); li.append(head, inp);
    q.options.forEach((o, k) => {
      const row = el('div', null, 'opt'), bub = el('label', null, 'bub'), r = el('input'), t = text(o, (v) => { q.options[k] = v; }); r.type = 'radio'; r.name = `a${i}`; r.checked = q.answer === k; r.setAttribute('aria-label', `Question ${i + 1}: answer ${L(k)} is right`); r.onchange = () => { q.answer = k; changed(); };
      t.id = `q${i}o${k}`; t.setAttribute('aria-label', `Question ${i + 1}, answer ${L(k)}`); bub.append(r, el('span', L(k))); row.append(bub, t);
      if (q.options.length > 2) { const x = btn('Remove', () => { q.options.splice(k, 1); if (q.answer === k) q.answer = -1; else if (q.answer > k) q.answer--; form(); changed(); $(`q${i}o${Math.min(k, q.options.length - 1)}`).focus(); }, 'small'); x.setAttribute('aria-label', `Remove answer ${L(k)} of question ${i + 1}`); row.append(x); }
      li.append(row);
    });
    if (q.options.length < LIMITS.options) li.append(btn('Add an answer', () => { q.options.push(''); form(); changed(); $(`q${i}o${q.options.length - 1}`).focus(); }));
    li.append(el('p', q.answer < 0 ? 'Fill the bubble beside the right answer.' : 'The filled bubble is the right answer.', 'hint'));
    const wl = el('label', 'Note shown after answering (optional)'), w = text(q.why, (v) => { q.why = v; }); w.id = `w${i}`; wl.htmlFor = w.id; wl.style.marginTop = '10px'; li.append(wl, w); return li;
  }));
  $('add').disabled = quiz.questions.length >= LIMITS.questions;
}
function text(value, set) { const i = el('input'); i.type = 'text'; i.maxLength = LIMITS.text; i.autocomplete = 'off'; i.value = value; i.oninput = () => { set(i.value); changed(); }; return i; }
$('title').oninput = () => { quiz.title = $('title').value; changed(); };
$('add').onclick = () => { quiz.questions.push(blank()); form(); changed(); $(`q${quiz.questions.length - 1}`).focus(); };
$('text').oninput = () => { const r = parseText($('text').value.slice(0, 1000000)); quiz = r.quiz; textErrors = r.errors; changed(); };
function setMode(m) {
  if (m === 'form' && textErrors.length) { msg('Fix the text problems listed above before you switch to the form.'); return; }
  mode = m; $('form').hidden = m !== 'form'; $('textview').hidden = m !== 'text'; $('mform').setAttribute('aria-pressed', m === 'form'); $('mtext').setAttribute('aria-pressed', m === 'text');
  if (m === 'form') form(); else $('text').value = toText(normalize(quiz));
}
$('mform').onclick = () => setMode('form'); $('mtext').onclick = () => setMode('text');
function load(q, note) { quiz = q; textErrors = []; setMode(mode); changed(); check(); msg(note); }

$('copy').onclick = async () => { if (!check()) return; try { await navigator.clipboard.writeText(link()); msg('Link copied.'); } catch { msg('The browser blocked copying. The link is now in the address bar, so copy it from there.'); history.replaceState(null, '', link()); } };
$('save').onclick = () => { const a = el('a'), u = URL.createObjectURL(new Blob([toJSON(quiz)], { type: 'application/json' })); a.href = u; a.download = (quiz.title.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '').slice(0, 60) || 'quiz') + '.json'; a.click(); setTimeout(() => URL.revokeObjectURL(u), 1000); msg('Saved as a JSON file.'); };
$('open').onclick = () => $('file').click();
$('file').onchange = async () => { const f = $('file').files[0]; $('file').value = ''; if (!f) return; if (f.size > 2e6) return msg('That file is over 2 MB, which is too big for a quiz.'); try { const q = fromJSON(await f.text()); if (replaceOk()) load(q, `Opened ${f.name}.`); } catch (e) { msg(e.message); } };
const replaceOk = () => JSON.stringify(quiz) === JSON.stringify(SAMPLE) || !(quiz.title || quiz.questions.some((q) => q.q || q.why || q.options.some(Boolean))) || confirm('Replace the quiz you are working on? Save it as JSON first if you want to keep it.');
$('new').onclick = () => { if (replaceOk()) { load({ title: '', questions: [blank()] }, ''); if (mode === 'form') $('title').focus(); } };

function show(view) {
  const play = view === 'play'; $('make').hidden = play; $('play').hidden = !play; $('tmake').setAttribute('aria-pressed', !play); $('tplay').setAttribute('aria-pressed', play);
  $('h').textContent = play ? playing.quiz.title || 'Untitled quiz' : 'Quiz maker';
}
function begin(q) { playing = { quiz: normalize(q), at: 0, picks: [] }; show('play'); question(); }
$('tplay').onclick = () => { if (shared) begin(shared); else if (check()) begin(quiz); };
$('tmake').onclick = () => {
  if (shared) { shared = null; history.pushState(null, '', location.pathname); }
  playing = null; show('make'); setMode(mode); check();
};
function question(focus) {
  const { quiz: z, at } = playing, q = z.questions[at], prog = el('div', null, 'prog'), h = el('h2', q.q), fb = el('div', null, 'fb'), next = btn(at + 1 < z.questions.length ? 'Next question' : 'See your score', () => { playing.at++; playing.at < z.questions.length ? question(true) : result(); }, 'main');
  prog.setAttribute('role', 'img'); prog.setAttribute('aria-label', `Question ${at + 1} of ${z.questions.length}`); prog.append(...z.questions.map((_, i) => el('i', null, i < at ? 'done' : i === at ? 'now' : '')));
  h.tabIndex = -1; fb.setAttribute('role', 'status'); next.hidden = true;
  const picks = q.options.map((o, i) => { const b = btn(null, () => {
    if (playing.picks[at] !== undefined) return; playing.picks[at] = i; const ok = i === q.answer;
    picks.forEach((p, k) => { p.disabled = true; if (k === i) { p.classList.add('chosen'); p.lastChild.textContent = ok ? 'Right' : 'Your answer'; } if (k === q.answer) { p.classList.add('right'); if (!ok) p.lastChild.textContent = 'Right answer'; } });
    fb.append(el('strong', ok ? 'Right.' : `Not quite. The answer is ${L(q.answer)}: ${q.options[q.answer]}`)); if (q.why) fb.append(q.why); next.hidden = false; next.focus();
  }, 'pick'); b.append(el('b', L(i)), el('span', o), el('em')); return b; });
  $('play').replaceChildren(prog, h, ...picks, fb, next); if (focus) h.focus();
}
function result() {
  const { quiz: z, picks } = playing, s = score(z, picks), h = el('h2', s.right === s.total ? 'Every answer right' : `${s.percent}% right`), ul = el('ol', null, 'review'), row = el('div', null, 'row'); h.tabIndex = -1;
  ul.append(...z.questions.map((q, i) => { const li = el('li'), ok = picks[i] === q.answer; li.append(el('strong', `${i + 1}. ${q.q}`), el('p', ok ? `Right: ${q.options[q.answer]}` : `You said ${q.options[picks[i]]}. The answer is ${q.options[q.answer]}.`)); return li; }));
  row.append(btn('Play again', () => begin(z), 'main'), btn(shared ? 'Edit a copy' : 'Back to editing', () => { if (shared) { if (!replaceOk()) return; quiz = normalize(shared); textErrors = []; draft.set(); } $('tmake').click(); }));
  $('play').replaceChildren(el('p', `${s.right} / ${s.total}`, 'score'), h, ul, row); h.focus();
}
addEventListener('keydown', (e) => { if (!playing || $('play').hidden || e.ctrlKey || e.metaKey || e.altKey || e.key.length !== 1) return; const i = /[1-8]/.test(e.key) ? e.key - 1 : 'abcdefgh'.indexOf(e.key.toLowerCase()); if (i >= 0) $('play').querySelectorAll('.pick')[i]?.click(); });

function route() {
  let q = null; try { q = decode(location.hash); } catch (e) { shared = null; playing = null; show('make'); msg(e.message); return; }
  if (q) { shared = q; begin(q); }
}
quiz = draft.get() ?? structuredClone(SAMPLE); setMode('form'); check(); route(); addEventListener('hashchange', route);
