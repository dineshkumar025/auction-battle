export interface CharacterStats {
  strength: number;
  speed: number;
  intelligence: number;
  durability: number;
  combat: number;
  special: number;
}

export interface Character {
  id: string;
  name: string;
  category: string;
  subtitle: string;
  description: string;
  powers: string[];
  stats: CharacterStats;
  overallPower: number;
  roles: string[];
  synergyTags: string[];
  accentColor: string;
  emblem: string;
}

export interface Player {
  id: string;
  name: string;
  isHost: boolean;
  initialBudget: number;
  remainingBudget: number;
  connected: boolean;
  joinedAt: string;
}

export interface BidRecord {
  id: string;
  roomCode: string;
  characterId: string;
  characterName: string;
  playerId: string;
  playerName: string;
  incrementAmount: number;
  bidAmount: number;
  createdAt: string;
}

export interface PurchaseRecord {
  id: string;
  roomCode: string;
  character: Character;
  startingPrice: number;
  finalPrice: number;
  winnerId: string | null;
  winnerName: string | null;
  status: 'SOLD' | 'SKIPPED';
  auctionOrder: number;
  createdAt: string;
}

export interface LeaderboardEntry {
  rank: number;
  playerId: string;
  playerName: string;
  totalPower: number;
  basePower: number;
  synergyBonus: number;
  balanceBonus: number;
  starBonus: number;
  balanceScore: number;
  synergyLabels: string[];
  distinctRoles: string[];
  bestCharacter: {
    id: string;
    name: string;
    overallPower: number;
    price: number;
  } | null;
  totalCharacters: number;
  moneySpent: number;
  remainingBudget: number;
  characters: Array<{
    id: string;
    name: string;
    overallPower: number;
    price: number;
    emblem: string;
    accentColor: string;
  }>;
}

export interface FinalRankings {
  category: string;
  leaderboard: LeaderboardEntry[];
  winnerExplanation: string;
  awards: {
    strongestCharacter: {
      characterName: string;
      overallPower: number;
      ownerName: string;
      price: number;
    } | null;
    bestBargain: {
      characterName: string;
      price: number;
      overallPower: number;
      ownerName: string;
      valueRatio: number;
    } | null;
    mostBalancedTeam: {
      playerName: string;
      balanceScore: number;
      roles: string[];
    } | null;
    mostExpensivePurchase: {
      characterName: string;
      price: number;
      ownerName: string;
      overallPower: number;
    } | null;
    bestOverallTeam: {
      playerName: string;
      totalPower: number;
      totalCharacters: number;
    } | null;
  };
  generatedAt: string;
}

export type RoomStatus = 'LOBBY' | 'LIVE' | 'PAUSED' | 'SOLD_WAIT' | 'FINISHED';

export interface RoomState {
  roomCode: string;
  hostPlayerId: string;
  hostName: string;
  status: RoomStatus;
  budget: number;
  startingPrice: number;
  category: string;
  bidIncrements: number[];
  maxPlayers: number;
  currentCharacter: Character | null;
  currentBid: number;
  highestBidderId: string | null;
  highestBidderName: string | null;
  latestBidderName: string | null;
  bidSequence: number;
  remainingCharactersCount: number;
  totalCategoryCharacters: number;
  customCharacters: Character[];
  players: Player[];
  purchases: PurchaseRecord[];
  bids: BidRecord[];
  finalRankings: FinalRankings | null;
}

export interface PlayerSession {
  roomCode: string;
  playerId: string;
  playerName: string;
  reconnectToken: string;
  isHost: boolean;
}

export interface SoldResult {
  character: Character;
  winnerId: string;
  winnerName: string;
  finalPrice: number;
  remainingBudget: number;
  status: 'SOLD';
}
