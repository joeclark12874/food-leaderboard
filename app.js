// ===== SETTINGS: safe to change =====
const QUALIFYING_PLACES = 8;  // how many dishes are marked "Qualified" (the bracket in tournament.js needs 8)
const MIN_SCORE = 0;          // lowest score on the slider
const MAX_SCORE = 10;         // highest score on the slider
const SCORE_STEP = 0.5;       // 0.5 means half points
const STARTING_SCORE = 5;     // where the slider sits for each new dish
const PHOTO_FOLDER = "images/";
const PODIUM_PLACES = 3;      // how many dishes stand on the podium (style.css has gold, silver and bronze)
const CARD_DELAY = 60;        // milliseconds between each leaderboard card sliding in
const STORAGE_KEY = "food-leaderboard-scores"; // the label her scores are saved under


// ===== SMALL HELPERS =====

// Finds something on the page by its id
function get(id) {
  return document.getElementById(id);
}

// Makes a new page element, with an optional class and text
function makeElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

// 7 becomes "7.0", so all scores line up neatly
function formatScore(score) {
  return score.toFixed(1);
}


// ===== SAVING AND LOADING SCORES =====

// Scores look like this: { "Mummy Oxtail": 9.5, "Zizzi Sticky Pig": 7 }
let scores = loadScores();
let currentDish = null;

function loadScores() {
  try {
    // localStorage only holds text, so JSON.parse turns the text back into scores
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return saved && typeof saved === "object" ? saved : {};
  } catch (error) {
    return {}; // nothing readable was saved, so start fresh
  }
}

function saveScores() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(scores));
  } catch (error) {
    get("save-warning").hidden = false;
  }
}

function isScored(dish) {
  return typeof scores[dish.name] === "number";
}


// ===== PHOTOS =====

const PLACEHOLDER = `
  <div class="photo-placeholder">
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">
      <circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/>
    </svg>
    <span>Photo coming soon</span>
  </div>`;

// Puts a dish's photo in a box, or a placeholder if the photo can't be found
function showPhoto(box, dish) {
  const photo = makeElement("img");
  photo.alt = dish.name;
  photo.onerror = () => { box.innerHTML = PLACEHOLDER; };
  photo.src = PHOTO_FOLDER + dish.photo;

  const backdrop = makeElement("img", "photo-backdrop");
  backdrop.alt = "";
  backdrop.src = photo.src;

  box.replaceChildren(backdrop, photo);
}


// ===== SWITCHING SCREENS =====

function showScreen(id) {
  document.querySelectorAll(".screen").forEach((screen) => {
    screen.hidden = screen.id !== id;
  });
  window.scrollTo(0, 0);
}


// ===== SCREEN 1: WELCOME =====

function showWelcome() {
  const scoredCount = DISHES.filter(isScored).length;
  const hasStarted = scoredCount > 0;

  get("welcome-text").textContent = hasStarted
    ? `Welcome back. You've scored ${scoredCount} of ${DISHES.length} dishes.`
    : `${DISHES.length} dishes, one judge. Score each one, and the top ${QUALIFYING_PLACES} qualify.`;
  get("start-button").textContent = hasStarted ? "Continue tasting round" : "Start tasting round";
  get("welcome-reset-button").hidden = !hasStarted;

  showScreen("welcome-screen");
}


// ===== SCREEN 2: TASTING ROUND =====

// Shows the first dish without a score, or the leaderboard if there are none left
function showNextDish() {
  currentDish = DISHES.find((dish) => !isScored(dish));
  if (!currentDish) {
    showLeaderboard();
    return;
  }

  const dishNumber = DISHES.filter(isScored).length + 1;
  get("progress-text").textContent = `Dish ${dishNumber} of ${DISHES.length}`;
  get("progress-fill").style.width = `${(dishNumber / DISHES.length) * 100}%`;

  showPhoto(get("dish-photo"), currentDish);
  get("dish-name").textContent = currentDish.name;
  get("dish-cuisine").textContent = currentDish.cuisine;
  get("score-slider").value = STARTING_SCORE;
  updateScoreDisplay();

  showScreen("tasting-screen");
  get("dish-name").focus({ preventScroll: true });

  // Remove and re-add the class so the animation plays again for every dish
  get("dish").classList.remove("arriving");
  void get("dish").offsetWidth;
  get("dish").classList.add("arriving");
}

function updateScoreDisplay() {
  get("score-value").textContent = formatScore(Number(get("score-slider").value));
}

function saveScoreAndContinue() {
  scores[currentDish.name] = Number(get("score-slider").value);
  saveScores();
  showNextDish();
}


// ===== SCREEN 3: LEADERBOARD =====

// Highest score first. If two scores are equal, sort alphabetically.
function getRankedDishes() {
  return [...DISHES].sort((a, b) =>
    scores[b.name] - scores[a.name] || a.name.localeCompare(b.name)
  );
}

// One of the top 3, standing on a gold, silver or bronze block
function makePodiumPlace(dish, index) {
  const place = makeElement("li", `podium-place place-${index + 1}`);
  // 3rd arrives first and 1st arrives last, to build some suspense
  place.style.animationDelay = `${(PODIUM_PLACES - 1 - index) * CARD_DELAY}ms`;

  const photo = makeElement("div", "photo photo-small");
  showPhoto(photo, dish);

  const block = makeElement("div", "podium-block");
  block.append(
    makeElement("span", "podium-rank", index + 1),
    makeElement("span", "podium-score", formatScore(scores[dish.name]))
  );

  place.append(photo, makeElement("h2", "", dish.name), makeElement("p", "cuisine", dish.cuisine), block);
  return place;
}

function makeCard(dish, index) {
  const qualified = index < QUALIFYING_PLACES;
  const card = makeElement("li", qualified ? "card qualified" : "card");
  card.style.animationDelay = `${index * CARD_DELAY}ms`; // cards arrive one after another

  const photo = makeElement("div", "photo photo-small");
  showPhoto(photo, dish);

  const details = makeElement("div");
  details.append(makeElement("h2", "", dish.name), makeElement("p", "cuisine", dish.cuisine));

  card.append(makeElement("span", "rank", index + 1), photo, details);
  if (qualified) card.append(makeElement("span", "badge", "Qualified"));

  card.append(makeElement("span", "score", formatScore(scores[dish.name])));
  return card;
}

function showLeaderboard() {
  get("leaderboard-text").textContent = `The top ${QUALIFYING_PLACES} dishes qualify for the tournament.`;

  const cards = getRankedDishes().map((dish, index) =>
    index < PODIUM_PLACES ? makePodiumPlace(dish, index) : makeCard(dish, index)
  );
  get("podium").replaceChildren(...cards.slice(0, PODIUM_PLACES));
  get("leaderboard-list").replaceChildren(...cards.slice(PODIUM_PLACES));

  updateTournamentButton();
  showScreen("leaderboard-screen");
  get("leaderboard-title").focus({ preventScroll: true });
}


// ===== RESET =====

function askToReset() {
  get("reset-dialog").showModal();
}

function resetScores() {
  scores = {};
  saveScores();
  clearTournament();
  get("reset-dialog").close();
  showWelcome();
}


// ===== START THE APP =====

const slider = get("score-slider");
slider.min = MIN_SCORE;
slider.max = MAX_SCORE;
slider.step = SCORE_STEP;
get("score-max").textContent = MAX_SCORE;

slider.addEventListener("input", updateScoreDisplay);
get("start-button").addEventListener("click", showNextDish);
get("next-button").addEventListener("click", saveScoreAndContinue);
get("reset-button").addEventListener("click", askToReset);
get("welcome-reset-button").addEventListener("click", askToReset);
get("cancel-reset-button").addEventListener("click", () => get("reset-dialog").close());
get("confirm-reset-button").addEventListener("click", resetScores);
setUpTournament();
setUpAnalysis();

// If every dish already has a score, go straight to the leaderboard
if (DISHES.every(isScored)) {
  showLeaderboard();
} else {
  showWelcome();
}
