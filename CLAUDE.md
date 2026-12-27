# Food Leaderboard – notes for Claude

## About me
- I'm a beginner learning to code. Explain changes in plain English.
- Make small, focused changes and tell me which files and lines you changed.
- Only build the stage I ask for.

## Tech rules
- Plain HTML, CSS and JavaScript only. A chart library from a CDN (Chart.js) is fine for charts. No installs.
- Must work when I double-click index.html.
- All dishes live in data.js so I can edit them by hand. Photos live in the images folder.
- Keep settings (e.g. bracket size) in a clearly commented settings section.

## The app
- A food ranking app for my girlfriend, Jamie.
- Each dish: name, restaurant, cuisine, photo file name, and score (her taste score out of 10, half points allowed).
- Score leaderboard: all dishes sorted by score.
- Tournament: the top 8 by score are seeded into a knockout bracket (1v8, 4v5, 2v7, 3v6). Each match shows two dishes and she picks the winner. Quarter-finals → semi-finals → final → champion.
- Later stages: bracket view and animations, an analysis page (upsets vs seeding, score vs result, averages by cuisine and restaurant, tournament history).
- Style: clean, modern and premium, like a food awards show, with smooth animations.