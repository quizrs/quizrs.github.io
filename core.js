// Quiz format, sharing and scoring. No DOM access.
// Quiz: { title, questions: [{ q, options: [text], answer: index, why }] }
export const LIMITS = { questions: 200, options: 8, text: 1000, title: 200, link: 200000 };
export const LINK_WARN = 2000, LINK_LONG = 8000;
const clean = (v) => typeof v === 'string' ? v.replace(/\s+/g, ' ').trim() : '';

export function validate(quiz) {
  const errors = [], n = quiz.questions.length;
  if (!n) errors.push('Add at least one question.');
  if (n > LIMITS.questions) errors.push(`A quiz can have up to ${LIMITS.questions} questions. This one has ${n}.`);
  if (quiz.title.length > LIMITS.title) errors.push(`Keep the title under ${LIMITS.title} characters.`);
  quiz.questions.slice(0, LIMITS.questions).forEach((q, i) => {
    const at = `Question ${i + 1}: `;
    if (!q.q) errors.push(at + 'write the question.');
    if (q.options.length < 2) errors.push(at + 'give at least two answers.');
    if (q.options.length > LIMITS.options) errors.push(at + `use up to ${LIMITS.options} answers.`);
    if (q.options.some((o) => !o)) errors.push(at + 'fill in or remove the empty answer.');
    if (new Set(q.options.filter(Boolean).map((o) => o.toLowerCase())).size < q.options.filter(Boolean).length) errors.push(at + 'two answers are the same.');
    if (!(Number.isInteger(q.answer) && q.answer >= 0 && q.answer < q.options.length)) errors.push(at + 'mark the right answer.');
    if ([q.q, q.why, ...q.options].some((t) => t.length > LIMITS.text)) errors.push(at + `keep each text under ${LIMITS.text} characters.`);
  });
  return errors;
}

// Text format. A backslash at the start of a line keeps the next mark as plain text.
export function parseText(text) {
  const quiz = { title: '', questions: [] }, errors = []; let cur = null, start = 0;
  const finish = () => {
    if (!cur) return;
    if (cur.marked > 1) errors.push(`Line ${start}: this question has ${cur.marked} right answers. Mark only one with *.`);
    delete cur.marked; quiz.questions.push(cur); cur = null;
  };
  text.replace(/^\uFEFF/, '').split(/\r\n|\r|\n/).forEach((raw, i) => {
    const line = raw.trim(), m = /^([#*>-])\s*(.*)$/.exec(line);
    if (!line) { if (cur?.options.length) finish(); return; }
    if (!m || (m[1] === '#' && cur)) { // plain text starts or continues a question
      if (cur?.options.length) finish();
      if (!cur) { cur = { q: '', options: [], answer: -1, why: '', marked: 0 }; start = i + 1; }
      cur.q = clean(`${cur.q} ${m ? line : line.replace(/^\\(?=[\\#*>-])/, '')}`); return;
    }
    const value = clean(m[2]);
    if (m[1] === '#') { if (quiz.title || quiz.questions.length) errors.push(`Line ${i + 1}: only one title is allowed, before the first question.`); else quiz.title = value; return; }
    if (!cur) { errors.push(`Line ${i + 1}: write a question before "${m[1]}".`); return; }
    if (m[1] === '>') cur.why = clean(`${cur.why} ${value}`);
    else { if (m[1] === '*') { cur.marked++; if (cur.answer < 0) cur.answer = cur.options.length; } cur.options.push(value); }
  });
  finish();
  return { quiz, errors };
}
export function toText(quiz) {
  const out = quiz.title ? [`# ${quiz.title}`, ''] : [];
  for (const q of quiz.questions) {
    out.push(q.q.replace(/^(?=[\\#*>-])/, '\\'));
    q.options.forEach((o, i) => out.push(`${i === q.answer ? '*' : '-'} ${o}`));
    if (q.why) out.push(`> ${q.why}`);
    out.push('');
  }
  return out.join('\n').trimEnd() + '\n';
}

// Accepts unknown data and returns a clean quiz, or throws a plain message.
export function normalize(data) {
  if (!data || typeof data !== 'object' || !Array.isArray(data.questions)) throw new Error('This file is not a quiz. It needs a "questions" list.');
  return { title: clean(data.title), questions: data.questions.slice(0, LIMITS.questions + 1).map((q) => ({
    q: clean(q?.q), options: Array.isArray(q?.options) ? q.options.slice(0, LIMITS.options + 1).map(clean) : [], answer: Number.isInteger(q?.answer) ? q.answer : -1, why: clean(q?.why) })) };
}
export function fromJSON(text) {
  let d; try { d = JSON.parse(text); } catch { throw new Error('This file is not valid JSON.'); }
  return normalize(d);
}
export const toJSON = (quiz) => JSON.stringify(normalize(quiz), null, 2) + '\n';

export function encode(quiz) {
  const n = normalize(quiz), bytes = new TextEncoder().encode(JSON.stringify([n.title, ...n.questions.map((q) => [q.q, q.answer, q.why, ...q.options])]));
  let s = ''; for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return 'q1=' + btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export function decode(hash) {
  const h = hash.replace(/^#/, ''), bad = new Error('This quiz link is damaged or incomplete. Ask for it again, or for the JSON file.');
  if (!h.startsWith('q1=')) return null;
  if (h.length > LIMITS.link) throw new Error('This quiz link is too long to open.');
  let quiz;
  try {
    const bin = atob(h.slice(3).replace(/-/g, '+').replace(/_/g, '/')), [title, ...qs] = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(bin, (c) => c.charCodeAt(0))));
    quiz = normalize({ title, questions: qs.map(([q, answer, why, ...options]) => ({ q, answer, why, options })) });
  } catch { throw bad; }
  if (validate(quiz).length) throw bad;
  return quiz;
}
export function linkAdvice(length) {
  if (length > LIMITS.link) return { level: 'stop', text: `This link would be ${length.toLocaleString('en-US')} characters, which is too long to open. Share the JSON file instead.` };
  if (length > LINK_LONG) return { level: 'warn', text: `This link is ${length.toLocaleString('en-US')} characters. Many apps will cut it off. Share the JSON file instead.` };
  if (length > LINK_WARN) return { level: 'warn', text: `This link is ${length.toLocaleString('en-US')} characters. Some apps cut off long links, so test it first or share the JSON file.` };
  return { level: 'ok', text: `This link is ${length.toLocaleString('en-US')} characters.` };
}
export function score(quiz, picks) {
  const right = quiz.questions.filter((q, i) => picks[i] === q.answer).length, total = quiz.questions.length;
  return { right, total, percent: total ? Math.round(right / total * 100) : 0 };
}
