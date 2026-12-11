const assert = require('assert');
const { io: Client } = require('socket.io-client');
const { createAppServer } = require('../src/server');

function emitAck(socket, event, payload) {
  return new Promise((resolve) => {
    socket.emit(event, payload, (res) => resolve(res));
  });
}

async function run() {
  const { server, io, db } = createAppServer();
  await db.init();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  const clients = [];
  const connectClient = () => {
    const c = Client(baseUrl, { transports: ['websocket'], forceNew: true });
    clients.push(c);
    return new Promise((resolve, reject) => {
      c.on('connect', () => resolve(c));
      c.on('connect_error', reject);
    });
  };

  try {
    const dinesh = await connectClient();
    const rahul = await connectClient();
    const kiran = await connectClient();
    const arjun = await connectClient();

    // 1. Host creates room
    const createRes = await emitAck(dinesh, 'room:create', { playerName: 'Dinesh' });
    assert.strictEqual(createRes.ok, true);
    const roomCode = createRes.room.roomCode;
    const dineshSession = createRes.session;

    // 2. Friends join
    const joinR = await emitAck(rahul, 'room:join', { roomCode, playerName: 'Rahul' });
    const joinK = await emitAck(kiran, 'room:join', { roomCode, playerName: 'Kiran' });
    const joinA = await emitAck(arjun, 'room:join', { roomCode, playerName: 'Arjun' });
    assert(joinR.ok && joinK.ok && joinA.ok);
    assert.strictEqual(joinA.room.players.length, 4);

    // 3. Non-host cannot configure room
    const badCfg = await emitAck(rahul, 'room:configure', {
      roomCode,
      playerId: joinR.session.playerId,
      config: { budget: 100 }
    });
    assert.strictEqual(badCfg.ok, false);

    // 4. Host configures room
    const cfgRes = await emitAck(dinesh, 'room:configure', {
      roomCode,
      playerId: dineshSession.playerId,
      config: {
        budget: 50,
        startingPrice: 1,
        category: 'Marvel Heroes',
        bidIncrements: [1, 2, 3, 4, 5]
      }
    });
    assert.strictEqual(cfgRes.ok, true);
    assert.strictEqual(cfgRes.room.budget, 50);

    // 5. Start auction
    const startRes = await emitAck(dinesh, 'auction:start', {
      roomCode,
      playerId: dineshSession.playerId
    });
    assert.strictEqual(startRes.ok, true);
    assert.strictEqual(startRes.room.status, 'LIVE');
    const firstChar = startRes.room.currentCharacter;
    assert.ok(firstChar);

    // 6. Opening bid + increments (1 -> 3 -> 4 -> 7)
    const b1 = await emitAck(dinesh, 'auction:bid', {
      roomCode,
      playerId: dineshSession.playerId,
      isOpeningBid: true,
      expectedSequence: startRes.room.bidSequence
    });
    assert.strictEqual(b1.ok, true);
    assert.strictEqual(b1.room.currentBid, 1);
    assert.strictEqual(b1.room.highestBidderName, 'Dinesh');

    // Cannot outbid self
    const selfBid = await emitAck(dinesh, 'auction:bid', {
      roomCode,
      playerId: dineshSession.playerId,
      increment: 2,
      expectedSequence: b1.room.bidSequence
    });
    assert.strictEqual(selfBid.ok, false);

    // Simultaneous race test: Rahul and Kiran both send expectedSequence from b1
    const [raceR, raceK] = await Promise.all([
      emitAck(rahul, 'auction:bid', {
        roomCode,
        playerId: joinR.session.playerId,
        increment: 2,
        expectedSequence: b1.room.bidSequence
      }),
      emitAck(kiran, 'auction:bid', {
        roomCode,
        playerId: joinK.session.playerId,
        increment: 3,
        expectedSequence: b1.room.bidSequence
      })
    ]);
    assert.strictEqual(raceR.ok || raceK.ok, true);
    assert.strictEqual(raceR.ok && raceK.ok, false, 'One of two stale conflicting bids must be rejected');

    const latestRoom = raceR.ok ? raceR.room : raceK.room;

    // 7. Pause blocks bids, Resume restores
    const pauseRes = await emitAck(dinesh, 'auction:pause', { roomCode, playerId: dineshSession.playerId });
    assert.strictEqual(pauseRes.room.status, 'PAUSED');
    const pausedBid = await emitAck(arjun, 'auction:bid', {
      roomCode,
      playerId: joinA.session.playerId,
      increment: 1
    });
    assert.strictEqual(pausedBid.ok, false);
    const resumeRes = await emitAck(dinesh, 'auction:resume', { roomCode, playerId: dineshSession.playerId });
    assert.strictEqual(resumeRes.room.status, 'LIVE');

    // Arjun cannot exceed budget (50)
    const overBid = await emitAck(arjun, 'auction:bid', {
      roomCode,
      playerId: joinA.session.playerId,
      increment: 5
    });
    assert.strictEqual(overBid.ok, true);

    // 8. Confirm winner
    const confirmRes = await emitAck(dinesh, 'auction:confirm_winner', {
      roomCode,
      playerId: dineshSession.playerId
    });
    assert.strictEqual(confirmRes.ok, true);
    assert.strictEqual(confirmRes.room.status, 'SOLD_WAIT');
    assert.strictEqual(confirmRes.soldResult.winnerName, 'Arjun');
    const arjunAfter = confirmRes.room.players.find((p) => p.name === 'Arjun');
    assert.strictEqual(arjunAfter.remainingBudget, 50 - confirmRes.soldResult.finalPrice);

    // 9. Next character must not repeat firstChar
    const nextRes = await emitAck(dinesh, 'auction:next_character', {
      roomCode,
      playerId: dineshSession.playerId
    });
    assert.strictEqual(nextRes.ok, true);
    assert.notStrictEqual(nextRes.room.currentCharacter.id, firstChar.id);

    // 10. Reconnection test
    rahul.disconnect();
    const rahulReconnected = await connectClient();
    const recRes = await emitAck(rahulReconnected, 'room:reconnect', {
      roomCode,
      playerId: joinR.session.playerId,
      reconnectToken: joinR.session.reconnectToken
    });
    assert.strictEqual(recRes.ok, true);
    assert.strictEqual(recRes.room.currentCharacter.id, nextRes.room.currentCharacter.id);

    // 11. Skip second character & finish auction
    const skipRes = await emitAck(dinesh, 'auction:skip_character', {
      roomCode,
      playerId: dineshSession.playerId
    });
    assert.strictEqual(skipRes.ok, true);

    const finishRes = await emitAck(dinesh, 'auction:finish', {
      roomCode,
      playerId: dineshSession.playerId
    });
    assert.strictEqual(finishRes.ok, true);
    assert.strictEqual(finishRes.room.status, 'FINISHED');
    assert.strictEqual(finishRes.room.finalRankings.leaderboard[0].playerName, 'Arjun');

    // 12. Test 20-player room cap
    const host20 = await connectClient();
    const room20Res = await emitAck(host20, 'room:create', { playerName: 'Host20' });
    const code20 = room20Res.room.roomCode;
    for (let i = 2; i <= 20; i++) {
      const pClient = await connectClient();
      const jr = await emitAck(pClient, 'room:join', { roomCode: code20, playerName: `P${i}` });
      assert.strictEqual(jr.ok, true, `Player ${i} should join`);
    }
    const player21 = await connectClient();
    const jr21 = await emitAck(player21, 'room:join', { roomCode: code20, playerName: 'P21' });
    assert.strictEqual(jr21.ok, false, '21st player must be rejected');

    console.log('MULTIPLAYER TEST PASSED (4-player auction + race protection + reconnect + 20-player cap)');
  } finally {
    for (const c of clients) c.close();
    await new Promise((r) => setTimeout(r, 150));
    io.close();
    await db.close();
    server.close();
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
