/** What people say: pinyin first, characters for the voice, and English underneath. */
export const LINES = {
  hail: [['Shīfu! Dài wǒ yí duàn, hǎo ma?', '师傅！带我一段，好吗？', 'Driver! Could you give me a lift?'], ['Nǐ hǎo! Néng dài wǒ yíxià ma?', '你好！能带我一下吗？', 'Hello! Can you take me?'], ['Wèi, zhèbiān! Zhèbiān!', '喂，这边！这边！', 'Hey, over here! Over here!'], ['Děng yíxià! Dài dài wǒ ba!', '等一下！带带我吧！', 'Wait! Take me with you!']],
  ask: [['Wǒ yào qù {py}.', '我要去{zh}。', 'I want to go to {en}.'], ['Qǐng dài wǒ qù {py}.', '请带我去{zh}。', 'Please take me to {en}.'], ['Qù {py}, kěyǐ ma?', '去{zh}，可以吗？', 'To {en}, is that okay?']],
  far: [['Wǒ yào qù {py}, tài yuǎn le!', '我要去{zh}，太远了！', "I'm going to {en}. It's too far for your bike!"], ['Nǐ de chē tài màn le.', '你的车太慢了。', 'Your bike is too slow.']],
  board: [['Zuò hǎo le, zǒu ba!', '坐好了，走吧！', "I'm on, let's go!"], ['Xièxie shīfu!', '谢谢师傅！', 'Thank you, driver!'], ['Tài hǎo le! Chūfā!', '太好了！出发！', "Great! Off we go!"]],
  chat: [['Jīntiān tiānqì zhēn hǎo.', '今天天气真好。', 'The weather is lovely today.'], ['Nǐ shì nǎ guó rén?', '你是哪国人？', 'Which country are you from?'], ['Shànghǎi hěn piàoliang, duì ba?', '上海很漂亮，对吧？', 'Shanghai is beautiful, right?'], ['Nǐ chī fàn le ma?', '你吃饭了吗？', 'Have you eaten?'], ['Wǒ zuì xǐhuan chī xiǎolóngbāo.', '我最喜欢吃小笼包。', 'Soup dumplings are my favourite.'], ['Zhè tiáo lù wǒ hěn shú.', '这条路我很熟。', 'I know this road well.'], ['Nǐ de Zhōngwén zhēn búcuò!', '你的中文真不错！', 'Your Chinese is really good!'], ['Wǒ zài Shànghǎi zhù le èrshí nián.', '我在上海住了二十年。', 'I have lived in Shanghai for twenty years.'], ['Fēng chuī de zhēn shūfu.', '风吹得真舒服。', 'The breeze feels so good.'], ['Nǐ jiào shénme míngzi?', '你叫什么名字？', 'What is your name?'], ['Jīntiān rén zhēn duō.', '今天人真多。', 'So many people today.'], ['Wǒ xiǎng hē nǎichá.', '我想喝奶茶。', 'I feel like a milk tea.']],
  fast: [['Wā, hǎo kuài a!', '哇，好快啊！', 'Wow, so fast!'], ['Tài cìjī le!', '太刺激了！', 'This is thrilling!']],
  bump: [['Āiyā! Xiǎoxīn diǎnr!', '哎呀！小心点儿！', 'Ouch! Be careful!'], ['Màn yìdiǎnr, shīfu!', '慢一点儿，师傅！', 'Slow down a little, driver!']],
  late: [['Néng kuài yìdiǎnr ma? Wǒ gǎn shíjiān.', '能快一点儿吗？我赶时间。', "Can you go faster? I'm in a hurry."], ['Hái méi dào ma?', '还没到吗？', "Aren't we there yet?"]],
  near: [['Kuài dào le!', '快到了！', 'Almost there!'], ['Jiù zài qiánmiàn.', '就在前面。', "It's just ahead."]],
  good: [['Dào le! {N} kuài. Xièxie, zàijiàn!', '到了！{nz}块。谢谢，再见！', "We're here! {num} yuan. Thanks, bye!"], ['Nǐ qí de zhēn hǎo! Gěi nǐ {n} kuài.', '你骑得真好！给你{nz}块。', "You ride really well! Here's {num} yuan."]],
  bad: [['Zhōngyú dào le… {N} kuài.', '终于到了……{nz}块。', 'Finally here… {num} yuan.']],
  cancel: [['Nà wǒ zìjǐ zǒu ba.', '那我自己走吧。', "Then I'll walk by myself."]],
};
const PY = ['líng', 'yī', 'èr', 'sān', 'sì', 'wǔ', 'liù', 'qī', 'bā', 'jiǔ'], ZH = '零一二三四五六七八九';
/** 128 -> yìbǎi èrshíbā / 一百二十八 */
export function number(n) {
  n = Math.max(0, Math.min(999, Math.round(n))); if (n < 10) return n === 2 ? ['liǎng', '两'] : [PY[n], ZH[n]];
  const tens = (t, lead) => { const a = Math.floor(t / 10), b = t % 10; return [(a > 1 || lead ? (a === 1 ? 'yī' : PY[a]) : '') + 'shí' + (b === 2 ? '’èr' : b ? PY[b] : ''), (a > 1 || lead ? ZH[a] : '') + '十' + (b ? ZH[b] : '')]; };
  if (n < 100) return tens(n, false); const h = Math.floor(n / 100), r = n % 100, H = [h === 1 ? 'yìbǎi' : h === 2 ? 'liǎngbǎi' : PY[h] + 'bǎi', (h === 2 ? '两' : ZH[h]) + '百']; if (!r) return H;
  const t = r < 10 ? ['líng ' + PY[r], '零' + ZH[r]] : tens(r, true); return [H[0] + ' ' + t[0], H[1] + t[1]];
}
export function line(kind, vars = {}, rnd = Math.random) { const list = LINES[kind], fill = (s) => s.replace(/\{(\w+)\}/g, (_, k) => (k === 'N' ? (vars.n ?? '').replace(/^./, (c) => c.toUpperCase()) : (vars[k] ?? ''))), [py, zh, en] = list[Math.floor(rnd() * list.length) % list.length]; return { py: fill(py), zh: fill(zh), en: fill(en) }; }

export const PEOPLE = [
  { zh: '王阿姨', py: 'Wáng āyí', en: 'Auntie Wang', voice: [1.15, 0.95], look: { style: 'bun', HAIR: '#2b211f', JACKET: '#7a4a7d', TRIM: '#5f3862', TROUSER: '#2b2b33', SHOE: '#3a3030', SHIRT: '#e9dfe6' } },
  { zh: '李爷爷', py: 'Lǐ yéye', en: 'Grandpa Li', voice: [0.65, 0.82], look: { style: 'cap', HAIR: '#c9c8c4', HAT: '#4a5560', JACKET: '#5d6b63', TRIM: '#4b574f', TROUSER: '#4a4640', SHOE: '#2f2a28', SHIRT: '#d9d6cd' } },
  { zh: '小陈', py: 'Xiǎo Chén', en: 'Xiao Chen', voice: [0.95, 1.05], look: { style: 'glasses', HAIR: '#1f1a19', JACKET: '#e8ecef', TRIM: '#c9d2d8', TROUSER: '#273142', SHOE: '#2a2320', SHIRT: '#2f5d9b' } },
  { zh: '小美', py: 'Xiǎo Měi', en: 'Xiao Mei', voice: [1.4, 1.05], look: { style: 'long', HAIR: '#3a2520', JACKET: '#e2705f', TRIM: '#c95847', TROUSER: '#41628c', SHOE: '#f3efe8', SHIRT: '#fff6ea' } },
  { zh: '张师傅', py: 'Zhāng shīfu', en: 'Chef Zhang', voice: [0.8, 0.95], look: { style: 'chef', HAIR: '#241c1a', JACKET: '#f3f3ee', TRIM: '#d8d8d0', TROUSER: '#3b3f46', SHOE: '#26282a', SHIRT: '#b8362c' } },
  { zh: '刘老师', py: 'Liú lǎoshī', en: 'Teacher Liu', voice: [1.05, 0.92], look: { style: 'glasses', HAIR: '#3b3030', JACKET: '#3f7a63', TRIM: '#326350', TROUSER: '#6a5a48', SHOE: '#4a3527', SHIRT: '#f2ead8' } },
  { zh: '赵奶奶', py: 'Zhào nǎinai', en: 'Grandma Zhao', voice: [1.0, 0.78], look: { style: 'bun', HAIR: '#dcdad6', JACKET: '#a8323a', TRIM: '#d8a84a', TROUSER: '#33303a', SHOE: '#2a2526', SHIRT: '#f0dcc0' } },
  { zh: '大伟', py: 'Dàwěi', en: 'Dawei', voice: [0.85, 1.1], look: { style: 'cap', HAIR: '#1d1918', HAT: '#c8322b', JACKET: '#2f6fb3', TRIM: '#ffffff', TROUSER: '#26436b', SHOE: '#f5f5f2', SHIRT: '#ffffff' } },
];
