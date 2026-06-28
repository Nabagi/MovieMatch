# MovieMatch — iOS & Android (Expo / React Native)

A 1:1 native port of the MovieMatch web app
(`https://movie-match-three-mauve.vercel.app`). Swipe movies together — online
across devices, or pass-and-play on one phone — and find what to watch.

## Run it

```bash
cd mobile
npm install
npx expo start
```

Then:
- press **i** for the iOS simulator, **a** for an Android emulator, or
- scan the QR code with **Expo Go** on a physical phone.

> Uses the **New Architecture** (Reanimated 4 + Gesture Handler). It runs in
> Expo Go for development. For a standalone build use EAS:
> `npx eas build -p ios` / `-p android`.

## What it does (feature parity with the web app)

- **Start a Room** — host an online room (2–8 players) over Firebase Realtime
  Database; share a code / invite link.
- **Join a Room** — by code, or via a `?room=CODE` deep link.
- **Local Game** — pass-and-play for 2–8 players on one device.
- **Accounts** — optional Firebase email/password login (saves your name &
  hidden movies, synced across devices). Guest play works too.
- **Swiping** — Tinder-style cards: swipe right = watch, left = skip, down =
  maybe (or use the buttons). Animated stamps, backdrop slideshow, and a
  soundtrack preview that plays per card.
- **Already Watched** — hide movies so they don't show up again.
- **Matches** — perfect (everyone said yes) and maybe matches; group consensus
  for 3+ players.
- **Pick a winner** — Rank (combined ranking) or Random, then the winner screen.

Because it talks to the **same Firebase backend and the same TMDB proxy** as the
website, mobile and web players can share rooms.

## Architecture

| Path | Role |
|---|---|
| `App.tsx` | Providers, font loading, deep links, store-driven screen router |
| `src/store.ts` | Central Zustand store — the whole game state machine (ports the web app's `S`/`cfg`/`localGame` + all logic) |
| `src/firebase.ts` | Firebase init (Auth with AsyncStorage persistence + Realtime DB) |
| `src/api/tmdb.ts` | TMDB fetch via the existing serverless proxy; movie/backdrop loading |
| `src/api/itunes.ts` | iTunes soundtrack-preview lookup |
| `src/audio.ts` | `expo-audio` playback manager (fade in / mute / swap) |
| `src/components/SwipeCard.tsx` | Reanimated + Gesture Handler swipe deck, stamps, slideshow |
| `src/screens/*` | One screen per game phase (landing, waiting, swipe, match, rank, winner, …) |
| `src/ui.tsx` | Shared UI (gradient logo/banners, buttons, pills, toast, overlay) |
| `src/theme.ts` / `src/constants.ts` | Colors/fonts and TMDB/genre constants, ported from the web CSS/JS |

## Notes

- TMDB requests go through the deployed proxy
  (`src/constants.ts → TMDB_PROXY`) so the TMDB token stays server-side, exactly
  like the web app. Point it at your own deployment if you fork the backend.
- Fonts: **Bebas Neue** (display) + **DM Sans** (body), bundled via
  `@expo-google-fonts`.
