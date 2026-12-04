'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const read = name => fs.readFileSync(path.join(root, name), 'utf8');

test('HTML references the local stylesheet and all three local scripts', () => {
  const html = read('index.html');
  assert.match(html, /href="style\.css"/);
  assert.match(html, /<script src="words\.js"><\/script>\s*<script src="engine\.js"><\/script>\s*<script src="app\.js"><\/script>/);
  for (const file of ['style.css', 'words.js', 'engine.js', 'app.js']) assert.ok(fs.existsSync(path.join(root, file)));
});

test('all direct DOM references made by app.js exist in index.html', () => {
  const html = read('index.html');
  const app = read('app.js');
  const ids = new Set([...html.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]));
  const references = new Set([...app.matchAll(/\$\('([^']+)'\)/g)].map(match => match[1]));
  assert.deepEqual([...references].filter(id => !ids.has(id)), []);
});

test('HTML contains unique IDs and all main feature sections', () => {
  const html = read('index.html');
  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]);
  assert.equal(new Set(ids).size, ids.length);
  for (const feature of ['playground', 'board-lab', 'my-garden', 'word-basket', 'how-to-play', 'explorePanel', 'challengePanel', 'watchPanel', 'generatedBoards', 'pasteWords', 'usePathButton', 'currentLength', 'lengthMode', 'hintProgress']) {
    assert.ok(ids.includes(feature), `${feature} should exist`);
  }
});

test('requested green, warm cream and gold palette is available in CSS', () => {
  const css = read('style.css');
  assert.match(css, /--green:\s*#183b2b/i);
  assert.match(css, /--cream:\s*#f3ecd9/i);
  assert.match(css, /--gold:\s*#c5a04b/i);
  assert.match(css, /prefers-reduced-motion/);
});

test('child features and persistent learning are wired', () => {
  const html = read('index.html');
  const app = read('app.js');
  assert.match(html, /id="getHint"/);
  assert.match(html, /id="soundToggle"/);
  assert.match(html, /id="badgeGrid"/);
  assert.match(html, /id="plantedWords"/);
  assert.match(app, /localStorage\.setItem/);
  assert.match(app, /function requestHint/);
  assert.match(app, /function plantWord/);
  assert.match(app, /function runWatch/);
});


test('word feedback clearly reports validity and exact letter length', () => {
  const html = read('index.html');
  const app = read('app.js');
  const css = read('style.css');
  for (const id of ['wordFeedback', 'feedbackIcon', 'feedbackTitle', 'feedbackDetail', 'feedbackLength']) assert.ok(html.includes(`id="${id}"`));
  assert.match(app, /function showWordFeedback/);
  assert.match(app, /\$\{length\} letters/);
  assert.match(app, /function handleWord/);
  assert.match(css, /\.feedback-copy p[^}]*font-size:\s*14px/);
});

test('large three-step hint is visible in every play mode, not nested inside Challenge', () => {
  const html = read('index.html');
  const app = read('app.js');
  const css = read('style.css');
  const challengeStart = html.indexOf('id="challengePanel"');
  const challengeEnd = html.indexOf('id="watchPanel"');
  const hintIndex = html.indexOf('id="hintBox"');
  assert.ok(hintIndex > challengeEnd && hintIndex > challengeStart);
  assert.match(app, /CLUE 1 OF 3/);
  assert.match(app, /CLUE 2 OF 3/);
  assert.match(app, /CLUE 3 OF 3/);
  assert.match(css, /\.hint-heading p[^}]*font-size:\s*16px/);
  const asideEnd = html.indexOf('</aside>', html.indexOf('class="play-side-card"'));
  assert.ok(hintIndex > asideEnd, 'hint panel should sit outside the narrow side card');
});

test('board generation is chunked so it can yield to the browser event loop', () => {
  const app = read('app.js');
  const engine = read('engine.js');
  assert.match(engine, /function createBoardGenerator/);
  assert.match(app, /function generateBoardAsync/);
  assert.match(app, /generator\.step\(8\)/);
  assert.match(app, /window\.setTimeout\(runBatch, 0\)/);
  assert.match(app, /refreshTileGeometry/);
  assert.match(app, /state\.wordMap\.has\(word\)/);
  assert.match(app, /Engine\.isValidPath/);
  assert.match(app, /lengthMode/);
});

test('Challenge shows every current-board target with its point reward and found state', () => {
  const html = read('index.html');
  const app = read('app.js');
  const css = read('style.css');
  for (const id of ['challengeWordList', 'challengeTargetCount', 'challengeTargetProgress']) assert.ok(html.includes(`id="${id}"`));
  assert.match(html, /YOUR WORD CHECKLIST/);
  assert.match(html, /Words to find/);
  assert.match(app, /function renderChallengeTargets/);
  assert.match(app, /TO FIND · \+\$\{score\(item\.word\)\}/);
  assert.match(app, /✓ FOUND · \+\$\{score\(item\.word\)\}/);
  assert.match(app, /state\.round\.score \+= earned/);
  assert.match(app, /state\.garden\.points \+= earned/);
  assert.match(css, /\.challenge-target-list/);
});

test('Challenge has a manual End Round action and reports both found and missed words', () => {
  const html = read('index.html');
  const app = read('app.js');
  const css = read('style.css');
  for (const id of ['endRound', 'roundResultTitle', 'roundResultScore', 'roundResultDetail', 'roundResultFound', 'roundResultMissed']) {
    assert.ok(html.includes(`id="${id}"`), `${id} should exist`);
  }
  assert.match(html, /End round/);
  assert.match(app, /\$\('endRound'\)\.addEventListener\('click', \(\) => finishRound\('manual'\)\)/);
  assert.match(app, /const missedWords = allWords\.filter\(word => !state\.round\.found\.has\(word\)\)/);
  assert.match(app, /renderRoundResultWords\('roundResultFound', foundWords, true\)/);
  assert.match(app, /renderRoundResultWords\('roundResultMissed', missedWords, false\)/);
  assert.match(app, /if \(!state\.round\.active\) return/);
  assert.match(css, /\.button-end-round/);
});

test('a found challenge word receives its score only once and updates the live checklist', () => {
  const app = read('app.js');
  assert.match(app, /const inActiveRound = state\.mode === 'challenge' && state\.round\.active/);
  assert.match(app, /const alreadyFound = inActiveRound \? state\.round\.found\.has\(cleanWord\) : state\.foundOnBoard\.has\(cleanWord\)/);
  assert.match(app, /if \(alreadyFound\)[\s\S]*?return false/);
  assert.match(app, /const earned = score\(cleanWord\);[\s\S]*?if \(inActiveRound\) \{[\s\S]*?state\.round\.found\.add\(cleanWord\);[\s\S]*?state\.round\.score \+= earned;[\s\S]*?renderFoundInRound\(\)/);
});

test('correct words award points in Explore as well as in an active Challenge', () => {
  const app = read('app.js');
  assert.match(app, /state\.garden\.points \+= earned/);
  assert.match(app, /const earned = score\(cleanWord\)/);
  assert.match(app, /state\.foundOnBoard\.add\(cleanWord\)/);
  assert.match(app, /if \(alreadyFound\)[\s\S]*?return false/);
  assert.match(app, /function scoreLabel/);
  assert.match(app, /roundScoreLabel/);
});

test('the challenge checklist also renders before the timer starts', () => {
  const app = read('app.js');
  assert.match(app, /function renderFoundInRound\([\s\S]*?renderChallengeTargets\(\)/);
  assert.match(app, /const found = state\.round\.active \|\| state\.round\.found\.size \? state\.round\.found : state\.foundOnBoard/);
});
