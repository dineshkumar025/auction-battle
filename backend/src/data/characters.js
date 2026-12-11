const { CATEGORIES } = require('./categories');
const {
  MARVEL_HEROES,
  MARVEL_VILLAINS,
  DC_HEROES,
  DC_VILLAINS
} = require('./charsComics');
const {
  TFI_HEROES,
  TFI_VILLAINS,
  INDIAN_MOVIES,
  HOLLYWOOD_MOVIES,
  WEB_SERIES
} = require('./charsCinema');
const {
  ANIME_CHARACTERS,
  NARUTO_CHARACTERS,
  DRAGON_BALL,
  GAME_CHARACTERS,
  CRICKET_PLAYERS,
  FOOTBALL_PLAYERS,
  CUSTOM_CHARACTERS
} = require('./charsAnimeGamesSports');

const CHARACTER_MAP = {
  'Marvel Heroes': MARVEL_HEROES,
  'Marvel Villains': MARVEL_VILLAINS,
  'DC Heroes': DC_HEROES,
  'DC Villains': DC_VILLAINS,
  'TFI Heroes': TFI_HEROES,
  'TFI Villains': TFI_VILLAINS,
  'Indian Movies': INDIAN_MOVIES,
  'Hollywood Movies': HOLLYWOOD_MOVIES,
  'Web Series': WEB_SERIES,
  'Anime Characters': ANIME_CHARACTERS,
  'Naruto Characters': NARUTO_CHARACTERS,
  'Dragon Ball Characters': DRAGON_BALL,
  'Game Characters': GAME_CHARACTERS,
  'Cricket Players': CRICKET_PLAYERS,
  'Football Players': FOOTBALL_PLAYERS,
  'Custom Characters': CUSTOM_CHARACTERS
};

function getCharactersByCategory(category, customCharacters = []) {
  if (category === 'Custom Characters') {
    const customList = Array.isArray(customCharacters) ? customCharacters : [];
    return [...customList, ...CUSTOM_CHARACTERS];
  }
  const base = CHARACTER_MAP[category] || MARVEL_HEROES;
  if (Array.isArray(customCharacters) && customCharacters.length > 0) {
    const extraForCategory = customCharacters.filter((c) => c.category === category);
    return [...extraForCategory, ...base];
  }
  return [...base];
}

function getAllDefaultCharacters() {
  return Object.values(CHARACTER_MAP).flat();
}

function getCharacterById(id, customCharacters = []) {
  const inCustom = (customCharacters || []).find((c) => c.id === id);
  if (inCustom) return inCustom;
  return getAllDefaultCharacters().find((c) => c.id === id) || null;
}

function getCategorySummary() {
  return CATEGORIES.map((cat) => ({
    ...cat,
    count: (CHARACTER_MAP[cat.id] || []).length
  }));
}

module.exports = {
  CATEGORIES,
  CHARACTER_MAP,
  getCharactersByCategory,
  getCharacterById,
  getCategorySummary
};
