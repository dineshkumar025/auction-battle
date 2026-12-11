// Production backend URL will be updated here once deployed online.
// Users can also inspect or override the server URL inside Settings if needed.
export const DEFAULT_SERVER_URL = process.env.EXPO_PUBLIC_API_URL || 'https://auction-battle-backend.onrender.com';

export const STORAGE_KEYS = {
  SESSION: '@auction_battle/session',
  SETTINGS: '@auction_battle/settings',
  PLAYER_NAME: '@auction_battle/player_name'
};

export interface AppSettings {
  serverUrl: string;
  hapticsEnabled: boolean;
  celebrationEffects: boolean;
}

export const DEFAULT_SETTINGS: AppSettings = {
  serverUrl: DEFAULT_SERVER_URL,
  hapticsEnabled: true,
  celebrationEffects: true
};
