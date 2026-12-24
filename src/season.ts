export const SEASONS = ['spring', 'summer', 'autumn', 'winter'] as const;
export type Season = (typeof SEASONS)[number];

/** The season in the northern hemisphere, by whole months: spring is March to May. */
export function seasonOn(date: Date): Season {
  const month = date.getMonth() + 1;
  if (month >= 3 && month <= 5) return 'spring';
  if (month >= 6 && month <= 8) return 'summer';
  if (month >= 9 && month <= 11) return 'autumn';
  return 'winter';
}

/** Uses `?season=` when it names a real season, and the date otherwise. */
export function pickSeason(search: string, today: Date): Season {
  const requested = new URLSearchParams(search).get('season');
  return SEASONS.find((season) => season === requested) ?? seasonOn(today);
}

/** Uses `?layout=` when it is a valid layout number, and a random layout otherwise. */
export function pickLayout(search: string, count: number, random: () => number = Math.random): number {
  const requested = new URLSearchParams(search).get('layout');
  if (requested !== null && /^\d$/.test(requested) && Number(requested) < count) {
    return Number(requested);
  }
  return Math.floor(random() * count);
}
