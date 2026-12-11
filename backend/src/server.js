require('dotenv').config();
const http = require('http');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const { Server } = require('socket.io');

const { Database } = require('./db/database');
const { RoomManager } = require('./engine/roomManager');
const { getCategorySummary, getCharactersByCategory } = require('./data/characters');

function createAppServer() {
  const app = express();
  app.use(helmet({ contentSecurityPolicy: false }));
  app.use(cors({ origin: '*' }));
  app.use(express.json({ limit: '1mb' }));

  const server = http.createServer(app);
  const io = new Server(server, {
    cors: { origin: '*', methods: ['GET', 'POST'] },
    pingInterval: 10000,
    pingTimeout: 20000
  });

  const db = new Database();
  const roomManager = new RoomManager(db);

  // Health check for cloud hosting (Render / Railway / Fly)
  app.get('/health', async (_req, res) => {
    try {
      const dbStatus = await db.ping();
      res.json({
        status: 'ok',
        service: 'auction-battle-backend',
        db: dbStatus,
        activeRooms: roomManager.rooms.size,
        timestamp: new Date().toISOString()
      });
    } catch (err) {
      res.status(500).json({ status: 'error', error: err.message });
    }
  });

  app.get('/', (_req, res) => {
    res.json({
      name: 'AUCTION BATTLE API',
      status: 'running',
      version: '1.0.0'
    });
  });

  app.get('/api/categories', (_req, res) => {
    res.json({ categories: getCategorySummary() });
  });

  app.get('/api/categories/:category/characters', (req, res) => {
    const category = decodeURIComponent(req.params.category);
    res.json({ category, characters: getCharactersByCategory(category) });
  });

  app.get('/api/rooms/:roomCode', async (req, res) => {
    try {
      const room = await roomManager._getRoom(req.params.roomCode);
      if (!room) return res.status(404).json({ error: 'Room not found.' });
      res.json({ room: roomManager.serializeRoom(room) });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  app.get('/api/rooms/:roomCode/history', async (req, res) => {
    try {
      const history = await roomManager.getRoomHistory(req.params.roomCode);
      res.json({ history });
    } catch (err) {
      res.status(404).json({ error: err.message });
    }
  });

  // Per-room serial queue to prevent race conditions during concurrent bids
  const roomLocks = new Map();
  function withRoomLock(roomCode, fn) {
    const key = String(roomCode || '').toUpperCase();
    const prev = roomLocks.get(key) || Promise.resolve();
    const next = prev.then(fn, fn);
    roomLocks.set(key, next.catch(() => {}));
    return next;
  }

  function respond(ack, ok, dataOrError) {
    if (typeof ack === 'function') {
      if (ok) ack({ ok: true, ...dataOrError });
      else ack({ ok: false, error: dataOrError });
    }
  }

  io.on('connection', (socket) => {
    socket.on('room:create', async (payload = {}, ack) => {
      try {
        const result = await roomManager.createRoom(payload.playerName, socket.id);
        socket.join(result.room.roomCode);
        socket.data.roomCode = result.room.roomCode;
        socket.data.playerId = result.session.playerId;
        respond(ack, true, result);
      } catch (err) {
        respond(ack, false, err.message);
      }
    });

    socket.on('room:join', async (payload = {}, ack) => {
      try {
        const code = String(payload.roomCode || '').trim().toUpperCase();
        await withRoomLock(code, async () => {
          const result = await roomManager.joinRoom(code, payload.playerName, socket.id);
          socket.join(result.room.roomCode);
          socket.data.roomCode = result.room.roomCode;
          socket.data.playerId = result.session.playerId;
          io.to(result.room.roomCode).emit('room:updated', {
            room: result.room,
            event: 'PLAYER_JOINED',
            actorName: result.session.playerName
          });
          respond(ack, true, result);
        });
      } catch (err) {
        respond(ack, false, err.message);
      }
    });

    socket.on('room:reconnect', async (payload = {}, ack) => {
      try {
        const code = String(payload.roomCode || '').trim().toUpperCase();
        await withRoomLock(code, async () => {
          const result = await roomManager.reconnectPlayer(
            code,
            payload.playerId,
            payload.reconnectToken,
            socket.id
          );
          socket.join(result.room.roomCode);
          socket.data.roomCode = result.room.roomCode;
          socket.data.playerId = result.session.playerId;
          io.to(result.room.roomCode).emit('room:updated', {
            room: result.room,
            event: 'PLAYER_RECONNECTED',
            actorName: result.session.playerName
          });
          respond(ack, true, result);
        });
      } catch (err) {
        respond(ack, false, err.message);
      }
    });

    socket.on('room:configure', async (payload = {}, ack) => {
      const code = payload.roomCode || socket.data.roomCode;
      const playerId = payload.playerId || socket.data.playerId;
      try {
        await withRoomLock(code, async () => {
          const room = await roomManager.configureRoom(code, playerId, payload.config || {});
          io.to(room.roomCode).emit('room:updated', {
            room,
            event: 'ROOM_CONFIGURED'
          });
          respond(ack, true, { room });
        });
      } catch (err) {
        respond(ack, false, err.message);
      }
    });

    socket.on('custom:add_character', async (payload = {}, ack) => {
      const code = payload.roomCode || socket.data.roomCode;
      const playerId = payload.playerId || socket.data.playerId;
      try {
        await withRoomLock(code, async () => {
          const result = await roomManager.addCustomCharacter(code, playerId, payload.character || {});
          io.to(result.room.roomCode).emit('room:updated', {
            room: result.room,
            event: 'CUSTOM_CHARACTER_ADDED'
          });
          respond(ack, true, result);
        });
      } catch (err) {
        respond(ack, false, err.message);
      }
    });

    socket.on('auction:start', async (payload = {}, ack) => {
      const code = payload.roomCode || socket.data.roomCode;
      const playerId = payload.playerId || socket.data.playerId;
      try {
        await withRoomLock(code, async () => {
          const room = await roomManager.startAuction(code, playerId);
          io.to(room.roomCode).emit('room:updated', {
            room,
            event: 'AUCTION_STARTED'
          });
          respond(ack, true, { room });
        });
      } catch (err) {
        respond(ack, false, err.message);
      }
    });

    socket.on('auction:bid', async (payload = {}, ack) => {
      const code = payload.roomCode || socket.data.roomCode;
      const playerId = payload.playerId || socket.data.playerId;
      try {
        await withRoomLock(code, async () => {
          const result = await roomManager.placeBid(code, playerId, payload);
          io.to(result.room.roomCode).emit('auction:bid_accepted', result);
          respond(ack, true, result);
        });
      } catch (err) {
        respond(ack, false, err.message);
      }
    });

    socket.on('auction:pause', async (payload = {}, ack) => {
      const code = payload.roomCode || socket.data.roomCode;
      const playerId = payload.playerId || socket.data.playerId;
      try {
        await withRoomLock(code, async () => {
          const room = await roomManager.pauseAuction(code, playerId);
          io.to(room.roomCode).emit('room:updated', {
            room,
            event: 'AUCTION_PAUSED'
          });
          respond(ack, true, { room });
        });
      } catch (err) {
        respond(ack, false, err.message);
      }
    });

    socket.on('auction:resume', async (payload = {}, ack) => {
      const code = payload.roomCode || socket.data.roomCode;
      const playerId = payload.playerId || socket.data.playerId;
      try {
        await withRoomLock(code, async () => {
          const room = await roomManager.resumeAuction(code, playerId);
          io.to(room.roomCode).emit('room:updated', {
            room,
            event: 'AUCTION_RESUMED'
          });
          respond(ack, true, { room });
        });
      } catch (err) {
        respond(ack, false, err.message);
      }
    });

    socket.on('auction:confirm_winner', async (payload = {}, ack) => {
      const code = payload.roomCode || socket.data.roomCode;
      const playerId = payload.playerId || socket.data.playerId;
      try {
        await withRoomLock(code, async () => {
          const result = await roomManager.confirmWinner(code, playerId);
          io.to(result.room.roomCode).emit('auction:character_sold', result);
          respond(ack, true, result);
        });
      } catch (err) {
        respond(ack, false, err.message);
      }
    });

    socket.on('auction:skip_character', async (payload = {}, ack) => {
      const code = payload.roomCode || socket.data.roomCode;
      const playerId = payload.playerId || socket.data.playerId;
      try {
        await withRoomLock(code, async () => {
          const result = await roomManager.skipCharacter(code, playerId);
          io.to(result.room.roomCode).emit('auction:character_skipped', result);
          respond(ack, true, result);
        });
      } catch (err) {
        respond(ack, false, err.message);
      }
    });

    socket.on('auction:next_character', async (payload = {}, ack) => {
      const code = payload.roomCode || socket.data.roomCode;
      const playerId = payload.playerId || socket.data.playerId;
      try {
        await withRoomLock(code, async () => {
          const result = await roomManager.nextCharacter(code, playerId);
          io.to(result.room.roomCode).emit('room:updated', {
            room: result.room,
            event: result.exhausted ? 'AUCTION_FINISHED' : 'NEXT_CHARACTER'
          });
          respond(ack, true, result);
        });
      } catch (err) {
        respond(ack, false, err.message);
      }
    });

    socket.on('auction:finish', async (payload = {}, ack) => {
      const code = payload.roomCode || socket.data.roomCode;
      const playerId = payload.playerId || socket.data.playerId;
      try {
        await withRoomLock(code, async () => {
          const room = await roomManager.finishAuction(code, playerId);
          io.to(room.roomCode).emit('room:updated', {
            room,
            event: 'AUCTION_FINISHED'
          });
          respond(ack, true, { room });
        });
      } catch (err) {
        respond(ack, false, err.message);
      }
    });

    socket.on('disconnect', async () => {
      try {
        const affected = await roomManager.handleDisconnect(socket.id);
        for (const room of affected) {
          io.to(room.roomCode).emit('room:updated', {
            room: roomManager.serializeRoom(room),
            event: 'PLAYER_DISCONNECTED'
          });
        }
      } catch (err) {
        console.error('[Socket] Disconnect handler error:', err.message);
      }
    });
  });

  return { app, server, io, db, roomManager };
}

async function start() {
  const port = Number(process.env.PORT || 4000);
  const { server, db } = createAppServer();
  await db.init();
  server.listen(port, '0.0.0.0', () => {
    console.log(`[AUCTION BATTLE] Server listening on port ${port}`);
  });
}

if (require.main === module) {
  start().catch((err) => {
    console.error('Fatal startup error:', err);
    process.exit(1);
  });
}

module.exports = { createAppServer, start };
