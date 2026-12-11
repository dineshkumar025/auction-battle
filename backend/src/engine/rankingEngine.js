const CATEGORY_WEIGHTS = {
  'Marvel Heroes': { strength: 0.16, speed: 0.15, intelligence: 0.17, durability: 0.15, combat: 0.17, special: 0.20 },
  'Marvel Villains': { strength: 0.16, speed: 0.14, intelligence: 0.19, durability: 0.15, combat: 0.15, special: 0.21 },
  'DC Heroes': { strength: 0.18, speed: 0.18, intelligence: 0.16, durability: 0.16, combat: 0.14, special: 0.18 },
  'DC Villains': { strength: 0.17, speed: 0.15, intelligence: 0.19, durability: 0.16, combat: 0.14, special: 0.19 },
  'TFI Heroes': { strength: 0.18, speed: 0.14, intelligence: 0.16, durability: 0.16, combat: 0.18, special: 0.18 },
  'TFI Villains': { strength: 0.16, speed: 0.13, intelligence: 0.21, durability: 0.15, combat: 0.16, special: 0.19 },
  'Indian Movies': { strength: 0.16, speed: 0.14, intelligence: 0.19, durability: 0.15, combat: 0.18, special: 0.18 },
  'Hollywood Movies': { strength: 0.16, speed: 0.15, intelligence: 0.18, durability: 0.15, combat: 0.18, special: 0.18 },
  'Web Series': { strength: 0.12, speed: 0.12, intelligence: 0.28, durability: 0.12, combat: 0.14, special: 0.22 },
  'Anime Characters': { strength: 0.17, speed: 0.18, intelligence: 0.14, durability: 0.15, combat: 0.16, special: 0.20 },
  'Naruto Characters': { strength: 0.14, speed: 0.18, intelligence: 0.18, durability: 0.14, combat: 0.16, special: 0.20 },
  'Dragon Ball Characters': { strength: 0.20, speed: 0.20, intelligence: 0.10, durability: 0.16, combat: 0.16, special: 0.18 },
  'Game Characters': { strength: 0.17, speed: 0.17, intelligence: 0.15, durability: 0.16, combat: 0.18, special: 0.17 },
  'Cricket Players': { strength: 0.10, speed: 0.14, intelligence: 0.24, durability: 0.14, combat: 0.18, special: 0.20 },
  'Football Players': { strength: 0.12, speed: 0.20, intelligence: 0.22, durability: 0.12, combat: 0.14, special: 0.20 },
  'Custom Characters': { strength: 0.17, speed: 0.17, intelligence: 0.17, durability: 0.16, combat: 0.16, special: 0.17 }
};

const SYNERGY_BONUSES = [
  { tag: 'Avengers', minCount: 2, bonus: 38, label: 'Avengers Assembly' },
  { tag: 'Mystic', minCount: 2, bonus: 42, label: 'Arcane Mystic Pact' },
  { tag: 'Cosmic', minCount: 2, bonus: 45, label: 'Cosmic Dominance' },
  { tag: 'TechGenius', minCount: 2, bonus: 35, label: 'Tech Singularity' },
  { tag: 'JusticeLeague', minCount: 2, bonus: 38, label: 'Justice League Core' },
  { tag: 'Krypton', minCount: 2, bonus: 40, label: 'Kryptonian Might' },
  { tag: 'Gotham', minCount: 2, bonus: 30, label: 'Gotham Shadow Network' },
  { tag: 'RRR', minCount: 2, bonus: 45, label: 'Fire & Water Combo' },
  { tag: 'Mahishmati', minCount: 2, bonus: 42, label: 'Mahishmati Royal Guard' },
  { tag: 'LCU', minCount: 2, bonus: 40, label: 'LCU Syndicate' },
  { tag: 'MassIcon', minCount: 2, bonus: 34, label: 'Box-Office Mass Surge' },
  { tag: 'Konoha', minCount: 2, bonus: 36, label: 'Will of Fire' },
  { tag: 'Uchiha', minCount: 2, bonus: 42, label: 'Sharingan Resonance' },
  { tag: 'Akatsuki', minCount: 2, bonus: 40, label: 'Akatsuki Extinction' },
  { tag: 'Saiyan', minCount: 2, bonus: 42, label: 'Saiyan Zenkai Boost' },
  { tag: 'Universe7', minCount: 2, bonus: 38, label: 'Universe 7 Pride' },
  { tag: 'India', minCount: 2, bonus: 38, label: 'Men in Blue Chemistry' },
  { tag: 'Clutch', minCount: 2, bonus: 36, label: 'Big-Match Finisher Core' },
  { tag: 'UCL', minCount: 2, bonus: 35, label: 'Champions League Pedigree' },
  { tag: 'Playmaker', minCount: 2, bonus: 36, label: 'Total Football Link-Up' },
  { tag: 'Mastermind', minCount: 2, bonus: 36, label: 'Mastermind Syndicate' },
  { tag: 'Warrior', minCount: 2, bonus: 32, label: 'Warrior Brotherhood' },
  { tag: 'Swordsman', minCount: 2, bonus: 34, label: 'Blade Mastery' },
  { tag: 'Shonen', minCount: 2, bonus: 32, label: 'Protagonist Aura' }
];

function computeCharacterWeightedScore(character, category) {
  const weights = CATEGORY_WEIGHTS[category] || CATEGORY_WEIGHTS['Marvel Heroes'];
  const s = character.stats || {};
  const statComposite =
    (s.strength || 70) * weights.strength +
    (s.speed || 70) * weights.speed +
    (s.intelligence || 70) * weights.intelligence +
    (s.durability || 70) * weights.durability +
    (s.combat || 70) * weights.combat +
    (s.special || 70) * weights.special;

  // Blend official database overallPower (65%) with category-weighted stat profile (35%)
  return (character.overallPower || 75) * 0.65 + statComposite * 0.35;
}

function evaluateTeamBalance(characters, category) {
  if (!characters.length) return { balanceScore: 0, balanceBonus: 0, avgStats: {} };

  const statKeys = ['strength', 'speed', 'intelligence', 'durability', 'combat', 'special'];
  const avgStats = {};
  for (const key of statKeys) {
    const sum = characters.reduce((acc, c) => acc + ((c.stats && c.stats[key]) || 70), 0);
    avgStats[key] = sum / characters.length;
  }

  const values = Object.values(avgStats);
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  const variance = values.reduce((a, v) => a + Math.pow(v - mean, 2), 0) / values.length;
  const stdDev = Math.sqrt(variance);

  // Distinct tactical roles covered
  const distinctRoles = new Set();
  for (const c of characters) {
    for (const r of c.roles || []) distinctRoles.add(r);
  }

  const roleCoverageRatio = Math.min(distinctRoles.size / 5, 1);
  const consistencyScore = Math.max(0, 100 - stdDev * 2.5);
  const rawBalance = consistencyScore * 0.45 + roleCoverageRatio * 55 * (mean / 90);
  const balanceScore = Math.min(100, Math.round(rawBalance));

  // Category-specific role combo bonuses
  let categoryRoleBonus = 0;
  if (category === 'Cricket Players') {
    if (distinctRoles.has('Batter') && distinctRoles.has('Bowler')) categoryRoleBonus += 35;
    if (distinctRoles.has('AllRounder')) categoryRoleBonus += 22;
    if (distinctRoles.has('Keeper') || distinctRoles.has('Finisher')) categoryRoleBonus += 18;
  } else if (category === 'Football Players') {
    if (distinctRoles.has('Forward') && distinctRoles.has('Midfielder')) categoryRoleBonus += 35;
    if (distinctRoles.has('Defense') || distinctRoles.has('Goalkeeper')) categoryRoleBonus += 25;
  } else {
    if (distinctRoles.has('Tank') && distinctRoles.has('Strategist')) categoryRoleBonus += 26;
    if (distinctRoles.has('Magic') || distinctRoles.has('Cosmic') || distinctRoles.has('Energy')) categoryRoleBonus += 22;
    if (distinctRoles.has('Leader')) categoryRoleBonus += 16;
  }

  const balanceBonus = Math.round(roleCoverageRatio * 48 + (characters.length >= 2 ? consistencyScore * 0.3 : 0) + categoryRoleBonus);

  return {
    balanceScore,
    balanceBonus,
    distinctRoles: Array.from(distinctRoles),
    avgStats
  };
}

function evaluateSynergies(characters) {
  if (characters.length < 2) return { synergyBonus: 0, synergyLabels: [] };

  const tagCounts = {};
  for (const c of characters) {
    for (const tag of c.synergyTags || []) {
      tagCounts[tag] = (tagCounts[tag] || 0) + 1;
    }
  }

  let synergyBonus = 0;
  const synergyLabels = [];

  for (const rule of SYNERGY_BONUSES) {
    const count = tagCounts[rule.tag] || 0;
    if (count >= rule.minCount) {
      const extra = (count - rule.minCount) * 12;
      synergyBonus += rule.bonus + extra;
      synergyLabels.push(`${rule.label} (x${count})`);
    }
  }

  return { synergyBonus, synergyLabels };
}

function calculatePlayerScore(player, purchases, category) {
  const owned = purchases.filter((p) => p.status === 'SOLD' && p.winnerId === player.id);
  const characters = owned.map((p) => p.character);

  if (characters.length === 0) {
    return {
      playerId: player.id,
      playerName: player.name,
      totalPower: 0,
      basePower: 0,
      synergyBonus: 0,
      balanceBonus: 0,
      starBonus: 0,
      balanceScore: 0,
      synergyLabels: [],
      distinctRoles: [],
      bestCharacter: null,
      totalCharacters: 0,
      moneySpent: player.initialBudget - player.remainingBudget,
      remainingBudget: player.remainingBudget,
      characters: []
    };
  }

  // Base power scales each character into ~180–260 range depending on category profile
  const weightedScores = characters.map((c) => computeCharacterWeightedScore(c, category));
  const basePower = Math.round(weightedScores.reduce((acc, s) => acc + s * 2.15, 0));

  const { synergyBonus, synergyLabels } = evaluateSynergies(characters);
  const { balanceScore, balanceBonus, distinctRoles, avgStats } = evaluateTeamBalance(characters, category);

  // Star-anchor & depth bonus (rewards having elite 92+ picks plus multi-member depth)
  const eliteCount = characters.filter((c) => c.overallPower >= 92).length;
  const topPower = Math.max(...characters.map((c) => c.overallPower || 0));
  const starBonus = Math.round(eliteCount * 22 + (topPower >= 95 ? 25 : 0) + Math.min(characters.length, 6) * 12);

  const totalPower = Math.round(basePower + synergyBonus + balanceBonus + starBonus);

  const bestPurchase = [...owned].sort((a, b) => (b.character.overallPower || 0) - (a.character.overallPower || 0))[0];

  return {
    playerId: player.id,
    playerName: player.name,
    totalPower,
    basePower,
    synergyBonus,
    balanceBonus,
    starBonus,
    balanceScore,
    synergyLabels,
    distinctRoles,
    avgStats,
    bestCharacter: bestPurchase
      ? {
          id: bestPurchase.character.id,
          name: bestPurchase.character.name,
          overallPower: bestPurchase.character.overallPower,
          price: bestPurchase.finalPrice
        }
      : null,
    totalCharacters: characters.length,
    moneySpent: player.initialBudget - player.remainingBudget,
    remainingBudget: player.remainingBudget,
    characters: owned.map((p) => ({
      id: p.character.id,
      name: p.character.name,
      overallPower: p.character.overallPower,
      price: p.finalPrice,
      emblem: p.character.emblem,
      accentColor: p.character.accentColor
    }))
  };
}

function buildWinnerExplanation(winner, runnerUp, category) {
  if (!winner || winner.totalCharacters === 0) {
    return 'No characters were purchased during this auction.';
  }

  const reasons = [];
  const topNames = [...winner.characters]
    .sort((a, b) => b.overallPower - a.overallPower)
    .slice(0, 2)
    .map((c) => c.name);

  if (category === 'Cricket Players') {
    reasons.push(`commanding match-winning balance led by ${topNames.join(' and ')}`);
  } else if (category === 'Football Players') {
    reasons.push(`elite tactical chemistry across pitch roles anchored by ${topNames.join(' and ')}`);
  } else {
    reasons.push(`superior overall combat power and special abilities anchored by ${topNames.join(' and ')}`);
  }

  if (winner.synergyLabels.length > 0) {
    reasons.push(`high-impact team synergy (${winner.synergyLabels[0]})`);
  }

  if (winner.balanceScore >= 70 && winner.distinctRoles.length >= 3) {
    reasons.push(`well-rounded multi-role coverage (${winner.distinctRoles.slice(0, 3).join(', ')})`);
  }

  const margin = runnerUp && runnerUp.totalPower > 0 ? winner.totalPower - runnerUp.totalPower : 0;
  const marginNote = margin > 0 ? ` finishing ${margin} Power ahead of ${runnerUp.playerName}` : '';

  return `${winner.playerName} secured first place because their team achieved ${reasons.join(', ')}${marginNote}.`;
}

function calculateFinalRankings(room) {
  const { players, purchases, category } = room;
  const soldPurchases = purchases.filter((p) => p.status === 'SOLD');

  const leaderboard = players
    .map((player) => calculatePlayerScore(player, purchases, category))
    .sort((a, b) => {
      if (b.totalPower !== a.totalPower) return b.totalPower - a.totalPower;
      if (b.totalCharacters !== a.totalCharacters) return b.totalCharacters - a.totalCharacters;
      return b.remainingBudget - a.remainingBudget;
    })
    .map((entry, idx) => ({
      rank: idx + 1,
      ...entry
    }));

  const winner = leaderboard[0] || null;
  const runnerUp = leaderboard[1] || null;
  const winnerExplanation = buildWinnerExplanation(winner, runnerUp, category);

  // Special Awards
  let strongestCharacter = null;
  let bestBargain = null;
  let mostExpensivePurchase = null;

  if (soldPurchases.length > 0) {
    const byPower = [...soldPurchases].sort(
      (a, b) => (b.character.overallPower || 0) - (a.character.overallPower || 0)
    )[0];
    strongestCharacter = {
      characterName: byPower.character.name,
      overallPower: byPower.character.overallPower,
      ownerName: byPower.winnerName,
      price: byPower.finalPrice
    };

    const byPrice = [...soldPurchases].sort((a, b) => b.finalPrice - a.finalPrice)[0];
    mostExpensivePurchase = {
      characterName: byPrice.character.name,
      price: byPrice.finalPrice,
      ownerName: byPrice.winnerName,
      overallPower: byPrice.character.overallPower
    };

    const byValue = [...soldPurchases].sort((a, b) => {
      const ratioA = (a.character.overallPower || 0) / Math.max(a.finalPrice, 1);
      const ratioB = (b.character.overallPower || 0) / Math.max(b.finalPrice, 1);
      return ratioB - ratioA;
    })[0];
    bestBargain = {
      characterName: byValue.character.name,
      price: byValue.finalPrice,
      overallPower: byValue.character.overallPower,
      ownerName: byValue.winnerName,
      valueRatio: Number(((byValue.character.overallPower || 0) / Math.max(byValue.finalPrice, 1)).toFixed(1))
    };
  }

  const activeTeams = leaderboard.filter((t) => t.totalCharacters > 0);
  const mostBalancedTeamEntry = [...activeTeams].sort((a, b) => b.balanceScore - a.balanceScore)[0] || null;
  const mostBalancedTeam = mostBalancedTeamEntry
    ? {
        playerName: mostBalancedTeamEntry.playerName,
        balanceScore: mostBalancedTeamEntry.balanceScore,
        roles: mostBalancedTeamEntry.distinctRoles
      }
    : null;

  const bestOverallTeam =
    winner && winner.totalCharacters > 0
      ? {
          playerName: winner.playerName,
          totalPower: winner.totalPower,
          totalCharacters: winner.totalCharacters
        }
      : null;

  return {
    category,
    leaderboard,
    winnerExplanation,
    awards: {
      strongestCharacter,
      bestBargain,
      mostBalancedTeam,
      mostExpensivePurchase,
      bestOverallTeam
    },
    generatedAt: new Date().toISOString()
  };
}

module.exports = {
  calculateFinalRankings,
  calculatePlayerScore,
  computeCharacterWeightedScore
};
