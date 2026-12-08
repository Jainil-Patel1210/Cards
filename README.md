# Kaali Teeri

Four-player web game. Create a private room for four people, or choose **Play with 3 bots** to finish a match in one browser.

## Run

Requires Node.js 18 or newer. From this folder:

```powershell
node server.js
```

Open the URL printed by the server on the host computer. It starts at `http://localhost:3000` and tries ports 3001 through 3010 if 3000 is busy. For phones on the same Wi-Fi network, replace `localhost` with the host computer's LAN IP and keep the printed port. The host firewall may need to allow that port.

## Rules implemented

- Standard 52-card deck, 13 cards per player, 250 card points.
- Bids from 150 to 250 in steps of 5. Each player may **Wait** once to remain in the auction; on their next turn they must bid or choose **Out**. The last player must bid if nobody else has bid.
- Bidder chooses the trump suit (sir) and calls a card outside their hand. The partner's identity is revealed when that card is played.
- Follow the led suit if possible. If void, any card may be played; trump beats the led suit.
- The led suit is shown in the table center. After the fourth card, all four cards remain visible for five seconds with the trick winner highlighted before points are awarded.
- The bidding team wins when it captures at least its bid, including an exact bid. Otherwise the opponents win.
- Each match adds the bid value to both winners' scores. On an opponent win, both bidder-team players also receive the negative bid value.

The server keeps rooms and scores in memory. Restarting it clears active games. This version is intended for four players on a trusted local network; it has no account system or reconnection recovery beyond the seat stored in each browser.

## Deploy on Render

Connect this repository to a **Web Service** with the Free plan. Use `npm install` as the build command and `npm start` as the start command. The root directory is the repository root. Set the health check path to `/health`. The Node server serves both the frontend files and the game API from one service, so no separate static site is needed.

No database is required for the first trial. Active rooms and scores live in the server's memory and will be lost when Render restarts, redeploys, or spins down the service. Add durable storage before relying on long-running games or permanent scores.

## Checks

```powershell
node --test
```
