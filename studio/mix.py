# Cuts the filmed shots together and lays the sound under them: narrator, the
# game's own voices, its own music, and every effect the game asked for while
# the camera was rolling.   python3 studio/mix.py   (needs numpy and ffmpeg)
import json, subprocess as sp, numpy as np, io, os, sys
SR = 48000; FILM = '.work/trailer/'; A = 'docs/play/assets/audio/'; OUT = 'docs/media/'
rng = np.random.default_rng(1926); idx = json.load(open(A + 'index.json'))
CUT = [('dawn', 5.2), ('away', 5.4), ('broom', 5.6), ('chain', 6.2), ('seal', 2.8), ('shop', 4.6), ('cheese', 2.2), ('help', 7.4), ('narrows', 4.4), ('glacier', 4.4), ('hundred', 6.4), ('rush', 4.0), ('alone', 6.0), ('card', 6.4)]
at, t = {}, 0
for n, s in CUT: at[n] = t; t += s
TOTAL = t; N = int((TOTAL + .02) * SR)
def load(p, ss=0, d=None):
    raw = sp.run(['ffmpeg', '-v', 'error', '-i', p, '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-'], capture_output=True, check=True).stdout
    x = np.frombuffer(raw, np.float32).reshape(-1, 2); return x[int(ss * SR):int((ss + d) * SR) if d else None].copy()
bus = {k: np.zeros((N, 2)) for k in ('voice', 'music', 'fx', 'send', 'bed')}
def put(b, x, when, vol=1.0, pan=0.0):
    i = int(round(when * SR)); x = x[:max(0, N - i)]
    if i < 0 or not len(x): return
    bus[b][i:i + len(x)] += x * vol * np.array([min(1, 1 - pan), min(1, 1 + pan)])
def fade(x, a=.005, b=.03):
    a, b = min(int(a * SR), len(x) // 2), min(int(b * SR), len(x) // 2); x[:a] *= np.linspace(0, 1, a)[:, None]; x[-b:] *= np.linspace(1, 0, b)[:, None]; return x
def rate(x, r):
    n = int(len(x) / r); q = np.arange(n) * r; return np.stack([np.interp(q, np.arange(len(x)), x[:, c]) for c in (0, 1)], 1)

# ---- voices: (who, words, when, source, speed) ----
bank = {}
def spoken(key):
    f, s, d = idx['voice'][key][:3]
    if f not in bank: bank[f] = load(A + f + '.mp3')
    return fade(bank[f][int(s * SR):int((s + d) * SR)].copy())
def tale(i, tempo=1.08):
    p = f'studio/voice/n{i}.mp3'
    raw = sp.run(['ffmpeg', '-v', 'error', '-i', p, '-af', f'atempo={tempo}', '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-'], capture_output=True, check=True).stdout
    return fade(np.frombuffer(raw, np.float32).reshape(-1, 2).copy())
LINES = [
    ('N', 'Every winter, the fjord freezes.', .9, tale(0)),
    ('N', 'And every winter, somebody slides a stone down it, to see how far it goes.', at['away'] - .3, tale(1)),
    ('N', "The trick isn't the throw. It's what you do in front of it.", at['broom'] + 1.05, tale(2)),
    ('T', 'Ten! Ten, Morven!', at['chain'] + 2.7, spoken('talk.chain10.0')),
    ('N', 'Hit the bells. Mind the seals.', at['seal'] - .95, tale(3)),
    ('N', "You'll want a better stone.", at['shop'] + .9, tale(4)),
    ('M', 'That is a cheese.', at['cheese'] + .35, spoken('talk.cheese.0')),
    ('N', 'And you will want help.', at['help'] + .35, tale(5)),
    ('T', 'Is that a goat?', at['help'] + 2.85, spoken('story.BAILIFF.0')),
    ('M', "That's Bailiff. He collects.", at['help'] + 4.85, spoken('story.BAILIFF.1')),
    ('N', "Nether Skerry and Over Skerry haven't spoken since nineteen twenty-six.", at['narrows'] + .75, tale(6)),
    ('N', 'So sweep harder.', at['hundred'] + .35, tale(7)),
    ('U', 'Hurry hard! Hurry hard!', at['hundred'] + 2.35, spoken('shouts.all.0')),
    ('N', 'Hurry Hard. Play it free, in your browser.', at['card'] + .7, tale(8)),
]
def level(x):  # speech to one loudness
    m = np.abs(x).max(1); k = m > m.max() * .1; return x * (.13 / np.sqrt((x[k] ** 2).mean()))
cues = []
for i, (who, words, when, x) in enumerate(LINES):
    x = level(x) * (1.12 if who == 'U' else .92 if who in 'TM' else 1); put('voice', x, when); cues.append([when, when + len(x) / SR, who, words])
for a, b in zip(cues, cues[1:]): assert a[1] <= b[0] + .02, f'{a[3]} runs {a[1] - b[0]:.2f} s into the next line'

# ---- effects, exactly when the game asked for them ----
fxb = load(A + 'fx.mp3')
def hit(name, when, vol=1, r=1, wet=.25, pan=0, delay=0, *_):
    c = idx['fx'].get(name)
    if not c: return
    s, d = c[rng.integers(len(c))][:2]; x = fade(rate(fxb[int(s * SR):int((s + d) * SR)], r or 1), .001, .02)
    put('fx', x, when + (delay or 0), vol, pan or 0); put('send', x, when + (delay or 0), vol * (wet or 0), pan or 0)
def tone(f, when, secs, vol, kind='sine', wet=.3, delay=0, *_):
    q = np.arange(int(secs * SR)) / SR; y = np.sin(2 * np.pi * f * q)
    if kind == 'triangle': y = 2 / np.pi * np.arcsin(np.clip(y, -1, 1))
    y *= vol * np.minimum(q / .008, 1) * np.exp(-q / secs * 6.9); y = np.stack([y, y], 1); put('fx', y, when + (delay or 0)); put('send', y, when + (delay or 0), wet or 0)
boots = {}
for n, secs in CUT:
    for h in json.load(open(FILM + n + '.json'))['heard']:
        w, k, *a = h
        if w > secs - .05 or n in ('alone', 'card'): continue
        if k == 'hit':
            if a[0] == 'boot': a[1] = min(a[1], .1)
            hit(a[0], at[n] + w, *a[1:])
        elif k == 'tone': tone(a[0], at[n] + w, *a[1:])
hit('greatbell', at['card'] - .02, .55, 1, .6); hit('cheer', at['hundred'] + 3.6, .5, 1, .4)

# ---- the stone itself: the same filtered noise the game makes ----
def band(x, lo, hi):
    X = np.fft.rfft(x, axis=0); f = np.fft.rfftfreq(len(x), 1 / SR)[:, None]; return np.fft.irfft(X / np.sqrt(1 + (lo / np.maximum(f, 1)) ** 4) / np.sqrt(1 + (f / hi) ** 4), len(x), axis=0)
w = rng.standard_normal((N, 2)); roar = band(w, 40, 260); roar /= np.abs(roar).std() * 6; hiss = band(w[::-1], 2200, 9000); hiss /= hiss.std() * 6; air = band(w, 220, 700); air /= air.std() * 6
clock = np.arange(N) / SR; G = {'roar': np.zeros(N), 'hiss': np.zeros(N), 'air': np.zeros(N) + .05}
for n, r, b, a in [('dawn', 0, 0, .16), ('away', .42, .10, .05), ('broom', .42, .26, .05), ('chain', .5, .16, .05), ('seal', .3, .10, .05), ('shop', 0, 0, .06), ('cheese', .4, .2, .05), ('help', .42, .3, .05), ('narrows', .5, .16, .1), ('glacier', .55, .16, .12), ('hundred', .5, .34, .06), ('rush', .55, .34, .06), ('alone', .34, .02, .24), ('card', .16, 0, .14)]:
    k = (clock >= at[n]) & (clock < at[n] + dict(CUT)[n]); G['roar'][k] = r; G['hiss'][k] = b; G['air'][k] = a
sm = np.hanning(int(.12 * SR)); sm /= sm.sum()
for k in G: G[k] = np.convolve(np.pad(G[k], len(sm), mode='edge'), sm, 'same')[len(sm):-len(sm)]
stroke = .45 + .55 * np.abs(np.sin(2 * np.pi * 2.6 * clock)) ** 1.6; gust = .75 + .25 * np.sin(2 * np.pi * .23 * clock) * np.sin(2 * np.pi * .11 * clock + 1)
bus['bed'] += roar * G['roar'][:, None] * .5 + hiss * (G['hiss'] * stroke)[:, None] * .26 + air * (G['air'] * gust)[:, None] * .9

# ---- music: the last throw's tune, which grows from one fiddle to everybody ----
song = load(A + 'finale-all.mp3'); BAR = 4 * 60 / 116
def laid(src, when, secs, vol, a=.02, b=.05): put('music', fade(song[int(src * SR):int((src + secs) * SR)].copy(), a, b), when, vol)
first = at['hundred'] - .4 * BAR * 0
laid(0.0, .0, first + .06, 1, .4, .06)
big = float(os.environ.get('BIG', 0)) or 36 * BAR
laid(big, first, at['alone'] - first + .9, 1, .02, 1.0)
tail = len(song) / SR - 9.5; laid(tail, at['card'] - .3, 6.7, .9, .6, 1.6)

# ---- together ----
ir = rng.standard_normal((int(2.4 * SR), 2)); q = np.arange(len(ir)) / SR; ir = band(ir, 200, 3800) * np.exp(-q * 2.6)[:, None]; ir /= np.sqrt((ir ** 2).sum(0)) * 1.2
L = 1 << int(np.ceil(np.log2(N + len(ir)))); wet = np.fft.irfft(np.fft.rfft(bus['send'], L, axis=0) * np.fft.rfft(ir, L, axis=0), L, axis=0)[:N]
talk = np.abs(bus['voice']).max(1) > .004; k = np.ones(int(.35 * SR)); talk = np.convolve(talk, k, 'same') > 0; duck = np.convolve(np.where(talk, 1.0, 0.0), sm * 1.0, 'same'); duck = np.convolve(duck, np.hanning(int(.3 * SR)) / np.hanning(int(.3 * SR)).sum(), 'same')
mix = bus['voice'] * 1.25 + (bus['music'] * .95) * (1 - .62 * duck)[:, None] + (bus['fx'] * .62 + wet * .5) * (1 - .35 * duck)[:, None] + bus['bed'] * (1 - .3 * duck)[:, None]
mix *= np.minimum(1, (TOTAL - clock) / .7).clip(0)[:, None]
import wave
def wav(p, x):
    with wave.open(p, 'wb') as f: f.setnchannels(2); f.setsampwidth(3); f.setframerate(SR); y = (np.clip(x, -1, 1) * 8388607).astype('<i4'); f.writeframes(y.reshape(-1, 1).view(np.uint8).reshape(-1, 4)[:, :3].tobytes())
pk = np.abs(mix).max(); wav(FILM + 'mix.wav', mix / pk * .9); print('length', round(TOTAL, 1), 'raw peak', round(float(pk), 2))
for b in ('voice', 'music', 'fx', 'bed'): print(b, 'rms dB', round(20 * np.log10(np.sqrt((bus[b] ** 2).mean()) + 1e-9), 1))
json.dump(cues, open(FILM + 'cues.json', 'w'))
def run(*a):
    r = sp.run(['ffmpeg', '-y', '-hide_banner', *a], capture_output=True, text=True)
    if r.returncode: sys.exit(r.stderr[-1500:])
    return r.stderr
m = run('-i', FILM + 'mix.wav', '-af', 'alimiter=limit=.7:level=false,loudnorm=I=-16:TP=-1.5:LRA=11:print_format=json', '-f', 'null', '-'); j = json.loads(m[m.rindex('{'):m.rindex('}') + 1])
run('-i', FILM + 'mix.wav', '-af', f"alimiter=limit=.7:level=false,loudnorm=I=-16:TP=-1.5:LRA=11:measured_I={j['input_i']}:measured_TP={j['input_tp']}:measured_LRA={j['input_lra']}:measured_thresh={j['input_thresh']}:offset={j['target_offset']}:linear=true", '-ar', '48000', FILM + 'final.wav')
if 'sound' in sys.argv: sys.exit()

# ---- picture ----
ins = sum([['-i', f'{FILM}{n}.mp4'] for n, _ in CUT], []); chain = ''.join(f"[{i}:v]trim=0:{s},setpts=PTS-STARTPTS,fps=60,scale=1920:1080:flags=lanczos:out_range=tv,format=yuv420p,setsar=1[v{i}];" for i, (n, s) in enumerate(CUT)) + ''.join(f'[v{i}]' for i in range(len(CUT))) + f"concat=n={len(CUT)}:v=1,fade=t=in:st=0:d=0.5,fade=t=out:st={TOTAL - .7}:d=0.7"
for h, crf, rate_ in ((1080, 23, '5200k'), (720, 25, '2400k')):
    run(*ins, '-i', FILM + 'final.wav', '-filter_complex', chain + (f',scale=-2:{h}:flags=lanczos' if h != 1080 else '') + '[v]', '-map', '[v]', '-map', f'{len(CUT)}:a', '-c:v', 'libx264', '-preset', 'slow', '-crf', str(crf), '-maxrate', rate_, '-bufsize', '9M', '-pix_fmt', 'yuv420p', '-profile:v', 'high', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', '-t', str(TOTAL), f'{OUT}trailer-{h}.mp4')
NAME = {'N': 'Narrator', 'U': 'Una', 'M': 'Morven', 'T': 'Tam'}
st = lambda s: f'{int(s // 3600):02}:{int(s // 60 % 60):02}:{s % 60:06.3f}'
extra = [(at['alone'] + .6, at['alone'] + 5, None, '[wind, and one stone sliding]')]
allc = sorted([*cues, *extra], key=lambda c: c[0])
open(OUT + 'trailer.vtt', 'w').write('WEBVTT\n\n' + '\n'.join(f"{st(a)} --> {st(max(b, a + 1.1) if all(not (o[0] > a and o[0] < max(b, a + 1.1)) for o in allc) else b)}\n{(w if who in (None, 'N') else NAME[who] + ': ' + w).replace('nineteen twenty-six', '1926')}\n" for a, b, who, w in allc))
SEE = {'dawn': 'Lit windows by a frozen fjord. Una kneels behind a curling stone.', 'away': 'The stone slides off between the bell frames, Una running beside it.', 'broom': 'Close up, she sweeps the ice in front of it. The swept ice glows turquoise.', 'chain': 'The game as you play it: bells ring one after another, the count climbing past ten.', 'seal': 'A stone bumps along under the nose of an unimpressed seal.', 'shop': 'Between throws, Una buys a better running band in the village shop.', 'cheese': 'The next stone is a whole red cheese.', 'help': 'A vicar, a grandmother, two children and a goat sweep alongside her.', 'narrows': 'The stone races into the Narrows under the northern lights.', 'glacier': 'It passes beneath a wall of green glacier ice.', 'hundred': 'The camera drops into a crowd of sweepers.', 'rush': 'Everybody sweeps at once.', 'alone': 'One stone, alone on dark ice.', 'card': 'Title: Hurry Hard. One stone. One broom. Eleven kilometres of ice.'}
out = []
for n, s in CUT:
    out.append(f'[{SEE[n]}]')
    out += [f'{NAME[w]}: {x}' for a, b, w, x in cues if at[n] - 1 <= a < at[n] + s - 1 or (n == 'card' and a >= at[n])]
seen = []; [seen.append(x) for x in out if x not in seen]
open(OUT + 'trailer.txt', 'w').write('\n\n'.join(seen).replace('nineteen twenty-six', '1926') + '\n'); print('done')
