<p align="center"><img src="docs/cover.png" alt="23.59 PARTY, New Year Cup: 15 live multiplayer games and midnight on a 3D globe"></p>

<p align="center"><b>Pick your country. Hop into 2027 together.</b></p>

<p align="center"><a href="https://2359.party">Play</a> · <a href="#what-is-inside">What is inside</a> · <a href="#quick-start">Quick start</a> · <a href="#how-it-is-built">How it is built</a> · <a href="#security">Security</a></p>

<p align="center"><a href="https://2359.party"><img src="https://2359.party/visits.svg" alt="visits"></a></p>

A New Year's Eve party that runs in the browser. Play for your country or team up with friends: race chained together, play tombala with secret messages, watch midnight move across a live 3D globe and set off fireworks that everyone sees. Eleven languages: English, Turkish, Chinese, Hindi, Spanish, Arabic, French, Bengali, Portuguese, Russian and Indonesian, phone and desktop, no sign-up and no download.

> **Status:** version 0.1, live at [2359.party](https://2359.party). Tested with automated players, not yet with a large real crowd.

🇹🇷 **Türkçe:** 23.59 PARTY (New Year Cup), tarayıcıda çalışan bir yılbaşı partisi. Ülkeni seçersin, takımın ülken olur: zincirli toplarla parkur koş, gizli mesajlı tombala oyna, gece yarısının dünyayı gezişini izle. Çalıştırmak için Node 24 yeterli: `node server.js`.

## What is inside
| | |
|---|---|
| **Country Arena** | 15 live multiplayer mini-games, for your country, with a crew of friends or one side against another, with team and match chat: Chained Balls, Chained Bridge, Snow Slope, Cracking Ice, sleds, sumo, hockey, snowballs and more |
| **Tombala Night** | Live tables of up to 60 players, a TV view, and messages that open when someone wins a row |
| **Shared sky** | One fireworks sky for everyone on the site, with a live count per country |
| **Draw War** | One shared drawing for the whole site, with a normal pen, four sizes and an eraser. Each player draws freely for 4 seconds a minute; the paper is 11,000 × 7,000 px with a mini-map, and countries are ranked by the area they hold |
| **Live globe** | Real day and night, with a countdown for your own time zone |
| **Country Cup** | Quiz qualifiers pick five starters and five substitutes per country, then live matches |
| **Around the world** | Country rooms, traditions, and notes that stay sealed until midnight arrives there |
| **Party games** | 12 Grapes, Stop at Midnight, Merge the Gifts, party wheel, quizzes |

<p>
<img src="public/covers/bridge.webp" width="32%" alt="Chained Bridge">
<img src="public/covers/melt.webp" width="32%" alt="Cracking Ice">
<img src="public/covers/tombala.webp" width="32%" alt="Tombala Night">
<img src="public/covers/chain.webp" width="32%" alt="Chained Balls">
<img src="public/covers/cup.webp" width="32%" alt="Country Cup">
<img src="public/covers/draw.webp" width="32%" alt="Draw War">
</p>

## Quick start
Needs [Node.js](https://nodejs.org) 24 or newer. There is nothing to install.

```
node server.js                 # http://localhost:4027
npm test                       # rules, fairness, attacks, repository hygiene
node tools/playtest.mjs        # plays all 15 arena games over real sockets, about 2 minutes
```

Rehearse midnight in Türkiye:

```
FAKE_NOW=2026-12-31T20:59:30Z CUP_INTERVAL_MIN=1 PORT=4028 node server.js
```

## How it is built
Plain Node.js (`node:http`, `node:sqlite`), a small WebSocket layer, server-sent events and vanilla JavaScript modules. The only third-party code is a bundled copy of three.js.

| Path | What |
|---|---|
| `server.js` | HTTP, API, sessions, limits |
| `lib/` | Rooms, cup, tombala, moderation, storage, WebSocket |
| `public/` | The site; `public/shared/games.js` is the physics used by both server and browser |
| `data/` | Traditions and time zones |
| `tools/` | Cover pictures, promo pictures, music, playtest |
| `test/` | Automated tests |

## Settings (environment)
| Name | Meaning |
|---|---|
| `PORT` | Default 4027 |
| `ORIGIN` | Public address, e.g. `https://example.com`, used in link previews |
| `TRUST_PROXY=1` | Set only behind a proxy that sets `X-Forwarded-For` (included in the Dockerfile) |
| `CUP_INTERVAL_MIN` | Minutes between cup kick-offs, default 10 |
| `ADMIN_TOKEN` | Enables `POST /api/admin/hide {kind,id}` and `/api/admin/ban {uid}` with header `X-Admin-Token`, and `GET /api/admin/stats` |

## Ads
Copy `ads.example.json` to `ads.json` and restart. Slots: `home`, `world`, `tombala`, `game`, `cup`. A slot takes either a sponsor (`sponsor`, `text`, `url`) or a network banner snippet (`html`, `width`, `height`). Network code runs in a sandboxed frame and only after the visitor agrees. Unconfigured slots show an invite prompt. AdSense does not work inside this sandbox and needs its own integration.

`video.vast` turns on a full-screen video between games: a VAST tag address from the ad network, shown after the visitor agrees, at most once every `video.every` seconds (default 150, minimum 60), with a skip button. The player (`public/vast.js`) loads ad data and media only and never runs ad scripts, so VPAID ads are ignored. If no ad arrives within 5 seconds the game continues.

## Deploy
Run exactly one instance with a persistent disk mounted at `var/`: live events, arena matches and open tombala tables are held in memory, everything else in SQLite. A restart ends running games.

`docker compose up -d --build` starts a private preview on the server's own `127.0.0.1:4027`. Create `.env` with `ADMIN_TOKEN` first. View it from another machine with `ssh -L 127.0.0.1:4040:127.0.0.1:4027 <host>`, then open http://127.0.0.1:4040. To publish, put an HTTPS proxy that supports WebSockets in front, preserving the `Host` header, and set `ORIGIN`.

## Campaign links
Add `?k=word` (a-z, 0-9, dash) to any link. The site keeps daily totals of visits and joins per word, not tied to a person. Links shared by players carry `?k=share`. Read them with `GET /api/admin/stats`.

## Visit counter
`/visits.json` returns public totals (`visits`, `players`, `since`) and `/visits.svg` is the same number as a badge, both refreshed at most once a minute. A visit is one browser tab session; bots that do not run scripts are not counted. Daily and per-link numbers stay behind the admin token.

## Security
Report problems privately, see [SECURITY.md](SECURITY.md). Please do not open a public issue for a vulnerability.

- **Secrets stay out of the repository.** `.env`, `ads.json`, the `var/` database and signing keys are ignored, and `test/repo.test.js` fails if one is ever tracked. Copy `.env.example` to `.env` and put a long random `ADMIN_TOKEN` in it. Without a token the admin routes are off.
- **Attack tests.** `test/security.test.js` attacks a throwaway copy: injection, script in names, forged sessions, acting for another player, path traversal, oversized and malformed input, floods, hostile sockets.
- **Limits** sit in `server.js`: per address 6000 API calls a minute, 600 joins an hour, 400 live streams, 200 game sockets. Raise them if a very large shared network is blocked.
- **Container** runs read-only, as a normal user, without extra privileges, and listens on the host's own `127.0.0.1` only.
- **Not covered:** a large distributed flood (put a CDN in front) and round-the-clock moderation.

### What the site stores
Nickname, country, messages, scores and links. No email, password, phone or location tracking. Session tokens are stored hashed. Players can delete their data from the privacy page.

## Country Arena
Ways to play: **countries** (strangers from one country share a team; the only mode that earns points), **crew** (up to four friends from any country are always one team, against bots or in public matches through "Find rivals") and **versus** (two sides, players pick their own). With no friend around, **random match** puts real people first: someone waiting for the same game, then someone waiting for any game, then a bot's seat beside a person already playing; bots fill in only when nobody else is there. Blocked players are never matched. A dropped player gets the same ball back. Match and team chat travel over the game socket, pass the same filter, limits, reports and blocks as the public rooms, reach only the people they are meant for and are deleted after a week. Türkiye's flag is never wrapped on a ball: it flies from a pole on top (`MAST` in `public/balls.js`).

`public/shared/games.js` holds the physics and bots, `lib/arena.js` rooms and matchmaking, `lib/ws.js` the WebSocket layer, `public/arena.js` the client and light 2D mode, `public/scene.js` the three.js stage. The server owns all movement; clients send only a direction and a button. To hide network delay, the browser replays its unconfirmed inputs on the last server state of its own ball using the same physics file, then blends any difference away. Other balls are drawn about 60 ms behind. In country matches teams follow the player's chosen country, up to 4 per side. Empty seats and missing rivals are filled by bots, labelled as such. Table points (3/2/1) count only in public matches where at least two countries have real players.

### three.js
`public/vendor/three.js` is a trimmed build of three 0.188.0 (MIT), served from this site. To rebuild it, install `three` in a scratch folder and run `esbuild tools/three-entry.js --bundle --minify --format=esm --legal-comments=inline --outfile=public/vendor/three.js`. Weak devices drop resolution, then shadows, on their own; players can also switch to 2D in the lobby (except Chained Bridge, Snow Slope and Cracking Ice).

## Covers
Game covers in `public/covers/` are shots of the real 3D scenes. After changing a scene run `node tools/covers.mjs`, open the printed address and wait for "done" (`?only=chain,tug` redoes just those).

The same tool makes promo pictures at `/promo` and its video frames at `/promo?video=tr` or `en` (saved to `$FRAMES`, joined with ffmpeg at 30 fps). Short ads: `/promo?ads=all&lang=tr`, slogan cards: `/promo?cards=1`, phone posters: `/promo?only=posters`. `node tools/music.mjs <dir>` writes their original soundtrack.

## Globe data
`public/i18n.js` holds English and Turkish side by side; every other language is one file in `public/lang/`, loaded only when used. The site follows the browser's language and visitors can switch. `test/i18n.test.js` fails if a language misses a text or a placeholder. The translations have not been reviewed by native speakers yet; corrections are welcome.

`public/land.js` is a hand-drawn coarse outline. `public/cities.js` comes from the public-domain tz database: rerun `node tools/make-cities.mjs <year>` each year.

## Moderation
Links, contact details and blocked words are rejected; add words to `var/blocklist.txt`. Messages, notes and posts hide after three reports from three different networks, or eight reports in total. This is a baseline: someone should watch the chat on the night.

## Country Cup rules
Ten timed questions per qualifier, best score counts. Top 5 per country start, 6-10 are substitutes. Checked-in squads are paired at kick-off with equal numbers on both sides. A player who misses two questions in a row is replaced if a substitute is available. Win 3 points, draw 1.

## Licence
Copyright © 2026 the 23.59 PARTY author. No open-source licence has been granted yet: you may read the code here, but ask before reusing it. `public/vendor/three.js` is © Three.js Authors under the MIT licence, see [three-LICENSE.txt](public/vendor/three-LICENSE.txt).
