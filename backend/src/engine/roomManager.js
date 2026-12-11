const crypto = require('crypto');
const { v4: uuidv4 } = require('uuid');
const { CATEGORIES } = require('../data/categories');
const { getCharactersByCategory } = require('../data/characters');
const { calculateFinalRankings } = require('./rankingEngine');

const ROOM_CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const MAX_PLAYERS_PER_ROOM = 20;

class RoomManager {
  constructor(db) {
    this.db = db;
    this.rooms = new Map();
  }

  _generateRoomCode() {
    for (let attempt = 0; attempt < 20; attempt++) {
      let code = '';
      for (let i = 0; i < 6; i++) {
        code += ROOM_CODE_CHARS[crypto.randomInt(0, ROOM_CODE_CHARS.length)];
      }
      if (!this.rooms.has(code)) return code;
    }
    return uuidv4().slice(0, 6).toUpperCase();
  }

  async _getRoom(roomCode) {
    const code = String(roomCode || '').trim().toUpperCase();
    if (!code) return null;
    if (this.rooms.has(code)) return this.rooms.get(code);
    const loaded = await this.db.loadRoom(code);
    if (loaded) {
      this.rooms.set(code, loaded);
      return loaded;
    }
    return null;
  }

  serializeRoom(room) {
    const pool = getCharactersByCategory(room.category, room.customCharacters);
    const remainingCharactersCount = pool.filter(
      (c) => !(room.usedCharacterIds || []).includes(c.id)
    ).length;

    return {
      roomCode: room.roomCode,
      hostPlayerId: room.hostPlayerId,
      hostName: room.hostName,
      status: room.status,
      budget: room.budget,
      startingPrice: room.startingPrice,
      category: room.category,
      bidIncrements: room.bidIncrements,
      maxPlayers: room.maxPlayers,
      currentCharacter: room.currentCharacter,
      currentBid: room.currentBid,
      highestBidderId: room.highestBidderId,
      highestBidderName: room.highestBidderName,
      latestBidderName: room.latestBidderName,
      bidSequence: room.bidSequence || 0,
      remainingCharactersCount,
      totalCategoryCharacters: pool.length,
      customCharacters: room.customCharacters || [],
      players: room.players.map((p) => ({
        id: p.id,
        name: p.name,
        isHost: p.isHost,
        initialBudget: p.initialBudget,
        remainingBudget: p.remainingBudget,
        connected: p.connected,
        joinedAt: p.joinedAt
      })),
      purchases: room.purchases,
      bids: room.bids.slice(-80),
      finalRankings: room.finalRankings || null
    };
  }

  async createRoom(playerName, socketId) {
    const cleanName = String(playerName || '').trim().slice(0, 24);
    if (!cleanName) {
      throw new Error('Player name is required.');
    }

    const roomCode = this._generateRoomCode();
    const playerId = uuidv4();
    const reconnectToken = crypto.randomBytes(24).toString('hex');
    const now = new Date().toISOString();

    const hostPlayer = {
      id: playerId,
      roomCode,
      name: cleanName,
      isHost: true,
      initialBudget: 50,
      remainingBudget: 50,
      connected: true,
      socketId,
      reconnectToken,
      joinedAt: now
    };

    const room = {
      roomCode,
      hostPlayerId: playerId,
      hostName: cleanName,
      status: 'LOBBY',
      budget: 50,
      startingPrice: 1,
      category: 'Marvel Heroes',
      bidIncrements: [1, 2, 3, 4, 5],
      maxPlayers: MAX_PLAYERS_PER_ROOM,
      currentCharacter: null,
      currentBid: 0,
      highestBidderId: null,
      highestBidderName: null,
      latestBidderName: null,
      usedCharacterIds: [],
      customCharacters: [],
      bidSequence: 0,
      players: [hostPlayer],
      purchases: [],
      bids: [],
      finalRankings: null
    };

    this.rooms.set(roomCode, room);
    await this.db.saveRoom(room);
    await this.db.savePlayer(hostPlayer);

    return {
      room: this.serializeRoom(room),
      session: {
        roomCode,
        playerId,
        playerName: cleanName,
        reconnectToken,
        isHost: true
      }
    };
  }

  async joinRoom(roomCode, playerName, socketId) {
    const code = String(roomCode || '').trim().toUpperCase();
    const cleanName = String(playerName || '').trim().slice(0, 24);
    if (!code) throw new Error('Room ID is required.');
    if (!cleanName) throw new Error('Player name is required.');

    const room = await this._getRoom(code);
    if (!room) {
      throw new Error(`Room "${code}" not found. Please check the Room ID.`);
    }
    if (room.status === 'FINISHED') {
      throw new Error('This auction has already finished.');
    }
    if (room.players.length >= room.maxPlayers) {
      throw new Error(`Room is full (maximum ${room.maxPlayers} players).`);
    }

    const nameTaken = room.players.some(
      (p) => p.name.toLowerCase() === cleanName.toLowerCase()
    );
    if (nameTaken) {
      throw new Error(`Name "${cleanName}" is already taken in this room.`);
    }

    const playerId = uuidv4();
    const reconnectToken = crypto.randomBytes(24).toString('hex');
    const newPlayer = {
      id: playerId,
      roomCode: code,
      name: cleanName,
      isHost: false,
      initialBudget: room.budget,
      remainingBudget: room.budget,
      connected: true,
      socketId,
      reconnectToken,
      joinedAt: new Date().toISOString()
    };

    room.players.push(newPlayer);
    await this.db.savePlayer(newPlayer);

    return {
      room: this.serializeRoom(room),
      session: {
        roomCode: code,
        playerId,
        playerName: cleanName,
        reconnectToken,
        isHost: false
      }
    };
  }

  async reconnectPlayer(roomCode, playerId, reconnectToken, socketId) {
    const code = String(roomCode || '').trim().toUpperCase();
    const room = await this._getRoom(code);
    if (!room) {
      throw new Error('Room no longer exists.');
    }

    const player = room.players.find(
      (p) => p.id === playerId && p.reconnectToken === reconnectToken
    );
    if (!player) {
      throw new Error('Invalid reconnect session.');
    }

    player.connected = true;
    player.socketId = socketId;
    await this.db.savePlayer(player);

    return {
      room: this.serializeRoom(room),
      session: {
        roomCode: code,
        playerId: player.id,
        playerName: player.name,
        reconnectToken: player.reconnectToken,
        isHost: player.isHost
      }
    };
  }

  async handleDisconnect(socketId) {
    const affectedRooms = [];
    for (const room of this.rooms.values()) {
      const player = room.players.find((p) => p.socketId === socketId);
      if (player) {
        player.connected = false;
        player.socketId = null;
        await this.db.savePlayer(player);
        affectedRooms.push(room);
      }
    }
    return affectedRooms;
  }

  async configureRoom(roomCode, playerId, config) {
    const room = await this._getRoom(roomCode);
    if (!room) throw new Error('Room not found.');
    if (room.hostPlayerId !== playerId) {
      throw new Error('Only the host can configure the room.');
    }
    if (room.status !== 'LOBBY') {
      throw new Error('Room settings can only be changed before the auction starts.');
    }

    if (config.budget !== undefined) {
      const budget = Number(config.budget);
      if (!Number.isInteger(budget) || budget < 5 || budget > 100000) {
        throw new Error('Budget must be a whole number between ₹5 and ₹1,00,000.');
      }
      room.budget = budget;
      for (const p of room.players) {
        p.initialBudget = budget;
        p.remainingBudget = budget;
      }
    }

    if (config.startingPrice !== undefined) {
      const sp = Number(config.startingPrice);
      if (!Number.isInteger(sp) || sp < 1 || sp > room.budget) {
        throw new Error(`Starting price must be between ₹1 and ₹${room.budget}.`);
      }
      room.startingPrice = sp;
    } else if (room.startingPrice > room.budget) {
      room.startingPrice = 1;
    }

    if (config.category !== undefined) {
      const valid = CATEGORIES.some((c) => c.id === config.category);
      if (!valid) {
        throw new Error('Invalid category selected.');
      }
      room.category = config.category;
    }

    if (config.bidIncrements !== undefined) {
      if (!Array.isArray(config.bidIncrements) || config.bidIncrements.length === 0) {
        throw new Error('At least one bidding increment is required.');
      }
      const cleaned = Array.from(
        new Set(
          config.bidIncrements
            .map((n) => Number(n))
            .filter((n) => Number.isInteger(n) && n >= 1 && n <= 10000)
        )
      )
        .sort((a, b) => a - b)
        .slice(0, 6);

      if (cleaned.length === 0) {
        throw new Error('Bidding increments must be positive whole numbers.');
      }
      room.bidIncrements = cleaned;
    }

    await this.db.saveRoom(room);
    await this.db.savePlayersBatch(room.players);
    return this.serializeRoom(room);
  }

  async addCustomCharacter(roomCode, playerId, charInput) {
    const room = await this._getRoom(roomCode);
    if (!room) throw new Error('Room not found.');
    if (room.hostPlayerId !== playerId) {
      throw new Error('Only the host can add custom characters.');
    }

    const name = String(charInput.name || '').trim().slice(0, 40);
    if (!name) throw new Error('Character name is required.');

    const clampStat = (val, fallback = 80) => {
      const n = Number(val);
      if (Number.isNaN(n)) return fallback;
      return Math.max(10, Math.min(100, Math.round(n)));
    };

    const stats = {
      strength: clampStat(charInput.stats?.strength, 82),
      speed: clampStat(charInput.stats?.speed, 80),
      intelligence: clampStat(charInput.stats?.intelligence, 80),
      durability: clampStat(charInput.stats?.durability, 80),
      combat: clampStat(charInput.stats?.combat, 82),
      special: clampStat(charInput.stats?.special, 85)
    };

    const avgPower = Math.round(
      (stats.strength + stats.speed + stats.intelligence + stats.durability + stats.combat + stats.special) / 6
    );
    const overallPower = charInput.overallPower
      ? clampStat(charInput.overallPower, avgPower)
      : avgPower;

    const powers = Array.isArray(charInput.powers)
      ? charInput.powers.map((p) => String(p).trim()).filter(Boolean).slice(0, 4)
      : String(charInput.powers || 'Signature Ability')
          .split(',')
          .map((p) => p.trim())
          .filter(Boolean)
          .slice(0, 4);

    const initials = name
      .split(/\s+/)
      .map((w) => w[0])
      .join('')
      .toUpperCase()
      .slice(0, 2) || 'CU';

    const newChar = {
      id: `custom-${uuidv4().slice(0, 8)}`,
      name,
      category: charInput.category || room.category || 'Custom Characters',
      subtitle: String(charInput.subtitle || 'Custom Legend').trim().slice(0, 48),
      description: String(
        charInput.description || `${name} enters the Auction Battle arena with formidable custom abilities.`
      )
        .trim()
        .slice(0, 200),
      powers: powers.length > 0 ? powers : ['Signature Power'],
      stats,
      overallPower,
      roles: Array.isArray(charInput.roles) && charInput.roles.length > 0 ? charInput.roles : ['Combat', 'Leader'],
      synergyTags: ['Custom'],
      accentColor: charInput.accentColor || '#EC4899',
      emblem: initials
    };

    room.customCharacters = [...(room.customCharacters || []), newChar];
    await this.db.saveRoom(room);
    return {
      character: newChar,
      room: this.serializeRoom(room)
    };
  }

  _drawNextCharacter(room) {
    const pool = getCharactersByCategory(room.category, room.customCharacters);
    const available = pool.filter((c) => !(room.usedCharacterIds || []).includes(c.id));
    if (available.length === 0) {
      return null;
    }

    const chosen = available[crypto.randomInt(0, available.length)];
    room.usedCharacterIds = [...(room.usedCharacterIds || []), chosen.id];
    room.currentCharacter = chosen;
    room.currentBid = room.startingPrice;
    room.highestBidderId = null;
    room.highestBidderName = null;
    room.latestBidderName = null;
    room.status = 'LIVE';
    room.bidSequence = (room.bidSequence || 0) + 1;
    return chosen;
  }

  async startAuction(roomCode, playerId) {
    const room = await this._getRoom(roomCode);
    if (!room) throw new Error('Room not found.');
    if (room.hostPlayerId !== playerId) {
      throw new Error('Only the host can start the auction.');
    }
    if (room.status !== 'LOBBY') {
      throw new Error('Auction has already started.');
    }

    const chosen = this._drawNextCharacter(room);
    if (!chosen) {
      throw new Error('No characters available in the selected category.');
    }

    await this.db.saveRoom(room);
    return this.serializeRoom(room);
  }

  async placeBid(roomCode, playerId, payload = {}) {
    const room = await this._getRoom(roomCode);
    if (!room) throw new Error('Room not found.');
    if (room.status !== 'LIVE' || !room.currentCharacter) {
      throw new Error('Bidding is currently closed.');
    }

    const player = room.players.find((p) => p.id === playerId);
    if (!player) {
      throw new Error('Player does not belong to this room.');
    }

    if (room.highestBidderId === player.id) {
      throw new Error('You are already the highest bidder.');
    }

    if (
      payload.expectedSequence !== undefined &&
      Number(payload.expectedSequence) !== room.bidSequence
    ) {
      throw new Error(
        `Bid updated to ₹${room.currentBid} by ${room.highestBidderName || 'another player'}. Please tap again!`
      );
    }

    const isOpeningBid = Boolean(payload.isOpeningBid);
    let newBid;
    let incrementAmount = 0;

    if (isOpeningBid) {
      if (room.highestBidderId !== null) {
        throw new Error('Opening bid has already been claimed. Use an increment button.');
      }
      newBid = room.startingPrice;
      incrementAmount = 0;
    } else {
      const inc = Number(payload.increment);
      if (!Number.isInteger(inc) || inc <= 0) {
        throw new Error('Invalid bid increment.');
      }
      if (!room.bidIncrements.includes(inc)) {
        throw new Error(`Increment +${inc} is not enabled in this room.`);
      }
      incrementAmount = inc;
      newBid = room.currentBid + inc;
    }

    if (room.highestBidderId !== null && newBid <= room.currentBid) {
      throw new Error('Every accepted bid must be higher than the previous bid.');
    }

    if (newBid > player.remainingBudget) {
      throw new Error(
        `Insufficient budget! Bid ₹${newBid} exceeds your remaining ₹${player.remainingBudget}.`
      );
    }

    room.currentBid = newBid;
    room.highestBidderId = player.id;
    room.highestBidderName = player.name;
    room.latestBidderName = player.name;
    room.bidSequence = (room.bidSequence || 0) + 1;

    const bidRecord = {
      id: uuidv4(),
      roomCode: room.roomCode,
      characterId: room.currentCharacter.id,
      characterName: room.currentCharacter.name,
      playerId: player.id,
      playerName: player.name,
      incrementAmount,
      bidAmount: newBid,
      createdAt: new Date().toISOString()
    };

    room.bids.push(bidRecord);
    await this.db.saveBid(bidRecord);
    await this.db.saveRoom(room);

    return {
      room: this.serializeRoom(room),
      bid: bidRecord
    };
  }

  async pauseAuction(roomCode, playerId) {
    const room = await this._getRoom(roomCode);
    if (!room) throw new Error('Room not found.');
    if (room.hostPlayerId !== playerId) {
      throw new Error('Only the host can pause the auction.');
    }
    if (room.status !== 'LIVE') {
      throw new Error('Auction can only be paused while live.');
    }
    room.status = 'PAUSED';
    await this.db.saveRoom(room);
    return this.serializeRoom(room);
  }

  async resumeAuction(roomCode, playerId) {
    const room = await this._getRoom(roomCode);
    if (!room) throw new Error('Room not found.');
    if (room.hostPlayerId !== playerId) {
      throw new Error('Only the host can resume the auction.');
    }
    if (room.status !== 'PAUSED') {
      throw new Error('Auction is not paused.');
    }
    room.status = 'LIVE';
    await this.db.saveRoom(room);
    return this.serializeRoom(room);
  }

  async confirmWinner(roomCode, playerId) {
    const room = await this._getRoom(roomCode);
    if (!room) throw new Error('Room not found.');
    if (room.hostPlayerId !== playerId) {
      throw new Error('Only the host can confirm the winner.');
    }
    if (!['LIVE', 'PAUSED'].includes(room.status) || !room.currentCharacter) {
      throw new Error('No active character auction to confirm.');
    }
    if (!room.highestBidderId) {
      throw new Error('No bids placed yet. Use Skip Character if nobody wants to bid.');
    }

    const alreadySold = room.purchases.some(
      (p) => p.character.id === room.currentCharacter.id
    );
    if (alreadySold) {
      throw new Error('This character has already been processed.');
    }

    const winner = room.players.find((p) => p.id === room.highestBidderId);
    if (!winner) {
      throw new Error('Highest bidder not found in room.');
    }
    if (winner.remainingBudget < room.currentBid) {
      throw new Error('Winner has insufficient remaining budget.');
    }

    // Immediately stop bidding
    room.status = 'SOLD_WAIT';
    room.bidSequence = (room.bidSequence || 0) + 1;
    winner.remainingBudget -= room.currentBid;

    const purchase = {
      id: uuidv4(),
      roomCode: room.roomCode,
      character: room.currentCharacter,
      startingPrice: room.startingPrice,
      finalPrice: room.currentBid,
      winnerId: winner.id,
      winnerName: winner.name,
      status: 'SOLD',
      auctionOrder: room.purchases.length + 1,
      createdAt: new Date().toISOString()
    };

    room.purchases.push(purchase);
    await this.db.savePlayer(winner);
    await this.db.savePurchase(purchase);
    await this.db.saveRoom(room);

    return {
      room: this.serializeRoom(room),
      soldResult: {
        character: room.currentCharacter,
        winnerId: winner.id,
        winnerName: winner.name,
        finalPrice: room.currentBid,
        remainingBudget: winner.remainingBudget,
        status: 'SOLD'
      }
    };
  }

  async skipCharacter(roomCode, playerId) {
    const room = await this._getRoom(roomCode);
    if (!room) throw new Error('Room not found.');
    if (room.hostPlayerId !== playerId) {
      throw new Error('Only the host can skip a character.');
    }
    if (!['LIVE', 'PAUSED'].includes(room.status) || !room.currentCharacter) {
      throw new Error('No active character to skip.');
    }

    const alreadyProcessed = room.purchases.some(
      (p) => p.character.id === room.currentCharacter.id
    );
    if (alreadyProcessed) {
      throw new Error('This character has already been processed.');
    }

    room.status = 'SOLD_WAIT';
    room.bidSequence = (room.bidSequence || 0) + 1;

    const skippedRecord = {
      id: uuidv4(),
      roomCode: room.roomCode,
      character: room.currentCharacter,
      startingPrice: room.startingPrice,
      finalPrice: 0,
      winnerId: null,
      winnerName: null,
      status: 'SKIPPED',
      auctionOrder: room.purchases.length + 1,
      createdAt: new Date().toISOString()
    };

    room.purchases.push(skippedRecord);
    await this.db.savePurchase(skippedRecord);
    await this.db.saveRoom(room);

    return {
      room: this.serializeRoom(room),
      skippedResult: {
        character: room.currentCharacter,
        status: 'SKIPPED'
      }
    };
  }

  async nextCharacter(roomCode, playerId) {
    const room = await this._getRoom(roomCode);
    if (!room) throw new Error('Room not found.');
    if (room.hostPlayerId !== playerId) {
      throw new Error('Only the host can advance to the next character.');
    }
    if (room.status !== 'SOLD_WAIT') {
      throw new Error('Confirm or skip the current character first.');
    }

    const nextChar = this._drawNextCharacter(room);
    if (!nextChar) {
      const finishedRoom = await this.finishAuction(roomCode, playerId);
      return {
        exhausted: true,
        room: finishedRoom
      };
    }

    await this.db.saveRoom(room);
    return {
      exhausted: false,
      room: this.serializeRoom(room)
    };
  }

  async finishAuction(roomCode, playerId) {
    const room = await this._getRoom(roomCode);
    if (!room) throw new Error('Room not found.');
    if (room.hostPlayerId !== playerId) {
      throw new Error('Only the host can finish the auction.');
    }
    if (room.status === 'FINISHED' && room.finalRankings) {
      return this.serializeRoom(room);
    }

    room.status = 'FINISHED';
    room.currentCharacter = null;
    room.finalRankings = calculateFinalRankings(room);

    await this.db.saveFinalRankings(room.roomCode, room.finalRankings);
    await this.db.saveRoom(room);

    return this.serializeRoom(room);
  }

  async getRoomHistory(roomCode) {
    const room = await this._getRoom(roomCode);
    if (!room) throw new Error('Room not found.');

    return room.purchases.map((p) => ({
      id: p.id,
      auctionOrder: p.auctionOrder,
      characterName: p.character.name,
      characterId: p.character.id,
      overallPower: p.character.overallPower,
      accentColor: p.character.accentColor,
      emblem: p.character.emblem,
      startingPrice: p.startingPrice,
      finalPrice: p.finalPrice,
      winningPlayer: p.winnerName,
      winnerId: p.winnerId,
      status: p.status,
      bids: room.bids.filter((b) => b.characterId === p.character.id)
    }));
  }
}

module.exports = { RoomManager, MAX_PLAYERS_PER_ROOM };
