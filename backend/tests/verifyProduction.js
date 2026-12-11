const assert = require('assert');
const { io: Client } = require('socket.io-client');

const PROD_URL = process.env.PROD_URL || 'https://auction-battle-backend.onrender.com';

function emitAck(socket, event, payload) {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error(`Timeout on ${event}`)), 15000);
    socket.emit(event, payload, (res) => {
      clearTimeout(t);
      resolve(res);
    });
  });
}

async function main() {
  console.log('Testing live production backend:', PROD_URL);
  const hRes = await fetch(`${PROD_URL}/health`);
  const hJson = await hRes.json();
  assert.strictEqual(hJson.status, 'ok');
  assert.strictEqual(hJson.db.mode, 'postgres');
  console.log('1. /health OK:', hJson);

  const connect = () =>
    new Promise((resolve, reject) => {
      const s = Client(PROD_URL, { transports: ['websocket', 'polling'], forceNew: true });
      s.on('connect', () => resolve(s));
      s.on('connect_error', reject);
    });

  const p1 = await connect();
  const p2 = await connect();
  const p3 = await connect();

  try {
    const createRes = await emitAck(p1, 'room:create', { playerName: 'Dinesh' });
    assert.strictEqual(createRes.ok, true);
    const roomCode = createRes.room.roomCode;
    console.log('2. Created online room:', roomCode);

    const j2 = await emitAck(p2, 'room:join', { roomCode, playerName: 'Rahul' });
    const j3 = await emitAck(p3, 'room:join', { roomCode, playerName: 'Kiran' });
    assert(j2.ok && j3.ok);
    assert.strictEqual(j3.room.players.length, 3);

    const cfg = await emitAck(p1, 'room:configure', {
      roomCode,
      playerId: createRes.session.playerId,
      config: { budget: 50, startingPrice: 1, category: 'Marvel Heroes', bidIncrements: [1, 2, 3, 4, 5] }
    });
    assert.strictEqual(cfg.ok, true);

    const started = await emitAck(p1, 'auction:start', {
      roomCode,
      playerId: createRes.session.playerId
    });
    assert.strictEqual(started.ok, true);
    console.log('3. Auction started with character:', started.room.currentCharacter.name);

    const b1 = await emitAck(p1, 'auction:bid', {
      roomCode,
      playerId: createRes.session.playerId,
      isOpeningBid: true
    });
    assert.strictEqual(b1.ok, true);
    const b2 = await emitAck(p2, 'auction:bid', {
      roomCode,
      playerId: j2.session.playerId,
      increment: 2
    });
    assert.strictEqual(b2.ok, true);
    const b3 = await emitAck(p3, 'auction:bid', {
      roomCode,
      playerId: j3.session.playerId,
      increment: 3
    });
    assert.strictEqual(b3.ok, true);
    assert.strictEqual(b3.room.currentBid, 6);
    assert.strictEqual(b3.room.highestBidderName, 'Kiran');
    console.log('4. Live bids verified (1 -> 3 -> 6, highest bidder Kiran)');

    const sold = await emitAck(p1, 'auction:confirm_winner', {
      roomCode,
      playerId: createRes.session.playerId
    });
    assert.strictEqual(sold.ok, true);
    assert.strictEqual(sold.soldResult.winnerName, 'Kiran');

    const fin = await emitAck(p1, 'auction:finish', {
      roomCode,
      playerId: createRes.session.playerId
    });
    assert.strictEqual(fin.ok, true);
    assert.strictEqual(fin.room.status, 'FINISHED');
    assert.strictEqual(fin.room.finalRankings.leaderboard[0].playerName, 'Kiran');

    const histRes = await fetch(`${PROD_URL}/api/rooms/${roomCode}/history`);
    const histJson = await histRes.json();
    assert.strictEqual(histJson.history.length, 1);

    console.log('5. LIVE PRODUCTION MULTIPLAYER + POSTGRES TEST PASSED!');
    console.log('   Room:', roomCode, '| Winner:', fin.room.finalRankings.leaderboard[0].playerName, '| Power:', fin.room.finalRankings.leaderboard[0].totalPower);
  } finally {
    p1.close();
    p2.close();
    p3.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
