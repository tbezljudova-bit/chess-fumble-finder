# Fumble Finder

Live site: [tbezljudova-bit.github.io/chess-fumble-finder](https://tbezljudova-bit.github.io/chess-fumble-finder/)

Type a Chess.com username. Fumble Finder shows your 15 most recent losses. Open one and you see the move that fumbled the game, and the move that would have saved it. You can play the better line on the board. The piece that slipped tells a short joke about a famous fumble.

You can add a specific game by pasting a Chess.com link or the game score. The site remembers the last player you looked up, and the next visit opens that list.

![Landing](docs/screenshots/landing.png)

![Your 15 most recent losses](docs/screenshots/losses.png)

![The fumble](docs/screenshots/fumble.png)

![Playing the better line](docs/screenshots/line.png)

![On a phone](docs/screenshots/mobile.png)

## How it works

The games come from Chess.com's public API. Stockfish runs in your browser and looks at the game there. Nothing is stored on a server. The last player, and any game you add, stay in this browser.

## Run it locally

```bash
npm install
npm run dev
```

`npm test` checks the fumble rule. `npm run build` prepares the site. Pushing `main` publishes it with GitHub Pages.

## Credits

Stockfish 19 Lite runs in the browser. Stockfish is GPL-3.0, and so is this project. The full license is in [LICENSE](LICENSE).

Games come from the [Chess.com Published Data API](https://www.chess.com/news/view/published-data-api). This project is separate from Chess.com. It does not use their logos.

Win chances follow the curve Lichess publishes. The pieces are the Maestro set. The typeface is Inter.
