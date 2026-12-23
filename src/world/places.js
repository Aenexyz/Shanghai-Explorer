/**
 * Landmarks to discover, at their real positions (metres on each district's own grid, +x east, +z south).
 * `r` is how close you must be. Pictures and credits are in photoInfo.js.
 */
export const PLACES = [
  { district: 'airport', id: 'pvg', zh: '浦东国际机场', en: 'Pudong Airport', note: "Shanghai's main international airport, opened in 1999 beside the East China Sea.", x: 62, z: 217, r: 9 },
  { district: 'airport', id: 'maglev', zh: '磁浮列车', en: 'Maglev Station', note: 'The magnetic train to Longyang Road, in service since 2002.', x: -54, z: 9, r: 26 },
  { district: 'airport', id: 't2', zh: '2号航站楼', en: 'Terminal 2', note: 'Opened in 2008, with a roof shaped like beating wings.', x: 162, z: -326, r: 40 },
  { district: 'airport', id: 't1', zh: '1号航站楼', en: 'Terminal 1', note: 'The first terminal, opened in 1999, under four curved roofs.', x: -290, z: -140, r: 40 },
  { district: 'airport', id: 'tower', zh: '景观水池', en: 'Airport Lakes', note: 'The long pools in front of the terminals, crossed by the airport roads.', x: -130, z: -330, r: 45 },
  { district: 'bund', id: 'plaza', zh: '南京路步行街', en: 'Nanjing Road', note: 'The pedestrian shopping street, running west to east down to the Bund.', x: -432, z: -76, r: 9 },
  { district: 'bund', id: 'hotel', zh: '和平饭店', en: 'Peace Hotel', note: 'The Art Deco landmark with the green pyramid roof, where Nanjing Road meets the Bund.', x: 6, z: -204, r: 14 },
  { district: 'bund', id: 'pearl', zh: '东方明珠', en: 'Oriental Pearl View', note: 'The best view across the Huangpu River to Lujiazui.', x: 116, z: -150, r: 14 },
  { district: 'bund', id: 'customs', zh: '江海关大楼', en: 'Customs House', note: 'The clock tower of the Bund, completed in 1927.', x: 70, z: 42, r: 14 },
  { district: 'bund', id: 'bund', zh: '外滩', en: 'The Bund', note: 'A mile of grand banks and trading houses facing the river.', x: 128, z: 170, r: 14 },
  { district: 'bund', id: 'bridge', zh: '外白渡桥', en: 'Waibaidu Bridge', note: 'The steel truss bridge over Suzhou Creek, opened in 1907.', x: 47, z: -634, r: 16 },
  { district: 'bund', id: 'tea', zh: '湖心亭', en: 'Huxinting Teahouse', note: 'A teahouse on the water, reached by a zigzag bridge.', x: 218, z: 1122, r: 14 },
  { district: 'bund', id: 'dumpling', zh: '南翔馒头店', en: 'Nanxiang Steamed Buns', note: 'A famous soup dumpling restaurant beside the zigzag bridge.', x: 206, z: 1168, r: 11 },
  { district: 'bund', id: 'garden', zh: '豫园', en: 'Yu Garden', note: 'A classical Ming dynasty garden in the old city, begun in 1559.', x: 246, z: 1108, r: 12 },
  { district: 'bund', id: 'temple', zh: '上海城隍庙', en: 'City God Temple', note: 'The Taoist temple at the heart of the old city.', x: 300, z: 1297, r: 16 },
  { district: 'bund', id: 'museum', zh: '上海博物馆', en: 'Shanghai Museum', note: 'Ancient Chinese art, in a building shaped like a bronze cooking vessel.', x: -1337, z: 905, r: 26 },
];
export const SPAWN = { airport: { x: -34, z: 228, heading: 3.0 }, bund: { x: -36, z: -199, heading: 1.62 } };
export const BIKE_SPAWN = { airport: { x: -30, z: 226, heading: 3.2 }, bund: { x: -32.5, z: -202.5, heading: 1.8 } };

/** Floating pictures that are not landmarks to find. `night` ones only show after dark; `focus` is the part of a tall picture to show, 0 top to 1 bottom. */
export const PICTURES = [
  { district: 'bund', id: 'bundnight', x: 106, z: 128, night: true, focus: 0.36 },
];
