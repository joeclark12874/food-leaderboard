# Food Leaderboard – notes for Claude

## About me
- I'm a beginner learning to code. Explain changes in plain English.
- Make small, focused changes and tell me which files and lines you changed.
- Only build the stage I ask for.

## Tech rules
- Plain HTML, CSS and JavaScript only. A chart library from a CDN (Chart.js) is fine for charts. No installs.
- Must work when I double-click index.html.
- Dishes live in data.js with only: name, cuisine, photo file name. Photos live in the images folder.
- Scores are entered in the game and saved in the browser (localStorage), not in data.js.
- Keep settings (e.g. bracket size) in a clearly commented settings section.

## The game (for my girlfriend, Jamie)
1. Tasting round: each dish shown one at a time; she gives a taste score out of 10 (half points) with a slider. Progress is saved so she can continue later.
2. Leaderboard: dishes ranked by her scores; top 8 qualify.
3. Tournament: top 8 seeded into a knockout bracket (1v8, 4v5, 2v7, 3v6). Each match shows two dishes and she picks one. Quarter-finals → semi-finals → final → champion.
4. Analysis: upsets vs seeding, score vs result, average score by cuisine, tournament history.
- Style: clean, modern and premium, like a food awards show, with smooth animations.