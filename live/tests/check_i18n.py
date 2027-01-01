"""Every text the app shows must exist in Hindi, with the same {placeholders}. Usage: python3 tests/check_i18n.py"""
import re, glob, os, sys
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')); Q = r"""('(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*")"""; hi = open('js/locale-hi.js', encoding='utf8').read(); en = open('js/locale-en.js', encoding='utf8').read()
D = {eval(a): eval(b) for a, b in re.findall(Q + r'\s*:\s*' + Q, hi)}; E = {eval(a) for a, b in re.findall(Q + r'\s*:\s*' + Q, en)}; used = set(E)
for f in glob.glob('js/*.js') + glob.glob('js/3d/*.js'):
    if 'locale' in f or f.endswith('embed.js'): continue
    s = open(f, encoding='utf8').read(); used |= {eval(x) for x in re.findall(r'\bt\(\s*' + Q + r'\s*[,)]', s)}
    used |= {eval(x) for x in re.findall(r'\b(?:note|says|f)\??\.?\(\s*' + Q + r'\s*[,)]', s) if ' ' in x or f.endswith(('lock.js',))}
    for a, b in re.findall(r"\bnote\([^()'\"]*\?\s*" + Q + r'\s*:\s*' + Q, s): used |= {eval(a), eval(b)}
    for a, b in re.findall(r"\bt\([^()'\"]*\?\s*" + Q + r'\s*:\s*' + Q, s): used |= {eval(a), eval(b)}
c = open('js/control.js', encoding='utf8').read(); nav = c[c.index('const NAV'):c.index('const ICON')]; used |= set(re.findall(r"\['([A-Z][a-z]+)', \[\[", nav)) | set(re.findall(r"\['[a-z]+', '([^']+)', 'M", nav))
v = open('js/viewer.js', encoding='utf8').read(); tabs = v[v.index('const TABS'):v.index('], q =')]; used |= set(re.findall(r"\['[a-z]+', '([^']+)'\]", tabs + ']')); lg = open('js/league.js', encoding='utf8').read(); used |= set(re.findall(r"(?:label|note): '([^']+)'", lg)) | set(re.findall(r"'?[RLW:Q1-4EF]+'?: '([^']+)'", lg[lg.index('const FROM'):lg.index('const dec')])); used |= {'Batsman', 'Bowler', 'All Rounder', 'Team Owner', 'Camera phone', 'Scorer phone', 'Commentator phone', 'Small'}
ov = open('js/ground.js', encoding='utf8').read(); used |= set(re.findall(r"'([^']+)'", ov[ov.index('export const PARTS'):ov.index('/** Half width')])) | {'Standby control room'}
ear = open('js/earpiece.js', encoding='utf8').read(); used |= set(re.findall(r"'([A-Z][^']+)'", ear[ear.index('const CUES'):ear.index('export class')]))
pick = lambda f, a, b: set(eval(x) for x in re.findall(Q, open(f, encoding='utf8').read().split(a, 1)[1].split(b, 1)[0]))
used |= {x for x in pick('js/cards.js', 'const PAUSE = {', '}') | pick('js/scorer.js', 'const REASONS = [', ';') | pick('js/dl.js', 'const OF = [', ', bare') | pick('js/op.js', 'export const SHOWS', 'const has') | pick('js/posters.js', 'PICS = {', '};') | pick('js/aircheck.js', 'const HOW = {', '}') | {q for l in re.findall(r"\bT\('([^']+)'", open('js/export.js', encoding='utf8').read()) for q in [l]} if x[:1].isupper()} | {eval(x) for l in re.findall(r"const WANT = \[(.*?)\];", open('js/dl.js', encoding='utf8').read()) for r in re.findall(r"\['\w+', " + Q + ', ' + Q, l) for x in r} | {'FOUR, upper net to front net', 'SIX, straight net', 'No-ball: how many runs?', 'Wide: how many extra runs?', 'Byes: how many?', 'Leg-byes: how many?', 'Big screen', 'join.declined'}
for f in glob.glob('*.html'): used |= set(re.findall(r'data-i="([^"]+)"', open(f, encoding='utf8').read()))
aw = open('js/awards.js', encoding='utf8').read(); used |= pick('js/awards.js', 'const NAMES = {', '}') | set(re.findall(r"num\('([^']+)'", aw)) | {'Awards'}
bad = [k for k in sorted(used) if k not in D]; ph = lambda s: sorted(re.findall(r'\{\w+\}', s)); bad += ['placeholders differ: ' + k for k, x in D.items() if ph(k) != ph(x)]
print('\n'.join(bad)); print(f'{len(used)} texts, {len(D)} in Hindi:', 'PASS' if not bad else f'{len(bad)} missing'); sys.exit(1 if bad else 0)
