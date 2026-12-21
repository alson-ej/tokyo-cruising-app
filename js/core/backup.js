// Backup code: gzip + base64url of the progress JSON, with a "tc3:" prefix.
const b64 = u8 => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode(...u8.subarray(i, i + 0x8000)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const unb64 = s => { const t = atob(s.replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(t, c => c.charCodeAt(0)); };
const pipe = async (u8, stream) => new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(stream)).arrayBuffer());
export async function encode(obj) { return 'tc3:' + b64(await pipe(new TextEncoder().encode(JSON.stringify(obj)), new CompressionStream('gzip'))); }
export async function decode(code) {
  const s = String(code || '').trim(); if (!s.startsWith('tc3:')) throw new Error('Not a Tokyo Cruising backup code');
  const obj = JSON.parse(new TextDecoder().decode(await pipe(unb64(s.slice(4)), new DecompressionStream('gzip'))));
  if (!obj || typeof obj !== 'object') throw new Error('Empty backup'); return obj;
}
