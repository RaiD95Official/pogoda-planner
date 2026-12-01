// 4 tła parku – po jednym na porę roku (darmowe zdjęcia z Pexels).
// Możesz podmienić adresy na własne (pionowe zdjęcia, ok. 1080x1920).
export const BACKGROUNDS = {
  winter: 'https://images.pexels.com/photos/1900205/pexels-photo-1900205.jpeg?auto=compress&cs=tinysrgb&w=1080',
  spring:
    'https://images.pexels.com/photos/28368335/pexels-photo-28368335/free-photo-of-a-path-through-a-forest-with-trees-and-flowers.jpeg?auto=compress&cs=tinysrgb&w=1080',
  summer: 'https://images.pexels.com/photos/12480458/pexels-photo-12480458.jpeg?auto=compress&cs=tinysrgb&w=1080',
  autumn: 'https://images.pexels.com/photos/14388394/pexels-photo-14388394.jpeg?auto=compress&cs=tinysrgb&w=1080',
};

// Kolory pokazywane, gdy zdjęcie się jeszcze ładuje albo nie udało się go pobrać
export const FALLBACK_COLORS = {
  winter: '#CFE0EA',
  spring: '#B9D8A8',
  summer: '#7FB77E',
  autumn: '#C98B4B',
};

// Logika wyboru tła: domyślnie pora roku, ale gdy pada śnieg – zawsze zimowy park.
export function getBackgroundSeason(season, precipitation) {
  return precipitation === 'snow' ? 'winter' : season;
}

export function getBackgroundUrl(season, precipitation) {
  return BACKGROUNDS[getBackgroundSeason(season, precipitation)] ?? BACKGROUNDS.summer;
}
