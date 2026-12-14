# 👟 Gather Steps Bot

A small Node.js bot that counts how far people walk in your [Gather](https://gather.town) space, one tile = one step. Teammates can check their steps and see a leaderboard from Gather's chat.

```text
!steps
👟 Ada: 1,204 steps today · 6,880 this week · 41,317 all time. You're #2 today.

!leaderboard
🏆 Top walkers, today:
🥇 Grace: 1,530
🥈 Ada: 1,204
🥉 Linus: 977
```

## Features

- **Counts real walking.** Each tile moved is a step. Teleports don't count: portals, desk jumps, respawns, changing maps and any jump longer than a few tiles are all skipped.
- **Today, this week and all time.** Counts are kept per day in your time zone, so "today" resets at your team's midnight. No cron job needed.
- **Chat commands.** `!steps` replies privately. `!leaderboard` posts to whichever chat it was asked in, with a cooldown so the channel doesn't get flooded.
- **Survives restarts.** Counts are saved to a JSON file every 30 seconds and on shutdown. Saves are atomic, so a crash can't corrupt the file.
- **One dependency:** Gather's official [`@gathertown/gather-game-client`](https://www.npmjs.com/package/@gathertown/gather-game-client).

## Chat commands

| Command | What it does | Where the reply goes |
| --- | --- | --- |
| `!steps` | Your steps today, in the last 7 days and all time, plus your rank today | Private message to you |
| `!leaderboard` (or `!lb`) | Today's top 5 walkers | The chat you asked in* |
| `!leaderboard week` | Top walkers over the last 7 days | The chat you asked in* |
| `!leaderboard all` | Top walkers of all time | The chat you asked in* |
| `!steps help` | Lists the commands | Private message to you |

\* A leaderboard asked for in global chat is posted to global chat. One asked for anywhere else, or within 30 seconds of the last global post, is sent to you privately.

## Setup

You need **Node.js 22 or newer** and access to the Gather space.

1. **Get an API key.** Sign in to Gather as the account the bot should act as, then generate a key at <https://app.gather.town/apikeys>.
   The bot's chat messages show up under this account's name, so a dedicated account (e.g. "Step Counter 👟") works best. That account needs to be able to enter the space.

2. **Install.**

   ```bash
   git clone https://github.com/<you>/gather-steps-bot.git
   cd gather-steps-bot
   npm install
   ```

3. **Configure.** Copy the template and fill in the two required values:

   ```bash
   cp .env.example .env
   ```

   ```env
   GATHER_API_KEY=your_api_key
   GATHER_SPACE_ID=https://app.gather.town/app/aBcD1234efGH5678/My-Office
   ```

   You can paste the space URL straight from your browser. The bot converts it to the `aBcD1234efGH5678\My-Office` form the API uses.

4. **Run.**

   ```bash
   npm start
   ```

   When you see `✅ Bot connected to Gather!`, walk a few tiles and type `!steps` in chat.

`.env` and the `data/` folder are in `.gitignore`. Never commit your API key.

## Configuration

Set these in `.env` or as real environment variables (real environment variables win). Only the first two are required.

| Variable | Default | Description |
| --- | --- | --- |
| `GATHER_API_KEY` | — | Your Gather API key |
| `GATHER_SPACE_ID` | — | Space URL, or `id\Name` |
| `TIMEZONE` | machine's zone | When "today" rolls over, as an IANA name like `America/New_York` |
| `DATA_FILE` | `data/steps.json` | Where counts are saved |
| `MAX_STEP_DISTANCE` | `3` | A move longer than this many tiles counts as a teleport |
| `COMMAND_PREFIX` | `!` | Change if `!` clashes with another bot |
| `LEADERBOARD_SIZE` | `5` | How many people the leaderboard shows |
| `LEADERBOARD_COOLDOWN_SECONDS` | `30` | Minimum gap between leaderboards posted to global chat |
| `RETAIN_DAYS` | `31` | Per-day history kept (minimum 7). All-time totals are never pruned |
| `SAVE_INTERVAL_SECONDS` | `30` | How often counts are written to disk |

## Keeping it running

The bot only counts steps while it's running, so host it somewhere that stays on.

**On a machine you control**, use [PM2](https://pm2.keymetrics.io/) to restart it after crashes and reboots:

```bash
npm install -g pm2
pm2 start src/index.js --name gather-steps
pm2 save && pm2 startup
```

**With Docker** (Railway, Fly.io, Render, a VPS, etc.), mount a volume at `/app/data` so counts survive redeploys:

```bash
docker build -t gather-steps-bot .
docker run -d --restart unless-stopped \
  --env-file .env \
  -v gather-steps-data:/app/data \
  gather-steps-bot
```

On hosts with ephemeral disks, always attach a persistent volume. Without one, counts reset on every deploy.

## How steps are counted

The bot listens for Gather's `playerMoves` events and compares each player's new tile with their previous one:

- **Same map, moved 1–3 tiles:** that many steps.
- **Changed maps, or jumped more than `MAX_STEP_DISTANCE` tiles:** a teleport. No steps, and counting carries on from the new spot.
- **First time the bot sees someone** (on startup, when they join, or after a reconnect): sets their starting point. No steps.

The bot's own account is never counted. Steps taken while the bot is offline aren't counted either.

## Data and privacy

`data/steps.json` stores each player's Gather user ID, display name and step counts. Nothing else is stored, and nothing is sent anywhere except replies to Gather chat. If people in your space would want to know about tracking like this, tell them before you turn it on.

## Development

```bash
npm test   # runs the test suite with Node's built-in test runner
```

| File | Purpose |
| --- | --- |
| `src/index.js` | Entry point: loads config, connects, saves on a timer and on shutdown |
| `src/bot.js` | Connects Gather events to the counter, store and commands |
| `src/stepCounter.js` | Turns positions into steps and filters out teleports |
| `src/store.js` | Per-day and all-time totals, plus JSON persistence |
| `src/commands.js` | Parses chat commands and writes the replies |
| `src/config.js` | Reads and checks environment variables |
| `src/dates.js` | Time-zone-aware day keys |

`bot.js` takes the Gather `Game` object as a parameter, so `test/bot.test.js` can drive it with a fake. No network or API key is needed to run the tests.

### Ideas for contributions

- Private congratulations at 1,000, 5,000 and 10,000 steps
- A daily winner announcement at midnight
- Posting a daily summary to Slack or Discord through a webhook
- A SQLite store for larger spaces

## License

[MIT](LICENSE)
