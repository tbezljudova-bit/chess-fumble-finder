# Fumble Finder

Live site: [tbezljudova-bit.github.io/chess-fumble-finder](https://tbezljudova-bit.github.io/chess-fumble-finder/)

Enter a Chess.com username. Fumble Finder lists that player's recent public losses and shows the move that gave the game away, next to the move the engine would have played.

![Landing](docs/screenshots/landing.png)

![Recent losses](docs/screenshots/losses.png)

![The fumble](docs/screenshots/fumble.png)

## How to use it

1. Type a Chess.com username. There is no login. The app reads public games only.
2. Pick a loss. The list appears first, then each row fills in with `Fumbled on move N` or `No clear fumble`.
3. The board starts on the position before that move. Red is the move that was played. Green is the better move. The chart under the board is the win chance, and a click jumps to that point in the game.

Lunichessplay is a good one to try. In the 24 Nov 2026 rapid loss to chinnchili, move 32 `e7` dropped the chance from 56% to 13%. `Qe5` held it.

## Run it locally

```bash
npm install
npm run dev
```

`npm test` checks the fumble rule. `npm run build` typechecks, copies Stockfish into the site, and writes `dist`. Pushing `main` runs the same build in GitHub Actions and publishes `dist` to GitHub Pages.

## Credits

Stockfish 19 Lite runs in the browser. Stockfish is GPL-3.0, and so is this project. The full license is in [LICENSE](LICENSE).

Games come from the [Chess.com Published Data API](https://www.chess.com/news/view/published-data-api). This project is not part of Chess.com and does not use their logos.

Win chances use the curve Lichess publishes. The pieces are the Maestro set. The typeface is Inter.
