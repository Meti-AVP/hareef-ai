/**
 * A drawn Egypt for the governorate banner: a simplified outline, the Nile, and each governorate's capital, in
 * longitude/latitude, projected into a 100 x 100 box (equirectangular is fine at this size and latitude).
 * Hand-traced from public coordinates; it is an illustration, not a map.
 */
type LL = [number, number];

const OUTLINE: LL[] = [
  [25.0, 22.0], [31.3, 22.0], [33.2, 22.0], [36.9, 22.0], // the southern border
  [36.6, 22.4], [35.7, 23.5], [35.5, 23.9], [35.1, 24.6], [34.9, 25.07], [34.3, 26.1], [33.95, 26.7], [33.8, 27.25], // the Red Sea coast
  [33.2, 28.1], [32.7, 29.0], [32.55, 29.97], // Gulf of Suez, west shore
  [32.8, 29.6], [33.4, 28.7], [34.25, 27.73], // Sinai, south tip
  [34.6, 28.4], [34.9, 29.5], // Gulf of Aqaba to Taba
  [34.6, 30.4], [34.25, 31.3], // the eastern border to Rafah
  [33.6, 31.15], [32.8, 31.1], [32.3, 31.26], [31.8, 31.53], [31.3, 31.55], [30.6, 31.48], [30.0, 31.3], [29.6, 31.05], [29.0, 30.85], // the coast
  [28.0, 31.05], [27.2, 31.4], [26.2, 31.55], [25.15, 31.6], // to Sallum
  [24.9, 31.0], [25.0, 29.5], // the western border
];

const NILE: LL[] = [
  [31.3, 22.0], [31.9, 22.6], [32.9, 24.09], [32.85, 25.0], [32.64, 25.69], [32.72, 26.16], [32.2, 26.3], [31.69, 26.56],
  [31.18, 27.18], [30.75, 28.1], [30.9, 28.6], [31.1, 29.07], [31.24, 30.04], [31.0, 30.6], [30.6, 31.0], [31.8, 31.4],
];

export const CAPITALS: Record<string, LL> = {
  cairo: [31.24, 30.04], giza: [31.21, 30.01], qalyubia: [31.18, 30.41], alexandria: [29.92, 31.2], beheira: [30.47, 31.03],
  gharbia: [31.0, 30.79], dakahlia: [31.38, 31.04], sharqia: [31.5, 30.58], monufia: [30.99, 30.55], kafr_el_sheikh: [30.94, 31.11],
  damietta: [31.81, 31.42], port_said: [32.3, 31.26], ismailia: [32.27, 30.6], suez: [32.55, 29.97], fayoum: [30.84, 29.31],
  beni_suef: [31.1, 29.07], minya: [30.75, 28.1], assiut: [31.18, 27.18], sohag: [31.69, 26.56], qena: [32.72, 26.16],
  luxor: [32.64, 25.69], aswan: [32.9, 24.09], red_sea: [33.81, 27.26], new_valley: [30.55, 25.45], matrouh: [27.24, 31.35],
  north_sinai: [33.8, 31.13], south_sinai: [33.62, 28.24],
};

const W0 = 24.6;
const W1 = 37.2;
const S0 = 21.7;
const S1 = 31.9;
/** lon/lat to the 100 x 100 box, north up, keeping the aspect (longitude degrees shortened by cos 27°) */
export function project([lon, lat]: LL): [number, number] {
  const kx = Math.cos((27 * Math.PI) / 180);
  const w = (W1 - W0) * kx;
  const h = S1 - S0;
  const s = 100 / Math.max(w, h);
  const ox = (100 - w * s) / 2;
  const oy = (100 - h * s) / 2;
  return [ox + (lon - W0) * kx * s, oy + (S1 - lat) * s];
}

const path = (pts: LL[], close: boolean) =>
  pts.map((p, i) => {
    const [x, y] = project(p);
    return `${i ? 'L' : 'M'}${x.toFixed(2)} ${y.toFixed(2)}`;
  }).join(' ') + (close ? ' Z' : '');

export const EGYPT_PATH = path(OUTLINE, true);
export const NILE_PATH = path(NILE, false);
export const capitalAt = (id?: string) => (id && CAPITALS[id] ? project(CAPITALS[id]) : project(CAPITALS.cairo));
