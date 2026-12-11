const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { io: Client } = require('socket.io-client');
const { createAppServer } = require('../src/server');

function emitAck(socket, event, payload) {
  return new Promise((resolve) => {
    socket.emit(event, payload, (res) => resolve(res));
  });
}

async function run() {
  // Clean local db file before persistence test
  const localDb = path.join(__dirname, '..', 'data', 'db.json');
  if (fs.existsSync(localDb)) fs.unlinkSync(localDb);

  // Server instance 1
  const s1 = createAppServer();
  await s1.db.init();
  await new Promise((resolve) => s1.server.listen(0, '127.0.0.1', resolve));
  const port1 = s1.server.address().port;

  const c1 = Client(`http://127.0.0.1:${port1}`, { transports: ['websocket'], forceNew: true });
  await new Promise((r) => c1.on('connect', r));

  const created = await emitAck(c1, 'room:create', { playerName: 'HostOne' });
  assert.strictEqual(created.ok, true);
  const roomCode = created.room.roomCode;
  const session = created.session;

  const customRes = await emitAck(c1, 'custom:add_character', {
    roomCode,
    playerId: session.playerId,
    character: {
      name: 'Cyber Garuda',
      subtitle: 'Sky Guardian',
      powers: 'Sonic Wings, Plasma Talons',
      overallPower: 93
    }
  });
  assert.strictEqual(customRes.ok, true);
  assert.strictEqual(customRes.room.customCharacters.length, 1);

  await emitAck(c1, 'room:configure', {
    roomCode,
    playerId: session.playerId,
    config: { budget: 100, category: 'Custom Characters', startingPrice: 5, bidIncrements: [5, 10] }
  });
  const started = await emitAck(c1, 'auction:start', { roomCode, playerId: session.playerId });
  assert.strictEqual(started.ok, true);

  const bidRes = await emitAck(c1, 'auction:bid', {
    roomCode,
    playerId: session.playerId,
    isOpeningBid: true
  });
  assert.strictEqual(bidRes.ok, true);

  const soldRes = await emitAck(c1, 'auction:confirm_winner', { roomCode, playerId: session.playerId });
  assert.strictEqual(soldRes.ok, true);

  c1.close();
  await new Promise((r) => setTimeout(r, 150));
  s1.io.close();
  await s1.db.close();
  s1.server.close();

  // Server instance 2 (fresh memory, loads from DB!)
  const s2 = createAppServer();
  await s2.db.init();
  await new Promise((resolve) => s2.server.listen(0, '127.0.0.1', resolve));
  const port2 = s2.server.address().port;

  const healthRes = await fetch(`http://127.0.0.1:${port2}/health`);
  const healthJson = await healthRes.json();
  assert.strictEqual(healthJson.status, 'ok');

  const histRes = await fetch(`http://127.0.0.1:${port2}/api/rooms/${roomCode}/history`);
  const histJson = await histRes.json();
  assert.strictEqual(histJson.history.length, 1);
  assert.strictEqual(histJson.history[0].winningPlayer, 'HostOne');
  assert.strictEqual(histJson.history[0].finalPrice, 5);

  const c2 = Client(`http://127.0.0.1:${port2}`, { transports: ['websocket'], forceNew: true });
  await new Promise((r) => c2.on('connect', r));
  const reconnected = await emitAck(c2, 'room:reconnect', {
    roomCode,
    playerId: session.playerId,
    reconnectToken: session.reconnectToken
  });
  assert.strictEqual(reconnected.ok, true);
  assert.strictEqual(reconnected.room.players[0].remainingBudget, 95);
  assert.strictEqual(reconnected.room.customCharacters.length, 1);

  c2.close();
  await new Promise((r) => setTimeout(r, 150));
  s2.io.close();
  await s2.db.close();
  s2.server.close();

  console.log('PERSISTENCE & REST API TEST PASSED');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
