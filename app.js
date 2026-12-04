/* Word Hunt - browser interface and playful learning features. */
(function () {
  'use strict';

  const Engine = window.WordHuntEngine;
  const $ = id => document.getElementById(id);
  const START_BOARD = 'catsdogupennrain'; // 16 letters with friendly words on it
  const STORAGE_KEY = 'word-hunt-progress-v1';
  const MIN_WORDS_TO_GENERATE = 8;
  const BADGES = [
    { id: 'first', icon: '🌱', title: 'First Find', note: 'Save your first word', test: p => p.words.length >= 1 },
    { id: 'five', icon: '🌼', title: 'Little Collector', note: 'Save 5 words', test: p => p.words.length >= 5 },
    { id: 'ten', icon: '🌳', title: 'Word Explorer', note: 'Save 10 words', test: p => p.words.length >= 10 },
    { id: 'stars', icon: '⭐', title: 'Star Saver', note: 'Earn 100 points', test: p => p.points >= 100 },
    { id: 'topics', icon: '🦋', title: 'Topic Hopper', note: 'Save words from 5 topics', test: p => new Set(p.words.map(w => w.category)).size >= 5 },
    { id: 'round', icon: '🏅', title: 'Brave Player', note: 'Finish a timed round', test: p => p.rounds >= 1 }
  ];

  const solvedCache = new Map();
  let dictionaryRevision = 0;
  let audioContext = null;
  let pathSvgParts = null;

  const state = {
    words: Engine.normalizeWords(window.WORD_HUNT_WORDS || []),
    wordMap: new Map(),
    trie: null,
    board: Engine.parseBoard(START_BOARD),
    solutions: null,
    mode: 'explore',
    minLength: 3,
    lengthMode: 'atleast',
    scoring: 'stars',
    undo: [],
    selectedPath: [],
    selectedWord: '',
    selectedMeta: null,
    foundOnBoard: new Set(),
    dragging: false,
    dragPointer: null,
    didMove: false,
    pendingPath: [],
    latestPointer: null,
    previousPointer: null,
    moveFrame: 0,
    tiles: [],
    tileGeometry: { centres: [], hitBoxes: [], width: 0, height: 0 },
    generationToken: 0,
    hintTarget: '',
    hintStep: 0,
    round: { active: false, duration: 60, remaining: 60, score: 0, found: new Set(), timer: null, hints: 0 },
    watch: { steps: [], index: 0, timer: null, found: new Set() },
    generator: { board: null, boards: [], selectedIndex: 0, timer: null, cancel: false },
    garden: loadGarden(),
    sound: false,
    toastTimer: null,
    dictionaryCategory: 'all'
  };

  state.wordMap = new Map(state.words.map(item => [item.word, item]));

  function loadGarden() {
    try {
      const value = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
      return {
        words: Array.isArray(value.words) ? value.words.filter(item => item && typeof item.word === 'string') : [],
        points: Number(value.points) || 0,
        rounds: Number(value.rounds) || 0,
        bestScore: Number(value.bestScore) || 0,
        badges: Array.isArray(value.badges) ? value.badges : []
      };
    } catch (_) {
      return { words: [], points: 0, rounds: 0, bestScore: 0, badges: [] };
    }
  }

  function saveGarden() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state.garden)); } catch (_) { /* Private browsing may block storage. */ }
  }

  function metaFor(word) {
    return state.wordMap.get(word) || { word, category: 'Everyday words', hint: 'A word from your own word collection.' };
  }

  function wordLengthAllowed(word) {
    return Engine.wordLengthAllowed(word, state.minLength, state.lengthMode);
  }

  function lengthRuleText() {
    return state.lengthMode === 'exact'
      ? `exactly ${state.minLength} letters`
      : `${state.minLength} or more letters`;
  }

  function lengthError(word) {
    if (state.lengthMode === 'exact' && word.length > state.minLength) {
      return `${word.toUpperCase()} has ${word.length} letters. This hunt needs exactly ${state.minLength}.`;
    }
    return `${word.toUpperCase()} has ${word.length} letters. This hunt needs ${lengthRuleText()}.`;
  }

  function say(message, delay = 2400) {
    const toast = $('toast');
    toast.textContent = message;
    toast.classList.add('show');
    clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(() => toast.classList.remove('show'), delay);
  }

  function showWordFeedback(kind, title, detail, word = '') {
    const panel = $('wordFeedback');
    if (!panel) return;
    panel.className = `word-feedback ${kind}`;
    $('feedbackIcon').textContent = kind === 'correct' ? '✓' : kind === 'error' ? '!' : kind === 'duplicate' ? '↻' : kind === 'hint' ? '💡' : '✦';
    $('feedbackTitle').textContent = title;
    $('feedbackDetail').textContent = detail;
    $('feedbackLength').textContent = word ? `${word.length} ${word.length === 1 ? 'LETTER' : 'LETTERS'}` : 'WORD HUNT';
  }

  function getBoardSolutions() {
    const key = `${dictionaryRevision}|${state.board.join('')}|${state.minLength}|${state.lengthMode}`;
    if (solvedCache.has(key)) {
      const cached = solvedCache.get(key);
      solvedCache.delete(key);
      solvedCache.set(key, cached);
      return cached;
    }
    const result = Engine.solveBoard(state.trie, state.board, state.minLength, state.lengthMode);
    solvedCache.set(key, result);
    if (solvedCache.size > 64) solvedCache.delete(solvedCache.keys().next().value);
    return result;
  }

  function playTone(kind = 'good') {
    if (!state.sound) return;
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    try {
      if (!audioContext) audioContext = new Audio();
      const context = audioContext;
      if (context.state === 'suspended') context.resume();
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      const base = kind === 'bad' ? 180 : kind === 'badge' ? 660 : 520;
      oscillator.type = 'sine';
      oscillator.frequency.setValueAtTime(base, context.currentTime);
      oscillator.frequency.exponentialRampToValueAtTime(base * (kind === 'bad' ? .72 : 1.45), context.currentTime + .13);
      gain.gain.setValueAtTime(.001, context.currentTime);
      gain.gain.exponentialRampToValueAtTime(.055, context.currentTime + .015);
      gain.gain.exponentialRampToValueAtTime(.001, context.currentTime + .22);
      oscillator.connect(gain).connect(context.destination);
      oscillator.start();
      oscillator.stop(context.currentTime + .23);
    } catch (_) { /* Audio is optional. */ }
  }

  function celebrate(amount = 18) {
    const layer = $('celebrationLayer');
    layer.innerHTML = '';
    for (let i = 0; i < amount; i++) {
      const piece = document.createElement('i');
      piece.className = 'confetti-piece';
      piece.style.left = `${Math.random() * 100}%`;
      piece.style.setProperty('--drift', `${Math.round(Math.random() * 180 - 90)}px`);
      piece.style.animationDelay = `${Math.random() * .28}s`;
      layer.append(piece);
    }
    setTimeout(() => { layer.innerHTML = ''; }, 2200);
  }

  function updateBadges() {
    const unlocked = new Set(state.garden.badges);
    let gained = false;
    for (const badge of BADGES) {
      if (!unlocked.has(badge.id) && badge.test(state.garden)) {
        unlocked.add(badge.id);
        gained = true;
        say(`New badge unlocked: ${badge.title}!`);
        playTone('badge');
      }
    }
    state.garden.badges = [...unlocked];
    saveGarden();
    renderGarden();
    if (gained) celebrate(24);
  }

  function renderGarden() {
    $('gardenCount').textContent = state.garden.words.length;
    $('totalPoints').textContent = state.garden.points;
    $('gardenEncouragement').textContent = state.garden.words.length ? 'Look at your growing collection!' : 'Your first word is waiting!';
    const planted = $('plantedWords');
    planted.innerHTML = '';
    if (!state.garden.words.length) {
      planted.innerHTML = '<div class="garden-empty"><span>🌱</span><b>Your word collection starts with one word.</b><p>Find a word and tap the + button to save it here.</p></div>';
    } else {
      state.garden.words.slice().sort((a, b) => a.word.localeCompare(b.word)).forEach(item => {
        const card = document.createElement('div');
        card.className = 'planted-word';
        card.innerHTML = `<span class="plant-dot">✿</span><b>${item.word}</b><small>${item.category}</small>`;
        const remove = document.createElement('button');
        remove.type = 'button'; remove.textContent = '×'; remove.title = `Remove ${item.word} from your word collection`;
        remove.addEventListener('click', () => {
          state.garden.words = state.garden.words.filter(entry => entry.word !== item.word);
          saveGarden(); renderGarden(); updateBadges();
          say(`${item.word.toUpperCase()} was removed from your collection.`);
        });
        card.append(remove);
        planted.append(card);
      });
    }
    const badgeGrid = $('badgeGrid');
    badgeGrid.innerHTML = '';
    for (const badge of BADGES) {
      const item = document.createElement('div');
      item.className = `badge-item${state.garden.badges.includes(badge.id) ? ' earned' : ''}`;
      item.innerHTML = `<span>${badge.icon}</span><b>${badge.title}</b><small>${badge.note}</small>`;
      badgeGrid.append(item);
    }
  }

  function plantWord(word) {
    if (!word) return;
    if (state.garden.words.some(item => item.word === word)) {
      say(`${word.toUpperCase()} is already in your collection.`);
      return;
    }
    const meta = metaFor(word);
    state.garden.words.push({ word, category: meta.category });
    saveGarden();
    renderGarden();
    updateBadges();
    $('learnSelected').disabled = true;
    $('learnSelected').textContent = '✓';
    say(`${word.toUpperCase()} has been added to your collection!`);
    playTone('good');
    celebrate(7);
  }

  function updateBadgesFromProgress() {
    const earned = new Set(state.garden.badges);
    for (const badge of BADGES) if (!earned.has(badge.id) && badge.test(state.garden)) earned.add(badge.id);
    state.garden.badges = [...earned];
    saveGarden();
    renderGarden();
  }

  function score(word) { return Engine.scoreWord(word, state.scoring); }

  function scoreLabel() {
    return state.scoring === 'classic' ? 'classic points' : state.scoring === 'letters' ? 'letter points' : 'star points';
  }

  function updateProgress() {
    $('roundScore').textContent = state.round.score;
    $('roundScoreLabel').textContent = scoreLabel();
    $('roundWords').textContent = `${state.round.found.size} ${state.round.found.size === 1 ? 'word' : 'words'} found`;
    $('totalPoints').textContent = state.garden.points;
  }

  function updateSpelling(word = '', note = 'Letters will appear here') {
    $('currentWord').textContent = word ? word.toUpperCase() : 'TAP OR TRACE';
    $('spellHint').textContent = word ? note : 'Letters will appear here';
    $('currentLength').textContent = word ? `${word.length} ${word.length === 1 ? 'LETTER' : 'LETTERS'}` : 'READY';
  }

  // Read tile positions once after layout changes, not for every pointer movement.
  // This avoids repeated layout reads while a child traces across the board.
  function refreshTileGeometry() {
    const stage = $('boardStage');
    const base = stage.getBoundingClientRect();
    const centres = [];
    const hitBoxes = [];
    // Measure each tile once. Coordinates are stored relative to the stage so
    // scrolling the document does not make the cached hit areas go stale.
    for (const tile of state.tiles) {
      const rect = tile.getBoundingClientRect();
      const left = rect.left - base.left;
      const top = rect.top - base.top;
      centres.push({ x: left + rect.width / 2, y: top + rect.height / 2, size: rect.width });
      hitBoxes.push({ left, right: left + rect.width, top, bottom: top + rect.height, index: Number(tile.dataset.index) });
    }
    state.tileGeometry = { width: stage.clientWidth, height: stage.clientHeight, centres, hitBoxes };
  }

  function tileCentres(path) {
    if (state.tileGeometry.centres.length !== state.tiles.length) refreshTileGeometry();
    return path.map(index => {
      const centre = state.tileGeometry.centres[index];
      return centre ? [centre.x, centre.y, centre.size] : null;
    }).filter(Boolean);
  }

  function ensurePathSvgParts() {
    if (pathSvgParts) return pathSvgParts;
    const layer = $('pathLayer');
    const ns = 'http://www.w3.org/2000/svg';
    const line = document.createElementNS(ns, 'path');
    line.setAttribute('class', 'route');
    const start = document.createElementNS(ns, 'circle');
    start.setAttribute('class', 'route-dot');
    const arrow = document.createElementNS(ns, 'polygon');
    arrow.setAttribute('fill', '#c5a04b');
    layer.replaceChildren(line, start, arrow);
    pathSvgParts = { line, start, arrow };
    return pathSvgParts;
  }

  function drawPath(path = []) {
    const layer = $('pathLayer');
    const stage = $('boardStage');
    const parts = ensurePathSvgParts();
    const width = state.tileGeometry.width || stage.clientWidth;
    const height = state.tileGeometry.height || stage.clientHeight;
    layer.setAttribute('viewBox', `0 0 ${width} ${height}`);
    if (!path.length) {
      parts.line.setAttribute('d', '');
      parts.start.setAttribute('opacity', '0');
      parts.arrow.setAttribute('opacity', '0');
      return;
    }
    const centres = tileCentres(path);
    if (!centres.length) {
      parts.line.setAttribute('d', '');
      parts.start.setAttribute('opacity', '0');
      parts.arrow.setAttribute('opacity', '0');
      return;
    }
    const fmt = n => Number(n).toFixed(1);
    const d = centres.map((point, index) => `${index ? 'L' : 'M'} ${fmt(point[0])} ${fmt(point[1])}`).join(' ');
    const lineWidth = Math.max(3, Math.min(centres[0][2] * .085, 4.5));
    parts.line.setAttribute('d', d);
    parts.line.setAttribute('stroke-width', String(lineWidth));
    parts.start.setAttribute('cx', fmt(centres[0][0]));
    parts.start.setAttribute('cy', fmt(centres[0][1]));
    parts.start.setAttribute('r', fmt(lineWidth * 1.05));
    parts.start.setAttribute('opacity', '1');
    if (centres.length > 1) {
      const [x2, y2] = centres[centres.length - 1];
      const [x1, y1] = centres[centres.length - 2];
      const angle = Math.atan2(y2 - y1, x2 - x1);
      const size = lineWidth * 2.05;
      const point = a => `${fmt(x2 + Math.cos(a) * size)},${fmt(y2 + Math.sin(a) * size)}`;
      parts.arrow.setAttribute('points', `${point(angle)} ${point(angle + 2.58)} ${point(angle - 2.58)}`);
      parts.arrow.setAttribute('opacity', '1');
    } else {
      parts.arrow.setAttribute('opacity', '0');
    }
  }

  function renderBoard() {
    const board = $('board');
    board.innerHTML = '';
    state.board.forEach((letter, index) => {
      const tile = document.createElement('button');
      tile.type = 'button';
      tile.className = 'tile';
      tile.dataset.index = String(index);
      tile.textContent = letter.toUpperCase();
      tile.setAttribute('aria-label', `Row ${Math.floor(index / 4) + 1}, column ${(index % 4) + 1}: ${letter.toUpperCase()}`);
      board.append(tile);
    });
    state.tiles = Array.from(board.children);
    state.tileGeometry = { centres: [], hitBoxes: [], width: 0, height: 0 };
    $('typedWord').value = '';
    $('boardLettersInput').value = state.board.join('');
    updateSpelling();
    requestAnimationFrame(() => { refreshTileGeometry(); drawPath(state.selectedPath); });
  }

  function markPath(path, className = 'selected') {
    state.tiles.forEach(tile => tile.classList.remove('selected', 'found', 'cut', 'last'));
    path.forEach((index, step) => {
      const tile = state.tiles[index];
      if (!tile) return;
      tile.classList.add(className);
      if (step === path.length - 1) tile.classList.add('last');
    });
    state.selectedPath = path.slice();
    drawPath(path);
  }

  function solveCurrentBoard() {
    state.solutions = getBoardSolutions();
    $('boardWordCount').textContent = `${state.solutions.list.length} words hiding`;
    $('exploreWords').textContent = state.solutions.list.length;
    $('boardWordCount').textContent = `${state.solutions.list.length} words · ${lengthRuleText()}`;
    $('exploreLongest').textContent = state.solutions.longest;
    renderSolvedWords();
    if (state.mode === 'watch') prepareWatch();
  }

  function renderSolvedWords() {
    const filter = $('wordFilter').value.trim().toLowerCase();
    const list = $('wordList');
    list.innerHTML = '';
    const results = state.solutions.list.filter(item => item.word.includes(filter));
    if (!results.length) {
      list.innerHTML = '<p class="empty-note">No words match that search. Try another letter.</p>';
      return;
    }
    for (const result of results) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = `word-chip${state.selectedWord === result.word ? ' active' : ''}`;
      button.innerHTML = `${result.word.toUpperCase()} <small>${result.word.length}L · +${score(result.word)}</small>`;
      button.addEventListener('click', () => selectWord(result.word));
      list.append(button);
    }
  }

  function selectWord(word, route = null) {
    const path = route || state.solutions.words.get(word) || Engine.findPath(state.board, word);
    state.selectedWord = word;
    const meta = metaFor(word);
    state.selectedMeta = meta;
    $('selectedWordTitle').textContent = `${word.toUpperCase()} · ${word.length} LETTERS`;
    $('selectedWordHint').textContent = `${meta.category}: ${meta.hint}`;
    const already = state.garden.words.some(item => item.word === word);
    $('learnSelected').disabled = already;
    $('learnSelected').textContent = already ? '✓' : '+';
    markPath(path || [], 'selected');
    updateSpelling(word, `${word.length} letters · ${meta.category}`);
    renderSolvedWords();
    showWordFeedback('info', `${word.toUpperCase()} · ${word.length} ${word.length === 1 ? 'LETTER' : 'LETTERS'}`, `${meta.category}. ${meta.hint}`, word);
    playTone('good');
  }

  function clearPath() {
    if (state.moveFrame) cancelAnimationFrame(state.moveFrame);
    state.moveFrame = 0;
    state.dragging = false;
    state.dragPointer = null;
    state.latestPointer = null;
    state.previousPointer = null;
    state.pendingPath = [];
    state.selectedPath = [];
    state.selectedWord = '';
    state.tiles.forEach(tile => tile.classList.remove('selected', 'found', 'cut', 'last'));
    drawPath([]);
    $('usePathButton').hidden = true;
    updateSpelling();
  }

  function isNeighbour(a, b) { return Engine.NEIGHBOURS[a]?.includes(b) || false; }

  function appendSquare(index) {
    if (!Number.isInteger(index) || index < 0 || index >= 16 || state.pendingPath.includes(index)) return;
    if (state.pendingPath.length) {
      const last = state.pendingPath[state.pendingPath.length - 1];
      if (!isNeighbour(last, index)) {
        state.pendingPath = [];
        showWordFeedback('info', 'Start a new path', 'Only squares that touch each other can be joined. This new letter starts a fresh path.');
      }
    }
    state.pendingPath.push(index);
    const word = state.pendingPath.map(i => state.board[i]).join('');
    markPath(state.pendingPath, 'selected');
    const isWord = wordLengthAllowed(word) && state.solutions.words.has(word);
    $('usePathButton').hidden = !isWord;
    updateSpelling(word, isWord ? `${word.length} letters · release to submit` : `${word.length} ${word.length === 1 ? 'letter' : 'letters'} · keep going`);
    if (isWord) {
      showWordFeedback('info', `${word.toUpperCase()} is a word!`, `${word.length} letters. Release to submit it and see your points.`, word);
    } else {
      showWordFeedback('info', 'Path in progress', `${word.length} ${word.length === 1 ? 'letter' : 'letters'} selected. Join a nearby letter.`, word);
    }
  }

  function commitPendingPath() {
    const word = state.pendingPath.map(index => state.board[index]).join('');
    if (!wordLengthAllowed(word)) {
      const tooLong = state.lengthMode === 'exact' && word.length > state.minLength;
      showWordFeedback('error', tooLong ? 'That path is too long' : 'A little too short', lengthError(word), word);
      say(lengthError(word));
      playTone('bad');
      return;
    }
    if (!state.solutions.words.has(word)) {
      showWordFeedback('error', 'Not a word on this board', `${word.toUpperCase()} has ${word.length} letters, but this connected path is not in the Word Hunt word list. Try another path.`, word);
      say('That path is not a word on this board yet.');
      playTone('bad');
      return;
    }
    const path = state.pendingPath.slice();
    $('usePathButton').hidden = true;
    handleWord(word, path);
  }

  function handleWord(word, route) {
    const cleanWord = String(word || '').toLowerCase();
    const length = cleanWord.length;
    const meta = metaFor(cleanWord);
    const isOnBoard = wordLengthAllowed(cleanWord)
      && state.solutions
      && state.solutions.words.has(cleanWord)
      && Engine.isValidPath(state.board, cleanWord, route);
    if (!isOnBoard) {
      showWordFeedback('error', 'Not correct for this board', `${cleanWord.toUpperCase()} has ${length} letters, but it is not a valid connected word for this board at the current level.`, cleanWord);
      say(`${cleanWord.toUpperCase()} is not a valid word on this board.`);
      playTone('bad');
      state.pendingPath = [];
      $('usePathButton').hidden = true;
      return false;
    }

    const inActiveRound = state.mode === 'challenge' && state.round.active;
    const alreadyFound = inActiveRound ? state.round.found.has(cleanWord) : state.foundOnBoard.has(cleanWord);
    if (alreadyFound) {
      showWordFeedback('duplicate', `Already found: ${cleanWord.toUpperCase()}`, `${length} letters. This word has already been counted, so it cannot earn points twice. Find a different one!`, cleanWord);
      say(`${cleanWord.toUpperCase()} was already found. No extra points this time.`);
      playTone('bad');
      state.pendingPath = [];
      $('usePathButton').hidden = true;
      return false;
    }

    selectWord(cleanWord, route);
    const earned = score(cleanWord);
    state.foundOnBoard.add(cleanWord);
    // Update all score state before painting the UI so the persistent total,
    // round score and target checklist can never briefly show different values.
    if (inActiveRound) {
      state.round.found.add(cleanWord);
      state.round.score += earned;
    }
    state.garden.points += earned;
    saveGarden();
    updateProgress();

    if (inActiveRound) {
      renderFoundInRound();
      showWordFeedback('correct', `Correct! ${cleanWord.toUpperCase()}`, `${length} letters · You earned ${earned} points. Keep hunting!`, cleanWord);
      say(`${cleanWord.toUpperCase()} · ${length} letters · +${earned} points!`);
      playTone('good');
      if (state.round.found.size === 1 || state.round.found.size % 5 === 0) celebrate(state.round.found.size === 1 ? 12 : 20);
    } else {
      showWordFeedback('correct', `Correct! ${cleanWord.toUpperCase()}`, `${length} letters · You earned ${earned} points. ${meta.category}. ${meta.hint}`, cleanWord);
      say(`${cleanWord.toUpperCase()} · ${length} letters · +${earned} points!`);
      playTone('good');
      if (state.mode === 'challenge') renderChallengeTargets();
      if (state.foundOnBoard.size === 1 || state.foundOnBoard.size % 5 === 0) celebrate(state.foundOnBoard.size === 1 ? 10 : 16);
    }
    updateBadgesFromProgress();
    if (state.hintTarget === cleanWord) { state.hintTarget = ''; state.hintStep = 0; }
    state.pendingPath = [];
    $('usePathButton').hidden = true;
    return true;
  }

  function submitTypedWord(value) {
    const word = String(value || '').toLowerCase().replace(/[^a-z]/g, '');
    if (!word) {
      showWordFeedback('error', 'Type a word first', 'Enter a word, or trace its letters on the board.');
      say('Type a word first.'); return;
    }
    if (!wordLengthAllowed(word)) {
      showWordFeedback('error', `${word.toUpperCase()} has the wrong length`, lengthError(word), word);
      say(lengthError(word)); playTone('bad'); return;
    }
    if (!state.wordMap.has(word)) {
      showWordFeedback('error', `${word.toUpperCase()} is not in the word list`, `${word.length} letters. Try a word from the Word Basket or add it to your own list.`, word);
      say(`${word.toUpperCase()} is not in the Word Hunt word list.`); playTone('bad'); return;
    }
    const route = state.solutions && state.solutions.words.get(word);
    if (!route) {
      showWordFeedback('error', `${word.toUpperCase()} is not on this board`, `${word.length} letters. The letters are not touching in the right order on this board.`, word);
      say(`${word.toUpperCase()} is a word, but its letters are not connected on this board.`); playTone('bad'); return;
    }
    const accepted = handleWord(word, route);
    if (accepted) $('typedWord').value = '';
  }

  function renderFoundInRound() {
    const container = $('playFound');
    container.innerHTML = '<span class="mini-label">WORDS I FOUND</span>';
    if (!state.round.found.size) {
      const note = document.createElement('p'); note.className = 'empty-note'; note.textContent = 'Your words will grow here.'; container.append(note);
    }
    [...state.round.found].sort().forEach(word => {
      const chip = document.createElement('button');
      chip.type = 'button'; chip.className = 'word-chip';
      chip.textContent = `${word.toUpperCase()} · ${word.length}L · +${score(word)}`;
      chip.title = `${word.length} letters · earned ${score(word)} points`;
      chip.addEventListener('click', () => selectWord(word));
      container.append(chip);
    });
    renderChallengeTargets();
  }

  function appendRoundWord(container, word, found) {
    const chip = document.createElement('span');
    chip.className = `round-result-word${found ? ' is-found' : ' is-missed'}`;
    chip.textContent = `${word.toUpperCase()} · ${word.length}L · ${found ? `+${score(word)} pts` : `${score(word)} pts missed`}`;
    container.append(chip);
  }

  function renderChallengeTargets() {
    const list = $('challengeWordList');
    if (!list) return;
    list.replaceChildren();
    const words = state.solutions?.list || [];
    if (!words.length) {
      const note = document.createElement('p');
      note.className = 'empty-note';
      note.textContent = 'No words match this board and length setting. Try a new board or a shorter length.';
      list.append(note);
      $('challengeTargetCount').textContent = '0 / 0';
      $('challengeTargetProgress').style.width = '0%';
      return;
    }
    const found = state.round.active || state.round.found.size ? state.round.found : state.foundOnBoard;
    const ordered = [...words].sort((a, b) => a.word.localeCompare(b.word));
    ordered.forEach(item => {
      const isFound = found.has(item.word);
      const row = document.createElement('div');
      row.className = `challenge-target-item${isFound ? ' is-found' : ''}`;
      row.setAttribute('role', 'listitem');
      const left = document.createElement('div');
      left.className = 'challenge-target-word';
      const word = document.createElement('b');
      word.textContent = item.word.toUpperCase();
      const length = document.createElement('small');
      length.textContent = `${item.word.length} ${item.word.length === 1 ? 'letter' : 'letters'}`;
      left.append(word, length);
      const reward = document.createElement('span');
      reward.className = 'challenge-target-reward';
      reward.textContent = isFound ? `✓ FOUND · +${score(item.word)}` : `TO FIND · +${score(item.word)}`;
      reward.setAttribute('aria-label', isFound ? `Found, earned ${score(item.word)} points` : `${score(item.word)} points available`);
      row.append(left, reward);
      list.append(row);
    });
    const foundCount = found.size;
    $('challengeTargetCount').textContent = `${foundCount} / ${words.length} found`;
    $('challengeTargetProgress').style.width = `${Math.round(foundCount / words.length * 100)}%`;
  }

  function renderRoundResultWords(targetId, words, found) {
    const container = $(targetId);
    container.replaceChildren();
    if (!words.length) {
      const note = document.createElement('p');
      note.className = 'round-result-empty';
      note.textContent = found ? 'No words found this time. Try again!' : 'Amazing! You found every word!';
      container.append(note);
      return;
    }
    words.forEach(word => appendRoundWord(container, word, found));
  }

  function updateLevel() {
    state.minLength = Number($('levelSelect').value) || 3;
    state.lengthMode = $('lengthMode').value === 'exact' ? 'exact' : 'atleast';
    state.foundOnBoard.clear();
    state.hintTarget = '';
    state.hintStep = 0;
    if (state.mode === 'challenge') resetRoundDisplay();
    solveCurrentBoard();
    clearPath();
    $('boardInstruction').textContent = `Find words with ${lengthRuleText()}. Diagonal moves count too.`;
    $('hintText').textContent = `I will look for a word with ${lengthRuleText()}.`;
    showWordFeedback('info', `Hunt set to ${lengthRuleText()}`, `Word Hunt checks the exact spelling, connected path and real letter count for every answer.`);
    say(`Length rule changed: find words with ${lengthRuleText()}.`);
  }

  function pushBoardUndo() {
    state.undo.push(state.board.slice());
    if (state.undo.length > 40) state.undo.shift();
    $('undoBoard').disabled = false;
  }

  function setBoard(board, remember = true) {
    if (!Array.isArray(board) || board.length !== 16 || !board.every(c => /^[a-z]$/i.test(c))) return false;
    if (remember) pushBoardUndo();
    state.board = board.map(c => String(c).toLowerCase());
    state.foundOnBoard.clear();
    state.hintTarget = '';
    state.hintStep = 0;
    $('hintText').textContent = `Tap for a clue about a word with ${lengthRuleText()}.`;
    clearPath();
    renderBoard();
    solveCurrentBoard();
    showWordFeedback('info', 'New board ready!', `${state.solutions.list.length} words are hiding here. Find words with ${lengthRuleText()}.`);
    return true;
  }

  function cancelActiveGeneration() {
    state.generationToken += 1;
    state.generator.cancel = true;
    if (state.generator.timer) clearTimeout(state.generator.timer);
    state.generator.timer = null;
    $('generate').disabled = false;
    $('stopGenerating').disabled = true;
    $('newBoard').disabled = false;
    $('newBoard').textContent = '🌼 New board';
    if (!state.round.active) {
      $('startRound').disabled = false;
      if ($('startRound').textContent === 'Preparing board…') $('startRound').textContent = 'Start my round';
    }
  }

  function generateBoardAsync(options, token, onProgress = null) {
    const generator = Engine.createBoardGenerator(state.trie, options);
    return new Promise(resolve => {
      const runBatch = () => {
        if (token !== state.generationToken || state.generator.cancel) {
          resolve(null);
          return;
        }
        const status = generator.step(8);
        if (onProgress) onProgress(status);
        if (status.done) {
          state.generator.timer = null;
          resolve(status.result);
          return;
        }
        state.generator.timer = window.setTimeout(runBatch, 0);
      };
      runBatch();
    });
  }

  async function startNewBoard() {
    cancelActiveGeneration();
    const token = ++state.generationToken;
    state.generator.cancel = false;
    $('newBoard').disabled = true;
    $('newBoard').textContent = 'Growing…';
    showWordFeedback('info', 'Growing a fresh board', 'The page stays responsive while Word Hunt checks possible letter boards.');
    say('Growing a fresh board…');
    const result = await generateBoardAsync({ minWords: MIN_WORDS_TO_GENERATE, minLength: state.minLength, lengthMode: state.lengthMode, maxTries: 700, mix: 'everyday' }, token);
    if (token !== state.generationToken || !result) {
      $('newBoard').disabled = false;
      $('newBoard').textContent = '🌼 New board';
      return;
    }
    setBoard(result.board);
    $('newBoard').disabled = false;
    $('newBoard').textContent = '🌼 New board';
    const message = result.passed ? `Fresh board ready: ${result.count} words found in ${result.tries} tries.` : `Best board ready: ${result.count} words after ${result.tries} tries.`;
    showWordFeedback('info', 'Your new board is ready', message);
    say(message);
    playTone('good');
  }

  function processDragPoint() {
    state.moveFrame = 0;
    if (!state.dragging || !state.latestPointer) return;
    if (state.tileGeometry.hitBoxes.length !== state.tiles.length) refreshTileGeometry();
    // The tile hit boxes are stage-relative. Read the stage rectangle once per
    // animation frame, then map the whole pointer segment into that coordinate
    // space. Sampling the segment prevents quick drags from skipping a tile.
    const stageRect = $('boardStage').getBoundingClientRect();
    const current = { x: state.latestPointer.x - stageRect.left, y: state.latestPointer.y - stageRect.top };
    const previous = state.previousPointer
      ? { x: state.previousPointer.x - stageRect.left, y: state.previousPointer.y - stageRect.top }
      : current;
    const dx = current.x - previous.x;
    const dy = current.y - previous.y;
    const distance = Math.hypot(dx, dy);
    const tileSize = state.tileGeometry.centres[0]?.size || 40;
    const steps = Math.max(1, Math.ceil(distance / Math.max(5, tileSize * .24)));
    for (let step = 1; step <= steps; step++) {
      const x = previous.x + dx * (step / steps);
      const y = previous.y + dy * (step / steps);
      const hit = state.tileGeometry.hitBoxes.find(box => x >= box.left && x <= box.right && y >= box.top && y <= box.bottom);
      if (!hit) continue;
      const before = state.pendingPath.length;
      appendSquare(hit.index);
      if (state.pendingPath.length > before) state.didMove = true;
    }
    state.previousPointer = { ...state.latestPointer };
  }

  function startDrag(event) {
    const tile = event.target.closest('.tile');
    if (!tile || state.mode === 'watch' || (event.pointerType === 'mouse' && event.button !== 0)) return;
    event.preventDefault();
    const index = Number(tile.dataset.index);
    state.dragging = true;
    state.didMove = false;
    state.dragPointer = event.pointerId;
    state.latestPointer = { x: event.clientX, y: event.clientY };
    state.previousPointer = { ...state.latestPointer };
    try { $('board').setPointerCapture(event.pointerId); } catch (_) { /* Pointer capture is optional. */ }
    if (state.pendingPath.length && isNeighbour(state.pendingPath[state.pendingPath.length - 1], index) && !state.pendingPath.includes(index)) {
      appendSquare(index);
      state.didMove = true;
    } else if (state.pendingPath.length === 1 && state.pendingPath[0] === index) {
      // Keep a single tapped letter so the next tap can continue the word.
    } else {
      state.pendingPath = [];
      appendSquare(index);
    }
  }

  function moveDrag(event) {
    if (!state.dragging || (state.dragPointer !== null && event.pointerId !== state.dragPointer)) return;
    state.latestPointer = { x: event.clientX, y: event.clientY };
    if (!state.moveFrame) state.moveFrame = requestAnimationFrame(processDragPoint);
  }

  function finishDrag(event) {
    if (!state.dragging || (event && state.dragPointer !== null && event.pointerId !== state.dragPointer)) return;
    if (state.moveFrame) {
      cancelAnimationFrame(state.moveFrame);
      state.moveFrame = 0;
      processDragPoint();
    }
    state.dragging = false;
    state.dragPointer = null;
    state.latestPointer = null;
    state.previousPointer = null;
    const word = state.pendingPath.map(index => state.board[index]).join('');
    if (state.didMove && !wordLengthAllowed(word)) {
      showWordFeedback('error', 'Check the word length', lengthError(word), word);
      say(lengthError(word));
      playTone('bad');
    } else if (state.didMove && state.solutions.words.has(word)) {
      commitPendingPath();
    } else if (wordLengthAllowed(word) && state.solutions.words.has(word)) {
      $('usePathButton').hidden = false;
      updateSpelling(word, `${word.length} letters · press Use my traced word`);
      showWordFeedback('info', `${word.toUpperCase()} is a word!`, `${word.length} letters. Tap the button to submit it.`, word);
    } else if (word.length) {
      $('usePathButton').hidden = true;
      updateSpelling(word, `${word.length} letters selected`);
      if (state.lengthMode === 'exact' && word.length > state.minLength) {
        showWordFeedback('error', 'That path is too long', lengthError(word), word);
      } else if (!wordLengthAllowed(word)) {
        showWordFeedback('info', 'Path in progress', `${word.length} letters so far. Keep going until you have ${lengthRuleText()}.`, word);
      } else if (state.wordMap.has(word)) {
        showWordFeedback('error', `${word.toUpperCase()} is not on this board`, `${word.length} letters. This is a word, but its letters do not make a valid touching path on this board.`, word);
      } else {
        showWordFeedback('error', `${word.toUpperCase()} is not a listed word`, `${word.length} letters. Check the spelling or try another path.`, word);
      }
    }
    state.didMove = false;
  }

  function updateMode(mode) {
    stopWatch();
    if (state.mode === 'challenge' && mode !== 'challenge' && state.round.active) {
      state.round.active = false;
      if (state.round.timer) clearInterval(state.round.timer);
      state.round.timer = null;
      $('startRound').disabled = false;
      $('startRound').textContent = 'Start a new round';
      $('endRound').disabled = true;
      $('roundDuration').disabled = false;
      $('scoringSelect').disabled = false;
      say('Your round was paused. Start a fresh one when you are ready.');
    }
    state.mode = mode;
    document.querySelectorAll('.mode-tab').forEach(button => {
      const active = button.dataset.mode === mode;
      button.classList.toggle('active', active);
      button.setAttribute('aria-selected', String(active));
    });
    $('explorePanel').hidden = mode !== 'explore';
    $('challengePanel').hidden = mode !== 'challenge';
    $('watchPanel').hidden = mode !== 'watch';
    if (mode === 'challenge') {
      $('boardInstruction').textContent = 'Drag or tap connected letters. Find each word only once to earn stars.';
      resetRoundDisplay();
    } else if (mode === 'watch') {
      $('boardInstruction').textContent = 'Watch the search follow a path, discover a word or stop at a dead end.';
      prepareWatch();
    } else {
      $('boardInstruction').textContent = 'Drag across touching letters. You can move sideways, up, down or diagonally.';
    }
    clearPath();
  }

  function resetRoundDisplay() {
    if (state.round.timer) clearInterval(state.round.timer);
    state.round.active = false;
    state.round.found = new Set();
    state.round.score = 0;
    state.round.hints = 0;
    state.round.remaining = Number($('roundDuration').value) || 60;
    state.hintTarget = '';
    state.hintStep = 0;
    $('startRound').disabled = false;
    $('startRound').textContent = 'Start my round';
    $('endRound').disabled = true;
    $('scoringSelect').disabled = false;
    $('roundDuration').disabled = false;
    $('timerText').textContent = formatClock(state.round.remaining);
    $('timerProgress').style.strokeDashoffset = '0';
    $('playResult').hidden = true;
    $('hintText').textContent = `Tap for a clue about a word with ${lengthRuleText()}.`;
    $('hintProgress').textContent = 'Hints come in three steps: a clue, the first and last letters, then the answer path.';
    updateProgress();
    renderFoundInRound();
  }

  function formatClock(seconds) { return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`; }

  async function startRound() {
    cancelActiveGeneration();
    resetRoundDisplay();
    const token = ++state.generationToken;
    state.generator.cancel = false;
    const duration = Number($('roundDuration').value) || 60;
    $('startRound').disabled = true;
    $('startRound').textContent = 'Preparing board…';
    showWordFeedback('info', 'Preparing your challenge', 'Word Hunt is making a fresh board. You can keep watching the page while it works.');
    const generated = await generateBoardAsync({ minWords: 6, minLength: state.minLength, lengthMode: state.lengthMode, maxTries: 700, mix: 'everyday' }, token);
    if (token !== state.generationToken || !generated) {
      $('startRound').disabled = false;
      $('startRound').textContent = 'Start my round';
      return;
    }
    setBoard(generated.board);
    state.round.duration = duration;
    state.round.remaining = duration;
    state.round.active = true;
    $('timerText').textContent = formatClock(duration);
    $('startRound').textContent = 'Round running…';
    $('startRound').disabled = true;
    $('endRound').disabled = false;
    $('scoringSelect').disabled = true;
    $('roundDuration').disabled = true;
    $('playResult').hidden = true;
    renderChallengeTargets();
    showWordFeedback('info', 'Challenge started!', `Find as many new words as you can. Every correct word shows its exact letter count and points.`);
    say('Your challenge has started. Find as many new words as you can!');
    state.round.timer = window.setInterval(() => {
      if (!state.round.active) return;
      state.round.remaining -= 1;
      $('timerText').textContent = formatClock(state.round.remaining);
      const fraction = Math.max(0, state.round.remaining / state.round.duration);
      $('timerProgress').style.strokeDashoffset = String(326.7 * (1 - fraction));
      if (state.round.remaining <= 0) finishRound();
    }, 1000);
  }

  function finishRound(reason = 'timer') {
    if (!state.round.active) return;
    state.round.active = false;
    if (state.round.timer) clearInterval(state.round.timer);
    state.round.timer = null;
    state.garden.rounds += 1;
    state.garden.bestScore = Math.max(state.garden.bestScore, state.round.score);
    saveGarden();
    updateBadgesFromProgress();
    $('startRound').disabled = false;
    $('startRound').textContent = 'Play another round';
    $('endRound').disabled = true;
    $('scoringSelect').disabled = false;
    $('roundDuration').disabled = false;

    const allWords = (state.solutions?.list || []).map(item => item.word).sort();
    const foundWords = allWords.filter(word => state.round.found.has(word));
    const missedWords = allWords.filter(word => !state.round.found.has(word));
    $('roundResultTitle').textContent = reason === 'manual' ? 'Round ended!' : 'Time is up!';
    $('roundResultScore').textContent = `${state.round.score} ${scoreLabel()}`;
    $('roundResultDetail').textContent = `You found ${foundWords.length} out of ${allWords.length} words and earned ${state.round.score} ${scoreLabel()}. Your best round is ${state.garden.bestScore} points.`;
    renderRoundResultWords('roundResultFound', foundWords, true);
    renderRoundResultWords('roundResultMissed', missedWords, false);
    $('playResult').hidden = false;
    renderChallengeTargets();
    say(reason === 'manual' ? 'Round ended. Here are the words you found and missed.' : 'Time is up! Here are your round results.');
    celebrate(14);
    playTone('badge');
  }

  function requestHint() {
    if (!state.solutions || !state.solutions.list.length) {
      $('hintText').textContent = 'There are no words at this level on the current board. Try a new board or choose a shorter word length.';
      showWordFeedback('hint', 'No hint available yet', 'Try a fresh board or lower the minimum word length.');
      return;
    }
    const alreadyFound = state.mode === 'challenge' && state.round.active ? state.round.found : state.foundOnBoard;
    if (!state.hintTarget || state.hintStep >= 3 || alreadyFound.has(state.hintTarget) || !state.solutions.words.has(state.hintTarget)) {
      const options = state.solutions.list.filter(item => !alreadyFound.has(item.word));
      if (!options.length) {
        $('hintText').textContent = 'You found every word on this board. Amazing! Choose a new board to keep playing.';
        showWordFeedback('correct', 'You found them all!', 'There are no undiscovered words left on this board.');
        return;
      }
      const chosen = options[Math.floor(Math.random() * options.length)];
      state.hintTarget = chosen.word;
      state.hintStep = 0;
    }
    state.hintStep = Math.min(3, state.hintStep + 1);
    state.round.hints += 1;
    const word = state.hintTarget;
    const meta = metaFor(word);
    let clue;
    if (state.hintStep === 1) {
      clue = `CLUE 1 OF 3 · ${word.length} LETTERS · ${meta.category.toUpperCase()}
${meta.hint}`;
      $('hintProgress').textContent = 'Hint 1 of 3 · Next, I will show you the first and last letters.';
    } else if (state.hintStep === 2) {
      clue = `CLUE 2 OF 3 · ${word.length} LETTERS
It starts with “${word[0].toUpperCase()}” and ends with “${word[word.length - 1].toUpperCase()}”. Look for touching letters.`;
      $('hintProgress').textContent = 'Hint 2 of 3 · Next, I will show the answer and its path.';
    } else {
      clue = `CLUE 3 OF 3 · THE WORD IS ${word.toUpperCase()}
It has ${word.length} letters. I have shown its path on the board.`;
      $('hintProgress').textContent = `Hint 3 of 3 · ${word.toUpperCase()} has ${word.length} letters. Trace the highlighted path to learn it.`;
      selectWord(word, state.solutions.words.get(word));
    }
    $('hintText').textContent = clue;
    showWordFeedback('hint', `Hint ${state.hintStep} of 3`, clue.replace(/\n/g, ' · '), word);
    say(`Hint ${state.hintStep} of 3 is ready.`);
  }

  function prepareWatch() {
    stopWatch();
    const result = Engine.makeSearchSteps(state.trie, state.board, state.minLength, 1800, state.lengthMode);
    state.watch.steps = result.steps;
    state.watch.index = 0;
    state.watch.found = new Set();
    $('watchSteps').textContent = '0';
    $('watchWords').textContent = '0';
    $('watchMessage').textContent = 'Ready! Press Step or Run to watch the search explore the board.';
    $('watchFound').innerHTML = '<p class="empty-note">Words discovered during the search appear here.</p>';
    clearPath();
  }

  function showWatchStep() {
    if (state.watch.index >= state.watch.steps.length) {
      stopWatch();
      $('watchMessage').textContent = 'Search complete! Every starting square has been checked.';
      return false;
    }
    const step = state.watch.steps[state.watch.index++];
    $('watchSteps').textContent = state.watch.index;
    state.tiles.forEach(tile => tile.classList.remove('selected', 'found', 'cut', 'last'));
    markPath(step.path, step.kind === 'cut' ? 'cut' : step.kind === 'word' ? 'found' : 'selected');
    if (step.kind === 'word' && step.word && !state.watch.found.has(step.word)) {
      state.watch.found.add(step.word);
      $('watchWords').textContent = state.watch.found.size;
      const chip = document.createElement('button');
      chip.type = 'button'; chip.className = 'word-chip'; chip.textContent = step.word.toUpperCase();
      chip.addEventListener('click', () => selectWord(step.word));
      $('watchFound').prepend(chip);
      $('watchMessage').textContent = `Found ${step.word.toUpperCase()}! It has ${step.word.length} letters.`;
      playTone('good');
    } else if (step.kind === 'cut') {
      $('watchMessage').textContent = 'No word starts with this path, so the search turns back.';
    } else {
      $('watchMessage').textContent = 'Following connected letters…';
    }
    return true;
  }

  function runWatch() {
    if (state.watch.timer) { stopWatch(); $('watchRun').textContent = '▶ Run'; return; }
    if (state.watch.index >= state.watch.steps.length) prepareWatch();
    $('watchRun').textContent = 'Ⅱ Pause';
    const delay = () => Math.max(25, 500 - Number($('watchSpeed').value) * 4.5);
    const tick = () => {
      if (!showWatchStep()) { stopWatch(); return; }
      state.watch.timer = window.setTimeout(tick, delay());
    };
    state.watch.timer = window.setTimeout(tick, delay());
  }

  function stopWatch() {
    if (state.watch.timer) clearTimeout(state.watch.timer);
    state.watch.timer = null;
    const run = $('watchRun');
    if (run) run.textContent = '▶ Run';
  }

  function renderMiniBoard(board) {
    const mini = $('slot');
    mini.innerHTML = '';
    (board || state.board).forEach(letter => {
      const span = document.createElement('span'); span.textContent = letter.toUpperCase(); mini.append(span);
    });
  }

  function renderGeneratedOptions(results) {
    const list = $('generatedBoards');
    list.innerHTML = '';
    results.forEach((result, index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = `generated-board-option${index === state.generator.selectedIndex ? ' selected' : ''}`;
      const mini = document.createElement('span');
      mini.className = 'mini-board';
      result.board.forEach(letter => { const cell = document.createElement('span'); cell.textContent = letter.toUpperCase(); mini.append(cell); });
      const details = document.createElement('span');
      details.innerHTML = `<strong>Board ${index + 1}</strong><small>${result.count} words · longest ${result.longest}</small>`;
      button.append(mini, details);
      button.addEventListener('click', () => {
        state.generator.selectedIndex = index;
        state.generator.board = result.board;
        list.querySelectorAll('.generated-board-option').forEach((item, i) => item.classList.toggle('selected', i === index));
        renderMiniBoard(result.board);
        $('genKept').textContent = result.count;
        $('genLongest').textContent = result.longest;
      });
      list.append(button);
    });
  }

  async function generateInLab() {
    cancelActiveGeneration();
    const token = ++state.generationToken;
    state.generator.cancel = false;
    $('generate').disabled = true;
    $('stopGenerating').disabled = false;
    $('useGenerated').disabled = true;
    $('generateStatus').textContent = 'Mixing letters in small batches so the game stays responsive…';
    const amount = Number($('boardsToKeep').value) || 1;
    const results = [];
    let totalTries = 0;
    const options = {
      minWords: Number($('targetWords').value) || 8,
      minLength: state.minLength,
      lengthMode: state.lengthMode,
      minLongest: Number($('targetLongest').value) || 0,
      maxTries: 900,
      mix: $('letterMix').value
    };

    for (let i = 0; i < amount; i++) {
      if (token !== state.generationToken || state.generator.cancel) break;
      $('generateStatus').textContent = `Growing board ${i + 1} of ${amount}… ${totalTries} tries checked.`;
      const result = await generateBoardAsync(options, token, status => {
        $('genTried').textContent = totalTries + status.attempts;
        if (status.best) {
          $('genKept').textContent = status.best.count;
          $('genLongest').textContent = status.best.longest;
        }
      });
      if (!result || token !== state.generationToken) break;
      results.push(result);
      totalTries += result.tries;
    }

    if (token !== state.generationToken || state.generator.cancel || !results.length) {
      if (token === state.generationToken) {
        $('generate').disabled = false;
        $('stopGenerating').disabled = true;
        $('generateStatus').textContent = 'Board growing stopped. You can try again whenever you like.';
      }
      return;
    }

    state.generator.boards = results;
    state.generator.selectedIndex = 0;
    state.generator.board = results[0].board;
    const best = results.slice().sort((a, b) => b.count - a.count || b.longest - a.longest)[0];
    $('genTried').textContent = totalTries;
    $('genKept').textContent = best.count;
    $('genLongest').textContent = best.longest;
    $('generateStatus').textContent = results.every(item => item.passed)
      ? `${results.length} boards reached your target. Pick one to play!`
      : `Here are ${results.length} best-effort boards. Try a smaller target for an easier search.`;
    $('useGenerated').disabled = false;
    renderGeneratedOptions(results);
    renderMiniBoard(results[0].board);
    $('generate').disabled = false;
    $('stopGenerating').disabled = true;
    state.generator.timer = null;
    playTone('good');
  }

  function stopGeneration() {
    state.generationToken += 1;
    state.generator.cancel = true;
    if (state.generator.timer) clearTimeout(state.generator.timer);
    state.generator.timer = null;
    $('generate').disabled = false;
    $('stopGenerating').disabled = true;
    $('newBoard').disabled = false;
    $('newBoard').textContent = '🌼 New board';
    $('startRound').disabled = false;
    $('startRound').textContent = 'Start my round';
    $('generateStatus').textContent = 'Board growing stopped. You can try again whenever you like.';
  }

  function renderDictionary() {
    const query = $('dictionarySearch').value.trim().toLowerCase();
    const category = state.dictionaryCategory;
    const matches = state.words.filter(item => (category === 'all' || item.category === category) && item.word.includes(query));
    $('dictionaryCount').textContent = state.words.length;
    $('dictionaryTitle').textContent = 'Little learner words';
    const target = $('dictionaryWords'); target.innerHTML = '';
    if (!matches.length) { target.innerHTML = '<p class="empty-note">No words found. Try a different search or topic.</p>'; return; }
    matches.slice(0, 220).forEach(item => {
      const button = document.createElement('button');
      button.type = 'button'; button.className = 'dictionary-word';
      button.innerHTML = `<b>${item.word}</b><span>↗</span>`;
      button.title = `${item.category}: ${item.hint}`;
      button.addEventListener('click', () => {
        $('wordCheckInput').value = item.word;
        $('wordCheckResult').textContent = `${item.word.toUpperCase()} · ${item.category}. ${item.hint}`;
        say(`${item.word.toUpperCase()}: ${item.hint}`);
      });
      target.append(button);
    });
    if (matches.length > 220) {
      const note = document.createElement('p'); note.className = 'empty-note'; note.textContent = `Showing 220 of ${matches.length}. Use search to narrow the list.`; target.append(note);
    }
  }

  function renderCategoryFilters() {
    const categories = [...new Set(state.words.map(item => item.category))].sort();
    const select = $('categoryFilter');
    select.innerHTML = '<option value="all">All topics</option>';
    categories.forEach(category => {
      const option = document.createElement('option'); option.value = category; option.textContent = category; select.append(option);
    });
    const pills = $('categoryPills'); pills.innerHTML = '';
    ['all', ...categories].slice(0, 9).forEach(category => {
      const button = document.createElement('button'); button.type = 'button';
      button.className = `category-pill${state.dictionaryCategory === category ? ' active' : ''}`;
      button.textContent = category === 'all' ? 'All' : category;
      button.addEventListener('click', () => {
        state.dictionaryCategory = category;
        $('categoryFilter').value = category;
        pills.querySelectorAll('.category-pill').forEach(p => p.classList.toggle('active', p.textContent === (category === 'all' ? 'All' : category)));
        renderDictionary();
      });
      pills.append(button);
    });
    select.value = state.dictionaryCategory;
  }

  function rebuildDictionary(words, message) {
    state.words = Engine.normalizeWords(words);
    state.wordMap = new Map(state.words.map(item => [item.word, item]));
    state.trie = Engine.buildTrie(state.words);
    dictionaryRevision += 1;
    solvedCache.clear();
    state.foundOnBoard.clear();
    state.hintTarget = '';
    state.hintStep = 0;
    if (!state.words.length) {
      state.words = Engine.normalizeWords(window.WORD_HUNT_WORDS || []);
      state.wordMap = new Map(state.words.map(item => [item.word, item]));
      state.trie = Engine.buildTrie(state.words);
      renderCategoryFilters();
      renderDictionary();
      solveCurrentBoard();
      say('That list did not contain usable 3–8 letter words. Starter words restored.');
      return;
    }
    state.dictionaryCategory = 'all';
    renderCategoryFilters();
    renderDictionary();
    solveCurrentBoard();
    say(message || `Loaded ${state.words.length} words into your basket.`);
  }

  function checkWordInBasket(event) {
    event.preventDefault();
    const word = $('wordCheckInput').value.trim().toLowerCase().replace(/[^a-z]/g, '');
    const item = state.words.find(entry => entry.word === word);
    $('wordCheckResult').textContent = item ? `Yes! ${item.word.toUpperCase()} is here. ${item.category}: ${item.hint}` : `Not in this basket yet. Try a different word or add it with your own list.`;
    playTone(item ? 'good' : 'bad');
  }

  function loadCustomWordFile(event) {
    const file = event.target.files && event.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const words = String(reader.result || '').split(/[\s,;]+/).map(word => ({ word, category: 'My word list', hint: 'A word added by your family or teacher.' }));
      const normalized = Engine.normalizeWords(words);
      rebuildDictionary(normalized, `Your word file is ready with ${normalized.length} words.`);
      $('uploadStatus').textContent = `${file.name} · ${normalized.length} usable words`;
      event.target.value = '';
    };
    reader.onerror = () => say('Sorry, that file could not be read. Try a plain text file.');
    reader.readAsText(file);
  }

  function restoreStarterWords() {
    rebuildDictionary(window.WORD_HUNT_WORDS || [], 'Your everyday starter words are back.');
    $('uploadStatus').textContent = 'Starter word basket restored.';
  }

  function setSound() {
    state.sound = !state.sound;
    $('soundToggle').setAttribute('aria-pressed', String(state.sound));
    $('soundToggle').innerHTML = state.sound ? '🔊 <span>Sound on</span>' : '🔇 <span>Sound off</span>';
    say(state.sound ? 'Little sounds are on.' : 'Sounds are off.');
    if (state.sound) playTone('good');
  }

  function bindEvents() {
    $('board').addEventListener('pointerdown', startDrag);
    window.addEventListener('pointermove', moveDrag);
    window.addEventListener('pointerup', finishDrag);
    window.addEventListener('pointercancel', finishDrag);
    $('board').addEventListener('contextmenu', event => event.preventDefault());
    $('newBoard').addEventListener('click', startNewBoard);
    $('shuffleBoard').addEventListener('click', () => { setBoard(Engine.shuffleBoard(state.board)); say('Letters mixed up!'); });
    $('rotateBoard').addEventListener('click', () => { setBoard(Engine.rotateBoard(state.board)); say('The board turned around.'); });
    $('undoBoard').addEventListener('click', () => {
      if (!state.undo.length) return;
      state.board = state.undo.pop(); $('undoBoard').disabled = !state.undo.length;
      state.foundOnBoard.clear(); state.hintTarget = ''; state.hintStep = 0;
      clearPath(); renderBoard(); solveCurrentBoard();
      showWordFeedback('info', 'Board restored', `This board has ${state.solutions.list.length} words to find.`);
      say('Your last board change was undone.');
    });
    $('typeWordForm').addEventListener('submit', event => { event.preventDefault(); submitTypedWord($('typedWord').value); });
    $('boardLettersForm').addEventListener('submit', event => {
      event.preventDefault();
      const board = Engine.parseBoard($('boardLettersInput').value);
      if (!board) { say('Please enter exactly 16 letters.'); return; }
      setBoard(board);
      $('boardLettersForm').reset();
      say('Your letters are now on the board.');
    });
    $('wordFilter').addEventListener('input', renderSolvedWords);
    $('learnSelected').addEventListener('click', () => plantWord(state.selectedWord));
    $('usePathButton').addEventListener('click', commitPendingPath);
    $('levelSelect').addEventListener('change', updateLevel);
    $('lengthMode').addEventListener('change', updateLevel);
    $('scoringSelect').addEventListener('change', () => {
      if (state.round.active) {
        $('scoringSelect').value = state.scoring;
        say('Finish this round before changing the scoring style.');
        return;
      }
      state.scoring = $('scoringSelect').value;
      updateProgress();
      renderSolvedWords();
      renderChallengeTargets();
    });
    document.querySelectorAll('.mode-tab').forEach(button => button.addEventListener('click', () => updateMode(button.dataset.mode)));
    $('startRound').addEventListener('click', startRound);
    $('endRound').addEventListener('click', () => finishRound('manual'));
    $('roundDuration').addEventListener('change', resetRoundDisplay);
    $('getHint').addEventListener('click', requestHint);
    $('watchRun').addEventListener('click', runWatch);
    $('watchStep').addEventListener('click', () => { stopWatch(); showWatchStep(); });
    $('watchRestart').addEventListener('click', prepareWatch);
    $('watchSpeed').addEventListener('input', () => {
      const n = Number($('watchSpeed').value);
      $('watchSpeedText').textContent = n < 30 ? 'Slow' : n < 70 ? 'Medium' : 'Fast';
      if (state.watch.timer) { stopWatch(); runWatch(); }
    });
    $('targetWords').addEventListener('input', () => { $('targetWordsOut').textContent = $('targetWords').value; });
    $('generate').addEventListener('click', generateInLab);
    $('stopGenerating').addEventListener('click', stopGeneration);
    $('useGenerated').addEventListener('click', () => {
      if (!state.generator.board) return;
      setBoard(state.generator.board);
      document.querySelector('#playground').scrollIntoView({ behavior: 'smooth' });
      updateMode('explore');
      say('Your new board is ready. Go find some words!');
    });
    $('dictionarySearch').addEventListener('input', renderDictionary);
    $('categoryFilter').addEventListener('change', () => { state.dictionaryCategory = $('categoryFilter').value; renderCategoryFilters(); renderDictionary(); });
    $('wordCheckForm').addEventListener('submit', checkWordInBasket);
    $('customWordsFile').addEventListener('change', loadCustomWordFile);
    $('usePastedWords').addEventListener('click', () => {
      const pasted = $('pasteWords').value;
      const words = pasted.split(/[\s,;]+/).map(word => ({ word, category: 'My word list', hint: 'A word added by your family or teacher.' }));
      const normalized = Engine.normalizeWords(words);
      rebuildDictionary(normalized, `Loaded ${normalized.length} words from your pasted list.`);
      $('uploadStatus').textContent = `${normalized.length} pasted words loaded.`;
    });
    $('restoreWords').addEventListener('click', restoreStarterWords);
    $('soundToggle').addEventListener('click', setSound);
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape') { clearPath(); stopWatch(); }
      if (event.key === 'Enter' && event.target === $('typedWord')) { /* form handles submit */ }
    });
  }

  function formatWordCount() {
    $('dictionaryCount').textContent = state.words.length;
    $('boardWordCount').textContent = `${state.solutions.list.length} words · ${lengthRuleText()}`;
  }

  function start() {
    // Read the visible controls before the first solve, so the displayed level
    // and the actual accepted word lengths can never start out of sync.
    state.minLength = Number($('levelSelect').value) || 3;
    state.lengthMode = $('lengthMode').value === 'exact' ? 'exact' : 'atleast';
    state.scoring = $('scoringSelect').value || 'stars';
    state.trie = Engine.buildTrie(state.words);
    state.solutions = Engine.solveBoard(state.trie, state.board, state.minLength, state.lengthMode);
    renderBoard();
    renderSolvedWords();
    renderGarden();
    renderCategoryFilters();
    renderDictionary();
    renderMiniBoard(state.board);
    updateProgress();
    bindEvents();
    solveCurrentBoard();
    formatWordCount();
    $('targetWordsOut').textContent = $('targetWords').value;
    $('watchSpeedText').textContent = 'Medium';
    $('boardLettersInput').value = state.board.join('');
    if ('ResizeObserver' in window) {
      const observer = new ResizeObserver(() => {
        refreshTileGeometry();
        drawPath(state.selectedPath);
      });
      observer.observe($('boardStage'));
    }
    window.addEventListener('resize', () => {
      requestAnimationFrame(() => {
        refreshTileGeometry();
        drawPath(state.selectedPath);
      });
    }, { passive: true });
    // Initial selected clue guides a first-time player without taking over the game.
    $('selectedWordHint').textContent = 'Try to spot CAT, DOG, SUN or RAIN. Tap a word in the list to trace it.';
    $('dictionaryTitle').textContent = 'Little learner words';
  }

  function runStartup() {
    try { start(); }
    catch (error) {
      console.error('Word Hunt could not start:', error);
      say('The game could not start. Check that words.js, engine.js and app.js are in the same folder.', 5000);
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', runStartup);
  else runStartup();
})();
