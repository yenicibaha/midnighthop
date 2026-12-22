import fs from 'node:fs';
import { TRADITIONS } from '../data/traditions.js';

export const ZONES = JSON.parse(fs.readFileSync(new URL('../data/zones.json', import.meta.url)));
const shift = process.env.FAKE_NOW ? Date.parse(process.env.FAKE_NOW) - Date.now() : 0;
if (Number.isNaN(shift)) throw new Error('FAKE_NOW must be an ISO date');
export const now = () => Date.now() + shift;
export const isCountry = cc => Object.hasOwn(ZONES, cc);

// January and February still belong to the New Year just celebrated.
export const targetYear = (t = now()) => {
  const d = new Date(t);
  return d.getUTCMonth() < 2 ? d.getUTCFullYear() : d.getUTCFullYear() + 1;
};

function offsetMs(zone, t) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', {
    timeZone: zone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric',
  }).formatToParts(t).map(x => [x.type, x.value]));
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - t;
}

const cache = new Map();
export function midnight(cc, year = targetYear()) {
  const key = cc + year;
  if (!cache.has(key)) {
    const wall = Date.UTC(year, 0, 1);
    const guess = wall - offsetMs(ZONES[cc][0], wall);
    cache.set(key, wall - offsetMs(ZONES[cc][0], guess));
  }
  return cache.get(key);
}
export const hasEntered = cc => now() >= midnight(cc);

const names = ['en', 'tr'].map(l => new Intl.DisplayNames([l], { type: 'region' }));
export const countryName = cc => names.map(n => n.of(cc));

export const world = () => ({
  now: now(), year: targetYear(),
  countries: Object.keys(ZONES).map(cc => ({ cc, at: midnight(cc), ...(TRADITIONS[cc] ?? {}) })),
});
