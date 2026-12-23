import hotelPinyin from '../data/hotelPinyin.json';

/** Places people ask for. Landmark ids reuse their marker position; the rest have their own. */
const NAMED = {
  bund: [['plaza', 'Nánjīng Lù', '南京路', 'Nanjing Road'], ['hotel', 'Hépíng Fàndiàn', '和平饭店', 'Peace Hotel'], ['customs', 'Hǎiguān Dàlóu', '海关大楼', 'Customs House'], ['bund', 'Wàitān', '外滩', 'the Bund'], ['pearl', 'Huángpǔ Jiāng biān', '黄浦江边', 'the riverside'], ['bridge', 'Wàibáidù Qiáo', '外白渡桥', 'Waibaidu Bridge'], ['tea', 'Húxīntíng', '湖心亭', 'Huxinting Teahouse'], ['dumpling', 'Nánxiáng Mántou Diàn', '南翔馒头店', 'Nanxiang Steamed Buns'], ['garden', 'Yùyuán', '豫园', 'Yu Garden'], ['temple', 'Chénghuáng Miào', '城隍庙', 'City God Temple'], ['museum', 'Shànghǎi Bówùguǎn', '上海博物馆', 'Shanghai Museum'],
    [[-1025, 940], 'Dà Shìjiè', '大世界', 'the Great World'], [[52, -278], 'Zhōngguó Yínháng', '中国银行', 'the Bank of China'], [[-1320, 480], 'Rénmín Guǎngchǎng', '人民广场', "People's Square"], [[-1060, 175], 'Yǒng’ān Bǎihuò', '永安百货', "Yong'an Department Store"], [[-1300, 640], 'Chéngshì Guīhuà Guǎn', '城市规划馆', 'the Urban Planning Hall'], [[-1290, 390], 'Mù’ēn Táng', '沐恩堂', "Mu'en Church"], [[-600, 20], 'Nánjīng Dōnglù dìtiězhàn', '南京东路地铁站', 'East Nanjing Road Station'], [[195, -545], 'Rénmín Yīngxióng Jìniàntǎ', '人民英雄纪念塔', "the People's Heroes Monument"]],
  airport: [['t1', 'yī hào hángzhànlóu', '一号航站楼', 'Terminal 1'], ['maglev', 'Cífú Zhàn', '磁浮站', 'the Maglev station'], ['t2', 'èr hào hángzhànlóu', '二号航站楼', 'Terminal 2'], ['tower', 'jǐngguān shuǐchí', '景观水池', 'the airport lakes'], [[58, 226], 'jīchǎng dìtiězhàn', '机场地铁站', 'the airport metro']],
};
/** Where the elevated road leaves each district. */
export const HIGHWAY = { bund: { x: -250, z: 690, name: 'the elevated road' }, airport: { x: 139, z: 379, name: 'the expressway' } };

export function destinations(id, district, nav) {
  const at = (x, z) => { const n = nav.nearest(x, z); return { x: nav.x[n], z: nav.z[n] }; }, out = NAMED[id].map(([p, py, zh, en]) => { const s = typeof p === 'string' ? district.places.find((q) => q.id === p) : { x: p[0], z: p[1] }; return { id: typeof p === 'string' ? p : en, py, zh, en, district: id, ...at(s.x, s.z) }; });
  district.data.hotels.forEach((h, i) => { const py = hotelPinyin[h[2]]; if (py) out.push({ id: 'h' + i, py, zh: h[2].replace(/^上海(外滩)?/, ''), en: h[3] || h[2], district: id, ...at(h[0] / 10, h[1] / 10) }); }); return out;
}
