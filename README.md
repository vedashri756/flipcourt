# FlipCourt

A real-time multiplayer debate game where players pick a side, argue via live voice or rapid text, and **switch sides at halftime**.

## Features
- **Live Multiplayer Rooms:** 4-character room codes, public room browser, ready checks, and host controls.
- **Hybrid Voice + Text:** WebRTC peer-to-peer audio with optional live speech-to-text captions, plus full text & reaction support everywhere.
- **Halftime Flip & Power Cards:** Automatic stance reversal at halftime, Wildcard Round Modifiers, and 1-per-match **Cite the Record!** callouts.
- **Reactive AI Bots:** Test solo or fill small lobbies with automated panelists that quote Half 1 claims.

## Local Development
```bash
npm install
npm run dev
```

## Production Build & Start
```bash
npm run build
npm start
```

## Run Tests
```bash
npm test
```

## Cloud Deployment
- **Render:** Connect this repository to Render; [render.yaml](render.yaml) configures build (`npm ci && npm run build`), start (`node server/index.js`), and health check (`/api/health`).
- **Docker / Railway / Fly.io:** Uses [Dockerfile](Dockerfile) directly (exposes port `3001`, serves built `dist/` + Socket.IO on a single port).
