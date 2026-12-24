import { describe, expect, it } from 'vitest';
import { SEASONS, pickLayout, pickSeason, seasonOn } from '../../src/season';
import layouts from '../../src/world/layouts.json';
import { PROPS } from '../../src/world/props';

const july = new Date(2026, 6, 15);

describe('season', () => {
  it.each([
    [2, 28, 'winter'],
    [3, 1, 'spring'],
    [5, 31, 'spring'],
    [6, 1, 'summer'],
    [8, 31, 'summer'],
    [9, 1, 'autumn'],
    [11, 30, 'autumn'],
    [12, 1, 'winter'],
    [1, 1, 'winter'],
  ])('on month %i day %i is %s', (month, day, season) => {
    expect(seasonOn(new Date(2027, month - 1, day))).toBe(season);
  });

  it.each(SEASONS)('can be set to %s in the address', (season) => {
    expect(pickSeason(`?season=${season}`, july)).toBe(season);
  });

  it.each(['', '?season=', '?season=SPRING', '?season=__proto__', '?season=<script>alert(1)</script>', '?season=%E0%A4%A'])(
    'follows the date for the address %s',
    (search) => {
      expect(pickSeason(search, july)).toBe('summer');
    },
  );
});

describe('layout', () => {
  it('uses a valid number from the address', () => {
    expect(pickLayout('?layout=2', 3)).toBe(2);
  });

  it.each(['?layout=3', '?layout=-1', '?layout=1e9', '?layout=', '?layout=x', ''])('is random for %s', (search) => {
    expect(pickLayout(search, 3, () => 0.5)).toBe(1);
  });

  it('only names scenery that the game can build', () => {
    const kinds = Object.values(layouts).flat(2).map(([kind]) => String(kind));
    expect(kinds.filter((kind) => !Object.hasOwn(PROPS, kind))).toEqual([]);
  });
});
