// Stylised Tokyo map: Yamanote loop, bay, Sumida river, parks.
// Trip units are stations along a route from Haneda; scenes are pins.
const STN = [ // [x, y, name, kanji, label side]
  [300, 404, 'Haneda', '羽田', 'l'],
  [214, 346, 'Shinagawa', '品川', 'r'],
  [104, 292, 'Shibuya', '渋谷', 'l'],
  [ 92, 198, 'Shinjuku', '新宿', 'l'],
  [126,  96, 'Ikebukuro', '池袋', 't'],
  [252, 136, 'Ueno', '上野', 'l'],
  [318, 132, 'Asakusa', '浅草', 't'],
  [258, 256, 'Tokyo', '東京', 'r'],
];
const PIN = { konbini: [56, 160], station: [228, 290], directions: [150, 306], cafe: [138, 252], restaurant: [348, 168], hotel: [296, 318], smalltalk: [196, 96] };
const SHORT = { konbini: 'Konbini', station: 'Platform', directions: 'Ask the way', cafe: 'Cafe', restaurant: 'Restaurant', hotel: 'Hotel', smalltalk: 'Small talk' };
const LOOP = 'M126 96 C170 74 232 92 252 136 C266 168 262 218 258 256 C254 300 240 334 214 346 C170 362 124 330 104 292 C86 258 84 230 92 198 C98 160 104 118 126 96Z';
const esc = s => String(s).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);

export function tokyoMap(trip, scenes) {
  const route = STN.map(([x, y]) => `${x},${y}`).join(' ');
  const stations = STN.map(([x, y, n, k, side], i) => {
    const t = trip[i] || { state: '', label: n }, top = side === 't';
    const tx = top ? x : side === 'l' ? x - 14 : x + 14, a = top ? 'middle' : side === 'l' ? 'end' : 'start', ty = top ? y - 30 : y - 2;
    return `<g class="stn ${t.state}" data-stn="${i}" role="button" tabindex="0" aria-label="${i + 1}. ${n}: ${esc(t.label)}"><title>${i + 1}. ${n}: ${esc(t.label)}</title>
      <circle cx="${x}" cy="${y}" r="11" class="ring"/><text x="${x}" y="${y + 4.5}" text-anchor="middle" class="no">${i + 1}</text>
      <text x="${tx}" y="${ty}" text-anchor="${a}" class="nm">${n}</text>
      <text x="${tx}" y="${ty + 13}" text-anchor="${a}" class="kj" lang="ja">${k}</text></g>`;
  }).join('');
  const pins = scenes.map(s => { const p = PIN[s.id]; if (!p) return '';
    return `<g class="pin ${s.on ? 'on' : s.half ? 'half' : ''}" transform="translate(${p[0]} ${p[1]})" data-pin="${s.id}" role="button" tabindex="0" aria-label="${esc(s.title)}"><title>${esc(s.title)}</title>
      <path d="M0 0 C-7 -9 -9 -13 -9 -17 A9 9 0 1 1 9 -17 C9 -13 7 -9 0 0Z"/><circle cy="-17" r="3.4" class="hole"/><text y="12" text-anchor="middle" class="pl">${SHORT[s.id]}</text></g>`; }).join('');
  // Light each route leg once the station it starts from is finished.
  const lit = STN.slice(0, -1).map(([x, y], i) => { if (trip[i]?.state !== 'on') return ''; const [x2, y2] = STN[i + 1]; return `<line x1="${x}" y1="${y}" x2="${x2}" y2="${y2}" class="lit"/>`; }).join('');
  return `<svg class="tmap" viewBox="0 0 380 440" role="img" aria-label="Map of Tokyo showing your progress">
    <defs><pattern id="wv" width="22" height="10" patternUnits="userSpaceOnUse"><path d="M0 6 q5.5 -5 11 0 t11 0" class="wave"/></pattern></defs>
    <rect width="380" height="440" class="land"/>
    <path d="M380 210 C350 250 330 300 318 350 C310 380 330 420 300 440 L380 440Z" class="sea"/>
    <path d="M380 210 C350 250 330 300 318 350 C310 380 330 420 300 440 L380 440Z" fill="url(#wv)"/>
    <path d="M300 40 C312 90 330 120 322 170 C316 210 334 250 336 300" class="river"/>
    <ellipse cx="96" cy="250" rx="20" ry="16" class="park"/><ellipse cx="240" cy="112" rx="18" ry="13" class="park"/>
    <rect x="200" y="214" width="40" height="34" rx="14" class="park"/>
    <text x="220" y="235" text-anchor="middle" class="area">Palace</text>
    <text x="352" y="400" text-anchor="middle" class="area sea-t">Tokyo Bay</text>
    <text x="318" y="62" class="area">Sumida</text>
    <path d="${LOOP}" class="loop"/>
    <polyline points="${route}" class="route"/>${lit}
    ${pins}${stations}
    <g class="compass" transform="translate(40 410)"><path d="M0 -14 L5 0 L0 -3 L-5 0Z"/><text y="12" text-anchor="middle">N</text></g>
  </svg>`;
}
