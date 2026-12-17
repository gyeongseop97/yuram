"""Regenerate the metric Daegu layer from Geofabrik's Korea extract.

Python 3.12, osmium 4.4 and shapely 2.2. The input PBF is not shipped.
python scripts/daegu-geo.py south-korea-latest.osm.pbf [--cache daegu.json]
"""
import argparse
import collections
import json
from pathlib import Path
import re

import osmium as osm
from shapely.geometry import LineString, Polygon, box
from shapely import get_parts

ORIGIN=(128.5955,35.8689)
LANDMARKS=re.compile(r"^(대구역|동대구역|중앙로역?|반월당역?|명덕역?|동성로|교동|삼덕동|김광석.*길|방천시장|서문시장|계산.*성당|수성못|수성유원지|앞산전망대|두류공원|83타워|대구타워|2[.·]28.*공원|앞산케이블카.*)$")
def point(lon,lat):
    return (round((lon-ORIGIN[0])*90310,2),round((ORIGIN[1]-lat)*110960,2))

def inside(loc,margin=0):
    return (loc.valid() and 128.529-margin<=loc.lon<=128.662+margin
            and 35.788-margin<=loc.lat<=35.896+margin)

def landmarks(pbf):
    # Named nodes are useful for positioning landmarks before mesh generation.
    stream=osm.FileProcessor(pbf,osm.osm.NODE).with_filter(osm.filter.KeyFilter("name"))
    for n in stream:
        if not inside(n.location):continue
        name=n.tags.get("name")
        if LANDMARKS.search(name):
            print(name,n.tags.get("railway") or n.tags.get("place") or n.tags.get("aerialway") or "-",point(n.lon,n.lat),flush=True)

def extract(pbf):
    # Read ways with an indexed node location store. Include a buffer so routes
    # reaching the rectangle's edge are clipped, not discarded wholesale.
    stream=osm.FileProcessor(pbf).with_locations("sparse_mem_array")
    stream.with_filter(osm.filter.EntityFilter(osm.osm.WAY))
    data=[]
    members=set()
    for way in stream:
        if not way.nodes or not inside(way.nodes[0].location,.009):continue
        coords=[point(n.lon,n.lat) for n in way.nodes if n.location.valid()]
        if len(coords)<2:continue
        tags=dict(way.tags)
        if LANDMARKS.search(tags.get("name","")) and "highway" not in tags:
            print(way.id,tags.get("name"),tags.get("building"),LineString(coords).centroid,flush=True)
        data.append([way.id,tags,coords])
        members.add(way.id)
    water=[]
    stream=osm.FileProcessor(pbf,osm.osm.RELATION).with_filter(osm.filter.KeyFilter("water","waterway","natural"))
    for rel in stream:
        outer=[m.ref for m in rel.members if m.type=="w" and m.role!="inner"]
        if members.intersection(outer):
            water.append([rel.id,dict(rel.tags),outer])
    return data,water

BASE=Path(__file__).resolve().parents[1]
bounds=box(*point(128.529,35.896),*point(128.662,35.788))
road_kind={
    "street":"motorway trunk primary secondary tertiary unclassified busway",
    "alley":"residential living_street service road",
    "walk":"pedestrian footway cycleway steps",
    "trail":"path bridleway track",
}
road_lookup={highway:kind for kind,highways in road_kind.items() for highway in highways.split()}
defaults=dict(motorway=10,trunk=10,primary=10,secondary=9,tertiary=8,unclassified=7,busway=7,
              residential=5.4,living_street=4.5,service=4,road=5,pedestrian=6,footway=2.3,
              cycleway=3,steps=2,path=2,bridleway=3,track=3)
def number(text):
    m=re.match(r"^([0-9]+(?:\.[0-9]+)?)",str(text))
    return float(m[1]) if m else 0

def road_type(tags):
    kind=tags.get("highway","")
    link=kind.endswith("_link")
    kind=kind.removesuffix("_link")
    if kind not in defaults:return None
    if tags.get("area")=="yes":return None
    if tags.get("access") in ("private","no") and tags.get("foot") not in ("yes","designated","permissive"):return None
    if tags.get("tunnel","no")!="no" or tags.get("indoor")=="yes":return None
    if tags.get("service") in ("parking_aisle","drive-through","emergency_access"):return None
    lanes=number(tags.get("lanes"))
    width=number(tags.get("width"))
    if not width:
        width=lanes*3.2 if lanes else 4.5 if link else defaults[kind]
        if not lanes and not link and tags.get("oneway")=="yes":width*=.8
    if kind=="footway" and tags.get("footway")=="crossing":width=max(3.5,width)
    return road_lookup[kind],round(min(34,max(1.4,width)),1),tags.get("bridge","no")!="no"

def round_points(poly,close=False):
    out=[]
    for xy in poly.coords:
        p=[round(float(v),1) for v in xy]
        if not out or p!=out[-1]:out.append(p)
    if close and len(out)>1 and out[0]==out[-1]:out.pop()
    return out

def building_height(tags):
    measured=number(tags.get("height")) or number(tags.get("building:height"))
    levels=number(tags.get("building:levels"))
    fallback={"apartments":38,"school":13,"university":16,"house":6.5,"industrial":7,
              "commercial":13,"office":19,"church":13,"retail":7,"hotel":22}.get(tags["building"],9)
    return round(min(235,max(2.5,measured or levels*3.22 or fallback)),1)

def layers(ways):
    roads=[];buildings=[];rails=[];cables=[]
    for oid,t,p in ways:
        name=t.get("name:ko") or t.get("name") or t.get("bridge:name:ko") or t.get("bridge:name","")
        mono=t.get("railway")=="monorail" and t.get("service")!="yard"
        cable=t.get("aerialway") in ("cable_car","gondola","chair_lift")
        if mono or cable or "highway" in t:
            info=road_type(t)
            if not (mono or cable or info):continue
            segments=LineString(p).intersection(bounds)
            for line in get_parts(segments):
                if line.geom_type!="LineString" or line.length<.32:continue
                # Keep even collinear shared OSM junctions for routing.
                pts=round_points(line)
                if len(pts)<2:continue
                if mono or cable:
                    (rails if mono else cables).append([name,pts])
                else:roads.append([name,*info,pts])
        elif t.get("building") and t["building"] not in ("no","roof","shed","garage","garages","construction"):
            if len(p)<4 or p[0]!=p[-1]:continue
            shape=Polygon(p)
            if shape.area<28 or not bounds.contains(shape):continue
            if not shape.is_valid:shape=shape.buffer(0)
            if shape.geom_type!="Polygon" or shape.is_empty:continue
            pts=round_points(shape.simplify(.32).exterior,True)
            if len(pts)>=3 and Polygon(pts).is_valid:buildings.append([building_height(t),pts])
    return roads,buildings,rails,cables

def ints(points):
    return [round(v*10) for p in points for v in p]

def write_module(roads,buildings,rails,cables,sincheon,suseong):
    names=list(dict.fromkeys(name for name,*_ in roads))
    index={name:i for i,name in enumerate(names)}
    kinds=list(road_kind)
    def js(x):
        return json.dumps(x,ensure_ascii=False,separators=(",",":"))
    def rows(data):
        # Short numeric tuples keep source and parser costs down; no external tiles.
        return "[\n"+",\n".join(js(row) for row in data)+"\n]"
    obj="""// Daegu geography © OpenStreetMap contributors, ODbL 1.0.
// https://www.openstreetmap.org/copyright
// https://opendatacommons.org/licenses/odbl/1-0/
// Source: https://download.geofabrik.de/asia/south-korea.html
// Rebuild: scripts/daegu-geo.py. WGS84 origin 35.8689 N, 128.5955 E.
// Projected in metres. Widths and heights are estimated where OSM omits them.
function coords(flat){
  const points=[];
  for(let i=0;i<flat.length;i+=2)points.push({x:flat[i]/10,z:flat[i+1]/10});
  return points;
}
"""
    obj+="const names="+js(names)+",kinds="+js(kinds)+";\n"
    obj+="export const roadLines="+rows([index[n],kinds.index(k),round(w*10),int(b),ints(p)] for n,k,w,b,p in roads)+""".map(([n,k,w,b,p])=>({
  name:names[n],kind:kinds[k],width:w/10,bridge:!!b,points:coords(p)
}));
"""
    obj+="export const footprints="+rows([round(h*10),ints(p)] for h,p in buildings)+".map(([h,p])=>({h:h/10,points:coords(p)}));\n"
    for key,data in (("rails",rails),("cables",cables)):
        obj+="export const "+key+"="+rows([name,ints(pts)] for name,pts in data)+".map(([name,p])=>({name,points:coords(p)}));\n"
    for key,data in (("sincheon",sincheon),("suseong",suseong)):
        obj+="export const "+key+"=coords("+js(ints(data))+");\n"
    (BASE/"public"/"daegu-geography.js").write_text(obj,encoding="utf8",newline="\n")
    print(len(obj.encode("utf8")),"bytes",len(roads),"roads",sum(bool(b) for _,_,_,b,_ in roads),"bridges",len(buildings),"buildings",len(rails),"rail",len(cables),"cables")

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("file")
    parser.add_argument("--cache",type=Path)
    parser.add_argument("--marks",action="store_true")
    args=parser.parse_args()
    if args.marks:return landmarks(args.file)
    if args.cache and args.cache.exists():
        ways,water=json.loads(args.cache.read_text(encoding="utf8"))
    else:
        ways,water=extract(args.file)
        if args.cache:args.cache.write_text(json.dumps([ways,water],ensure_ascii=False),encoding="utf8")
    print(len(ways),len(water),collections.Counter(t["highway"] for _,t,_ in ways if "highway" in t))
    print("Buildings",sum("building" in t for _,t,_ in ways))
    index={i:p for i,t,p in ways}
    def shoreline(relid,tolerance):
        outer=next(outer for i,t,outer in water if i==relid)
        # Both water bodies currently have one closed outer ring. Stop on a
        # topology change rather than silently omitting part of a shoreline.
        if len(outer)!=1 or outer[0] not in index:raise ValueError("Check OSM relation "+str(relid))
        p=index[outer[0]]
        if p[0]!=p[-1]:raise ValueError("Open shoreline")
        poly=Polygon(p).intersection(bounds)
        return round_points(poly.simplify(tolerance).exterior,True)
    sincheon=shoreline(17536937,.48)
    suseong=shoreline(18080662,.12)
    assert Polygon(sincheon).is_valid and Polygon(suseong).is_valid
    roads,buildings,rails,cables=layers(ways)
    # A few mapped stepping-stone paths lack bridge tags. Their exact OSM
    # geometry remains intact; treat the portions over the water as crossings.
    river=Polygon(sincheon)
    for road in roads:
        if not road[3] and road[1] in ("walk","trail") and river.intersection(LineString(road[4])).length>6:
            road[3]=True
    write_module(roads,buildings,rails,cables,sincheon,suseong)

if __name__=="__main__":main()
