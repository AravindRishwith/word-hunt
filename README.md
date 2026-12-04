# Word Hunt

**Word Hunt** is a browser-based 4 × 4 word-finding game for young learners, families and classrooms. Players connect neighbouring letters to find familiar words, earn points and build a personal word collection.

The visual theme keeps the requested **British Racing Green, Natural Warm Cream and Deep Gold** palette. The starter word basket contains **1,083 short, familiar everyday words**, including familiar Indian foods, festivals, games and transport words. It is a curated everyday practice list, not an official Grade 2 syllabus.

## Open it in Visual Studio Code

1. Download and extract `word-hunt-project.zip`.
2. Open Visual Studio Code.
3. Select **File → Open Folder** and choose the extracted `word-hunt` folder.
4. Open `index.html`.
5. For the smoothest preview, install the recommended **Live Server** extension and select **Open with Live Server** from the `index.html` context menu.

You can also double-click `index.html` to open it directly in a modern browser. The app has no build step, package install, server API or online account requirement. Game logic and the starter word collection are local files. Internet is only needed if you choose to install or use the optional Live Server extension.

## What is included

### Core game modes

- **Explore:** the solver finds words on the current 4 × 4 board. Select a result to draw its route and read its clue. Save a word to My Word Collection.
- **Challenge:** play a 60-second, 90-second or 2-minute round. A live checklist displays every word available on the current puzzle, its letter count and its point reward. Every target word is listed with its letter count and point reward. Correct words are marked as found and earn points immediately; duplicates do not score twice. Use **End round** at any time to see found words, missed words and the final score. Correct words also earn collection points in Explore mode. The large hint panel is available in every mode and reveals help in three steps: a topic clue, the first and last letters, then the answer path.
- **Watch:** step through or play the search process. The board highlights explored routes, found words and dead ends.

### Board tools

- Generate a fresh board with enough words for a playable round.
- Shuffle the letters, rotate the board, or undo a board change.
- Enter 16 letters manually for a custom board.
- Drag through neighbouring tiles or tap a path and confirm it. The confirmation step prevents a short word from being submitted before a child can continue a longer word.
- Type a word to check whether it can be formed on the current board.

### Child-friendly additions

- Choose a minimum length (3+, 4+, 5+ or 6+) or switch to an exact-length hunt (exactly 3, 4, 5 or 6 letters).
- Three scoring styles: Star Points, Classic Points and One Point per Letter.
- My Word Collection stores saved words in the browser using `localStorage`.
- Six collectible badges reward saving words, exploring topics and completing a timed round.
- Optional sound effects; they are off by default.
- Word clues and topic labels for learning new vocabulary.
- Searchable word basket with topic filters and a word checker.
- Family and teacher support for loading a `.txt`/`.csv` list or pasting words. Custom lists accept 3–8 letter words and replace the starter list for the current session. The Restore Starter Words button restores the built-in list.

## The starter vocabulary

The built-in collection has 1,083 unique words, each 3–8 letters long, across animals, food, school, home, family, nature, travel, sports, Indian culture, daily objects, actions, describing words, people and places. Examples include `cat`, `dog`, `water`, `elephant`, `mango`, `idli`, `dosa`, `roti`, `chai`, `poha`, `auto`, `bus`, `cricket`, `holi`, `diwali`, `rangoli`, `school`, `pencil`, `flower`, `rain` and `tiffin`.

The list is designed to feel familiar in an Indian home or classroom while still giving room for discovery. Teachers or families should adjust it to the learners' reading level and local vocabulary.

## Clear feedback and smoother play

- Every submitted word shows the spelling, the actual number of letters and a clear result. Examples: correct, wrong length, already found, not in the word list, or not formable on the current board.
- The length rule is visible and configurable. “Exactly 5” accepts only five-letter words; “5 or more” also accepts six-, seven- and eight-letter words.
- The hint panel spans the full game area rather than sitting inside the narrow side panel. Its text is larger and its three steps are: topic clue, first/last letters, and answer path.
- Tile positions are measured after layout changes and reused while tracing. Pointer movement is processed with `requestAnimationFrame`, and long drags are sampled so a quick movement does not skip a tile.
- Solved boards are cached, and board generation is split into small batches so the browser can update between batches.

## How the game works

1. The app loads the word objects from `words.js` and builds a prefix tree (trie) in `engine.js`.
2. The solver starts at each of the 16 tiles and explores neighbouring squares, including diagonals.
3. A 16-bit used-square mask prevents the same tile from being reused in one word.
4. The trie lets the solver stop exploring a route as soon as the current letters are not the start of any word.
5. The generator creates random boards and keeps boards that meet the selected word-count and longest-word targets.
6. The UI draws routes over the board and keeps the learner's collected words and points locally.

## Project files

| File | Purpose |
| --- | --- |
| `index.html` | Page structure, navigation, game controls and learning sections. |
| `style.css` | Full responsive design using green, cream and gold. |
| `app.js` | UI state, interactions, timer, hints, badges, word collection, generator and dictionary tools. |
| `engine.js` | Word normalization, trie, solver, path finder, search trace, scoring and board generator. |
| `words.js` | Curated 1,083-word starter collection with topic labels and hints. |
| `tests/engine.test.js` | Tests for vocabulary, board parsing, trie search, route rules, scoring and generation. |
| `tests/project.test.js` | Tests for file links, DOM IDs, layout features, palette and persistence hooks. |
| `docs/PRESENTATION_SCRIPT.md` | Presentation approach, demo plan, speaking script and sample questions. |
| `docs/PROJECT_APPROACH.md` | Project purpose, design decisions and technical flow. |
| `docs/Word_Hunt_Project_Guide.docx` | Formatted project explanation, presentation plan and full speaking transcript. |
| `TEST_REPORT.md` | Automated, browser and responsive test results. |
| `.vscode/` | Editor settings and Live Server recommendation. |

## Verification

- 28 automated Node tests pass.
- `npm run check` passes syntax checks for all three JavaScript files.
- Chromium testing confirmed the live Challenge checklist, exact point updates, duplicate prevention, manual End Round, separate found/missed result lists, Explore rewards, exact-length and minimum-length rules (TRACE is 5 letters; SCHOOL is 6), off-board rejection, typed-word feedback, all three hint stages, CAT drag tracing and mobile layout. Additional smoke checks cover custom boards, undo, custom word-list replacement and restore, timed Challenge, Watch controls, Board Lab and sound toggle.
- Desktop and 390 px mobile layouts were checked for horizontal overflow; both passed. No page JavaScript errors were recorded.

## Run the checks (optional)

Node.js 18 or newer is needed only for the automated checks. From the project folder, open the VS Code terminal and run:

```bash
npm run check
npm test
```

The browser application itself needs no Node.js installation.

## Privacy and limitations

- No user account, analytics service or backend is used.
- Saved words, badges and points remain in the current browser's local storage. Clearing browser site data will clear this progress.
- A custom word list replaces the starter words for the current page session; it is not permanently uploaded or shared.
- The app is a practice game and not a school assessment, spelling curriculum or substitute for teacher guidance.
- The starter vocabulary was curated for familiarity, but children have different home languages and experiences. A grown-up can customise the word list.
