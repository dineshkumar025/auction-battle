const assert = require('assert');
const { getCategorySummary, getCharactersByCategory } = require('../src/data/characters');
const { calculateFinalRankings } = require('../src/engine/rankingEngine');

function run() {
  const categories = getCategorySummary();
  assert.strictEqual(categories.length, 16, 'Must have all 16 categories');

  const marvelHeroes = getCharactersByCategory('Marvel Heroes');
  const expectedNames = [
    'Thor', 'Iron Man', 'Captain America', 'Hulk', 'Spider-Man',
    'Black Panther', 'Doctor Strange', 'Captain Marvel',
    'Scarlet Witch', 'Hawkeye', 'Vision', 'Wolverine'
  ];
  for (const name of expectedNames) {
    assert(marvelHeroes.some((c) => c.name === name), `Missing Marvel Hero: ${name}`);
  }

  const marvelVillains = getCharactersByCategory('Marvel Villains');
  for (const name of ['Thanos', 'Loki', 'Ultron', 'Green Goblin', 'Doctor Doom', 'Red Skull', 'Venom', 'Killmonger']) {
    assert(marvelVillains.some((c) => c.name === name), `Missing Marvel Villain: ${name}`);
  }

  // Test synergy & non-linear ranking
  const scarlet = marvelHeroes.find((c) => c.name === 'Scarlet Witch');
  const strange = marvelHeroes.find((c) => c.name === 'Doctor Strange');
  const thor = marvelHeroes.find((c) => c.name === 'Thor');
  const hawkeye = marvelHeroes.find((c) => c.name === 'Hawkeye');

  const mockRoom = {
    category: 'Marvel Heroes',
    players: [
      { id: 'p1', name: 'Dinesh', initialBudget: 50, remainingBudget: 20 },
      { id: 'p2', name: 'Rahul', initialBudget: 50, remainingBudget: 38 }
    ],
    purchases: [
      { id: 'pu1', status: 'SOLD', winnerId: 'p1', winnerName: 'Dinesh', finalPrice: 18, character: scarlet },
      { id: 'pu2', status: 'SOLD', winnerId: 'p1', winnerName: 'Dinesh', finalPrice: 12, character: strange },
      { id: 'pu3', status: 'SOLD', winnerId: 'p2', winnerName: 'Rahul', finalPrice: 8, character: thor },
      { id: 'pu4', status: 'SOLD', winnerId: 'p2', winnerName: 'Rahul', finalPrice: 4, character: hawkeye }
    ]
  };

  const rankings = calculateFinalRankings(mockRoom);
  assert.strictEqual(rankings.leaderboard[0].playerName, 'Dinesh');
  assert(rankings.leaderboard[0].synergyBonus > 0, 'Expected Avengers/Mystic synergy bonus');
  assert(rankings.winnerExplanation.includes('Dinesh'), 'Winner explanation must mention Dinesh');
  assert.strictEqual(rankings.awards.strongestCharacter.characterName, 'Scarlet Witch');
  assert.strictEqual(rankings.awards.mostExpensivePurchase.characterName, 'Scarlet Witch');
  assert.ok(rankings.awards.bestBargain);
  assert.ok(rankings.awards.mostBalancedTeam);

  console.log('RANKING TEST PASSED:', {
    categoriesCount: categories.length,
    totalCharacters: categories.reduce((s, c) => s + c.count, 0),
    winner: rankings.leaderboard[0].playerName,
    winnerPower: rankings.leaderboard[0].totalPower,
    explanation: rankings.winnerExplanation
  });
}

run();
