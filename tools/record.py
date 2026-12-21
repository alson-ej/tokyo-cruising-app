# Record lines with AivisSpeech into assets/<dir>/<hash>.mp3. Skips files that already exist.
import json, urllib.request, urllib.parse, subprocess, os, sys
B = 'http://127.0.0.1:10101'
V = {'me': 1937616896, 'daru': 2110072450, 'konbini': 888753761, 'station': 808373283, 'cafe': 606865152, 'hotel': 1878365376}
def h(s):
    x = 2166136261
    for c in s: x = ((x ^ ord(c)) * 16777619) & 0xffffffff
    return format(x, '08x')
def rec(text, sid, out):
    if os.path.exists(out): return
    q = json.load(urllib.request.urlopen(urllib.request.Request(f'{B}/audio_query?speaker={sid}&text=' + urllib.parse.quote(text), method='POST')))
    w = urllib.request.urlopen(urllib.request.Request(f'{B}/synthesis?speaker={sid}', data=json.dumps(q).encode(), headers={'Content-Type': 'application/json'})).read()
    open(out + '.wav', 'wb').write(w)
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', out + '.wav', '-ac', '1', '-b:a', '64k', out], check=True); os.remove(out + '.wav')
T = json.load(open('tools/texts.json', encoding='utf8'))
os.makedirs('assets/me', exist_ok=True); os.makedirs('assets/staff', exist_ok=True)
for i, x in enumerate(T['me']):
    rec(x['text'], V['me'], f"assets/me/{h(x['key'])}.mp3")
    if i % 50 == 0: print('me', i, flush=True)
for x in T['staff']: rec(x['text'], V[x['role']], f"assets/staff/{h(x['key'])}.mp3")
print('done', len(os.listdir('assets/me')), len(os.listdir('assets/staff')))
