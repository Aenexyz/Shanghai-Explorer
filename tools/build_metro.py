"""Real metro geometry for the train ride: where the track runs, bends, and leaves the tunnel.

    python tools/build_metro.py shanghai.osm.pbf src/data/metro.json
"""
import json, math, sys
import osmium
from shapely.geometry import LineString, Point

ROUTES = {'2': 5611325, '10': 199189}  # relations, one direction each
KX, KZ = 111320 * math.cos(math.radians(31.2)), 110860
xy = lambda lon, lat: (lon * KX, -lat * KZ)

class Rel(osmium.SimpleHandler):
    def __init__(s): super().__init__(); s.r = {}
    def relation(s, r):
        for k, v in ROUTES.items():
            if r.id == v: s.r[k] = ([m.ref for m in r.members if m.type == 'w' and m.role in ('', 'forward')], [m.ref for m in r.members if m.type == 'n' and 'stop' in m.role], r.tags.get('colour'))
rel = Rel(); rel.apply_file(sys.argv[1])
wids = {w for r in rel.r.values() for w in r[0]}; nids = {n for r in rel.r.values() for n in r[1]}
class Get(osmium.SimpleHandler):
    def __init__(s): super().__init__(); s.w = {}; s.n = {}
    def node(s, n):
        if n.id in nids: s.n[n.id] = (xy(n.location.lon, n.location.lat), n.tags.get('name', ''), n.tags.get('name:en', ''))
    def way(s, w):
        if w.id in wids: s.w[w.id] = ([xy(n.lon, n.lat) for n in w.nodes], w.tags.get('tunnel', 'no') != 'no' or str(w.tags.get('layer', '0')).startswith('-'))
g = Get(); g.apply_file(sys.argv[1], locations=True)

out = {}
for k, (ws, stops, colour) in rel.r.items():
    segs = [g.w[w] for w in ws if w in g.w]; start = g.n[stops[0]][0]; pts, tun = [], []
    # Members are in order; flip each one so it continues from the last
    end = start; left = list(segs)
    while left:
        i, flip, d = min(((i, f, math.dist(end, s[0][-1 if f else 0])) for i, s in enumerate(left) for f in (0, 1)), key=lambda q: q[2])
        if d > 900: break
        p, t = left.pop(i); p = p[::-1] if flip else p
        for q in p:
            if not pts or math.dist(pts[-1], q) > 0.5: pts.append(q); tun.append(t)
        end = p[-1]
    line = LineString(pts); names = [(line.project(Point(g.n[s][0])), g.n[s][1], g.n[s][2], line.distance(Point(g.n[s][0]))) for s in stops if s in g.n]
    acc, D = 0, [0]
    for a, b in zip(pts, pts[1:]): acc += math.dist(a, b); D.append(acc)
    # Sections that run in the open, as distances along the line
    open_, on = [], None
    for d, t in zip(D, tun):
        if not t and on is None: on = d
        if t and on is not None: open_.append([round(on), round(d)]); on = None
    if on is not None: open_.append([round(on), round(D[-1])])
    step = 120; path = []
    for i in range(int(line.length // step) + 1): p = line.interpolate(i * step); path += [round(p.x - start[0]), round(p.y - start[1])]
    out[k] = dict(colour=colour, length=round(line.length), stops=[[round(d), z, e] for d, z, e, off in names], open=[o for o in open_ if o[1] - o[0] > 60], step=step, path=path)
    print(k, round(line.length), len(names), 'max offset', round(max(n[3] for n in names)), out[k]['open'], [(n[2] or n[1], round(n[0])) for n in names][:24], [b[0] >= a[0] for a, b in zip(names, names[1:])].count(False))
json.dump(out, open(sys.argv[2], 'w'), ensure_ascii=False, separators=(',', ':'))
