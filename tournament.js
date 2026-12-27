// ===== SETTINGS =====
const TOURNAMENT_KEY = "food-leaderboard-tournament";      // where the current tournament is saved
const HISTORY_KEY = "food-leaderboard-tournament-history"; // where finished tournaments are saved
const PICK_PAUSE = 400; // milliseconds before a new match accepts a tap, so a double-tap can't pick twice
const RESULT_TIME = 450; // milliseconds the winner glows before the next match (matches --result-time in style.css)
const CONFETTI_PIECES = 90;
const CONFETTI_TIME = 2600; // milliseconds before the confetti is cleared away

// The bracket, in the order the matches are played.
// "seeds" means those two seeds play each other.
// "winnersOf" means the winners of those two matches play each other.
const BRACKET = [
  { id: "QF1", round: "Quarter-final", number: 1, seeds: [1, 8] },
  { id: "QF2", round: "Quarter-final", number: 2, seeds: [4, 5] },
  { id: "QF3", round: "Quarter-final", number: 3, seeds: [2, 7] },
  { id: "QF4", round: "Quarter-final", number: 4, seeds: [3, 6] },
  { id: "SF1", round: "Semi-final", number: 1, winnersOf: ["QF1", "QF2"] },
  { id: "SF2", round: "Semi-final", number: 2, winnersOf: ["QF3", "QF4"] },
  { id: "F", round: "Final", number: 1, winnersOf: ["SF1", "SF2"] },
];
const TOURNAMENT_SIZE = 8; // the bracket above is drawn for 8 dishes


// ===== SAVING AND LOADING =====

// A tournament looks like this:
// {
//   id: 1767000000000,
//   startedAt: "2026-01-01T18:00:00.000Z",
//   finishedAt: null,            (becomes the date once there is a champion)
//   entrants: [ { seed, name, cuisine, photo, score }, ...8 of them ],
//   matches:  [ { id, round, number, dishes: [entrant, entrant], winner: "dish name" }, ... ]
// }
// "matches" only holds matches that have been played, so its length tells us which match is next.
let tournament = loadTournament(); // null means there isn't one
let matchShownAt = 0;
let isShowingResult = false; // true while the winner is glowing, so nothing else can be pressed
let bracketOpener = null;    // the "View bracket" button that was pressed, so Back knows where to go

function loadSaved(key) {
  try {
    return JSON.parse(localStorage.getItem(key));
  } catch (error) {
    return null; // nothing readable was saved
  }
}

function loadTournament() {
  const saved = loadSaved(TOURNAMENT_KEY);
  return saved && Array.isArray(saved.entrants) && Array.isArray(saved.matches) ? saved : null;
}

function loadHistory() {
  const saved = loadSaved(HISTORY_KEY);
  return Array.isArray(saved) ? saved : [];
}

function save(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (error) {
    get("save-warning").hidden = false;
  }
}


// ===== WORKING OUT THE BRACKET =====

function isTournamentUnfinished() {
  return tournament !== null && tournament.matches.length < BRACKET.length;
}

function findMatch(id) {
  return tournament.matches.find((match) => match.id === id);
}

function getWinner(match) {
  return match.dishes.find((dish) => dish.name === match.winner);
}

function getLoser(match) {
  return match.dishes.find((dish) => dish.name !== match.winner);
}

// Finds the two dishes that meet in a match
function getMatchDishes(bracketMatch) {
  if (bracketMatch.seeds) {
    return bracketMatch.seeds.map((seed) => tournament.entrants.find((dish) => dish.seed === seed));
  }
  return bracketMatch.winnersOf.map((id) => getWinner(findMatch(id)));
}


// ===== STARTING =====

// Called whenever the leaderboard is shown
function updateTournamentButton() {
  const button = get("tournament-button");
  button.textContent = isTournamentUnfinished() ? "Continue tournament" : "Start tournament";
  button.disabled = !isTournamentUnfinished() && !canStartTournament();
  get("leaderboard-bracket-button").hidden = tournament === null;
}

function canStartTournament() {
  return DISHES.length >= TOURNAMENT_SIZE && DISHES.every(isScored);
}

function startTournament() {
  if (!canStartTournament()) return;

  // Copy the top 8, so later changes to scores can't affect this tournament
  const entrants = getRankedDishes().slice(0, TOURNAMENT_SIZE).map((dish, index) => ({
    seed: index + 1,
    name: dish.name,
    cuisine: dish.cuisine,
    photo: dish.photo,
    score: scores[dish.name],
  }));

  const now = new Date();
  tournament = {
    id: now.getTime(),
    startedAt: now.toISOString(),
    finishedAt: null,
    entrants: entrants,
    matches: [],
  };
  save(TOURNAMENT_KEY, tournament);
  showTournament();
}

function startOrContinueTournament() {
  if (isTournamentUnfinished()) {
    showTournament();
  } else {
    startTournament();
  }
}

// Used when all scores are reset. The history of finished tournaments is kept.
function clearTournament() {
  tournament = null;
  save(TOURNAMENT_KEY, tournament);
}


// ===== PLAYING MATCHES =====

// Shows the next match, or the champion if every match has been played
function showTournament() {
  if (isTournamentUnfinished()) {
    showMatch();
  } else {
    showChampion();
  }
}

function showMatch() {
  const bracketMatch = BRACKET[tournament.matches.length];
  const matchesInRound = BRACKET.filter((match) => match.round === bracketMatch.round).length;

  get("match-title").textContent = matchesInRound === 1
    ? bracketMatch.round
    : `${bracketMatch.round} ${bracketMatch.number} of ${matchesInRound}`;

  const [left, right] = getMatchDishes(bracketMatch).map(makeDishButton);
  left.classList.add("from-left");
  right.classList.add("from-right");
  get("match-dishes").replaceChildren(left, makeElement("span", "versus", "VS"), right);
  get("undo-button").hidden = tournament.matches.length === 0;

  showScreen("match-screen");
  get("match-title").focus({ preventScroll: true });
  matchShownAt = Date.now();
}

function makeDishButton(dish) {
  const button = makeElement("button", "match-dish");
  const photo = makeElement("span", "photo");
  showPhoto(photo, dish);

  button.append(
    photo,
    makeElement("span", "match-dish-name", dish.name),
    makeElement("span", "cuisine", dish.cuisine)
  );
  button.addEventListener("click", () => pickWinner(dish, button));
  return button;
}

function pickWinner(dish, button) {
  if (isShowingResult) return;
  if (Date.now() - matchShownAt < PICK_PAUSE) return; // probably a double-tap

  const bracketMatch = BRACKET[tournament.matches.length];
  tournament.matches.push({
    id: bracketMatch.id,
    round: bracketMatch.round,
    number: bracketMatch.number,
    dishes: getMatchDishes(bracketMatch),
    winner: dish.name,
  });

  // That was the final, so add this tournament to the history
  if (!isTournamentUnfinished()) {
    tournament.finishedAt = new Date().toISOString();
    save(HISTORY_KEY, [...loadHistory(), tournament]);
  }

  // Save straight away, so the pick is safe even if the page closes during the animation
  save(TOURNAMENT_KEY, tournament);
  showResult(button);
}

// Makes the winner glow and the loser fade (see .won and .lost in style.css), then moves on
function showResult(winningButton) {
  isShowingResult = true;
  get("match-dishes").querySelectorAll(".match-dish").forEach((button) => {
    button.classList.add(button === winningButton ? "won" : "lost");
  });

  setTimeout(() => {
    isShowingResult = false;
    showTournament();
  }, RESULT_TIME);
}

function undoLastPick() {
  if (isShowingResult) return;

  // If the final is being undone, this result no longer belongs in the history
  if (!isTournamentUnfinished()) {
    tournament.finishedAt = null;
    save(HISTORY_KEY, loadHistory().filter((past) => past.id !== tournament.id));
  }

  tournament.matches.pop();
  save(TOURNAMENT_KEY, tournament);
  showTournament();
}


// ===== BRACKET SCREEN =====

function showBracket(event) {
  if (isShowingResult) return;
  bracketOpener = event.currentTarget;

  // One column per round
  const rounds = [...new Set(BRACKET.map((match) => match.round))];
  get("bracket").replaceChildren(...rounds.map(makeRound));

  showScreen("bracket-screen");
  get("bracket-title").focus({ preventScroll: true });
  sendWinnersForward();
}

function closeBracket() {
  showScreen(bracketOpener.closest(".screen").id);
  bracketOpener.focus({ preventScroll: true });
  matchShownAt = Date.now(); // so a double-tap on Back can't pick a dish
}

function makeRound(round) {
  const matches = BRACKET.filter((match) => match.round === round);
  const column = makeElement("section", "round");
  const list = makeElement("ol", "round-matches");
  list.append(...matches.map(makeBracketMatch));
  column.append(makeElement("h2", "", matches.length > 1 ? `${round}s` : round), list);
  return column;
}

function makeBracketMatch(bracketMatch) {
  const played = findMatch(bracketMatch.id);
  const item = makeElement("li", played ? "bracket-match played" : "bracket-match");
  const pair = makeElement("div", "bracket-pair");

  [0, 1].forEach((position) => {
    pair.append(makeSlot(bracketMatch, position, played));
  });
  item.append(pair);
  return item;
}

// One dish in the bracket, or an empty space if we don't know who will be there yet
function makeSlot(bracketMatch, position, played) {
  // From the semi-finals on, each space is filled by the winner of an earlier match
  const cameFrom = bracketMatch.winnersOf ? bracketMatch.winnersOf[position] : null;
  const earlierMatch = cameFrom ? findMatch(cameFrom) : null;
  if (cameFrom && !earlierMatch) return makeElement("div", "slot slot-empty", "To be decided");

  const dish = cameFrom
    ? getWinner(earlierMatch)
    : tournament.entrants.find((entrant) => entrant.seed === bracketMatch.seeds[position]);

  const slot = makeElement("div", "slot");
  const photo = makeElement("div", "photo photo-small");
  showPhoto(photo, dish);
  slot.append(photo, makeElement("span", "slot-name", dish.name));

  if (played) {
    const won = played.winner === dish.name;
    slot.classList.add(won ? "slot-won" : "slot-lost");
    slot.append(makeElement("span", "visually-hidden", won ? "Won" : "Lost"));
  }
  slot.dataset.match = bracketMatch.id;
  if (cameFrom) slot.dataset.cameFrom = cameFrom;
  return slot;
}

// Makes each winner glide from its old match into the next round.
// We measure how far apart the two spaces are, then the "advance" animation in style.css does the moving.
function sendWinnersForward() {
  const moves = [...get("bracket").querySelectorAll("[data-came-from]")].map((slot) => {
    const oldSlot = get("bracket").querySelector(`.slot-won[data-match="${slot.dataset.cameFrom}"]`);
    const from = oldSlot.getBoundingClientRect();
    const to = slot.getBoundingClientRect();
    return { slot, x: from.left - to.left, y: from.top - to.top };
  });

  moves.forEach(({ slot, x, y }) => {
    slot.style.setProperty("--from-x", `${x}px`);
    slot.style.setProperty("--from-y", `${y}px`);
    slot.classList.add(slot.dataset.match === "F" ? "advance-late" : "advance");
  });
}


// ===== CHAMPION SCREEN =====

function showChampion() {
  const final = findMatch("F");
  const champion = getWinner(final);

  showPhoto(get("champion-photo"), champion);
  get("champion-name").textContent = champion.name;
  get("champion-cuisine").textContent = champion.cuisine;

  get("other-finishers").replaceChildren(
    makeFinisher("Runner-up", getLoser(final)),
    makeFinisher("Semi-finalist", getLoser(findMatch("SF1"))),
    makeFinisher("Semi-finalist", getLoser(findMatch("SF2")))
  );

  showScreen("champion-screen");
  get("champion-name").focus({ preventScroll: true });
  throwConfetti();
}

// Each piece gets its own random direction, colour and spin. The movement itself is in style.css.
function throwConfetti() {
  const colours = ["#f2b84b", "#ffe9ad", "#f7f1e3", "#d9654f", "#4fa884"];
  const random = (min, max) => min + Math.random() * (max - min);

  const pieces = Array.from({ length: CONFETTI_PIECES }, (_, index) => {
    const piece = makeElement("span");
    piece.style.background = colours[index % colours.length];
    piece.style.setProperty("--x", `${random(-48, 48)}vw`);
    piece.style.setProperty("--y", `${random(-12, 30)}vh`);
    piece.style.setProperty("--spin", `${random(-900, 900)}deg`);
    piece.style.animationDelay = `${random(0, 150)}ms`;
    return piece;
  });

  get("confetti").replaceChildren(...pieces);
  setTimeout(() => pieces.forEach((piece) => piece.remove()), CONFETTI_TIME);
}

function makeFinisher(label, dish) {
  const item = makeElement("li", "finisher");
  const photo = makeElement("div", "photo photo-small");
  showPhoto(photo, dish);
  item.append(
    photo,
    makeElement("p", "finisher-label", label),
    makeElement("h2", "", dish.name),
    makeElement("p", "cuisine", dish.cuisine)
  );
  return item;
}


// ===== CONNECTING THE BUTTONS =====

// app.js calls this once when the page opens
function setUpTournament() {
  get("tournament-button").addEventListener("click", startOrContinueTournament);
  get("undo-button").addEventListener("click", undoLastPick);
  get("undo-final-button").addEventListener("click", undoLastPick);
  document.querySelectorAll(".view-bracket").forEach((button) => {
    button.addEventListener("click", showBracket);
  });
  get("bracket-back-button").addEventListener("click", closeBracket);
  get("view-leaderboard-button").addEventListener("click", showLeaderboard);
  get("new-tournament-button").addEventListener("click", startTournament);
}
