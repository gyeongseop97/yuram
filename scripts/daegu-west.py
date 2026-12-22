"""Rebuild the west Daegu driving corridor with the same projection as daegu-geo.py.
python scripts/daegu-west.py south-korea-261221.osm.pbf --cache west.json --tiles tiles

Use the Geofabrik South Korea extract and Python osmium, shapely 2, and
mapbox-vector-tile. For an OSM-only build omit --tiles. The shipped build
also uses Overture's 2026-12-16.0 building outlines. Populate the tiles
directory with the uncompressed 14/x/y MVTs named x-y.mvt (x=14037..14041,
y=6441..6443) from the following archive using a PMTiles range reader.
https://overturemaps-extras-us-west-2.s3.amazonaws.com/tiles/2026-12-16.0/buildings.pmtiles
The cache contains a local subset of the specified extract. Use a new
cache filename when switching to a different release of the source data.
"""
import argparse
import json
import runpy
from pathlib import Path
import osmium as osm
from shapely.geometry import box, LineString, Polygon, Point
from shapely.ops import polygonize, unary_union

BASE=Path(__file__).resolve().parents[1]
lanes=runpy.run_path(str(BASE / 'scripts/daegu-lanes.py'))
geo=lanes["GEO"]
compact=lanes["compact"]
point,ints,round_points=map(geo.get,["point","ints","round_points"])
east=point(128.529,35.8689)[0]

def extract(file):
    ways,water,marks=[],[],[]
    stream=osm.FileProcessor(file).with_locations("sparse_mem_array")
    for way in stream:
        if way.is_node():
            if way.tags and way.location.valid() and 128.448<way.lon<128.529 and 35.819<way.lat<35.87:
                if way.tags.get("amenity") in ("fuel","parking") or "name" in way.tags:
                    marks.append([way.id,dict(way.tags),point(way.lon,way.lat)])
        elif way.is_way() and way.nodes:
            loc=way.nodes[0].location
            if not loc.valid() or not (128.406<loc.lon<128.55 and 35.768<loc.lat<35.923):continue
            coords=[point(n.lon,n.lat) for n in way.nodes if n.location.valid()]
            if len(coords)>1:ways.append([way.id,dict(way.tags),coords])
        elif way.is_relation() and (way.tags.get("natural")=="water" or "waterway" in way.tags or "water" in way.tags):
            water.append([way.id,dict(way.tags),[m.ref for m in way.members if m.type=="w" and m.role!="inner"]])
    return ways,water,marks

# Keep the existing city and its exact road IDs intact. Clip the western
# corridor at the SAME projected longitude, including fractional metres.
from shapely import get_parts, STRtree
extent=box(-13000,510,east,4320)
geo["layers"].__globals__["bounds"]=extent

def outlines(ways,water):
    byid={i:p for i,t,p in ways}
    # Geumho is a closed way north of its fork. Two relations describe
    # both sides of Dalseong wetland. Keep the island as solid ground.
    rivers=[Polygon(byid[32527704])]
    for i,t,ids in water:
        if i in (7909725,7909552):
            rivers.extend(polygonize([LineString(byid[k]) for k in ids]))
    waterbody=unary_union(rivers).intersection(box(-13500,0,-9500,5100)).simplify(.5)
    for shape in get_parts(waterbody):
        if shape.interiors:
            # Split through holes so each exported polygon is simple.
            cut=shape.interiors[0].bounds
            x=(cut[0]+cut[2])*.5
            yield from get_parts(shape.intersection(box(-13500,0,x,5100)))
            yield from get_parts(shape.intersection(box(x,0,-9500,5100)))
        else:yield shape

def generate(ways,water,marks,source):
    rivers=list(outlines(ways,water))
    names={};profiles={};streets=[];lots=[];pads=[];barriers=[]
    for p in rivers:
        assert not p.interiors
        pads.append(["river","금호강" if p.centroid.x>-11500 else "낙동강",ints(round_points(p.exterior,True))])
    for i,t,p in ways:
        if "highway" in t:
            if t.get("service")=="parking_aisle" and p[0][0]<-11300 and 2700<p[0][1]<3300:
                t={**t,"service":"access"}
            if i==553763625:t={**t,"width":"6.5"}
            for name,kind,w,bridge,pts in geo["layers"]([(i,t,p)])[0]:
                n=names.setdefault(name,len(names))
                pid=profiles.setdefault(compact(lanes["metadata"](t)),len(profiles))
                streets.append([n,list(geo["road_kind"]).index(kind),round(w*10),int(bridge),pid,ints(pts)])
                if kind in ("street","alley"):barriers.append(LineString(pts).buffer(max(w*.5,1.65)+.28))
        elif i==609715811:continue # The Arc has a dedicated mesh and steps.
        elif t.get("building"):
            for h,pts in geo["layers"]([(i,t,p)])[1]:
                lots.append([round(h*10),ints(pts)])
                barriers.append(Polygon(pts).buffer(.35))
        elif i in range(609528215,609528225) or i in (610081110,610250084,610249195,610249196,610249197,610249201,610249202):
            pts=round_points(Polygon(p).exterior,True)
            pads.append(["plaza" if t.get("amenity")=="parking" else "park",t.get("name",""),ints(pts)])
            barriers.append(Polygon(pts))
    surveyed=len(lots)
    if source:infill(lots,source,barriers+rivers,marks)
    header="""// West Daegu © OpenStreetMap contributors, ODbL 1.0.
// https://www.openstreetmap.org/copyright
// https://opendatacommons.org/licenses/odbl/1-0/
// Source https://download.geofabrik.de/asia/south-korea.html 2026-12-21.
// Rebuild with scripts/daegu-west.py. Same metric origin as daegu-geo.py.
// Height and lane width estimates where no measurement is available.
"""
    js=header
    if source:js+='\n'.join((BASE/'public/daegu-infill.js').read_text(encoding='utf8').splitlines()[:9]).replace("Central Daegu infill","Western Daegu infill").replace("14/14044/{6440,6441}","14/14037–14041/6441–6443")+"\n"
    js+="function coords(flat){const p=[];for(let i=0;i<flat.length;i+=2)p.push({x:flat[i]/10,z:flat[i+1]/10});return p;}\n"
    js+="const names="+compact(list(names))+",kinds="+compact(list(geo['road_kind']))+";\n"
    js+="const profiles=["+",".join(profiles)+"];\n"
    def array(data):return "[\n"+",\n".join(map(compact,data))+"\n]"
    js+="export const westRoads="+array(streets)+".map(([n,k,w,b,i,p])=>({name:names[n],kind:kinds[k],width:w/10,bridge:!!b,lanes:profiles[i],points:coords(p)}));\n"
    js+="export const westLots="+array(lots)+".map(([h,p])=>({h:h/10,points:coords(p)}));\n"
    js+="export const westParks="+array(pads)+".map(([kind,name,p])=>({kind,name,points:coords(p)}));\n"
    (BASE/'public/daegu-west-geometry.js').write_text(js,encoding="utf8",newline="\n")
    print(len(streets),"streets",surveyed,"OSM outlines",len(lots)-surveyed,"additional lots",len(pads),"parks",len(js.encode()),"bytes")

def infill(lots,tiles,barriers,marks):
    """Optional Overture 2026-12-16.0 buildings, decompressed 14/x/y MVT.
    Use only East Asian Buildings from CC BY 4.0, only on unmapped blocks.
    Requires mapbox-vector-tile. Tile file names are {x}-{y}.mvt.
    """
    import mapbox_vector_tile as mvt
    import math
    seen=set()
    barriers.extend([box(-11585,3230,-11425,3410),box(-12095,2800,-11465,3180)])
    for i,t,p in marks:
        if t.get("amenity")=="fuel":barriers.append(Point(p).buffer(20))
    index=STRtree(barriers)
    for u in range(14037,14042):
        for v in range(6441,6444):
            data=(tiles/f"{u}-{v}.mvt").read_bytes()
            layer=mvt.decode(data,default_options={"y_coord_down":True})["building"]
            size=layer["extent"]
            for obj in layer["features"]:
                props=obj["properties"]
                if props.get("@geometry_source")!="doi:10.5281/zenodo.8174931" or props["id"] in seen:continue
                coords=obj["geometry"]["coordinates"]
                if obj["geometry"]["type"]!="Polygon" or len(coords)!=1 or len(coords[0])>28:continue
                points=[]
                for x,z in coords[0]:
                    if not (0<x<size and 0<z<size):break
                    lon=(u+x/size)/16384*360-180
                    lat=math.degrees(math.atan(math.sinh(math.pi*(1-(v+z/size)/8192))))
                    points.append(point(lon,lat))
                if len(points)!=len(coords[0]):continue
                shape=Polygon(points)
                if not extent.contains(shape) or not shape.is_valid or not 35<shape.area<6000:continue
                x,z=shape.centroid.coords[0]
                # Near-road detail and the Gangjeong access streets. Avoid
                # spending memory on industrial lots kilometres away.
                if x>-11200 and not 840<z<2730 and shape.area<1100:continue
                if x<-11200 and z>3350:continue
                if index.query(shape,predicate="intersects").size:continue
                pts=round_points(shape.simplify(.45).exterior,True)
                if len(pts)<3 or not Polygon(pts).is_valid:continue
                seen.add(props["id"])
                lots.append([90,ints(pts)])

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("file")
    parser.add_argument("--cache",type=Path)
    parser.add_argument("--tiles",type=Path)
    args=parser.parse_args()
    if args.cache and args.cache.exists():ways,water,marks=json.loads(args.cache.read_text(encoding="utf8"))
    else:
        ways,water,marks=extract(args.file)
        if args.cache:args.cache.write_text(compact([ways,water,marks]),encoding="utf8")
    generate(ways,water,marks,args.tiles)

if __name__=="__main__":main()
