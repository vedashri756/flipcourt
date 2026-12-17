# FlipCourt

> **Argue hard. Mean it. Flip at halftime.**
>
> **[Play Live on Render](https://flipcourt.onrender.com/)**

**FlipCourt** is a real-time multiplayer debate party game built with React, TypeScript, Node.js, Socket.IO, and WebRTC. Players pick a side on an everyday dilemma over **live voice or rapid text**—then at halftime, a siren hits and everyone is **forced to swap sides** and argue the exact opposite view convincingly.

## Why It's Fun
- **Halftime Stance Flip:** Halfway through every round, Prosecution and Defense reverse positions. You win points by convincing the room of the take you just argued against.
- **"Cite the Record!" Power Card:** Once per match in Half 2, call out an opponent by pinning their Half 1 quote at the top of the arena (`ON THE RECORD`).
- **Wildcard Round Modifiers:** Rounds 2+ can roll **Blitz Round** (25s halves, 1.5x points), **Headline Only** (75-character cap), or **Double Flip Stakes** (+200 Best Flip bonus).
- **Hybrid Voice + Play-Anywhere Text:** Join live WebRTC peer-to-peer voice with optional speech-to-text captions, or play silently anywhere using rapid text briefs and courtroom reaction stamps (*Sharp*, *Reach*, *Fair*, *Lethal*).
- **Reactive AI Bots:** Fill small lobbies or test solo with automated panelists that directly quote players' Half 1 arguments during Half 2.
- **Public & Private Matchmaking:** Host invite-only rooms with 4-letter codes or open public rooms listed in the live room browser, complete with Ready checks, Career Ranks, and Podium Superlatives.

## How to Play
1. **Stake a Claim (15s):** Pick Side A or Side B (unbalanced rooms draft a Devil's Advocate).
2. **Half 1:** Make your opening case via live mic or text and react to other players.
3. **Motion to Flip:** At halftime, everyone switches stances—use the **Flip Challenge** and **Cite the Record** to expose hypocrisy.
4. **Blind Jury Vote:** Vote for **Best Flip** and **Sharpest Point** to climb the scoreboard.

## Tech Stack
- **Frontend:** React 19, TypeScript, Vite, Lucide Icons, Web Audio API SFX, WebRTC + Web Speech API captions
- **Backend:** Node.js, Express 5, Socket.IO
- **Testing & Deploy:** `node --test`, Dockerfile / Docker Compose, Render Blueprint ([render.yaml](render.yaml))

## Local Development
```bash
npm install
npm run dev
```
- Frontend dev server: `http://localhost:5173`
- Backend server: `http://localhost:3001`

## Production Build & Tests
```bash
npm run typecheck
npm run build
npm test
npm start
```

## Deploy
- **Render:** Connect this repository using [render.yaml](render.yaml) (`npm install --include=dev && npm run build`, start `node server/index.js`, health check `/api/health`).
- **Docker / Railway / Fly.io:** Build directly with [Dockerfile](Dockerfile) or `docker compose up --build -d`.
