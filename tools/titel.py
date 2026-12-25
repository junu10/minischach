#!/usr/bin/env python3
"""Schriftzug „MINI 6×6“ der Startseite als 3D-Körper: Umrisse aus der Schrift Archivo (OFL 1.1, breit und fett).
Unten steht 6×6, darauf liegt ein Brett, darauf steht MINI. Einheiten: Felder des Schachbretts.
Aufruf: titel.py <archivo-latin-standard-normal.woff2>  -> schreibt 3d/schrift.js
Je Punkt des Umrisses: x, y in Tausendsteln und wie stark andere Teile das Licht dort abhalten (0 bis 9)"""
import sys, os, math
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer
from fontTools.pens.recordingPen import DecomposingRecordingPen
from shapely.geometry import Polygon, LineString, box
from shapely.ops import unary_union

BREIT, LUFT, PLATTE = 6.3, .0, .17                       # Breite des Ganzen, Dicke des Bretts zwischen den Zeilen
TIEF = {'6': .80, 'M': .64}                              # Dicke der Zeichen
f = instancer.instantiateVariableFont(TTFont(sys.argv[1]), dict(wght=900, wdth=125))
gs, cm, hm = f.getGlyphSet(), f.getBestCmap(), f['hmtx']


def flach(v, n=8):
    R, r, c = [], [], None
    for op, a in v:
        if op == 'moveTo':
            r, c = [a[0]], a[0]
        elif op == 'lineTo':
            r.append(a[0]); c = a[0]
        elif op == 'qCurveTo':
            pts = list(a)
            for i in range(len(pts) - 1):
                k = pts[i]
                e = pts[-1] if i == len(pts) - 2 else ((k[0] + pts[i + 1][0]) / 2, (k[1] + pts[i + 1][1]) / 2)
                r += [tuple((1 - t) ** 2 * c[m] + 2 * t * (1 - t) * k[m] + t * t * e[m] for m in (0, 1)) for t in (j / n for j in range(1, n + 1))]
                c = e
        elif op == 'closePath':
            R.append(Polygon(r))
    o = max(R, key=lambda q: q.area).exterior.is_ccw      # gleiche Laufrichtung = Teil der Form, andere = Loch
    g = unary_union([q.buffer(0) for q in R if q.exterior.is_ccw == o])
    weg = [q.buffer(0) for q in R if q.exterior.is_ccw != o]
    return g.difference(unary_union(weg)) if weg else g


def zeile(text, tausch=None):
    """Zeichen nebeneinander, auf gleiche Gesamtbreite gebracht, jedes steht mit der Unterkante auf 0"""
    x, Z = 0, []
    for ch in text:
        p = DecomposingRecordingPen(gs); gs[cm[ord(ch)]].draw(p)
        Z.append([ch, x, flach(p.value)]); x += hm[cm[ord(ch)]][0]
    l = min(q[1] + q[2].bounds[0] for q in Z); r = max(q[1] + q[2].bounds[2] for q in Z); k = BREIT / (r - l)
    o = []
    for ch, x, g in Z:
        a, b, c, d = g.bounds; mal = 1.12 if ch == '×' else 1
        cx = (x + (a + c) / 2 - l) * k - BREIT / 2
        o.append((ch, cx, [[(( px - (a + c) / 2) * k * mal, (py - b) * k * mal) for px, py in list(q.coords)[:-1]] for q in [g.exterior, *g.interiors]], (d - b) * k * mal, (c - a) * k * mal))
    return o


unten, oben = zeile('6×6'), zeile('MINI')
h66 = max(q[3] for q in unten); y1 = h66 + PLATTE
alles = [(q, 0.0) for q in unten] + [(q, y1) for q in oben]
# Ringe ausdünnen: nur so viele Punkte wie nötig
def duenn(r):
    q = Polygon(r).simplify(.0022); c = list(q.exterior.coords)[:-1]
    if q.exterior.is_ccw != Polygon(r).exterior.is_ccw: c.reverse()
    return c
teile = []
for (ch, cx, R, h, b), y0 in alles:
    R = [duenn(r) for r in R]
    if not Polygon(R[0]).exterior.is_ccw: R[0].reverse()  # außen links herum, Löcher rechts herum
    for i in range(1, len(R)):
        if Polygon(R[i]).exterior.is_ccw: R[i].reverse()
    teile.append(dict(ch=ch, x=cx, y=y0, h=h, b=b, R=R))
welt = [Polygon([(x + t['x'], y + t['y']) for x, y in t['R'][0]], [[(x + t['x'], y + t['y']) for x, y in r] for r in t['R'][1:]]) for t in teile] + [box(-BREIT / 2 - .06, h66, BREIT / 2 + .06, y1), box(-9, -1, 9, 0)]
W = unary_union([g.buffer(-.002) for g in welt])


def dunkel(x, y, nx, ny, D=1.1, n=17):
    """Anteil des verdeckten Halbraums vor einem Wandpunkt, nahe Wände zählen mehr"""
    s = g = 0
    for i in range(n):
        a = (i + .5) / n * math.pi - math.pi / 2; c = math.cos(a); dx = nx * c - ny * math.sin(a); dy = ny * c + nx * math.sin(a)
        l = LineString([(x + nx * .008, y + ny * .008), (x + dx * D, y + dy * D)]).intersection(W); g += c
        if not l.is_empty:
            s += c * (1 - LineString([(x, y), (x, y + 1e-9)]).distance(l) / D)
    return s / g


o = []
for t in teile:
    Q = []
    for r in t['R']:
        n = len(r); q = []
        for i, (x, y) in enumerate(r):
            a, b = r[i - 1], r[(i + 1) % n]; tx, ty = b[0] - a[0], b[1] - a[1]; l = math.hypot(tx, ty) or 1
            q += [round(x * 1000), round(y * 1000), min(9, round(9 * dunkel(x + t['x'], y + t['y'], ty / l, -tx / l)))]
        Q.append(q)
    o.append('{x:%.3f,y:%.3f,h:%.3f,b:%.3f,t:%.2f,r:%s}' % (t['x'], t['y'], t['h'], t['b'], TIEF['6' if t['ch'] in '6×' else 'M'], str(Q).replace(' ', '')))
ziel = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), '3d', 'schrift.js')
open(ziel, 'w').write('// Schriftzug „MINI 6×6“: Umrisse der Zeichen, erzeugt mit tools/titel.py aus der Schrift Archivo (OFL 1.1)\n'
    '// x, y: Mitte unten, h: Höhe, b: Breite, t: Dicke, r: Ringe (außen, dann Löcher) mit x, y in Tausendsteln und Abdunklung 0 bis 9\n'
    'export const ZEICHEN=[\n' + ',\n'.join(o) + '];\n'
    'export const PLATTE={y:%.3f,h:%.3f,b:%.3f,t:.98},MASS={b:%.3f,h:%.3f};\n' % (h66, PLATTE, BREIT + .12, BREIT, y1 + max(q[3] for q in oben)))
print('Punkte', sum(len(r) for t in teile for r in t['R']), 'Höhe unten', round(h66, 2), 'gesamt', round(y1 + max(q[3] for q in oben), 2), os.path.getsize(ziel), 'Byte')
