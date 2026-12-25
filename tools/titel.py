#!/usr/bin/env python3
"""Schriftzug „6×6“ der Startseite als SVG: Ziffern aus Inter Tight, aus dem Schachbrett geschnitten.
Die 6 ist genau sechs Felder hoch, das Muster läuft über alle Zeichen durch, die Dicke liegt wie beim Brett nach unten.
Drei Lagen übereinander: Draht, volle Ziffern, Schnittkante. Beim Öffnen läuft der Schnitt einmal von links nach rechts.
Aufruf: titel.py  -> tauscht den Schriftzug in 3d/index.html zwischen <!--6x6--> und <!--/6x6--> aus"""
import os
from fontTools.ttLib import TTFont
from fontTools.pens.recordingPen import DecomposingRecordingPen
from shapely.geometry import Polygon
from shapely.ops import unary_union
from shapely.affinity import translate

REIHEN = 6
DICKE = 5.0
H = 60.0                      # Höhe der 6 in Zeicheneinheiten
F = H / REIHEN                # Feldgröße
WURZEL = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
f = TTFont(WURZEL + '/fonts/inter-tight-latin-700-normal.woff2')
gs, cm = f.getGlyphSet(), f.getBestCmap()


def zug(ch):
    p = DecomposingRecordingPen(gs)
    gs[cm[ord(ch)]].draw(p)
    return p.value


def kasten(v):
    P = [q for _, a in v for q in a if q]
    return min(x for x, _ in P), min(y for _, y in P), max(x for x, _ in P), max(y for _, y in P)


def flach(v, n=14):
    """Kontur in Vielecke auflösen"""
    ringe, r, c = [], [], None
    for op, a in v:
        if op == 'moveTo':
            r, c = [a[0]], a[0]
        elif op == 'lineTo':
            r.append(a[0]); c = a[0]
        elif op == 'qCurveTo':
            pts = list(a)
            for i in range(len(pts) - 1):
                k = pts[i]
                e = pts[-1] if i == len(pts) - 2 else ((pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2)
                for j in range(1, n + 1):
                    t = j / n
                    r.append(tuple((1 - t) ** 2 * c[m] + 2 * t * (1 - t) * k[m] + t * t * e[m] for m in (0, 1)))
                c = e
        elif op == 'curveTo':
            k1, k2, e = a
            for j in range(1, n + 1):
                t = j / n
                r.append(tuple((1 - t) ** 3 * c[m] + 3 * t * (1 - t) ** 2 * k1[m] + 3 * t * t * (1 - t) * k2[m] + t ** 3 * e[m] for m in (0, 1)))
            c = e
        elif op == 'closePath':
            ringe.append(r)
    P = sorted((Polygon(r) for r in ringe), key=lambda q: -q.area)
    g = P[0]
    for q in P[1:]:                                       # gleiche Laufrichtung = Teil der Form, andere = Loch
        g = g.union(q) if q.exterior.is_ccw == P[0].exterior.is_ccw else g.difference(q)
    return g.buffer(0)


def z(x):
    s = f'{x:.1f}'
    return s[:-2] if s.endswith('.0') else s


def pfad(v):
    o = ''
    for op, a in v:
        if op == 'moveTo':
            o += f'M{z(a[0][0])} {z(a[0][1])}'
        elif op == 'lineTo':
            o += f'L{z(a[0][0])} {z(a[0][1])}'
        elif op == 'qCurveTo':
            pts = list(a)
            for i in range(len(pts) - 1):
                k = pts[i]
                e = pts[-1] if i == len(pts) - 2 else ((k[0] + pts[i + 1][0]) / 2, (k[1] + pts[i + 1][1]) / 2)
                o += f'Q{z(k[0])} {z(k[1])} {z(e[0])} {z(e[1])}'
        elif op == 'curveTo':
            o += 'C' + ' '.join(f'{z(x)} {z(y)}' for x, y in a)
        elif op == 'closePath':
            o += 'z'
    return o


def ring(co):
    co = list(co)[:-1]
    return 'M' + 'L'.join(f'{z(x)} {z(y)}' for x, y in co) + 'z'


sechs, mal = zug('6'), zug('×')
b6, bx = kasten(sechs), kasten(mal)
k = H / (b6[3] - b6[1])                                   # Einheiten der Schrift -> Zeicheneinheiten
breit6, breitx = (b6[2] - b6[0]) * k, (bx[2] - bx[0]) * k
luft = 4.2
schritt = breit6 + breitx + 2 * luft
schritt = round(schritt / (2 * F)) * 2 * F                # beide Sechsen bekommen dasselbe Muster
luft = (schritt - breit6 - breitx) / 2


def setze(v, dx, dy, b):
    return [(op, [((x - b[0]) * k + dx, H - (y - b[1]) * k + dy) if (x, y) else None for x, y in a]) for op, a in v]


rand = .8
x0 = rand
Z = [setze(sechs, x0, 0, b6), setze(mal, x0 + breit6 + luft, -(H - (bx[3] - bx[1]) * k) / 2, bx), setze(sechs, x0 + schritt, 0, b6)]
B = x0 + schritt + breit6 + rand
FL = [flach(v) for v in Z]


def schub(g, d):
    """Fläche nach unten geschoben: überstrichene Fläche"""
    teile = [g, translate(g, 0, d)]
    for poly in ([g] if isinstance(g, Polygon) else g.geoms):
        for r in [poly.exterior, *poly.interiors]:
            c = list(r.coords)
            for (ax, ay), (bx_, by) in zip(c, c[1:]):
                q = Polygon([(ax, ay), (bx_, by), (bx_, by + d), (ax, ay + d)])
                if q.area > 1e-9:
                    teile.append(q.buffer(0))
    return unary_union(teile).buffer(0)


seite = ''
for g in FL:
    s = schub(g, DICKE).simplify(.05)
    for poly in ([s] if isinstance(s, Polygon) else s.geoms):
        seite += ring(poly.exterior.coords) + ''.join(ring(r.coords) for r in poly.interiors)
# Das Malzeichen besteht in der Schrift aus zwei gekreuzten Balken, hier zählt nur der Umriss
kreuz = FL[1].simplify(.02)
front = pfad(Z[0]) + ring(kreuz.exterior.coords) + pfad(Z[2])
ph = (x0 + breit6 / 2 - F / 2) % F                        # Mitte der 6 = Mitte eines Feldes
hell = ''
for r in range(REIHEN):
    c = [c for c in range(-1, int(B // F) + 2) if (r + c) % 2 == 0 and ph + c * F < B]
    hell += f'M{z(ph + c[0] * F)} {z(r * F)}' + f'm{z(2 * F)} 0'.join([f'h{z(F)}v{z(F)}h-{z(F)}z'] * len(c))
netz = ''.join(f'M{z(ph + c * F)} 0v{z(H)}' for c in range(int(B // F) + 1)) + ''.join(f'M0 {z(r * F)}h{z(B)}' for r in range(1, REIHEN))
box = f'viewBox="0 {z(-rand)} {z(B)} {z(H + DICKE + 2 * rand)}"'
html = (f'<svg class="dr" {box}><path class="nz" clip-path="url(#zk)" d="{netz}"/><use href="#zs"/><use href="#zf"/></svg>'
        f'<svg class="vo" {box}><clipPath id="zk"><path id="zf" pathLength="1" d="{front}"/></clipPath>'
        f'<path id="zs" pathLength="1" d="{seite}"/><use href="#zf" class="du"/><path class="he" clip-path="url(#zk)" d="{hell}"/><use href="#zf" class="ka"/></svg>'
        f'<svg class="sn" {box}><use href="#zs"/><use href="#zf"/></svg>')
ziel = WURZEL + '/3d/index.html'
t = open(ziel, encoding='utf-8').read()
a, e = t.index('<!--6x6-->') + 10, t.index('<!--/6x6-->')
open(ziel, 'w', encoding='utf-8').write(t[:a] + html + t[e:])
print(len(html), 'Zeichen, Seitenverhältnis', round(B / (H + DICKE + 2 * rand), 4))
