"""Turn an OpenStreetMap extract into the game's city data.

    pip install osmium shapely
    python tools/build_map.py shanghai.osm.pbf src/data/city.json bund
    python tools/build_map.py shanghai.osm.pbf src/data/airport.json airport
    python tools/build_metro.py shanghai.osm.pbf src/data/metro.json

Get the extract from https://download.geofabrik.de/asia/china.html (Shanghai, .osm.pbf).
Map data (c) OpenStreetMap contributors, ODbL 1.0.

Output units are decimetres. +x east, +z south, origin on the Bund at Nanjing Road.
"""
import collections, hashlib, json, math, re, sys
import osmium, shapely
from shapely import wkb
from shapely.geometry import LineString, Point, Polygon, box, MultiPolygon
from shapely.ops import unary_union, linemerge, substring
from shapely.strtree import STRtree

AREA = sys.argv[3] if len(sys.argv) > 3 else 'bund'
CITY = AREA == 'bund'
LON0, LAT0 = (121.4850, 31.2390) if CITY else (121.8020, 31.1525)
KX, KZ = 111320 * math.cos(math.radians(LAT0)), 110860
CHUNK = 128
PLAY = (-1450, -720, 1000, 1420) if CITY else (-420, -640, 520, 620)      # x0, z0, x1, z1: where you can go
SCENE = (-1750, -1000, 2100, 1700) if CITY else (-1500, -1700, 1600, 1500)   # what is drawn
xy = lambda lon, lat: ((lon - LON0) * KX, -(lat - LAT0) * KZ)
PLAYBOX, SCENEBOX = box(*PLAY), box(*SCENE)

CAR = {'trunk': 13, 'primary': 12, 'secondary': 10.5, 'tertiary': 8.5, 'residential': 7, 'unclassified': 6.5, 'living_street': 6,
       'trunk_link': 6, 'primary_link': 6, 'secondary_link': 6, 'tertiary_link': 5.5}
WALK = {'footway', 'path', 'pedestrian', 'steps', 'service', 'cycleway', 'corridor'}
rnd = lambda key: int(hashlib.md5(str(key).encode()).hexdigest()[:8], 16) / 0xffffffff

ways, areas, nodes = [], [], []
fab = osmium.geom.WKBFactory()

class Reader(osmium.SimpleHandler):
    def node(s, n):
        if n.tags and n.location.valid():
            x, z = xy(n.location.lon, n.location.lat)
            if SCENE[0] < x < SCENE[2] and SCENE[1] < z < SCENE[3]: nodes.append((x, z, dict(n.tags)))
    def way(s, w):
        t = w.tags
        if not ('highway' in t or t.get('natural') == 'tree_row' or t.get('man_made') == 'pier' or t.get('aeroway') == 'parking_position'): return
        try: pts = [xy(n.lon, n.lat) for n in w.nodes]
        except osmium.InvalidLocationError: return
        if len(pts) > 1 and LineString(pts).intersects(SCENEBOX): ways.append((w.id, pts, [n.ref for n in w.nodes], dict(t)))
    def area(s, a):
        t = a.tags
        if not any(k in t for k in ('building', 'natural', 'landuse', 'leisure', 'highway', 'man_made', 'waterway', 'tourism', 'place', 'amenity', 'aeroway', 'public_transport')): return
        try: g = wkb.loads(fab.create_multipolygon(a), hex=True)
        except Exception: return
        g = shapely.transform(g, lambda p: [xy(*q) for q in p])
        if g.intersects(SCENEBOX): areas.append((a.orig_id(), shapely.make_valid(g), dict(t)))

Reader().apply_file(sys.argv[1], locations=True, idx='flex_mem')
print('read', len(ways), 'ways', len(areas), 'areas', len(nodes), 'nodes')
polys = lambda g: [p for p in (g.geoms if hasattr(g, 'geoms') else [g]) if p.geom_type == 'Polygon' and p.area > 1.5] if not g.is_empty else []
lines = lambda g: [p for p in (g.geoms if hasattr(g, 'geoms') else [g]) if p.geom_type == 'LineString' and p.length > 0.3] if not g.is_empty else []
en = lambda t: t.get('name:en') or ''
zh = lambda t: t.get('name:zh-Hans') or t.get('name:zh') or t.get('name') or ''

# ---------------------------------------------------------------- water and buildings
water = unary_union([g for _, g, t in areas if t.get('natural') == 'water' or t.get('waterway') in ('riverbank', 'dock')]).intersection(SCENEBOX)
bridges = unary_union([LineString(p).buffer(2.2 if t['highway'] in WALK else CAR.get(t['highway'], 6) / 2 + 2.5, cap_style='flat')
                       for _, p, _, t in ways if 'highway' in t and t.get('bridge', 'no') != 'no' and LineString(p).intersects(water)] or [Polygon()])
piers = unary_union([g for _, g, t in areas if t.get('man_made') == 'pier'] or [Polygon()])
river = unary_union([p for p in polys(water) if p.area > 60000])

pudong = next(p for p in polys(SCENEBOX.difference(river)) if p.contains(Point(*xy(121.4980, 31.2380)))) if CITY else Polygon(); shapely.prepare(pudong)
raw = [(i, g, t) for i, g, t in areas if (t.get('building') or t.get('aeroway') == 'terminal') and t.get('building') not in ('no', 'roof', 'construction') and t.get('location') != 'underground' and not str(t.get('layer', '0')).startswith('-')]
num = lambda s: float(m.group()) if s and (m := re.search(r'\d+(\.\d+)?', s)) else None

buildings = []
for i, g, t in raw:
    for part in polys(g):
        p = part.simplify(0.45)
        if p.area < 14 or not p.is_valid or not p.intersects(SCENEBOX): continue
        c, r = p.representative_point(), rnd(i)
        east = pudong.contains(c)
        lv, h, kind = num(t.get('building:levels')), num(t.get('height')), t.get('building', 'yes')
        old_city = CITY and c.y > 830 and c.x > -200 and not east
        if not h: h = lv * (4 if lv <= 8 else 3.5) + 1 if lv else None
        if not h:
            if east: h = (16 + r * 50) if p.area > 500 else 9 + r * 12
            elif p.area < 180: h = 7 + r * 4
            elif p.area > 2600: h = 18 + r * 18
            else: h = 10 + r * 14
            if old_city and p.area < 1500: h = min(h, 7.5 + r * 4)
        name = zh(t) + ' ' + en(t)
        if '湖心亭' in name: h = 8.5
        if not CITY: h, style = (24, 'terminal') if t.get('aeroway') == 'terminal' else (16, 'terminal') if kind == 'train_station' else (max(h, 26), 'modern') if re.search('酒店|宾馆', name) else (90, 'stone') if '塔台' in name else (min(h, 14), 'modern')
        elif re.search('湖心亭|玉华堂|会景楼|豫园|城隍庙|和丰楼|绿波廊|华宝楼|天裕楼|悦宾楼|挹秀楼', name) or (770 < c.y < 1330 and 130 < c.x < 420 and p.area < 1600 and h < 22): style = 'temple'
        elif '上海大厦' in name: style = 'deco'
        elif h > 58: style = 'glass'
        elif not east and c.x > -230 and c.y < 420 and (lv or 0) <= 20: style = 'stone' if r < 0.45 or re.search('银行|海关|总会|和平饭店', name) else 'deco'
        elif kind in ('apartments', 'residential', 'dormitory') and h > 16: style = 'flats'
        elif h < 13.5: style = 'brick'
        elif p.area > 2200: style = 'modern' if r < 0.6 else 'deco'
        else: style = ['deco', 'stone', 'flats', 'deco', 'modern'][int(r * 4.99)]
        buildings.append(dict(id=i, g=p, h=round(h, 1), style=style, r=r, t=t, east=east, c=c))
# Drop footprints lying inside a bigger one
tree = STRtree([b['g'] for b in buildings]); drop = set()
for k, b in enumerate(buildings):
    for j in tree.query(b['g']):
        if j != k and j not in drop and buildings[j]['g'].area > b['g'].area and buildings[j]['g'].intersection(b['g']).area > 0.6 * b['g'].area:
            if b['h'] > buildings[j]['h'] and not num(buildings[j]['t'].get('height')): buildings[j]['h'] = min(b['h'], 60)
            drop.add(k); break
buildings = [b for k, b in enumerate(buildings) if k not in drop]
west = [b for b in buildings if not b['east']]
solid = unary_union([b['g'] for b in west])
btree = STRtree([b['g'] for b in west])

# ---------------------------------------------------------------- streets
def surface(t):
    if t.get('tunnel', 'no') != 'no' or t.get('covered') == 'yes' or t.get('indoor') == 'yes' or t.get('area') == 'yes': return False
    if str(t.get('layer', '0')).startswith('-') or t.get('location') == 'underground': return False
    return True
roads, decks = [], []
for wid, pts, refs, t in ways:
    k = t.get('highway')
    if k not in CAR or not surface(t): continue
    line = LineString(pts)
    one, lanes = t.get('oneway') in ('yes', '-1', '1'), num(t.get('lanes'))
    w = num(t.get('width')) or (max(5.5, lanes * 3.3 + (1.5 if one else 0)) if lanes else CAR[k] * (0.78 if one else 1.15))
    if not lanes: lanes = max(1, round(w / 3.4))
    if t.get('bridge', 'no') != 'no' and not line.intersects(water): decks.append((line, min(w, 20) + 1, max(1, int(num(t.get('layer')) or 1)), refs)); continue  # elevated roads
    roads.append(dict(id=wid, line=line, w=min(w, 20), k=k, one=one, lanes=int(lanes), zh=zh(t), en=en(t), refs=refs, bridge=t.get('bridge', 'no') != 'no'))
carriage = unary_union([r['line'].buffer(r['w'] / 2, cap_style='round', quad_segs=5) for r in roads])
carriage = carriage.buffer(1.8, quad_segs=3).buffer(-3.6, quad_segs=3).buffer(1.8, quad_segs=4)  # round the corners, drop slivers
carriage = carriage.difference(solid.buffer(1.3, join_style='mitre')).simplify(0.12)
carriage = unary_union([p for p in polys(carriage) if p.area > 60]).difference(water.difference(bridges.buffer(3)))
wet = water.difference(bridges).difference(piers).buffer(-0.05)
apron = unary_union([g for _, g, t in areas if t.get('aeroway') in ('apron', 'taxiway', 'runway') or t.get('aeroway') == 'aerodrome' and False] or [Polygon()]).difference(carriage).difference(solid) if not CITY else Polygon()
land = SCENEBOX.difference(carriage).difference(wet)
land = unary_union([Polygon(p.exterior, [h for h in p.interiors if Polygon(h).area > 4]) for p in polys(land) if p.area > 3])

ped = [LineString(p).buffer((9 if '南京' in zh(t) else 3.2), cap_style='flat') for _, p, _, t in ways if t.get('highway') in ('pedestrian',) and surface(t) and t.get('area') != 'yes']
ped += [g for _, g, t in areas if t.get('highway') in ('pedestrian', 'footway') or t.get('place') == 'square']
off = carriage.union(wet)
granite = unary_union(ped).difference(off).simplify(0.2)
service = unary_union([LineString(p).buffer(2.1, cap_style='flat') for _, p, _, t in ways if t.get('highway') == 'service' and surface(t)]).difference(off.union(granite)).simplify(0.15)
green = unary_union([g for _, g, t in areas if t.get('landuse') in ('grass', 'forest', 'recreation_ground', 'flowerbed', 'meadow') or t.get('natural') in ('wood', 'scrub', 'grassland') or t.get('leisure') in ('park', 'garden')])
paths = unary_union([LineString(p).buffer(1.5) for _, p, _, t in ways if t.get('highway') in ('footway', 'path', 'cycleway', 'steps', 'service') and surface(t)])
green = green.difference(off.union(granite).union(paths)).difference(solid).buffer(-0.3).simplify(0.25)

# Large yards with nothing mapped inside (much of the old town is being redeveloped): fenced building sites
open_land = land.intersection(box(PLAY[0] - 60, PLAY[1] - 60, PLAY[2] + 60, PLAY[3] + 60)).difference(unary_union([solid.buffer(5), carriage.buffer(5.5), granite.buffer(5), service.buffer(1.5), green.buffer(3), paths.buffer(1.5), wet.buffer(14), pudong]))
vacant = Polygon() if not CITY else unary_union([p.simplify(0.8) for p in polys(open_land.buffer(-7).buffer(6.5, join_style='mitre')) if p.area > 1500])
green = green.difference(apron.buffer(0.2)); service = service.difference(apron.buffer(0.2)); land_top = land.difference(unary_union([granite, service, green, vacant, apron]))

# ---------------------------------------------------------------- marking lines, crossings, signals
rtree = STRtree([r['line'] for r in roads])
marks = []
for r in roads:
    if r['k'].endswith('_link') or r['w'] < 6: continue
    cut = []
    for j in rtree.query(r['line'].buffer(12)):
        o = roads[j]
        if o is r or (o['zh'] == r['zh'] and r['zh']): continue
        if o['line'].distance(r['line']) < 0.5: cut.append(o['line'].buffer(o['w'] / 2 + 5.5, cap_style='flat'))
    for l in lines(r['line'].difference(unary_union(cut)) if cut else r['line']):
        if l.length > 6: marks.append((l, r['w'], r['lanes'], r['one'], r['k'] in ('primary', 'secondary', 'trunk')))
near_road = lambda p, d=9: [roads[j] for j in rtree.query(p.buffer(d)) if roads[j]['line'].distance(p) < d]
def heading(line, p):
    s = line.project(p); a, b = line.interpolate(max(0, s - 1.5)), line.interpolate(min(line.length, s + 1.5)); return math.atan2(b.x - a.x, b.y - a.y)
zebra, lights = [], []
for x, z, t in nodes:
    p = Point(x, z)
    if t.get('highway') == 'crossing' or t.get('footway') == 'crossing':
        rs = near_road(p, 2.5)
        if rs and all(math.hypot(x - q[0], z - q[1]) > 3.5 for q in zebra): r = min(rs, key=lambda r: r['line'].distance(p)); zebra.append((x, z, heading(r['line'], p), r['w']))
for wid, pts, refs, t in ways:  # crossings drawn as ways
    if t.get('footway') == 'crossing' or t.get('crossing') in ('zebra', 'marked', 'traffic_signals'):
        l = LineString(pts)
        for r in near_road(l.centroid, 25):
            q = l.intersection(r['line'])
            if q.geom_type == 'Point' and all(math.hypot(q.x - a[0], q.y - a[1]) > 4 for a in zebra): zebra.append((q.x, q.y, heading(r['line'], q), r['w']))
sig = [Point(x, z) for x, z, t in nodes if t.get('highway') == 'traffic_signals' or t.get('crossing') == 'traffic_signals']
for q in sig:
    rs = near_road(q, 3)
    if not rs: continue
    r = max(rs, key=lambda r: r['w']); a = heading(r['line'], q)
    for s in (1, -1):
        sx, sz = q.x + math.cos(a) * s * (r['w'] / 2 + 1), q.y - math.sin(a) * s * (r['w'] / 2 + 1); sp = Point(sx, sz)
        if land.contains(sp) and solid.distance(sp) > 0.8 and all(math.hypot(sx - l[0], sz - l[1]) > 14 for l in lights): lights.append((sx, sz, a if s > 0 else a + math.pi)); break

# ---------------------------------------------------------------- street furniture along real kerbs
shapely.prepare(land); shapely.prepare(carriage); shapely.prepare(solid)
keep = STRtree([Point(z[0], z[1]) for z in zebra] or [Point(1e9, 0)])
trees, lamps, taken = [], [], collections.defaultdict(list)
def free(x, z, d):
    for i in range(-1, 2):
        for j in range(-1, 2):
            if any(math.hypot(x - a, z - b) < d for a, b in taken[(int(x // 8) + i, int(z // 8) + j)]): return False
    return True
def put(out, x, z, d, clear, extra=()):
    p = Point(x, z)
    if vacant.distance(p) < 1 or apron.distance(p) < 6: return
    if not (PLAY[0] - 120 < x < PLAY[2] + 60 and PLAY[1] - 120 < z < PLAY[3] + 120) or not land.contains(p) or solid.distance(p) < clear or not free(x, z, d): return
    out.append((x, z, *extra)); taken[(int(x // 8), int(z // 8))].append((x, z))
for x, z, t in nodes:
    if t.get('natural') == 'tree': put(trees, x, z, 3, 1.2)
for wid, pts, refs, t in ways:
    if t.get('natural') == 'tree_row':
        l = LineString(pts); s = 1.0
        while s < l.length: q = l.interpolate(s); put(trees, q.x, q.y, 5, 1.2); s += 7.5
for r in roads:
    if r['k'].endswith('_link') or r['bridge']: continue
    l = r['line']; s = 5 + rnd(r['id']) * 4; n = 0
    while s < l.length - 2:
        q = l.interpolate(s); a = heading(l, q); n += 1
        for side in (1, -1):
            o = r['w'] / 2 + 1.15; x, z = q.x + math.cos(a) * side * o, q.y - math.sin(a) * side * o; p = Point(x, z)
            if any(keep.geometries[j].distance(p) < 5.5 for j in keep.query(p.buffer(6))): continue
            if not 0.6 < carriage.distance(p) < 2.2: continue
            if n % 3 == 1:
                if all(math.hypot(x - o[0], z - o[1]) > 19 for o in lamps[-60:]): put(lamps, x, z, 5, 0.6, (math.atan2(math.cos(a) * -side, math.sin(a) * side),))
            else: put(trees, x, z, 7.5, 2.4)
        s += 9
for p in polys(green):
    if p.area > 120:
        n = int(p.area / 95); a = p.bounds
        for k in range(n):
            x, z = a[0] + rnd((k, a[0], 1)) * (a[2] - a[0]), a[1] + rnd((k, a[1], 2)) * (a[3] - a[1])
            if p.contains(Point(x, z)): put(trees, x, z, 5, 2)

# Street name plates where two named streets meet
plates, at = [], collections.defaultdict(list)
for r in roads:
    if r['zh']:
        for ref, c in zip(r['refs'], r['line'].coords): at[ref].append((r, c))
for ref, rs in at.items():
    names = {}
    for r, c in rs: names.setdefault(r['zh'], (r, c))
    if len(names) < 2: continue
    (r1, c), (r2, _) = list(names.values())[:2]; q = Point(c); a1, a2 = heading(r1['line'], q), heading(r2['line'], q)
    done = False
    for s1 in (1, -1):
        for s2 in (1, -1):
            x = c[0] + math.sin(a2) * s2 * (r1['w'] / 2 + 2.4) + math.sin(a1) * s1 * (r2['w'] / 2 + 2.4); z = c[1] + math.cos(a2) * s2 * (r1['w'] / 2 + 2.4) + math.cos(a1) * s1 * (r2['w'] / 2 + 2.4); p = Point(x, z)
            if not done and PLAYBOX.contains(p) and land.contains(p) and solid.distance(p) > 1.2 and all(math.hypot(x - o[0], z - o[1]) > 22 for o in plates): plates.append((x, z, r1['zh'], a1, r2['zh'], a2)); done = True

# ---------------------------------------------------------------- walking graph for route guidance
blocked = solid.buffer(-0.6).union(vacant).union(apron).union(wet.buffer(-0.6)); shapely.prepare(blocked)
use = collections.Counter(); W = []
for wid, pts, refs, t in ways:
    k = t.get('highway')
    if k is None or (k not in CAR and k not in WALK) or k in ('corridor',) or not surface(t): continue
    if t.get('bridge', 'no') != 'no' and not LineString(pts).intersects(water): continue
    if t.get('access') in ('private', 'no') or t.get('foot') == 'no' and k not in CAR: continue
    W.append((pts, refs)); use.update(refs); use[refs[0]] += 1; use[refs[-1]] += 1
gid, gpts, edges = {}, [], []
def nid(ref, p):
    if ref not in gid: gid[ref] = len(gpts); gpts.append(p)
    return gid[ref]
for pts, refs in W:
    for a, b, ra, rb in zip(pts, pts[1:], refs, refs[1:]):
        if PLAYBOX.contains(Point(a)) and PLAYBOX.contains(Point(b)) and not blocked.intersects(LineString([a, b])): edges.append((nid(ra, a), nid(rb, b)))
# Zebra crossings join the two sides of a street
ends = []
for x, z, a, w in zebra:
    pair = [(x + math.cos(a) * s * (w / 2 + 1.6), z - math.sin(a) * s * (w / 2 + 1.6)) for s in (1, -1)]
    if all(PLAYBOX.contains(Point(p)) and not blocked.intersects(Point(p).buffer(0.5)) for p in pair):
        k = [nid(('zebra', x, z, n), p) for n, p in enumerate(pair)]; edges.append(tuple(k)); ends += k
ntree = STRtree([Point(p) for p in gpts])
for k in ends:
    p = gpts[k]; near = sorted((math.dist(p, gpts[j]), int(j)) for j in ntree.query(Point(p).buffer(75)) if j != k); n = 0
    for d, j in near:
        if d > 0.5 and not blocked.intersects(LineString([p, gpts[j]]).buffer(0.6)): edges.append((k, j)); n += 1
        if n == 6: break
# Open squares and promenades can be crossed in any direction
plaza = unary_union([p for p in polys(granite.buffer(3)) if p.area > 2500]); shapely.prepare(plaza); nogo = blocked.union(carriage); shapely.prepare(nogo)
inside = [k for k, p in enumerate(gpts) if plaza.contains(Point(p))]; itree = STRtree([Point(gpts[k]) for k in inside]); have = {frozenset(e) for e in edges}
for k in inside:
    p = gpts[k]; n = [0] * 8  # at most one link per compass direction keeps it sparse
    for d, j in sorted((math.dist(p, gpts[inside[i]]), inside[i]) for i in itree.query(Point(p).buffer(70))):
        if j == k or d < 1: continue
        o = int((math.atan2(gpts[j][0] - p[0], gpts[j][1] - p[1]) + math.pi) / (2 * math.pi) * 7.999)
        if n[o] or frozenset((k, j)) in have: continue
        if not nogo.intersects(LineString([p, gpts[j]]).buffer(0.7)): edges.append((k, j)); have.add(frozenset((k, j))); n[o] = 1
par = list(range(len(gpts)))
def find(i):
    while par[i] != i: par[i] = par[par[i]]; i = par[i]
    return i
for a, b in edges: par[find(a)] = find(b)
main = collections.Counter(find(i) for i in range(len(gpts))).most_common(1)[0][0]
idx = {i: n for n, i in enumerate(i for i in range(len(gpts)) if find(i) == main)}
if not CITY:  # few paths are mapped between the terminals, so guide people over a grid of open ground
    from shapely.prepared import prep
    open_ground = prep(PLAYBOX.buffer(-3).difference(unary_union([solid.buffer(1.1), wet.buffer(1.5), apron.buffer(1.5)]))); STEP = 9; cellid, gpts, edges = {}, [], []
    for i in range(int(PLAY[0] // STEP), int(PLAY[2] // STEP) + 1):
        for j in range(int(PLAY[1] // STEP), int(PLAY[3] // STEP) + 1):
            if open_ground.contains(Point(i * STEP, j * STEP)): cellid[(i, j)] = len(gpts); gpts.append((i * STEP, j * STEP))
    for (i, j), a in cellid.items():
        for di, dj in ((1, 0), (0, 1), (1, 1), (1, -1)):
            b = cellid.get((i + di, j + dj))
            if b is not None and open_ground.contains(LineString([gpts[a], gpts[b]])): edges.append((a, b))
    par = list(range(len(gpts)))
    for a, b in edges: par[find(a)] = find(b)
    home = min(range(len(gpts)), key=lambda i: math.hypot(gpts[i][0] + 20, gpts[i][1] - 225)); main = find(home); idx = {i: n for n, i in enumerate(i for i in range(len(gpts)) if find(i) == main)}
graph = dict(p=[v for i in idx for v in (round(gpts[i][0] * 10), round(gpts[i][1] * 10))], e=[v for a, b in edges if a in idx and b in idx for v in (idx[a], idx[b])])

# ---------------------------------------------------------------- hotels
hotels, seen = [], set()
for x, z, t in nodes + [(g.representative_point().x, g.representative_point().y, t) for _, g, t in areas]:
    if t.get('tourism') in ('hotel', 'hostel') and (zh(t) or en(t)) and PLAYBOX.contains(Point(x, z)):
        key = re.sub(r'\W|酒店|Hotel', '', zh(t) or en(t))
        if any(k == key and math.hypot(x - a, z - b) < 150 for k, a, b in seen): continue
        # Stand outside the nearest street door
        p = Point(x, z); near = [west[j] for j in btree.query(p.buffer(12)) if west[j]['g'].distance(p) < 8]
        if near:
            ring = min(near, key=lambda b: b['g'].distance(p))['g'].exterior; best = None
            for k in range(int(ring.length // 2)):
                q = ring.interpolate(k * 2)
                if carriage.union(granite).distance(q) < 9 if False else min(carriage.distance(q), granite.distance(q) + 1) < 9:
                    d = q.distance(p)
                    if best is None or d < best[0]: best = (d, k * 2)
            if best:
                a, b = ring.interpolate(best[1]), ring.interpolate(best[1] + 0.5); nx, nz = -(b.y - a.y), b.x - a.x; L = math.hypot(nx, nz) or 1
                for s in (1, -1):
                    q = Point(a.x + nx / L * s * 1.6, a.y + nz / L * s * 1.6)
                    if solid.distance(q) > 0.7 and land.contains(q): hotels.append((q.x, q.y, zh(t), en(t), math.atan2(nx / L * s, nz / L * s))); seen.add((key, x, z)); break

# ---------------------------------------------------------------- closed edges of the playable area
edge = PLAYBOX.exterior.difference(solid.buffer(0.2)).difference(water).difference(pudong).difference(vacant)
closed = [l for l in lines(linemerge(edge) if edge.geom_type.startswith('Multi') else edge)]
big = unary_union([p for p in polys(wet) if p.area > (15000 if CITY else 6000)]); pond = wet.difference(big.buffer(0.1))
rail, edge2 = lines(linemerge(big.boundary)), lines(linemerge(pond.boundary))

# ---------------------------------------------------------------- write, cut into chunks
q = lambda v: round(v * 10)
ring = lambda c: [v for p in list(c)[:-1] for v in (q(p[0]), q(p[1]))]
flat = lambda c: [v for p in c for v in (q(p[0]), q(p[1]))]
poly = lambda p: [ring(p.exterior.coords)] + [ring(h.coords) for h in p.interiors if Polygon(h).area > 1]
orient = lambda p: shapely.geometry.polygon.orient(p, 1)
chunks = collections.defaultdict(lambda: collections.defaultdict(list))
cell = lambda x, z: f'{math.floor(x / CHUNK)},{math.floor(z / CHUNK)}'
frontage = carriage.union(granite); shapely.prepare(frontage)
LM = {}
for b in west:
    p = orient(b['g']); c = list(p.exterior.coords); fr = []
    for k, (s, e) in enumerate(zip(c, c[1:])):
        L = math.dist(s, e)
        if L < 3.4 or b['style'] == 'temple' and L < 5: continue
        nx, nz = (e[1] - s[1]) / L, -(e[0] - s[0]) / L; m = ((s[0] + e[0]) / 2, (s[1] + e[1]) / 2)
        probe = LineString([(m[0] + nx * 0.7, m[1] + nz * 0.7), (m[0] + nx * 11, m[1] + nz * 11)])
        if frontage.intersects(probe) and not solid.intersects(LineString([probe.coords[0], (m[0] + nx * min(11, max(1, frontage.distance(Point(m)))), m[1] + nz * min(11, max(1, frontage.distance(Point(m)))))])): fr.append(k)
    o = [ring(p.exterior.coords), q(b['h']), b['style'], round(b['r'], 3), fr]
    n = zh(b['t']); 
    if n or len(p.interiors): o.append([n, en(b['t'])]); 
    if len(p.interiors): o.append([ring(h.coords) for h in p.interiors])
    chunks[cell(b['c'].x, b['c'].y)]['b'].append(o)
def cut(g, key, limit=SCENEBOX):
    g = g.intersection(limit); parts = polys(g); tr = STRtree(parts)
    for i in range(math.floor(SCENE[0] / CHUNK), math.ceil(SCENE[2] / CHUNK)):
        for j in range(math.floor(SCENE[1] / CHUNK), math.ceil(SCENE[3] / CHUNK)):
            bx = box(i * CHUNK, j * CHUNK, (i + 1) * CHUNK, (j + 1) * CHUNK)
            for k in tr.query(bx):
                for p in polys(parts[k].intersection(bx)): chunks[f'{i},{j}'][key].append(poly(p))
cut(land_top, 'l'); cut(granite, 'g'); cut(service, 's'); cut(green, 'v'); cut(vacant, 'h'); cut(apron, 'a'); cut(carriage.buffer(0.3), 'r'); cut(big, 'w'); cut(pond, 'o')
def cutline(ls, key, extra=lambda i: []):
    tr = STRtree(ls)
    for i in range(math.floor(SCENE[0] / CHUNK), math.ceil(SCENE[2] / CHUNK)):
        for j in range(math.floor(SCENE[1] / CHUNK), math.ceil(SCENE[3] / CHUNK)):
            bx = box(i * CHUNK, j * CHUNK, (i + 1) * CHUNK, (j + 1) * CHUNK)
            for k in tr.query(bx):
                for l in lines(ls[k].intersection(bx)): chunks[f'{i},{j}'][key].append([flat(l.coords), *extra(k)])
cutline(lines(linemerge(carriage.boundary)) if carriage.boundary.geom_type.startswith('Multi') else [carriage.boundary], 'k')
cutline([m[0] for m in marks], 'm', lambda k: [q(marks[k][1]), marks[k][2], int(marks[k][3]), int(marks[k][4])])
cutline(rail, 'f'); cutline(edge2, 'e'); cutline(closed, 'x'); cutline(lines(linemerge(vacant.boundary)) if CITY else [], 'y'); cutline([l for l in lines(linemerge(apron.intersection(PLAYBOX).boundary) if apron.intersection(PLAYBOX).boundary.geom_type.startswith('Multi') else apron.intersection(PLAYBOX).boundary)] if not CITY else [], 'n')
for x, z, a, w in zebra: chunks[cell(x, z)]['z'].append([q(x), q(z), round(a, 3), q(w)])
for x, z, a in lights: chunks[cell(x, z)]['t'].append([q(x), q(z), round(a, 3)])
for x, z, n1, a1, n2, a2 in plates: chunks[cell(x, z)]['p'].append([q(x), q(z), n1, round(a1, 3), n2, round(a2, 3)])
names = {}
for r in roads:
    if r['zh'] and r['line'].intersects(PLAYBOX): names.setdefault(r['zh'], r['en'])
labels = []  # street list: name, class, centrelines, for the map and the location readout
for r in roads: labels.append([r['zh'], 1 if r['k'] in ('primary', 'secondary', 'trunk') else 2, q(r['w']), flat(r['line'].simplify(0.5).coords)])
for _, p, _, t in ways:
    if t.get('highway') == 'pedestrian' and surface(t) and zh(t) and t.get('area') != 'yes': labels.append([zh(t), 3, 90 if '南京' in zh(t) else 60, flat(p)]); names.setdefault(zh(t), en(t))
sky = [[ring(orient(b['g']).exterior.coords), q(b['h']), b['style'], round(b['r'], 3), zh(b['t'])] for b in buildings if b['east'] and (b['h'] > 14 or b['g'].distance(river) < 160)]
bigmap = dict(l=[poly(p) for p in polys(wet.simplify(1).intersection(SCENEBOX))], v=[poly(p) for p in polys(green.simplify(1)) if p.area > 200])
# Elevated roads: ramps ease up from the ground where a deck meets a street
ground = {ref for r in roads for ref in r['refs']}
deck = [[flat(l.simplify(0.4).coords), q(w), lv, int(rf[0] in ground), int(rf[-1] in ground)] for l, w, lv, rf in decks if l.intersects(SCENEBOX)]
planes, spots = [], []
for wid, pts, refs, t in ways:
    if t.get('aeroway') != 'parking_position' or len(pts) < 2: continue
    (ax, az), (bx, bz) = pts[-2], pts[-1]
    if solid.distance(Point(ax, az)) < solid.distance(Point(bx, bz)): (ax, az), (bx, bz) = pts[1], pts[0]
    if solid.distance(Point(bx, bz)) > 120 or any(math.hypot(bx - x, bz - z) < 58 for x, z in spots) or math.dist((ax, az), (bx, bz)) < 1: continue
    spots.append((bx, bz)); planes.append([q(bx), q(bz), round(math.atan2(bx - ax, bz - az), 3)])
entrances = [[q(x), q(z), t.get('ref', '')] for x, z, t in nodes if t.get('railway') == 'subway_entrance' and PLAYBOX.contains(Point(x, z))]
out = dict(decks=deck, planes=planes, entrances=entrances, meta=dict(source='OpenStreetMap contributors, ODbL 1.0', extract='Geofabrik Shanghai', chunk=CHUNK, play=PLAY, scene=SCENE, origin=[LON0, LAT0]),
           chunks=chunks, trees=[v for t in trees for v in (q(t[0]), q(t[1]))], lamps=[v for t in lamps for v in (q(t[0]), q(t[1]), round(t[2] * 100))],
           names=names, streets=labels, hotels=[[q(h[0]), q(h[1]), h[2], h[3], round(h[4], 3)] for h in hotels], graph=graph, sky=sky, map=bigmap)
s = json.dumps(out, ensure_ascii=False, separators=(',', ':')); open(sys.argv[2], 'w').write(s)
print(AREA, 'decks', len(deck), 'planes', len(planes), 'entrances', len(entrances), 'buildings', len(west), 'pudong', len(sky), 'roads', len(roads), 'zebra', len(zebra), 'lights', len(lights), 'plates', len(plates), 'trees', len(trees), 'lamps', len(lamps), 'hotels', len(hotels), 'graph', len(idx), len(graph['e']) // 2, 'names', len(names), 'chunks', len(chunks), 'KB', len(s) // 1024)
