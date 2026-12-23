// Kana lessons for learners starting from zero: ten parts, each with recorded sounds (VOXK).
export const KANA = [
  { id: 'K1', title: 'Hiragana 1', set: 'あいうえおかきくけこ' },
  { id: 'K2', title: 'Hiragana 2', set: 'さしすせそたちつてと' },
  { id: 'K3', title: 'Hiragana 3', set: 'なにぬねのはひふへほ' },
  { id: 'K4', title: 'Hiragana 4', set: 'まみむめもやゆよらりるれろ' },
  { id: 'K5', title: 'Hiragana 5', set: 'わをんがぎぐげござじずぜぞ' },
  { id: 'K6', title: 'Hiragana 6', set: 'だぢづでどばびぶべぼぱぴぷぺぽ' },
  { id: 'K7', title: 'Small ゃ ゅ ょ', set: 'きゃ きゅ きょ しゃ しゅ しょ ちゃ ちゅ ちょ にゃ りゃ ぎょ じゃ' },
  { id: 'K8', title: 'Katakana 1', set: 'アイウエオカキクケコサシスセソ' },
  { id: 'K9', title: 'Katakana 2', set: 'タチツテトナニヌネノハヒフヘホ' },
  { id: 'K10', title: 'Katakana 3', set: 'マミムメモヤユヨラリルレロワヲン' },
];
export const kanaSet = u => (u.set.includes(' ') ? u.set.split(' ') : [...u.set]);
export const KANA_TIP = {
  K1: { pattern: 'ひらがな', text: ['Japanese is written with sounds, one symbol each. Hiragana is the main set: 46 shapes.', 'Look, listen, say it out loud. Then type the sound from memory.'] },
  K7: { pattern: 'きゃ・しゅ・ちょ', text: ['A small ゃ, ゅ or ょ after an い-sound kana joins them into one beat: き + ゃ = きゃ.'] },
  K8: { pattern: 'カタカナ', text: ['Katakana has the same sounds as hiragana, in sharper shapes. It is used for foreign words like ホテル and コーヒー.'] },
};
