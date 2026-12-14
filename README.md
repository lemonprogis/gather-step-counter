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

## Get started

### 1. Get a Gather API key

Sign in to Gather as the account the bot should act as, then generate a key at <https://app.gather.town/apikeys>.

The bot's chat messages show up under this account's name, so a dedicated account (e.g. "Step Counter 👟") works best. That account needs to be able to enter your space.

You'll also need your **space URL**, the address in your browser when you're in the space, e.g. `https://app.gather.town/app/aBcD1234efGH5678/My-Office`.

### 2. Run the image

The bot is published as a Docker image for Intel/AMD and ARM: `ghcr.io/lemonprogis/gather-step-counter`. It only counts steps while it's running, so run it somewhere that stays on.

```bash
docker run -d --name gather-steps --restart unless-stopped \
  -e GATHER_API_KEY=your_api_key \
  -e GATHER_SPACE_ID="https://app.gather.town/app/aBcD1234efGH5678/My-Office" \
  -e TIMEZONE=America/New_York \
  -v gather-steps-data:/app/data \
  ghcr.io/lemonprogis/gather-step-counter:latest
```

- `TIMEZONE` sets when "today" resets. Use your team's zone; without it, the image uses UTC.
- The `-v` volume keeps step counts across restarts and upgrades. Without it, counts are lost when the container is removed.

Run `docker logs -f gather-steps` and wait for `✅ Bot connected to Gather!`. Then walk a few tiles in your space and type `!steps` in chat.

<details>
<summary>Prefer Docker Compose?</summary>

Save this as `compose.yaml`, put your settings in a `.env` file next to it (see [.env.example](.env.example)), then run `docker compose up -d`.

```yaml
services:
  gather-steps:
    image: ghcr.io/lemonprogis/gather-step-counter:latest
    restart: unless-stopped
    env_file: .env
    volumes:
      - gather-steps-data:/app/data

volumes:
  gather-steps-data:
```

To upgrade: `docker compose pull && docker compose up -d`.

</details>

### Upgrading

```bash
docker pull ghcr.io/lemonprogis/gather-step-counter:latest
docker rm -f gather-steps
# then run the same docker run command again: the counts stay in the volume
```

`:latest` is the newest release. Pin a version such as `:1` or `:1.0.0` if you'd rather upgrade on your own schedule.

### Other container hosts

On Fly.io, Render, Railway, Kubernetes and similar, run the same image with the same environment variables and a persistent volume mounted at `/app/data`. The container runs as a non-root user (UID 1000). If your host mounts volumes owned by root, give that user write access. Railway, for example, needs `RAILWAY_RUN_UID=0`.

## Configuration

Pass these to the container with `-e` or an env file (or put them in `.env` when running from source). Only the first two are required.

| Variable | Default | Description |
| --- | --- | --- |
| `GATHER_API_KEY` | — | Your Gather API key |
| `GATHER_SPACE_ID` | — | Space URL, or `id\Name` |
| `TIMEZONE` | `UTC` in the image, otherwise the machine's zone | When "today" rolls over, as an IANA name like `America/New_York` |
| `DATA_FILE` | `data/steps.json` | Where counts are saved |
| `MAX_STEP_DISTANCE` | `3` | A move longer than this many tiles counts as a teleport |
| `COMMAND_PREFIX` | `!` | Change if `!` clashes with another bot |
| `LEADERBOARD_SIZE` | `5` | How many people the leaderboard shows |
| `LEADERBOARD_COOLDOWN_SECONDS` | `30` | Minimum gap between leaderboards posted to global chat |
| `RETAIN_DAYS` | `31` | Per-day history kept (minimum 7). All-time totals are never pruned |
| `SAVE_INTERVAL_SECONDS` | `30` | How often counts are written to disk |

## How steps are counted

The bot listens for Gather's `playerMoves` events and compares each player's new tile with their previous one:

- **Same map, moved 1–3 tiles:** that many steps.
- **Changed maps, or jumped more than `MAX_STEP_DISTANCE` tiles:** a teleport. No steps, and counting carries on from the new spot.
- **First time the bot sees someone** (on startup, when they join, or after a reconnect): sets their starting point. No steps.

The bot's own account is never counted. Steps taken while the bot is offline aren't counted either.

## Data and privacy

`data/steps.json` stores each player's Gather user ID, display name and step counts. Nothing else is stored, and nothing is sent anywhere except replies to Gather chat. If people in your space would want to know about tracking like this, tell them before you turn it on.

## Development

Running from source needs Node.js 22 or newer:

```bash
git clone https://github.com/lemonprogis/gather-step-counter.git
cd gather-step-counter
npm install
cp .env.example .env   # then fill in GATHER_API_KEY and GATHER_SPACE_ID
npm start
npm test               # runs the test suite with Node's built-in test runner
```

`.env` and the `data/` folder are in `.gitignore`. Never commit your API key.

To build the image locally: `docker build -t gather-steps-bot .`

`package.json` uses `overrides` to force patched versions of `protobufjs`, `axios`, `lodash` and `uuid`. The Gather client pins vulnerable ones. Recheck these when the Gather client gets a new release.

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

Maintainers: see [docs/releasing.md](docs/releasing.md) for publishing the image.

### Ideas for contributions

- Private congratulations at 1,000, 5,000 and 10,000 steps
- A daily winner announcement at midnight
- Posting a daily summary to Slack or Discord through a webhook
- A SQLite store for larger spaces

## License

[MIT](LICENSE)
