// The Analysis page: looks at the latest finished tournament and the current leaderboard scores.
// Part 1 does the calculations. Part 2 puts the results on the page.

// ===== SETTINGS =====

// How far a dish got is stored as a number, so it can be compared and put on a chart:
// 1 = out in the quarter-finals, 2 = out in the semi-finals, 3 = lost the final, 4 = champion
const ROUND_NAMES = { 1: "Quarter-final", 2: "Semi-final", 3: "Final", 4: "Champion" };
const FINAL_ROUND = 3;
const CHAMPION_ROUND = 4;


// =====================================================
// PART 1: THE CALCULATIONS
// None of these touch the page. They take saved data in and give an answer back.
// getWinner() and getLoser() come from tournament.js.
// =====================================================

// AVERAGE: add all the numbers up, then divide by how many there are.
function average(numbers) {
  return numbers.reduce((total, number) => total + number, 0) / numbers.length;
}

// LATEST TOURNAMENT: of the tournaments where the final was played, the one that finished last.
// Gives back null if none have been finished.
function getLatestTournament(history) {
  const finished = history
    .filter((past) => past.finishedAt && past.matches.some((match) => match.id === "F"))
    .sort((a, b) => b.finishedAt.localeCompare(a.finishedAt)); // newest first
  return finished.length > 0 ? finished[0] : null;
}

// CHAMPION AND RUNNER-UP: the winner and loser of the final.
function getFinalists(past) {
  const final = past.matches.find((match) => match.id === "F");
  return { champion: getWinner(final), runnerUp: getLoser(final) };
}

// TASTING SUMMARY: her average score, and the dish (or dishes, if tied) with the highest score.
// Uses her current scores, and skips any dish she hasn't scored yet.
function getTastingSummary() {
  const scored = DISHES.filter(isScored);
  if (scored.length === 0) return null;

  const highest = Math.max(...scored.map((dish) => scores[dish.name]));
  return {
    average: average(scored.map((dish) => scores[dish.name])),
    count: scored.length,
    highest: highest,
    topDishes: scored.filter((dish) => scores[dish.name] === highest),
  };
}

// UPSETS: seed 1 is the best seed, so a bigger seed number means a lower-ranked dish.
// A match is an upset when the winner's seed number is bigger than the loser's.
// The gap is one seed minus the other: seed 7 beating seed 2 is a gap of 5.
// Biggest gap first. Equal gaps stay in the order the matches were played.
function getUpsets(past) {
  const upsets = [];
  past.matches.forEach((match) => {
    const winner = getWinner(match);
    const loser = getLoser(match);
    if (winner.seed > loser.seed) {
      upsets.push({ winner, loser, gap: winner.seed - loser.seed, round: match.round });
    }
  });
  return upsets.sort((a, b) => b.gap - a.gap);
}

// PREDICTED ROUND: how far a dish would get if the better seed won every match.
// Seed 1 wins it all, seed 2 loses the final, seeds 3-4 reach the semi-finals, the rest go out first.
function getPredictedRound(seed) {
  if (seed === 1) return 4;
  if (seed === 2) return 3;
  if (seed <= 4) return 2;
  return 1;
}

// ROUND REACHED: everyone starts in round 1, and each win moves a dish up one.
// So 0 wins = quarter-final, 1 = semi-final, 2 = final, 3 = champion.
function getRoundReached(past, dishName) {
  return 1 + past.matches.filter((match) => match.winner === dishName).length;
}

// HEAD VS HEART: for each of the 8 dishes, compare the round it reached with the round
// its seed predicted. (Its seed IS its tasting rank when the tournament started.)
//   difference above 0 = went further than its score predicted (heart favourite)
//   difference below 0 = fell short of its score
// If seed 1 loses the final it fell short, but it didn't "go out early",
// so a beaten finalist isn't called an underachiever.
function getHeadVsHeart(past) {
  return past.entrants.map((dish) => {
    const reached = getRoundReached(past, dish.name);
    const predicted = getPredictedRound(dish.seed);
    const difference = reached - predicted;

    let group = "expected";
    if (difference > 0) group = "heart";
    if (difference < 0 && reached < FINAL_ROUND) group = "under";

    return { name: dish.name, seed: dish.seed, score: dish.score, reached, predicted, difference, group };
  }).sort((a, b) => b.difference - a.difference || a.seed - b.seed);
}

// CUISINES: average her current scores for the dishes of each cuisine, and count how many
// matches that cuisine won in the latest tournament. Highest average first, unscored cuisines last.
function getCuisines(past) {
  const winners = past.matches.map(getWinner);
  const names = [...new Set([...DISHES, ...past.entrants].map((dish) => dish.cuisine))]; // Set removes repeats

  return names.map((name) => {
    const scored = DISHES.filter((dish) => dish.cuisine === name && isScored(dish));
    return {
      name,
      average: scored.length > 0 ? average(scored.map((dish) => scores[dish.name])) : null,
      dishCount: scored.length,
      wins: winners.filter((dish) => dish.cuisine === name).length,
    };
  }).sort((a, b) => (b.average ?? -1) - (a.average ?? -1) || a.name.localeCompare(b.name));
}


// =====================================================
// PART 2: SHOWING THE RESULTS
// =====================================================

let lastGameScreen = "welcome-screen"; // where the "Game" button goes back to
let charts = []; // the charts on the page now, so they can be cleared before drawing new ones

function showAnalysis() {
  if (isShowingResult) return; // a match winner is still glowing
  const current = document.querySelector(".screen:not([hidden])").id;
  if (current !== "analysis-screen") lastGameScreen = current;

  const latest = getLatestTournament(loadHistory());
  get("analysis-empty").hidden = latest !== null;
  get("analysis-content").hidden = latest === null;

  // The screen must be visible before the charts are drawn, so they can measure their space
  showScreen("analysis-screen");
  markCurrentPage(true);
  if (latest) {
    const upsets = getUpsets(latest);
    const dishes = getHeadVsHeart(latest);
    const cuisines = getCuisines(latest);
    get("analysis-text").textContent = `Your latest tournament, finished ${formatDate(latest.finishedAt)}, and the current leaderboard.`;
    drawHeadlines(latest, upsets);
    drawUpsets(upsets);
    drawHeadVsHeart(dishes);
    drawCuisines(cuisines);
    drawCharts(dishes, cuisines.filter((cuisine) => cuisine.average !== null));
  }
  get("analysis-title").focus({ preventScroll: true });
}

function backToGame() {
  if (get("analysis-screen").hidden) return; // already in the game
  showScreen(lastGameScreen);
  markCurrentPage(false);
  matchShownAt = Date.now(); // so a double-tap can't pick a dish
}

// Underlines the right button in the menu
function markCurrentPage(isAnalysis) {
  get("nav-analysis").setAttribute("aria-current", isAnalysis ? "page" : "false");
  get("nav-game").setAttribute("aria-current", isAnalysis ? "false" : "page");
}

function formatDate(date) {
  return new Date(date).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

// plural(1, "win") is "1 win", plural(2, "win") is "2 wins"
function plural(count, word) {
  return `${count} ${word}${count === 1 ? "" : "s"}`;
}

// Fills a table body. Each row is a list of values, and the first value is the row's heading.
function fillTable(id, rows) {
  get(id).replaceChildren(...rows.map((values) => {
    const row = makeElement("tr");
    values.forEach((value, index) => {
      const cell = makeElement(index === 0 ? "th" : "td", "", value);
      if (index === 0) cell.scope = "row";
      row.append(cell);
    });
    return row;
  }));
}


// ----- 1. Headlines -----

function drawHeadlines(latest, upsets) {
  const { champion, runnerUp } = getFinalists(latest);
  const tasting = getTastingSummary();

  get("headlines").replaceChildren(
    makeStat("Latest champion", champion.name, `Beat ${runnerUp.name} in the final`, champion),
    makeStat("Upsets", upsets.length, `In ${latest.matches.length} matches`),
    tasting
      ? makeStat("Average tasting score", formatScore(tasting.average), `Across ${tasting.count} ${tasting.count === 1 ? "dish" : "dishes"}`)
      : makeStat("Average tasting score", "–", "No scores right now"),
    tasting
      ? makeStat("Highest-rated dish", tasting.topDishes.map((dish) => dish.name).join(" and "), `Scored ${formatScore(tasting.highest)}`, tasting.topDishes[0])
      : makeStat("Highest-rated dish", "–", "No scores right now")
  );
}

// One stat card. Cards about a dish also show its photo.
function makeStat(label, value, note, dish) {
  const card = makeElement("li", dish ? "stat stat-dish" : "stat");
  if (dish) {
    const photo = makeElement("div", "photo photo-small");
    showPhoto(photo, dish);
    card.append(photo);
  }
  const text = makeElement("div");
  text.append(
    makeElement("p", "stat-label", label),
    makeElement("p", "stat-value", value),
    makeElement("p", "stat-note", note)
  );
  card.append(text);
  return card;
}


// ----- 2. Upsets -----

function drawUpsets(upsets) {
  get("upset-total").textContent = upsets.length === 0
    ? "No upsets. The better seed won every match."
    : `${plural(upsets.length, "upset")}, biggest seed gap first.`;
  get("upset-list").replaceChildren(...upsets.map(makeUpset));
}

function makeUpset({ winner, loser, gap, round }) {
  const item = makeElement("li", "upset");
  const sentence = makeElement("p");
  sentence.append(
    `Seed ${winner.seed} `, makeElement("strong", "", winner.name),
    ` beat Seed ${loser.seed} `, makeElement("strong", "", loser.name)
  );
  const text = makeElement("div");
  text.append(sentence, makeElement("p", "note", round));

  const gapLabel = makeElement("p", "upset-gap", gap);
  gapLabel.append(makeElement("span", "", "seed gap"));
  item.append(gapLabel, text);
  return item;
}


// ----- 3. Head vs Heart -----

function drawHeadVsHeart(dishes) {
  const heart = dishes.filter((dish) => dish.group === "heart");
  const under = dishes.filter((dish) => dish.group === "under").reverse(); // furthest short first

  fillVerdicts("heart-list", heart, "No dish went further than its score predicted.");
  fillVerdicts("under-list", under, "No high scorer went out early.");
  fillTable("head-heart-table", [...dishes]
    .sort((a, b) => b.score - a.score)
    .map((dish) => [dish.name, formatScore(dish.score), dish.seed, ROUND_NAMES[dish.predicted], ROUND_NAMES[dish.reached]]));
}

function fillVerdicts(id, dishes, emptyMessage) {
  const items = dishes.map((dish) => {
    const item = makeElement("li");
    item.append(
      makeElement("strong", "", dish.name),
      makeElement("p", "note", `Predicted: ${ROUND_NAMES[dish.predicted]}. Reached: ${ROUND_NAMES[dish.reached]}.`)
    );
    return item;
  });
  get(id).replaceChildren(...(items.length > 0 ? items : [makeElement("li", "note", emptyMessage)]));
}


// ----- 4. Cuisines -----

function drawCuisines(cuisines) {
  fillTable("cuisine-table", cuisines.map((cuisine) => [
    cuisine.name,
    cuisine.average === null ? "–" : formatScore(cuisine.average),
    cuisine.wins,
  ]));
}


// ----- The charts -----

function drawCharts(dishes, cuisines) {
  charts.forEach((chart) => chart.destroy());
  charts = [];

  const chartsLoaded = typeof Chart !== "undefined"; // false if there's no internet
  get("scatter-box").hidden = !chartsLoaded;
  get("cuisine-box").hidden = !chartsLoaded || cuisines.length === 0;
  get("chart-warning").hidden = chartsLoaded;
  get("cuisine-empty").hidden = cuisines.length > 0;
  if (!chartsLoaded) return;

  // Use the same fonts and colours as the rest of the app (they're set at the top of style.css)
  Chart.defaults.font.family = getColour("--body-font");
  Chart.defaults.font.size = 13;
  Chart.defaults.color = getColour("--muted");
  Chart.defaults.maintainAspectRatio = false; // the box in style.css decides the height
  Chart.defaults.animation.duration = matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 700;
  Object.assign(Chart.defaults.plugins.tooltip, {
    backgroundColor: getColour("--background"),
    borderColor: getColour("--line"),
    borderWidth: 1,
    titleColor: getColour("--text"),
    bodyColor: getColour("--text"),
    padding: 12,
    cornerRadius: 10,
    usePointStyle: true,
  });

  charts.push(makeScatterChart(dishes));
  if (cuisines.length > 0) charts.push(makeCuisineChart(cuisines));
}

// Reads a value from the settings at the top of style.css
function getColour(name) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

function makeScatterChart(dishes) {
  // Each group has its own shape as well as its own colour, so colour isn't the only clue
  const makeGroup = (label, group, colour, shape, size) => ({
    label,
    data: dishes.filter((dish) => dish.group === group).map((dish) => ({ x: dish.score, y: dish.reached, dish })),
    backgroundColor: getColour(colour),
    borderColor: getColour("--panel"),
    borderWidth: 2,
    pointStyle: shape,
    pointRadius: size,
    pointHoverRadius: size + 3,
    pointHitRadius: 12, // makes the dots easier to tap
    clip: false, // don't cut dots in half at the edges
  });
  const line = getColour("--line");
  const lowest = Math.min(...dishes.map((dish) => dish.score));
  const highest = Math.max(...dishes.map((dish) => dish.score));

  return new Chart(get("scatter-chart"), {
    type: "scatter",
    data: {
      datasets: [
        makeGroup("Heart favourite", "heart", "--chart-gold", "triangle", 10),
        makeGroup("Underachiever", "under", "--chart-blue", "rectRot", 9),
        makeGroup("As expected", "expected", "--muted", "circle", 7),
      ],
    },
    options: {
      scales: {
        x: {
          title: { display: true, text: "Tasting score" },
          min: Math.max(MIN_SCORE, Math.floor(lowest - 0.5)),
          max: Math.min(MAX_SCORE, Math.ceil(highest + 0.5)),
          ticks: { stepSize: 1 },
          grid: { color: line },
          border: { color: line },
        },
        y: {
          min: 0.75,
          max: 4.25,
          // Only label the four real rounds
          afterBuildTicks: (axis) => { axis.ticks = [1, 2, 3, CHAMPION_ROUND].map((value) => ({ value })); },
          ticks: { callback: (value) => ROUND_NAMES[value] },
          grid: { color: line },
          border: { display: false },
        },
      },
      plugins: {
        legend: { position: "bottom", labels: { usePointStyle: true, padding: 16 } },
        tooltip: {
          callbacks: {
            label: ({ raw }) => [raw.dish.name, `Scored ${formatScore(raw.x)}`, `Reached: ${ROUND_NAMES[raw.y]}`],
          },
        },
      },
    },
  });
}

function makeCuisineChart(cuisines) {
  return new Chart(get("cuisine-chart"), {
    type: "bar",
    data: {
      labels: cuisines.map((cuisine) => cuisine.name),
      datasets: [{
        data: cuisines.map((cuisine) => cuisine.average),
        backgroundColor: getColour("--chart-gold"),
        borderRadius: 4,
        maxBarThickness: 24,
      }],
    },
    options: {
      indexAxis: "y", // sideways bars, so the names fit on a phone
      interaction: { mode: "index", axis: "y", intersect: false },
      scales: {
        x: {
          title: { display: true, text: "Average tasting score" },
          min: 0,
          max: MAX_SCORE,
          grid: { color: getColour("--line") },
          border: { display: false },
        },
        y: {
          grid: { display: false },
          border: { color: getColour("--line") },
          ticks: { color: getColour("--text") },
        },
      },
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: ({ dataIndex }) => {
              const { average, dishCount, wins } = cuisines[dataIndex];
              return [
                `Average ${formatScore(average)} from ${dishCount} ${dishCount === 1 ? "dish" : "dishes"}`,
                plural(wins, "match win"),
              ];
            },
          },
        },
      },
    },
  });
}


// ===== CONNECTING THE BUTTONS =====

// app.js calls this once when the page opens
function setUpAnalysis() {
  get("nav-game").addEventListener("click", backToGame);
  get("nav-analysis").addEventListener("click", showAnalysis);
  get("analysis-back-button").addEventListener("click", backToGame);
}
