import { describe, expect, it, vi } from 'vitest';
import { atTime, chosenTime, daylightAt, lightName, sunHeight } from '../../src/daylight';
import { SEASONS, seasonOn } from '../../src/season';

describe('daylight', () => {
  const lightOn = (month: number, day: number, time: string) => {
    const date = atTime(new Date(2026, month - 1, day), time);
    return lightName(daylightAt(date, seasonOn(date, false)));
  };

  it('is full at noon and gone at midnight, on every day of the year', () => {
    for (let day = 1; day <= 365; day++) {
      const date = new Date(2026, 0, day);
      const season = seasonOn(date, false);
      expect(daylightAt(atTime(date, '12:00'), season)).toEqual({ day: 1, glow: 0, lamps: 0 });
      expect(daylightAt(atTime(date, '00:00'), season)).toEqual({ day: 0, glow: 0, lamps: 1 });
    }
  });

  it('ends much sooner in winter than in summer', () => {
    expect(lightOn(12, 24, '17:30')).toBe('night');
    expect(lightOn(6, 24, '17:30')).toBe('day');
    expect(lightOn(12, 24, '16:15')).toBe('twilight');
  });

  it('changes softly from minute to minute', () => {
    const date = new Date(2026, 11, 24);
    let before = daylightAt(date, 'winter');
    for (let minute = 1; minute < 1440; minute++) {
      const now = daylightAt(new Date(2026, 11, 24, 0, minute), 'winter');
      for (const key of ['day', 'glow', 'lamps'] as const) expect(Math.abs(now[key] - before[key])).toBeLessThan(0.05);
      before = now;
    }
  });

  it('gives a previewed season its own length of day', () => {
    const july = new Date(2026, 6, 15, 17, 30);
    expect(lightName(daylightAt(july, 'summer'))).toBe('day');
    expect(lightName(daylightAt(july, 'winter'))).toBe('night');
    const noons = SEASONS.map((season) => sunHeight(new Date(2026, 6, 15, 12), season));
    expect(Math.max(...noons)).toBe(noons[SEASONS.indexOf('summer')]);
    expect(Math.min(...noons)).toBe(noons[SEASONS.indexOf('winter')]);
  });

  it('takes summer time off the clock', () => {
    // A clock one hour ahead in summer, as in most of Europe, whatever the zone of this computer.
    const offset = vi.spyOn(Date.prototype, 'getTimezoneOffset').mockImplementation(function (this: Date) {
      return this.getMonth() >= 3 && this.getMonth() <= 9 ? -120 : -60;
    });
    const height = (hour: number) => sunHeight(new Date(2026, 6, 15, hour), 'summer');
    expect(height(12)).toBeCloseTo(height(14), 5);
    offset.mockRestore();
  });

  it('accepts only a real time from the address', () => {
    expect(chosenTime('?time=21:30')).toBe('21:30');
    for (const bad of ['', '?time=', '?time=24:00', '?time=9:00', '?time=12:60', '?time=12:00%20', '?time=night', '?time=%3Cscript%3E'])
      expect(chosenTime(bad)).toBeNull();
  });
});
