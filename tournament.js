// ===== SETTINGS =====
const TOURNAMENT_KEY = "food-leaderboard-tournament";      // where the current tournament is saved
const HISTORY_KEY = "food-leaderboard-tournament-history"; // where finished tournaments are saved
const PICK_PAUSE = 400; // milliseconds before a new match accepts a tap, so a double-tap can't pick twice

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
  get("match-dishes").replaceChildren(...getMatchDishes(bracketMatch).map(makeDishButton));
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
  button.addEventListener("click", () => pickWinner(dish));
  return button;
}

function pickWinner(dish) {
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

  save(TOURNAMENT_KEY, tournament);
  showTournament();
}

function undoLastPick() {
  // If the final is being undone, this result no longer belongs in the history
  if (!isTournamentUnfinished()) {
    tournament.finishedAt = null;
    save(HISTORY_KEY, loadHistory().filter((past) => past.id !== tournament.id));
  }

  tournament.matches.pop();
  save(TOURNAMENT_KEY, tournament);
  showTournament();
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
  get("view-leaderboard-button").addEventListener("click", showLeaderboard);
  get("new-tournament-button").addEventListener("click", startTournament);
}
