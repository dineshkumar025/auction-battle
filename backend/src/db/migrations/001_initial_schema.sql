-- 001_initial_schema.sql
-- Initial PostgreSQL / Supabase schema for AUCTION BATTLE

CREATE TABLE IF NOT EXISTS rooms (
  room_code VARCHAR(12) PRIMARY KEY,
  host_player_id VARCHAR(64) NOT NULL,
  host_name VARCHAR(64) NOT NULL,
  status VARCHAR(24) NOT NULL DEFAULT 'LOBBY',
  budget INTEGER NOT NULL DEFAULT 50,
  starting_price INTEGER NOT NULL DEFAULT 1,
  category VARCHAR(64) NOT NULL DEFAULT 'Marvel Heroes',
  bid_increments JSONB NOT NULL DEFAULT '[1,2,3,4,5]'::jsonb,
  max_players INTEGER NOT NULL DEFAULT 20,
  current_character_json JSONB,
  current_bid INTEGER NOT NULL DEFAULT 0,
  highest_bidder_id VARCHAR(64),
  highest_bidder_name VARCHAR(64),
  latest_bidder_name VARCHAR(64),
  used_character_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  custom_characters_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  bid_sequence INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS players (
  id VARCHAR(64) PRIMARY KEY,
  room_code VARCHAR(12) NOT NULL REFERENCES rooms(room_code) ON DELETE CASCADE,
  name VARCHAR(64) NOT NULL,
  is_host BOOLEAN NOT NULL DEFAULT FALSE,
  initial_budget INTEGER NOT NULL DEFAULT 50,
  remaining_budget INTEGER NOT NULL DEFAULT 50,
  connected BOOLEAN NOT NULL DEFAULT TRUE,
  reconnect_token VARCHAR(128) NOT NULL,
  joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_seen TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_players_room_code ON players(room_code);

CREATE TABLE IF NOT EXISTS purchases (
  id VARCHAR(64) PRIMARY KEY,
  room_code VARCHAR(12) NOT NULL REFERENCES rooms(room_code) ON DELETE CASCADE,
  character_id VARCHAR(64) NOT NULL,
  character_name VARCHAR(128) NOT NULL,
  character_json JSONB NOT NULL,
  starting_price INTEGER NOT NULL,
  final_price INTEGER NOT NULL DEFAULT 0,
  winner_id VARCHAR(64),
  winner_name VARCHAR(64),
  status VARCHAR(24) NOT NULL,
  auction_order INTEGER NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_purchases_room_code ON purchases(room_code);

CREATE TABLE IF NOT EXISTS bids (
  id VARCHAR(64) PRIMARY KEY,
  room_code VARCHAR(12) NOT NULL REFERENCES rooms(room_code) ON DELETE CASCADE,
  character_id VARCHAR(64) NOT NULL,
  character_name VARCHAR(128) NOT NULL,
  player_id VARCHAR(64) NOT NULL,
  player_name VARCHAR(64) NOT NULL,
  increment_amount INTEGER NOT NULL,
  bid_amount INTEGER NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_bids_room_code ON bids(room_code);

CREATE TABLE IF NOT EXISTS final_rankings (
  room_code VARCHAR(12) PRIMARY KEY REFERENCES rooms(room_code) ON DELETE CASCADE,
  rankings_json JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
