const fs = require('fs');
const path = require('path');
const { Pool } = require('pg');

const LOCAL_DB_DIR = path.join(__dirname, '..', '..', 'data');
const LOCAL_DB_FILE = path.join(LOCAL_DB_DIR, 'db.json');

class Database {
  constructor() {
    this.mode = process.env.DATABASE_URL ? 'postgres' : 'local';
    this.pool = null;
    this.localStore = {
      rooms: {},
      players: {},
      purchases: {},
      bids: {},
      finalRankings: {}
    };
  }

  async init() {
    if (this.mode === 'postgres') {
      const useSsl = !String(process.env.DATABASE_URL).includes('localhost') && !String(process.env.DATABASE_URL).includes('127.0.0.1');
      this.pool = new Pool({
        connectionString: process.env.DATABASE_URL,
        ssl: useSsl ? { rejectUnauthorized: false } : false,
        max: 15,
        idleTimeoutMillis: 30000
      });
      const schemaSql = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
      await this.pool.query(schemaSql);
      console.log('[DB] Connected to PostgreSQL and verified schema.');
      return;
    }

    if (!fs.existsSync(LOCAL_DB_DIR)) {
      fs.mkdirSync(LOCAL_DB_DIR, { recursive: true });
    }
    if (fs.existsSync(LOCAL_DB_FILE)) {
      try {
        const raw = fs.readFileSync(LOCAL_DB_FILE, 'utf8');
        this.localStore = JSON.parse(raw);
      } catch (err) {
        console.warn('[DB] Failed to parse local db.json, starting fresh:', err.message);
      }
    }
    console.log('[DB] Running in local persistent file mode:', LOCAL_DB_FILE);
  }

  _saveLocal() {
    if (this.mode !== 'local') return;
    const tmp = `${LOCAL_DB_FILE}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(this.localStore, null, 2), 'utf8');
    fs.renameSync(tmp, LOCAL_DB_FILE);
  }

  async saveRoom(room) {
    if (this.mode === 'postgres') {
      await this.pool.query(
        `INSERT INTO rooms (
          room_code, host_player_id, host_name, status, budget, starting_price,
          category, bid_increments, max_players, current_character_json, current_bid,
          highest_bidder_id, highest_bidder_name, latest_bidder_name,
          used_character_ids, custom_characters_json, bid_sequence, updated_at
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,NOW())
        ON CONFLICT (room_code) DO UPDATE SET
          host_player_id = EXCLUDED.host_player_id,
          host_name = EXCLUDED.host_name,
          status = EXCLUDED.status,
          budget = EXCLUDED.budget,
          starting_price = EXCLUDED.starting_price,
          category = EXCLUDED.category,
          bid_increments = EXCLUDED.bid_increments,
          max_players = EXCLUDED.max_players,
          current_character_json = EXCLUDED.current_character_json,
          current_bid = EXCLUDED.current_bid,
          highest_bidder_id = EXCLUDED.highest_bidder_id,
          highest_bidder_name = EXCLUDED.highest_bidder_name,
          latest_bidder_name = EXCLUDED.latest_bidder_name,
          used_character_ids = EXCLUDED.used_character_ids,
          custom_characters_json = EXCLUDED.custom_characters_json,
          bid_sequence = EXCLUDED.bid_sequence,
          updated_at = NOW()`,
        [
          room.roomCode,
          room.hostPlayerId,
          room.hostName,
          room.status,
          room.budget,
          room.startingPrice,
          room.category,
          JSON.stringify(room.bidIncrements),
          room.maxPlayers,
          room.currentCharacter ? JSON.stringify(room.currentCharacter) : null,
          room.currentBid,
          room.highestBidderId,
          room.highestBidderName,
          room.latestBidderName,
          JSON.stringify(room.usedCharacterIds || []),
          JSON.stringify(room.customCharacters || []),
          room.bidSequence || 0
        ]
      );
      return;
    }

    const { players, purchases, bids, finalRankings, ...roomMeta } = room;
    this.localStore.rooms[room.roomCode] = {
      ...roomMeta,
      updatedAt: new Date().toISOString()
    };
    this._saveLocal();
  }

  async savePlayer(player) {
    if (this.mode === 'postgres') {
      await this.pool.query(
        `INSERT INTO players (
          id, room_code, name, is_host, initial_budget, remaining_budget,
          connected, reconnect_token, joined_at, last_seen
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,NOW())
        ON CONFLICT (id) DO UPDATE SET
          name = EXCLUDED.name,
          is_host = EXCLUDED.is_host,
          initial_budget = EXCLUDED.initial_budget,
          remaining_budget = EXCLUDED.remaining_budget,
          connected = EXCLUDED.connected,
          last_seen = NOW()`,
        [
          player.id,
          player.roomCode,
          player.name,
          player.isHost,
          player.initialBudget,
          player.remainingBudget,
          player.connected,
          player.reconnectToken,
          player.joinedAt || new Date().toISOString()
        ]
      );
      return;
    }

    if (!this.localStore.players[player.roomCode]) {
      this.localStore.players[player.roomCode] = {};
    }
    this.localStore.players[player.roomCode][player.id] = {
      id: player.id,
      roomCode: player.roomCode,
      name: player.name,
      isHost: player.isHost,
      initialBudget: player.initialBudget,
      remainingBudget: player.remainingBudget,
      connected: player.connected,
      reconnectToken: player.reconnectToken,
      joinedAt: player.joinedAt
    };
    this._saveLocal();
  }

  async savePlayersBatch(players) {
    if (!players || players.length === 0) return;
    for (const player of players) {
      await this.savePlayer(player);
    }
  }

  async savePurchase(purchase) {
    if (this.mode === 'postgres') {
      await this.pool.query(
        `INSERT INTO purchases (
          id, room_code, character_id, character_name, character_json,
          starting_price, final_price, winner_id, winner_name, status, auction_order
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
        ON CONFLICT (id) DO NOTHING`,
        [
          purchase.id,
          purchase.roomCode,
          purchase.character.id,
          purchase.character.name,
          JSON.stringify(purchase.character),
          purchase.startingPrice,
          purchase.finalPrice,
          purchase.winnerId,
          purchase.winnerName,
          purchase.status,
          purchase.auctionOrder
        ]
      );
      return;
    }

    if (!this.localStore.purchases[purchase.roomCode]) {
      this.localStore.purchases[purchase.roomCode] = [];
    }
    if (!this.localStore.purchases[purchase.roomCode].some((p) => p.id === purchase.id)) {
      this.localStore.purchases[purchase.roomCode].push(purchase);
      this._saveLocal();
    }
  }

  async saveBid(bid) {
    if (this.mode === 'postgres') {
      await this.pool.query(
        `INSERT INTO bids (
          id, room_code, character_id, character_name, player_id,
          player_name, increment_amount, bid_amount, created_at
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
        [
          bid.id,
          bid.roomCode,
          bid.characterId,
          bid.characterName,
          bid.playerId,
          bid.playerName,
          bid.incrementAmount,
          bid.bidAmount,
          bid.createdAt
        ]
      );
      return;
    }

    if (!this.localStore.bids[bid.roomCode]) {
      this.localStore.bids[bid.roomCode] = [];
    }
    this.localStore.bids[bid.roomCode].push(bid);
    this._saveLocal();
  }

  async saveFinalRankings(roomCode, rankings) {
    if (this.mode === 'postgres') {
      await this.pool.query(
        `INSERT INTO final_rankings (room_code, rankings_json)
         VALUES ($1, $2)
         ON CONFLICT (room_code) DO UPDATE SET rankings_json = EXCLUDED.rankings_json`,
        [roomCode, JSON.stringify(rankings)]
      );
      return;
    }

    this.localStore.finalRankings[roomCode] = rankings;
    this._saveLocal();
  }

  async loadRoom(roomCode) {
    const code = String(roomCode || '').trim().toUpperCase();
    if (!code) return null;

    if (this.mode === 'postgres') {
      const roomRes = await this.pool.query('SELECT * FROM rooms WHERE room_code = $1', [code]);
      if (roomRes.rows.length === 0) return null;
      const r = roomRes.rows[0];

      const playersRes = await this.pool.query(
        'SELECT * FROM players WHERE room_code = $1 ORDER BY joined_at ASC',
        [code]
      );
      const purchasesRes = await this.pool.query(
        'SELECT * FROM purchases WHERE room_code = $1 ORDER BY auction_order ASC',
        [code]
      );
      const bidsRes = await this.pool.query(
        'SELECT * FROM bids WHERE room_code = $1 ORDER BY created_at ASC',
        [code]
      );
      const rankRes = await this.pool.query(
        'SELECT * FROM final_rankings WHERE room_code = $1',
        [code]
      );

      return {
        roomCode: r.room_code,
        hostPlayerId: r.host_player_id,
        hostName: r.host_name,
        status: r.status,
        budget: r.budget,
        startingPrice: r.starting_price,
        category: r.category,
        bidIncrements: r.bid_increments || [1, 2, 3, 4, 5],
        maxPlayers: r.max_players || 20,
        currentCharacter: r.current_character_json || null,
        currentBid: r.current_bid || 0,
        highestBidderId: r.highest_bidder_id || null,
        highestBidderName: r.highest_bidder_name || null,
        latestBidderName: r.latest_bidder_name || null,
        usedCharacterIds: r.used_character_ids || [],
        customCharacters: r.custom_characters_json || [],
        bidSequence: r.bid_sequence || 0,
        players: playersRes.rows.map((p) => ({
          id: p.id,
          roomCode: p.room_code,
          name: p.name,
          isHost: p.is_host,
          initialBudget: p.initial_budget,
          remainingBudget: p.remaining_budget,
          connected: false,
          socketId: null,
          reconnectToken: p.reconnect_token,
          joinedAt: p.joined_at
        })),
        purchases: purchasesRes.rows.map((pu) => ({
          id: pu.id,
          roomCode: pu.room_code,
          character: pu.character_json,
          startingPrice: pu.starting_price,
          finalPrice: pu.final_price,
          winnerId: pu.winner_id,
          winnerName: pu.winner_name,
          status: pu.status,
          auctionOrder: pu.auction_order,
          createdAt: pu.created_at
        })),
        bids: bidsRes.rows.map((b) => ({
          id: b.id,
          roomCode: b.room_code,
          characterId: b.character_id,
          characterName: b.character_name,
          playerId: b.player_id,
          playerName: b.player_name,
          incrementAmount: b.increment_amount,
          bidAmount: b.bid_amount,
          createdAt: b.created_at
        })),
        finalRankings: rankRes.rows[0] ? rankRes.rows[0].rankings_json : null
      };
    }

    const r = this.localStore.rooms[code];
    if (!r) return null;
    const playersObj = this.localStore.players[code] || {};
    return {
      ...r,
      players: Object.values(playersObj).map((p) => ({ ...p, connected: false, socketId: null })),
      purchases: this.localStore.purchases[code] || [],
      bids: this.localStore.bids[code] || [],
      finalRankings: this.localStore.finalRankings[code] || null
    };
  }

  async ping() {
    if (this.mode === 'postgres') {
      await this.pool.query('SELECT 1');
      return { ok: true, mode: 'postgres' };
    }
    return { ok: true, mode: 'local' };
  }

  async close() {
    if (this.pool) {
      await this.pool.end();
    }
  }
}

module.exports = { Database };
