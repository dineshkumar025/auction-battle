# AUCTION BATTLE

Real-time multiplayer IPL-style character auction Android game built with **React Native (Expo)**, **Node.js + Express + Socket.IO**, and **PostgreSQL / Supabase**.

## Project Structure

- `backend/` — Authoritative Express + Socket.IO multiplayer server, 16-category character database (213+ characters), non-linear team power ranking engine, and PostgreSQL/local persistence.
- `mobile/` — React Native + Expo TypeScript Android application (`com.dineshkumar.auctionbattle`) with dark esports UI, custom character cards, live bidding, host controls, auction history, and final power rankings.
- `render.yaml` — One-click Render Web Service blueprint for online backend deployment.

## Features

- **Multiplayer Rooms (Up to 20 Players)**: Unique 6-character Room IDs, live player list, host-only controls, and automatic reconnection token recovery.
- **16 Categories**: Marvel Heroes, Marvel Villains, DC Heroes, DC Villains, TFI Heroes, TFI Villains, Indian Movies, Hollywood Movies, Web Series, Anime Characters, Naruto Characters, Dragon Ball Characters, Game Characters, Cricket Players, Football Players, Custom Characters.
- **Server-Validated Live Bidding**: Instant Socket.IO synchronization, self-outbid prevention, budget enforcement, race-condition sequence checks, and zero duplicate characters per auction.
- **Smart Team Power Ranking Engine**: Evaluates weighted category stats, tactical role balance, named team synergies, and star depth—plus 5 special awards and a natural-language winner breakdown.

## Testing

```bash
cd backend
npm run test:all
```
