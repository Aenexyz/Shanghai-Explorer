import city from '../data/city.json';
import airport from '../data/airport.json';
import { PLACES, SPAWN, BIKE_SPAWN } from './places.js';

/** Two parts of real Shanghai, each on its own local grid, joined by the metro. */
export const DISTRICTS = {
  airport: {
    name: 'Pudong Airport', zh: '浦东机场', data: airport, fallback: { zh: '上海浦东国际机场', en: 'Pudong International Airport', kind: 'place' },
    title: { x: -58, y: 9, z: 262, a: 2.72 }, zones: [{ x0: -110, x1: 66, z0: -190, z1: 205, zh: '交通中心', en: 'Transport Centre' }], spawn: SPAWN.airport, bike: BIKE_SPAWN.airport,
    stations: [{ id: 'airport', zh: '浦东1号2号航站楼', en: 'Pudong Airport Terminal 1&2', lines: ['2'], doors: [[58, 214], [-40, -196]] }],
  },
  bund: {
    name: 'Central Shanghai', zh: '市中心', data: city, fallback: { zh: '上海', en: 'Shanghai', kind: 'ew' },
    title: { x: -40, y: 5, z: -196, a: 1.7 }, zones: [{ x0: 205, x1: 305, z0: 1022, z1: 1190, zh: '豫园', en: 'Yu Garden' }], spawn: SPAWN.bund, bike: BIKE_SPAWN.bund,
    stations: [
      { id: 'nanjing', zh: '南京东路', en: 'East Nanjing Road', lines: ['2', '10'], from: [-560, 20] },
      { id: 'people', zh: '人民广场', en: "People's Square", lines: ['2'], from: [-1330, 480] },
      { id: 'yuyuan', zh: '豫园', en: 'Yuyuan Garden', lines: ['10'], from: [-215, 960] },
    ],
  },
};
// Station exits come from the map; each belongs to its closest station
for (const [x, z] of city.entrances) { const s = DISTRICTS.bund.stations.map((q) => ({ q, d: Math.hypot(q.from[0] - x / 10, q.from[1] - z / 10) })).sort((a, b) => a.d - b.d)[0]; if (s.d < 330) (s.q.doors ??= []).push([x / 10, z / 10]); }
export const STATIONS = Object.entries(DISTRICTS).flatMap(([district, d]) => d.stations.map((s) => Object.assign(s, { district })));
for (const p of PLACES) DISTRICTS[p.district].places = [...(DISTRICTS[p.district].places ?? []), p];
export const hotelId = (district, i) => (district === 'bund' ? i : `${district}-${i}`);
export const HOTEL_COUNT = city.hotels.length + airport.hotels.length;
