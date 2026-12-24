import CARDS from '../data/flashcards.json' with { type: 'json' };

/** What people on the street say: every word and phrase of the Mandarin Flashcards site (github.com/Aenexyz/Mandarin-Flashcards). */
export const WORDS = CARDS.map(([zh, py, en, kind]) => ({ zh, py, en, kind }));
export const CHOICES = 3;
/** Coins for a right answer: whole phrases are harder than single words. */
export const reward = (w) => (w.kind === 'phrases' ? 2 : 1);

/** Meanings too close to be fair as wrong answers for each other. */
const CLOSE = [['知道', '认识', '懂'], ['附近', '旁边'], ['停止', '结束'], ['烤鸭', '北京烤鸭'], ['找', '发现'], ['要', '想', '喜欢', '爱']];
const parts = (en) => en.toLowerCase().split('/').map((s) => s.trim());
export const alike = (a, b) => parts(a.en).some((s) => parts(b.en).includes(s)) || CLOSE.some((g) => g.includes(a.zh) && g.includes(b.zh));
const mix = (list, rnd) => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
/** Three English meanings in random order, one of them right. The wrong ones are the same kind of word. */
export function choicesFor(word, rnd = Math.random) { const wrong = []; for (const w of mix(WORDS.filter((q) => q.kind === word.kind), rnd)) if (wrong.length < CHOICES - 1 && w !== word && ![word, ...wrong].some((q) => alike(q, w))) wrong.push(w); return mix([word, ...wrong], rnd); }

/** Every word comes up once before any repeats, and one you got wrong comes back soon. */
export class Deck {
  constructor(rnd = Math.random) { this.rnd = rnd; this.pile = []; }
  draw() { if (!this.pile.length) this.pile = mix(WORDS, this.rnd); return this.pile.pop(); }
  again(word) { this.pile.splice(Math.max(0, this.pile.length - 7), 0, word); }
}

export const LOCALS = [
  { py: 'Zhōu bóbo', en: 'Uncle Zhou', voice: [0.7, 0.9], look: { style: 'short', HAIR: '#8d8a86', JACKET: '#4c5a73', TRIM: '#3d495e', TROUSER: '#3a3632', SHOE: '#2b2523', SHIRT: '#e7e2d6', SKIN: '#e2ab84' } },
  { py: 'Lín jiě', en: 'Sister Lin', voice: [1.25, 1], look: { style: 'long', HAIR: '#1f1817', JACKET: '#5ba199', TRIM: '#46837c', TROUSER: '#ece6da', SHOE: '#8a5a3c', SHIRT: '#ffffff' } },
  { py: 'Xiǎo Wú', en: 'Xiao Wu', voice: [0.95, 1.08], look: { style: 'cap', HAIR: '#201a18', HAT: '#33373d', JACKET: '#8a9a4a', TRIM: '#6f7d3a', TROUSER: '#2f3338', SHOE: '#d9d6cf', SHIRT: '#22262b' } },
  { py: 'Huáng āyí', en: 'Auntie Huang', voice: [1.1, 0.95], look: { style: 'bun', HAIR: '#4a3a34', HAT: '#c78a2c', JACKET: '#c78a2c', TRIM: '#a87222', TROUSER: '#4a3b46', SHOE: '#33292b', SHIRT: '#f6ead2' } },
  { py: 'Ā Jié', en: 'Ah Jie', voice: [0.85, 1.1], look: { style: 'glasses', HAIR: '#171313', JACKET: '#33475b', TRIM: '#93a7b8', TROUSER: '#8b7a61', SHOE: '#f0eee9', SHIRT: '#dfe8ee' } },
  { py: 'Lìli', en: 'Lili', voice: [1.4, 1.05], look: { style: 'long', HAIR: '#5a3526', JACKET: '#a98bc4', TRIM: '#8c6fa8', TROUSER: '#38507a', SHOE: '#ffffff', SHIRT: '#fdf3f8' } },
  { py: 'Mǎ yéye', en: 'Grandpa Ma', voice: [0.6, 0.8], look: { style: 'cap', HAIR: '#e2e0db', HAT: '#7b6a55', JACKET: '#7b4f3e', TRIM: '#633e31', TROUSER: '#3c4147', SHOE: '#26221f', SHIRT: '#e9e2d3', SKIN: '#dba67f' } },
];
