// Kanji forms of a kana line, so the check accepts what the speech model writes.
import { KANJI } from '../data/scenes.js';
const MORE = { 'おねがい': 'お願い', 'わたし': '私', 'なまえ': '名前', 'だいじょうぶ': '大丈夫', 'わかります': '分かります', 'わかりません': '分かりません', 'いきます': '行きます', 'きます': '来ます', 'たべます': '食べます', 'のみます': '飲みます', 'みます': '見ます', 'かいます': '買います', 'なんじ': '何時', 'なん': '何', 'にほん': '日本', 'とうきょう': '東京', 'でんしゃ': '電車', 'えき': '駅', 'みず': '水', 'おかね': 'お金' };
const K = { ...MORE, ...KANJI };
const KS = Object.keys(K).filter(k => k.length > 1).sort((a, b) => b.length - a.length);
export const kanjiOf = t => String(t).split(/\s+/).map(tok => { const k = KS.find(k => tok.startsWith(k)); return k ? K[k] + tok.slice(k.length) : tok; }).join('');
export const kanjiAll = t => KS.reduce((s, k) => s.split(k).join(K[k]), String(t).replace(/\s+/g, ''));
export const wordKanji = w => K[w] || '';
