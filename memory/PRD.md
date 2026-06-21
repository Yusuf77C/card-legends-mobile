# Card Legends — PRD

## Game Type
Mobile portrait auto-battler card collector (Expo/React Native + FastAPI + MongoDB).

## MVP Scope (Implemented)
- Anonymous local profile (deviceId → playerId persisted via AsyncStorage)
- 55-card catalog auto-seeded (10×E,D,C,B + 5×A,S,SS) with 6 elements & 5 roles
- Element advantage matrix (Fire>Earth>Air>Water>Fire, Light↔Dark)
- Card collection grid with rank + element filters
- 3-card deck builder
- Card detail screen: stats scaling, abilities, upgrade, evolve, fragment fuse, recycle
- AI card portrait generation on-demand via Gemini Nano Banana (cached in MongoDB)
- PvE stage map (5 chapters × 6 stages, last stage of each is BOSS)
- Server-side 3v3 auto-battle simulator with Fate Dice events
- Battle replay screen with health bars, damage floats, Fate Dice modal, x1/x2 speed
- Daily quests (4 templates) with progress tracking + claim rewards
- 7-day daily login rewards with streak
- Player profile with trophies, win rate, league, collection progress, achievements

## Backend Endpoints
- `POST /api/auth/anonymous` – Login/create
- `GET /api/cards/catalog` – All 55 cards
- `GET /api/player/{pid}` – Profile + collection + deck
- `PUT /api/player/{pid}/deck` – Update 3-card deck
- `POST /api/player/{pid}/upgrade/{cardId}` – Level up (gold)
- `POST /api/player/{pid}/evolve/{cardId}` – +1 star (kristal + duplicates)
- `POST /api/player/{pid}/fuse/{cardId}` – 10 frags → 1 card
- `POST /api/player/{pid}/recycle/{cardId}` – extra copy → kristal
- `GET /api/stages` – PvE stage list
- `POST /api/battle/start` – Simulate battle, returns full log + rewards
- `GET /api/quests/{pid}` / `POST /api/quests/claim`
- `GET /api/login-reward/{pid}` / `POST /api/login-reward/{pid}/claim`
- `GET /api/card-image/{cardId}` – Generates/returns base64 AI portrait

## Stack
- Frontend: Expo SDK 54 (React Native 0.81), expo-router, expo-linear-gradient, expo-image
- Backend: FastAPI + Motor (MongoDB), emergentintegrations (Gemini Nano Banana)
- Auth: Anonymous device-id (no login screen)

## Out of Scope (future)
- Real PvP / arena leaderboards
- Shop & traveling merchant
- Push notifications
- Sound effects
