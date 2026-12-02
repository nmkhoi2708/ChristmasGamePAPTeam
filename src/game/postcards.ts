import { LAND_RLE, MAP_DEG, MAP_H, MAP_LAT_TOP, MAP_W } from './worldMap';

/** One Christmas postcard: where it was sent from, and a clue printed on the back. */
export interface Postcard {
  id: string;
  place: string;
  country: string;
  lat: number;
  lon: number;
  clue: string;
}

/** The deck. Each game deals ROUNDS of these at random (art for each id lives in gfx/postcards.ts). */
export const POSTCARDS: Postcard[] = [
  { id: 'rovaniemi', place: 'Rovaniemi', country: 'Finland', lat: 66.5, lon: 25.73, clue: "Santa's official hometown, right on the Arctic Circle." },
  { id: 'newyork', place: 'New York', country: 'USA', lat: 40.76, lon: -73.98, clue: 'A giant tree and an ice rink under the skyscrapers.' },
  { id: 'hanoi', place: 'Hanoi', country: 'Vietnam', lat: 21.03, lon: 105.85, clue: 'A red wooden bridge over a lake, lit up for the holidays.' },
  { id: 'strasbourg', place: 'Strasbourg', country: 'France', lat: 48.58, lon: 7.75, clue: 'Calls itself the Capital of Christmas. Wooden houses, a huge market.' },
  { id: 'sydney', place: 'Sydney', country: 'Australia', lat: -33.87, lon: 151.21, clue: 'Christmas lunch on the beach. It is summer here!' },
  { id: 'rio', place: 'Rio de Janeiro', country: 'Brazil', lat: -22.95, lon: -43.21, clue: 'A floating Christmas tree on a lagoon, watched by a famous statue.' },
  { id: 'bethlehem', place: 'Bethlehem', country: 'Palestine', lat: 31.7, lon: 35.2, clue: 'Where the Christmas story began. A star over Manger Square.' },
  { id: 'tokyo', place: 'Tokyo', country: 'Japan', lat: 35.66, lon: 139.75, clue: 'Fried chicken for Christmas dinner and a red tower full of lights.' },
  { id: 'london', place: 'London', country: 'UK', lat: 51.51, lon: -0.13, clue: 'A tree gifted every year by Norway, next to a famous clock tower.' },
  { id: 'reykjavik', place: 'Reykjavik', country: 'Iceland', lat: 64.15, lon: -21.94, clue: '13 Yule Lads and a giant Yule Cat. Watch out for the northern lights.' },
  { id: 'mexico', place: 'Mexico City', country: 'Mexico', lat: 19.43, lon: -99.13, clue: 'Piñatas, poinsettias and a huge tree on the Zócalo.' },
  { id: 'manila', place: 'Manila', country: 'Philippines', lat: 14.6, lon: 120.98, clue: 'The longest Christmas season in the world, lit by star lanterns.' },
];

export const ROUNDS = 6;
export const ROUND_MS = 20_000;
/** Within this many km it counts as a perfect pin. */
export const PERFECT_KM = 150;
export const MAX_POINTS = 1000;

/** Great-circle distance in km. */
export function distanceKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const r = Math.PI / 180;
  const a = Math.sin(((lat2 - lat1) * r) / 2) ** 2 + Math.cos(lat1 * r) * Math.cos(lat2 * r) * Math.sin(((lon2 - lon1) * r) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(a)));
}

/** Points for a pin this far away: 1000 if within PERFECT_KM, then falling off (about 500 at 1000 km, 140 at 3000 km). */
export function pointsFor(km: number): number {
  if (km <= PERFECT_KM) return MAX_POINTS;
  return Math.round(MAX_POINTS * Math.exp(-(km - PERFECT_KM) / 1450));
}

/** Map cell (fractional) for a latitude / longitude, and back. */
export const toCell = (lat: number, lon: number) => ({ x: (lon + 180) / MAP_DEG, y: (MAP_LAT_TOP - lat) / MAP_DEG });
export const toLatLon = (x: number, y: number) => ({ lat: MAP_LAT_TOP - y * MAP_DEG, lon: x * MAP_DEG - 180 });

/** The land grid decoded: land[y][x] is 1 for land. */
export function decodeLand(): Uint8Array[] {
  return LAND_RLE.map((row) => {
    const out = new Uint8Array(MAP_W);
    let x = 0, v = 0;
    for (const s of row.split('.')) {
      const n = parseInt(s, 36);
      if (v) out.fill(1, x, x + n);
      x += n; v ^= 1;
    }
    return out;
  });
}
export { MAP_W, MAP_H };

/** Deal a hand: ROUNDS different postcards, shuffled. */
export function deal(rand: () => number = Math.random): Postcard[] {
  const deck = POSTCARDS.slice();
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck.slice(0, ROUNDS);
}
