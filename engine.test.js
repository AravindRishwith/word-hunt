'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const Engine = require('../engine.js');
const words = require('../words.js');

const dictionary = Engine.normalizeWords(words);
const trie = Engine.buildTrie(dictionary);
const starter = Engine.parseBoard('catsdogupennrain');

test('starter vocabulary is expanded, unique, everyday and limited to short words', () => {
  assert.ok(dictionary.length >= 1080, `expected at least 1080 words, received ${dictionary.length}`);
  assert.equal(new Set(dictionary.map(item => item.word)).size, dictionary.length);
  assert.ok(dictionary.every(item => /^[a-z]{3,8}$/.test(item.word)));
  for (const word of ['cat', 'dog', 'sun', 'rain', 'water', 'elephant', 'giraffe', 'glass', 'plate', 'umbrella', 'shark', 'dolphin', 'pen', 'mango', 'idli', 'dosa', 'roti', 'chai', 'poha', 'auto', 'bus', 'school', 'cricket', 'holi', 'diwali', 'rangoli', 'trace', 'sambar', 'upma', 'peacock', 'football', 'teeth', 'notebook', 'market', 'aloo', 'chapati', 'bhindi', 'jalebi', 'tiffin', 'neem', 'tulsi', 'amma', 'appa', 'didi', 'lunchbox', 'alphabet', 'zero']) {
    assert.ok(dictionary.some(item => item.word === word), `${word} should be in the starter collection`);
  }
  for (const word of ['aback', 'abashed', 'abductor', 'ablution', 'zymurgy', 'quizzical']) {
    assert.ok(!dictionary.some(item => item.word === word), `${word} should not appear in the beginner list`);
  }
});

test('board parser accepts exactly sixteen letters and ignores separators', () => {
  assert.deepEqual(Engine.parseBoard('cats dogu penn rain'), [...'catsdogupennrain']);
  assert.equal(Engine.parseBoard('too short'), null);
  assert.equal(Engine.parseBoard('abcdefghijklmnopq'), null);
});

test('word normalizer removes punctuation, duplicates and unsupported lengths', () => {
  assert.deepEqual(Engine.normalizeWords(['Cat', 'cat', 'Dog', 'dog', 'ok', 'unnecessarilylong']), [
    { word: 'cat', category: 'Everyday words', hint: 'Think of a word you know from everyday life.' },
    { word: 'dog', category: 'Everyday words', hint: 'Think of a word you know from everyday life.' }
  ]);
});

test('trie and board solver find connected words on the starter board', () => {
  const result = Engine.solveBoard(trie, starter, 3);
  for (const word of ['cat', 'dog', 'sun', 'rain', 'pen']) assert.ok(result.words.has(word), `${word} should be findable`);
  assert.ok(result.list.length >= 10);
  assert.ok(result.visits > 0);
  assert.ok(result.cuts > 0);
});

test('path finder uses neighbouring squares and never repeats a square', () => {
  assert.deepEqual(Engine.findPath(starter, 'cat'), [0, 1, 2]);
  assert.deepEqual(Engine.findPath(starter, 'dog'), [4, 5, 6]);
  assert.ok(Engine.findPath(starter, 'sun'));
  assert.ok(!Engine.findPath(starter, 'catcat'));
});

test('search-step trace includes paths, found words and dead ends', () => {
  const trace = Engine.makeSearchSteps(trie, starter, 3, 5000);
  assert.ok(trace.steps.length > 0);
  assert.ok(trace.steps.some(step => step.kind === 'cut'));
  assert.ok(trace.steps.some(step => step.kind === 'word' && step.word === 'cat'));
  assert.ok(trace.found >= 1);
});

test('three scoring styles return predictable child-friendly points', () => {
  assert.equal(Engine.scoreWord('cat', 'stars'), 10);
  assert.equal(Engine.scoreWord('mango', 'stars'), 30);
  assert.equal(Engine.scoreWord('mango', 'letters'), 5);
  assert.equal(Engine.scoreWord('elephant', 'classic'), 5);
});

test('board rotation and shuffle preserve all sixteen letters', () => {
  const rotated = Engine.rotateBoard(starter);
  const shuffled = Engine.shuffleBoard(starter, Engine.seededRandom(42));
  assert.equal(rotated.length, 16);
  assert.equal(shuffled.length, 16);
  assert.deepEqual([...rotated].sort(), [...starter].sort());
  assert.deepEqual([...shuffled].sort(), [...starter].sort());
});

test('seeded random boards are repeatable', () => {
  assert.deepEqual(Engine.randomBoard(Engine.seededRandom(123)), Engine.randomBoard(Engine.seededRandom(123)));
});

test('board generator can reach a useful starter target', () => {
  const generated = Engine.generateBoard(trie, { minWords: 8, minLength: 3, maxTries: 1200, random: Engine.seededRandom(1) });
  assert.equal(generated.passed, true);
  assert.ok(generated.count >= 8);
  assert.equal(generated.board.length, 16);
});


test('word length is counted from the actual spelling, including TRACE as five letters', () => {
  const board = [...'traxxxcxxxexxxxx'];
  const path = Engine.findPath(board, 'trace');
  assert.deepEqual(path, [0, 1, 2, 6, 10]);
  assert.equal(path.length, 'trace'.length);
  assert.equal('trace'.length, 5);
});

test('exact-length mode includes only words with exactly the requested number of letters', () => {
  const board = [...'traxxxcxxxexxxxx'];
  const exactFive = Engine.solveBoard(trie, board, 5, 'exact');
  assert.ok(exactFive.words.has('trace'));
  assert.ok(exactFive.list.every(item => item.word.length === 5));
  assert.ok(!Engine.wordLengthAllowed('traces', 5, 'exact'));
  assert.ok(Engine.wordLengthAllowed('traces', 5, 'atleast'));
});

test('path validation checks spelling order, adjacency, bounds and no reused tile', () => {
  const board = [...'traxxxcxxxexxxxx'];
  assert.equal(Engine.isValidPath(board, 'trace', [0, 1, 2, 6, 10]), true);
  assert.equal(Engine.isValidPath(board, 'trace', [0, 2, 1, 6, 10]), false);
  assert.equal(Engine.isValidPath(board, 'trace', [0, 1, 2, 6, 6]), false);
  assert.equal(Engine.isValidPath(board, 'trace', [0, 1, 2, 15, 10]), false);
  assert.equal(Engine.isValidPath(board, 'traces', [0, 1, 2, 6, 10]), false);
});

test('incremental board generator yields between batches and returns an exact final attempt count', () => {
  const generator = Engine.createBoardGenerator(trie, {
    minWords: 99999,
    minLength: 3,
    maxTries: 5,
    random: Engine.seededRandom(2026)
  });
  const first = generator.step(2);
  assert.equal(first.done, false);
  assert.equal(first.attempts, 2);
  const second = generator.step(2);
  assert.equal(second.done, false);
  assert.equal(second.attempts, 4);
  const third = generator.step(2);
  assert.equal(third.done, true);
  assert.equal(third.attempts, 5);
  assert.ok(third.result.tries <= 5);
  assert.ok(third.result.tries > 0);
  assert.equal(third.result.passed, false);
});

test('solver never reuses a square and only returns words meeting the minimum length', () => {
  const result = Engine.solveBoard(trie, starter, 5);
  assert.ok(result.list.every(item => item.word.length >= 5));
  for (const item of result.list) {
    assert.equal(item.path.length, item.word.length);
    assert.equal(new Set(item.path).size, item.path.length);
    for (let i = 1; i < item.path.length; i++) {
      assert.ok(Engine.NEIGHBOURS[item.path[i - 1]].includes(item.path[i]));
    }
  }
});
