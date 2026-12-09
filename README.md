# Cards: Kaali Teeri, Mindi Kot, Kachuful, and Gappa

Multiplayer web games for friends. Choose **Create Room** to select the game, player count, deck count, and (for Mindi) trump mode. Friends choose **Join Room** and enter the room code. **Play with bots** fills the other seats for solo testing.

## Run

Requires Node.js 20 or newer, PostgreSQL, and a Google Web client ID. Copy `.env.example` to a local environment file or set `DATABASE_URL` and `GOOGLE_CLIENT_ID` in your shell. From this folder:

```powershell
node server.js
```

Open the URL printed by the server on the host computer. It starts at `http://localhost:3000` and tries ports 3001 through 3010 if 3000 is busy. For phones on the same Wi-Fi network, replace `localhost` with the host computer's LAN IP and keep the printed port. The host firewall may need to allow that port.

## Rules implemented

### Kaali Teeri

- Choose 4–6 players with one deck. At six players, two decks are also available. Seven or eight players use two decks. To deal equally, remove 2s first, then 4s, 6s, and 8s, taking clubs before diamonds, hearts, and spades. With two decks, both copies of a card are removed before moving to the next suit. All 250 or 500 card points remain in play.
- Bids run from 150 to 250 with one deck and 300 to 500 with two decks, in steps of 5. Each player may **Wait** once to remain in the auction; on their next turn they must bid or choose **Out**. The last player must bid if nobody else has bid.
- The bidder chooses the trump suit (sir) and calls one card for each partner slot. Even tables have equal teams. At five players, bids below 200 call one partner, otherwise two. At seven players, bids below 400 call two partners, otherwise three. The bidder may call a card in their own hand and fill a partner slot themselves; the opposing team then has one more player.
- With two decks, the first holder to play a called card fills that partner slot. Called cards are public. The **Teams** button shows revealed partners and the opposing team after all partners are known.
- Follow the led suit if possible. If void, any card may be played; trump beats the led suit.
- The led suit is shown in the table center. After everyone plays, their cards remain visible for five seconds with the trick winner highlighted before points are awarded. If two identical cards appear in one trick, the later one wins.
- The bidding team wins when it captures at least its bid, including an exact bid. Otherwise the opponents win.
- Each match adds the bid value to each winning player's score. On an opponent win, each player on the bidder's side also receives the negative bid value. A full-screen result announces winners, team card points, and the bid.
- Select a card, then press **Play card** to confirm. Bids, cards, trick wins, and match wins play different sounds.

### Mindi Kot

- Four players use one deck; six may use one or two; eight use two. The creator starts after the table fills. Two random captains are chosen and a coin toss decides who picks first. They alternate picks, then players sit in alternating team seats.
- The first dealer is chosen randomly from the team that lost the toss. The toss winner's teammate seated next to the dealer leads. In later hands, the dealer is chosen from the previous hand's losing team.
- **Bandh Sir:** The first player sees only shuffled card backs and hides one without seeing its face. The card's suit is trump when a player who cannot follow suit chooses to ask for the reveal. Asking is optional; anyone who asks must play a trump if they hold one. The hidden card returns to its holder's hand when revealed. If nobody asks, it reveals automatically before the holder's last turn.
- **Cut Sir:** No card is hidden. The first off-suit card played by someone unable to follow suit establishes its suit as trump immediately.
- Teams see trick counts and captured 10s face up. The team with more 10s wins; equal 10s are decided by tricks won, and equal tricks are a draw. Taking every 10 is a **Mindi Kot**: each player on the losing team receives one coat 🧥. Coat totals are saved with each player's Google account and remain visible by their name across rooms.
- Cards are selected before pressing **Play card**. Tricks stay visible for five seconds, and tosses, deals, plays, trump reveals, wins, and coats have distinct effects.

### Kachuful

- Three to six players use one deck; seven or eight use two. Each Kachuful consists of 16 hands with 1, 2, 3, 4, 5, 6, 7, 8, 8, 7, 6, 5, 4, 3, 2, and 1 card per player.
- Trump rotates every hand: **Ka** (spades), **Ch** (diamonds), **Fu** (clubs), **L** (hearts), then repeats. The first bidder leads the first trick; the first bidder moves one seat clockwise next hand.
- Everyone bids the exact number of tricks they expect, from zero through the number of cards dealt. The last bidder cannot choose a bid that would make all bids sum to the hand's trick count.
- Players must follow suit when possible. Trump beats the led suit. With two decks, the later identical winning card wins.
- An exact bid earns **10 + bid** points, including 10 for an exact zero. A miss earns zero. The separate scoreboard shows each player's bid and score for all 16 hands, with a final celebration for the highest total. Tied highest totals share the win.

### Gappa (Bluff)

- Two to five players use one deck; six to eight use two. The entire deck is dealt, with at most one card difference between hands. A random player leads, and turns move anticlockwise.
- The leader selects 1–15 cards, calls a rank and count, and either lets the game randomize their placement or arranges the cards before confirming. The face-down cards appear as a matrix on the table. Other players must call that same rank while the pile stays active.
- Each turn offers **Play**, **Challenge**, or **Pass**. A pass does not remove a player from the round. When everyone passes consecutively, the pile is discarded and the last person to play cards leads the next pile. The latest batch stays at the top of the table with a bright border and label.
- A challenger chooses one card from the most recent player's batch, then confirms **Reveal card**. If the card matches the called rank, the challenger picks up the whole pile and the challenged player leads. Otherwise the challenged player picks it up and the challenger leads. The revealed card and outcome remain visible briefly while the pile moves toward the loser.
- Card hands are grouped by rank from Ace through King. The original Gujarati-style number and rank calls announce plays; distinct “Gappu” and “A Popat” effects announce challenges. Each player can mute or unmute the Gappa voice from the table header; the setting stays in that browser and leaves sound effects on. The first player out receives a crown; the last receives the potty emoji. Placings are stored with the signed-in player.

Players sign in with Google. PostgreSQL stores player profiles, sessions, room state, and each player's match result. Kaali bid points, Mindi wins/coats, Kachuful exact bids and points, and Gappa wins are tracked separately. Rooms survive server restarts. Players can resume a prior room after signing in on another browser.

## Deploy on Render

Connect this repository to a **Web Service** with the Free plan. Use `npm ci` as the build command and `npm start` as the start command. The root directory is the repository root. Set the health check path to `/health`. The Node server serves both the frontend files and the game API from one service, so no separate static site is needed.

Create a Neon PostgreSQL project and set its connection string (including `sslmode=require`) as the Render Web Service's `DATABASE_URL` environment variable. A region near the Render Web Service reduces latency. Set `GOOGLE_CLIENT_ID` to a Google OAuth 2.0 **Web application** client ID. Add the deployed `https://...onrender.com` origin to its Authorized JavaScript origins. The sign-in button uses a browser callback, so it needs no Authorized redirect URI. Set both variables before deploying this version.

The server creates its tables at startup. Neon Free storage does not have Render's 30-day database expiration, though its capacity and compute quotas still apply. Keep backups for scores you cannot afford to lose.

The **Leave room** button asks for confirmation. In a lobby it frees the seat. During a match, a bot takes the departing player's seat so the other players can finish.

## Checks

```powershell
node --test
```
