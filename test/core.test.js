import test from 'node:test';
import assert from 'node:assert/strict';
import { parseText, toText, validate, encode, decode, fromJSON, toJSON, linkAdvice, score, LIMITS } from '../core.js';
const Q = (o = {}) => ({ q: 'One?', options: ['a', 'b'], answer: 1, why: '', ...o });
const quiz = { title: 'Test', questions: [Q(), Q({ q: '- starts with a dash', why: 'Because <b>& "quotes"' }), Q({ q: '\\ back', options: ['é', '日本 🎈', '#3', '- x', '* y'], answer: 4 })] };

test('parses title, questions, answers and notes', () => {
  const r = parseText('# Capitals\n\nCapital of France?\n* Paris\n- Rome\n> On the Seine.\n\nTwo plus\ntwo?\n- 3\n* 4');
  assert.deepEqual(r.errors, []); assert.equal(r.quiz.title, 'Capitals');
  assert.deepEqual(r.quiz.questions, [{ q: 'Capital of France?', options: ['Paris', 'Rome'], answer: 0, why: 'On the Seine.' }, { q: 'Two plus two?', options: ['3', '4'], answer: 1, why: '' }]);
});
test('blank lines between questions are optional, and Windows line ends work', () => {
  const r = parseText('A?\r\n* 1\r\n- 2\r\nB?\r\n- 1\r\n* 2'); assert.equal(r.quiz.questions.length, 2); assert.equal(r.quiz.questions[1].answer, 1);
});
test('text round trip keeps tricky characters', () => { const r = parseText(toText(quiz)); assert.deepEqual(r.errors, []); assert.deepEqual(r.quiz, quiz); });
test('text errors name the line', () => {
  assert.match(parseText('* lost').errors[0], /Line 1/); assert.match(parseText('A?\n* 1\n* 2').errors[0], /2 right answers/); assert.match(parseText('A?\n* 1\n- 2\n\n# Late').errors[0], /Line 5/);
});
test('link round trip works with unicode and long quizzes', () => {
  assert.deepEqual(decode('#' + encode(quiz)), quiz); assert.match(encode(quiz), /^q1=[\w-]+$/);
  const big = { title: '', questions: Array.from({ length: 150 }, (_, i) => Q({ q: 'é'.repeat(200) + i })) }; assert.deepEqual(decode(encode(big)), big);
});
test('damaged links give a plain message, other hashes are ignored', () => {
  assert.equal(decode('#top'), null); assert.equal(decode(''), null);
  const h = encode(quiz); for (const x of [h.slice(0, -9), 'q1=', 'q1=%%%', 'q1=' + btoa('[1,2]'), 'q1=' + btoa('{}'), 'q1=' + btoa('["t",["q",9,"","a","b"]]')]) assert.throws(() => decode(x), /damaged/);
  assert.throws(() => decode('q1=' + 'a'.repeat(LIMITS.link)), /too long/);
});
test('JSON round trip, and hostile JSON is cleaned or refused', () => {
  assert.deepEqual(fromJSON(toJSON(quiz)), quiz); assert.throws(() => fromJSON('nope'), /valid JSON/); assert.throws(() => fromJSON('[]'), /not a quiz/); assert.throws(() => fromJSON('null'), /not a quiz/);
  const r = fromJSON('{"title":5,"questions":[null,{"q":["x"],"options":[1,"ok"],"answer":"0"}]}');
  assert.deepEqual(r, { title: '', questions: [{ q: '', options: [], answer: -1, why: '' }, { q: '', options: ['', 'ok'], answer: -1, why: '' }] }); assert.ok(validate(r).length);
});
test('validation catches each problem', () => {
  const e = (q) => validate({ title: '', questions: [Q(q)] }).join(' ');
  assert.equal(e({}), ''); assert.match(e({ q: '' }), /write the question/); assert.match(e({ options: ['a'], answer: 0 }), /two answers/); assert.match(e({ options: ['a', ''] }), /empty/);
  assert.match(e({ options: ['a', 'A'] }), /same/); assert.match(e({ answer: -1 }), /mark the right/); assert.match(e({ q: 'x'.repeat(1001) }), /under 1000/); assert.match(e({ options: [...'abcdefghi'] }), /up to 8/);
  assert.match(validate({ title: '', questions: [] })[0], /at least one/); assert.match(validate({ title: '', questions: Array(201).fill(Q()) })[0], /up to 200/);
});
test('link advice steps up with size', () => { assert.deepEqual([500, 2001, 8001, 200001].map((n) => linkAdvice(n).level), ['ok', 'warn', 'warn', 'stop']); });
test('scores count unanswered as wrong', () => { assert.deepEqual(score(quiz, [1, 0]), { right: 1, total: 3, percent: 33 }); assert.equal(score({ questions: [] }, []).percent, 0); });
