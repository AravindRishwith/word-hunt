/* Word Hunt: board, dictionary and search logic. No DOM code here. */
(function (root) {
  'use strict';

  const SIZE = 4;
  const CELL_COUNT = SIZE * SIZE;
  const DIRECTIONS = [];
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dr !== 0 || dc !== 0) DIRECTIONS.push([dr, dc]);
    }
  }

  const NEIGHBOURS = Array.from({ length: CELL_COUNT }, (_, index) => {
    const row = Math.floor(index / SIZE);
    const col = index % SIZE;
    const list = [];
    for (const [dr, dc] of DIRECTIONS) {
      const r = row + dr;
      const c = col + dc;
      if (r >= 0 && r < SIZE && c >= 0 && c < SIZE) list.push(r * SIZE + c);
    }
    return list;
  });

  const FREQUENCY = {
    a: 8.2, b: 1.5, c: 2.8, d: 4.3, e: 12.0, f: 2.2, g: 2.0, h: 6.1,
    i: 7.0, j: 0.2, k: 0.8, l: 4.0, m: 2.4, n: 6.7, o: 7.5, p: 1.9,
    q: 0.1, r: 6.0, s: 6.3, t: 9.1, u: 2.8, v: 1.0, w: 2.4, x: 0.2,
    y: 2.0, z: 0.1
  };

  const SCORING = {
    stars: { name: 'Star points', points: n => n <= 2 ? 0 : n === 3 ? 10 : n === 4 ? 20 : n === 5 ? 30 : 50 },
    classic: { name: 'Classic', points: n => n <= 2 ? 0 : n === 3 ? 1 : n === 4 ? 1 : n === 5 ? 2 : n === 6 ? 3 : 5 },
    letters: { name: 'One per letter', points: n => n }
  };

  function parseBoard(value) {
    const letters = String(value || '').toLowerCase().replace(/[^a-z]/g, '');
    return letters.length === CELL_COUNT ? [...letters] : null;
  }

  function normalizeWords(words) {
    const source = Array.isArray(words) ? words : String(words || '').split(/[\s,;]+/);
    const map = new Map();
    for (const entry of source) {
      const raw = typeof entry === 'string' ? entry : entry && entry.word;
      const word = String(raw || '').trim().toLowerCase();
      if (!/^[a-z]{3,8}$/.test(word)) continue;
      if (!map.has(word)) {
        const meta = typeof entry === 'object' && entry ? entry : {};
        map.set(word, {
          word,
          category: meta.category || 'Everyday words',
          hint: meta.hint || 'Think of a word you know from everyday life.'
        });
      }
    }
    return [...map.values()].sort((a, b) => a.word.localeCompare(b.word));
  }

  function wordLengthAllowed(word, targetLength = 3, lengthMode = 'atleast') {
    const length = typeof word === 'number' ? word : String(word || '').length;
    const target = Math.max(3, Number(targetLength) || 3);
    return lengthMode === 'exact' ? length === target : length >= target;
  }

  function buildTrie(words) {
    const rootNode = { next: Object.create(null), word: null };
    const normalized = normalizeWords(words);
    for (const item of normalized) {
      let node = rootNode;
      for (const letter of item.word) {
        if (!node.next[letter]) node.next[letter] = { next: Object.create(null), word: null };
        node = node.next[letter];
      }
      node.word = item.word;
    }
    return { root: rootNode, size: normalized.length, words: normalized };
  }

  function solveBoard(trie, board, minLength = 3, lengthMode = 'atleast') {
    if (!Array.isArray(board) || board.length !== CELL_COUNT) throw new TypeError('A board must contain exactly 16 letters.');
    const found = new Map();
    let visits = 0;
    let cuts = 0;
    const path = [];

    function visit(square, node, usedMask) {
      const letter = board[square];
      const child = node.next[letter];
      if (!child) { cuts++; return; }
      visits++;
      path.push(square);
      if (child.word && wordLengthAllowed(child.word, minLength, lengthMode)) found.set(child.word, path.slice());
      // In exact-length mode, deeper paths cannot produce an accepted word.
      if (lengthMode === 'exact' && path.length >= minLength) {
        path.pop();
        return;
      }
      const nextMask = usedMask | (1 << square);
      for (const nextSquare of NEIGHBOURS[square]) {
        if ((nextMask & (1 << nextSquare)) === 0) visit(nextSquare, child, nextMask);
      }
      path.pop();
    }

    for (let square = 0; square < CELL_COUNT; square++) visit(square, trie.root, 0);
    const sorted = [...found.entries()].sort((a, b) => a[0].length - b[0].length || a[0].localeCompare(b[0]));
    return { words: found, list: sorted.map(([word, route]) => ({ word, path: route })), visits, cuts, longest: sorted.reduce((max, [word]) => Math.max(max, word.length), 0) };
  }

  function findPath(board, word) {
    const target = String(word || '').toLowerCase();
    if (!target || target.length > CELL_COUNT) return null;
    const path = [];
    function visit(square, index, usedMask) {
      if (board[square] !== target[index]) return false;
      path.push(square);
      if (index === target.length - 1) return true;
      const nextMask = usedMask | (1 << square);
      for (const nextSquare of NEIGHBOURS[square]) {
        if ((nextMask & (1 << nextSquare)) === 0 && visit(nextSquare, index + 1, nextMask)) return true;
      }
      path.pop();
      return false;
    }
    for (let square = 0; square < CELL_COUNT; square++) {
      if (visit(square, 0, 0)) return path.slice();
    }
    return null;
  }

  function isValidPath(board, word, path) {
    const target = String(word || '').toLowerCase();
    if (!Array.isArray(board) || board.length !== CELL_COUNT || !Array.isArray(path)) return false;
    if (!target || path.length !== target.length || new Set(path).size !== path.length) return false;
    for (let i = 0; i < path.length; i++) {
      const square = path[i];
      if (!Number.isInteger(square) || square < 0 || square >= CELL_COUNT) return false;
      if (String(board[square]).toLowerCase() !== target[i]) return false;
      if (i > 0 && !NEIGHBOURS[path[i - 1]].includes(square)) return false;
    }
    return true;
  }

  function makeSearchSteps(trie, board, minLength = 3, maxSteps = 5000, lengthMode = 'atleast') {
    const steps = [];
    const found = new Set();
    const path = [];
    function visit(square, node, usedMask) {
      if (steps.length >= maxSteps) return;
      const letter = board[square];
      const child = node.next[letter];
      if (!child) {
        steps.push({ path: path.concat(square), kind: 'cut', letter });
        return;
      }
      path.push(square);
      const isAcceptedWord = child.word && wordLengthAllowed(child.word, minLength, lengthMode);
      steps.push({ path: path.slice(), kind: isAcceptedWord ? 'word' : 'path', word: isAcceptedWord ? child.word : '' });
      if (isAcceptedWord) found.add(child.word);
      if (lengthMode === 'exact' && path.length >= minLength) {
        path.pop();
        return;
      }
      const nextMask = usedMask | (1 << square);
      for (const nextSquare of NEIGHBOURS[square]) {
        if (steps.length >= maxSteps) break;
        if ((nextMask & (1 << nextSquare)) === 0) visit(nextSquare, child, nextMask);
      }
      path.pop();
    }
    for (let square = 0; square < CELL_COUNT && steps.length < maxSteps; square++) visit(square, trie.root, 0);
    return { steps, found: found.size, total: steps.length };
  }

  function seededRandom(seed) {
    let value = seed >>> 0;
    return function () {
      value += 0x6D2B79F5;
      let t = value;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function randomBoard(random = Math.random, mix = 'everyday') {
    const letters = Object.keys(FREQUENCY);
    const weights = letters.map(letter => {
      let weight = FREQUENCY[letter];
      if (mix === 'vowels' && 'aeiou'.includes(letter)) weight *= 1.8;
      if (mix === 'simple' && 'bcdfghjklmnprstvw'.includes(letter)) weight *= 1.15;
      return weight;
    });
    const total = weights.reduce((sum, weight) => sum + weight, 0);
    const cumulative = [];
    let running = 0;
    for (const weight of weights) { running += weight; cumulative.push(running); }
    const board = [];
    for (let i = 0; i < CELL_COUNT; i++) {
      const pick = random() * total;
      let j = 0;
      while (j < cumulative.length - 1 && cumulative[j] < pick) j++;
      board.push(letters[j]);
    }
    return board;
  }

  // A resumable generator lets the browser yield between small batches instead
  // of freezing the page while thousands of candidate boards are checked.
  function createBoardGenerator(trie, options = {}) {
    const minWords = Math.max(1, Number(options.minWords) || 8);
    const minLength = Math.max(3, Number(options.minLength) || 3);
    const lengthMode = options.lengthMode === 'exact' ? 'exact' : 'atleast';
    const minLongest = Math.max(0, Number(options.minLongest) || 0);
    const maxTries = Math.max(1, Number(options.maxTries) || 1500);
    const random = options.random || Math.random;
    const mix = options.mix || 'everyday';
    let attempt = 0;
    let best = null;
    let done = false;
    let result = null;

    function step(batchSize = 12) {
      if (done) return { done, result, best, attempts: attempt };
      const batch = Math.max(1, Math.min(100, Number(batchSize) || 12));
      for (let i = 0; i < batch && attempt < maxTries; i++) {
        attempt++;
        const board = randomBoard(random, mix);
        const solved = solveBoard(trie, board, minLength, lengthMode);
        const passes = solved.list.length >= minWords && solved.longest >= minLongest;
        const candidate = { board, count: solved.list.length, longest: solved.longest, tries: attempt, passed: passes };
        if (!best || candidate.count > best.count || (candidate.count === best.count && candidate.longest > best.longest)) best = candidate;
        if (passes) {
          result = candidate;
          done = true;
          break;
        }
      }
      if (!done && attempt >= maxTries) {
        result = best;
        done = true;
      }
      return { done, result, best, attempts: attempt };
    }

    return { step, get done() { return done; }, get result() { return result; }, get attempts() { return attempt; } };
  }

  function generateBoard(trie, options = {}) {
    const generator = createBoardGenerator(trie, options);
    let status;
    do { status = generator.step(100); } while (!status.done);
    return status.result;
  }

  function scoreWord(word, scheme = 'stars') {
    return (SCORING[scheme] || SCORING.stars).points(String(word || '').length);
  }

  function rotateBoard(board) {
    const turned = [];
    for (let row = 0; row < SIZE; row++) {
      for (let col = 0; col < SIZE; col++) turned.push(board[(SIZE - 1 - col) * SIZE + row]);
    }
    return turned;
  }

  function shuffleBoard(board, random = Math.random) {
    const next = board.slice();
    for (let i = next.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [next[i], next[j]] = [next[j], next[i]];
    }
    return next;
  }

  const api = {
    SIZE, CELL_COUNT, NEIGHBOURS, SCORING,
    parseBoard, normalizeWords, buildTrie, solveBoard, findPath, isValidPath, wordLengthAllowed,
    makeSearchSteps, seededRandom, randomBoard, createBoardGenerator, generateBoard,
    scoreWord, rotateBoard, shuffleBoard
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.WordHuntEngine = api;
})(typeof window !== 'undefined' ? window : globalThis);
