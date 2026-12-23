"""Match roof heights to the existing Daegu parcels. No network access at runtime.

python scripts/daegu-rooflines.py south-korea-261221.osm.pbf South_Korea.shp
Requires Python 3.11+, osmium, shapely 2, numpy, pyshp and Node.js.
The second file is from South_Korea.rar, https://doi.org/10.5281/zenodo.12674244.
Run after rebuilding the base geography or the supplemental footprint modules.
"""
import argparse
import base64
import json
from pathlib import Path
import runpy
import subprocess
import textwrap

import numpy as np
import osmium
import shapefile
import shapely as shp
from shapely.geometry import Polygon, LineString, Point

BASE=Path(__file__).resolve().parents[1]
geo=runpy.run_path(str(BASE/"scripts/daegu-geo.py"))

# Read the original outlines, not the assembled scene. The order here is also
# the index used by store entrances, wall textures and the route worker.
INPUTS="""
import {footprints,roadLines} from './daegu-geography.js';
import {westLots} from './daegu-west-geometry.js';
import {northFootprints} from './daegu-north.js';
import {infillFootprints} from './daegu-infill.js';
import {centreFootprints} from './daegu-centre.js';
import {lakeFootprints} from './daegu-lake-footprints.js';
import {quarterFootprints} from './daegu-quarters.js';
import {musicFootprints} from './daegu-bangcheon.js';
import {streetFronts} from './daegu-fronts.js';
import {applyCarriageways} from './daegu-carriageways.js';
import {laneData} from './daegu-lane-data.js';
import {riverRoads} from './daegu-levee.js';
import {places} from './daegu-sites.js';
import {inDongseong} from './daegu-parcels.js';
const groups=[footprints,westLots,northFootprints,infillFootprints,centreFootprints,
  lakeFootprints,quarterFootprints,musicFootprints];
const pairs=p=>p.map(({x,z})=>[x,z]);
console.log(JSON.stringify({
  counts:groups.map(a=>a.length),
  lots:groups.flat().map(({h,points})=>[h,pairs(points),points.some(inDongseong)]),
  reserved:[...streetFronts.keys(),0],
  places:Object.values(places).map(p=>[p.x,p.z]),
  roads:applyCarriageways(roadLines.concat(riverRoads()),laneData).map(r=>[r.width,pairs(r.points)])
}));
"""

def buildings(pbf):
    stream=osmium.FileProcessor(str(pbf)).with_locations("sparse_mem_array")
    stream.with_filter(osmium.filter.EntityFilter(osmium.osm.WAY))
    stream.with_filter(osmium.filter.KeyFilter("building"))
    for way in stream:
        if not way.nodes or not geo["inside"](way.nodes[0].location,.09):continue
        points=[geo["point"](n.lon,n.lat) for n in way.nodes if n.location.valid()]
        if points and -14200<points[0][0]<6040 and -3050<points[0][1]<8980:
            yield way.id,dict(way.tags),points

def matching_tags(ways):
    # The same simplify/round operations as the source export. Never use a
    # model estimate in preference to a tagged height or storey count.
    out={}
    for _,tags,points in ways:
        if len(points)<4 or points[0]!=points[-1]:continue
        shape=Polygon(points)
        if not shape.is_valid:shape=shape.buffer(0)
        if shape.geom_type!="Polygon" or shape.is_empty:continue
        ring=geo["round_points"](shape.simplify(.32).exterior,True)
        out[tuple(map(tuple,ring))]=tags
    return out

def parcel_shapes(data):
    # Promote existing low-detail boxes to original rings only where the
    # entire road and sidewalk remain clear. Avoid custom models and slopes.
    count,west,*rest=data["counts"]
    first_outlying=count+west+sum(rest[:3])
    barriers=[LineString(points).buffer(width/2+.65,quad_segs=4)
              for width,points in data["roads"] if len(points)>1]
    barriers.extend(Point(x,z).buffer(14) for x,z in data["places"])
    clear=shp.STRtree(barriers)
    candidates=[]
    for i,(h,points,central) in enumerate(data["lots"]):
        if count<=i<first_outlying or central:continue
        p=Polygon(points)
        x,z=p.centroid.coords[0]
        if not (2350<x<3540 and -1500<z< -415 or
                -1840<x<946 and -880<z<770 or
                1400<x<2830 and 3820<z<5080 or
                -5810<x< -1920 and 870<z<1680 or
                -1180<x<1350 and 1110<z<1720):continue
        if not p.is_valid or p.area<28 or p.area>6500 or len(points)>30:continue
        if clear.query(p,predicate="intersects").size:continue
        candidates.append(i)
    return candidates

def match(parcels,records):
    target=np.asarray([Polygon(points) for h,points,_ in parcels])
    heights,shapes=zip(*records)
    model=np.array(shapes)
    a,b=shp.STRtree(model).query(target,predicate="intersects")
    area=shp.area(shp.intersection(target[a],model[b]))
    # Symmetric overlap rejects roofs shifted to an adjacent plot and single
    # footprints spanning a row of shops or parts of several newer towers.
    score=area/(shp.area(target)[a]+shp.area(model)[b]-area)
    chosen={}
    for j in np.argsort(score):
        i=int(a[j])
        if score[j]>=.52:
            chosen[i]=heights[b[j]]
    return chosen

def infill(data,records):
    # Restrict new outlines to gaps along streets outside parks, the rail
    # station plaza and the lake's shoreline. Reserve road width plus 4 m on
    # both sides for cycleways, entrance stairs, lighting and street trees.
    streets=[LineString(p) for width,p in data["roads"] if len(p)>1]
    roads=shp.STRtree(streets)
    blocked=[LineString(p).buffer(w/2+4,quad_segs=4) for w,p in data["roads"] if len(p)>1]
    blocked.extend(Point(p).buffer(45) for p in data["places"])
    blocked.extend(Polygon(p).minimum_rotated_rectangle.buffer(3,quad_segs=2)
                   for h,p,central in data["lots"])
    obstacles=shp.STRtree(blocked)
    out=[]
    for h,p in records:
        x,z=p.exterior.coords[0]
        if not (-5460<x< -2190 and 840<z<1290 or
                1530<x<2470 and 3980<z<4320 or
                2470<x<2710 and 4050<z<4630 or
                2500<x<3490 and -885<z< -555):continue
        if not 65<p.area<1600 or not 4<=h<=23:continue
        pts=geo["round_points"](p.simplify(.38).exterior,True)
        p=Polygon(pts)
        if len(pts)>14 or not p.is_valid or not p.area>65:continue
        if obstacles.query(p,predicate="intersects").size:continue
        if p.distance(streets[roads.nearest(p)])>50:continue
        if any(p.distance(q)<1 for q in out):continue
        out.append(p)
        yield [round(h*2),geo["ints"](pts)]

def usable(tags,h,points):
    # Reject implausible towers on stations, sheds, campuses, large civic
    # roofs and park facilities. These have bespoke or type-specific heights.
    kind=tags.get("building","yes")
    if kind in ("train_station","bridge","church","cathedral","school","university",
                "parking","sports_hall","hospital","public","industrial"):return False
    if tags.get("railway") or tags.get("amenity"):return False
    x,z=points[0]
    if -3600<x< -2980 and 1670<z<2830:return False
    if kind=="apartments":return 22<=h<=75
    if kind in ("hotel","office"):return 12<=h<=48
    if x< -6000 and z>2300:return h<=16
    if kind in ("retail","house","detached","warehouse"):return h<=13
    if x< -6000 and h>30:
        # Apartment blocks north of Dalgubeol-daero. Only accept large slabs.
        return z<1860 and Polygon(points).area>=440 and h<=65
    return h<=26

def source_data(path):
    with shapefile.Reader(str(path)) as src:
        for s in src.iterShapes(bbox=[128.45,35.787,128.664,35.897]):
            h=src.record(s.oid)["Height"]
            if len(s.parts)!=1 or not 3<h<100:continue
            ring=[geo["point"](lon,lat) for lon,lat in s.points]
            p=Polygon(ring)
            if p.is_valid and p.area>24:yield h,p

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("pbf",type=Path)
    parser.add_argument("shape",type=Path)
    parser.add_argument("--cache",type=Path)
    args=parser.parse_args()
    data=json.loads(subprocess.check_output(
        ["node","--input-type=module","-e",INPUTS],cwd=BASE/"public"))
    if args.cache and args.cache.exists():
        ways=json.loads(args.cache.read_text(encoding="utf8"))
    else:
        ways=list(buildings(args.pbf))
        if args.cache:args.cache.write_text(json.dumps(ways),encoding="utf8")
    tags=matching_tags(ways)
    lots=data["lots"]
    exact=parcel_shapes(data)
    print("Source counts",data["counts"],"full perimeters",len(exact),flush=True)
    records=list(source_data(args.shape))
    matched=match(lots,records)
    extra=list(infill(data,records))
    print("Additional outlines",len(extra),flush=True)
    output=bytearray(len(lots))
    mapped=protected=0
    for i,(h,points,_) in enumerate(lots):
        info=tags.get(tuple(map(tuple,points)),{})
        if info:mapped+=1
        if any(info.get(k) for k in ("height","building:height","building:levels")):
            protected+=1
            continue
        if i not in matched or i in data["reserved"]:continue
        if not info and i<data["counts"][0]:continue
        if not info and h not in (4.25,7,9,12.5):continue
        if usable(info,matched[i],points):output[i]=round(2*max(4,matched[i]))
    print("Verified OSM",mapped,"existing vertical tags",protected,"matches",len(matched),
          "height estimates",sum(bool(x) for x in output),flush=True)
    write(output,exact,extra)

def write(output,exact,extra):
    values='\n'.join(textwrap.wrap(base64.b64encode(output).decode('ascii'),120))
    indices=',\n'.join(','.join(map(str,exact[j:j+20])) for j in range(0,len(exact),20))
    extra=',\n'.join(json.dumps(row,separators=(',',':')) for row in extra)
    js=f"""// Generated by scripts/daegu-rooflines.py. Daegu parcel order in daegu-layout.js.
// Additional footprints and height estimates from Yangzi Che et al., Building height of Asia in 3D-GloBFP
// v3 (2024), https://doi.org/10.5281/zenodo.12674244, CC BY 4.0.
// https://creativecommons.org/licenses/by/4.0/
// Matched by footprint overlap to OpenStreetMap and Overture Maps outlines.
// © OpenStreetMap contributors, https://www.openstreetmap.org/copyright
// Derived database ODbL 1.0, https://opendatacommons.org/licenses/odbl/1-0/
// Bytes in half-metres. A zero retains the original source height.
const values=atob(`
{values}
`);
export const fullPerimeters=new Set([
{indices}
]);
// Footprints in previously unmapped areas in decimetres, heights in half-metres.
export const additionalLots=[
{extra}
].map(([h,xy])=>{{
  const points=[];
  for(let i=0;i<xy.length;i+=2)points.push({{x:xy[i]/10,z:xy[i+1]/10}});
  return {{h:h/2,points}};
}});
export function rooflines(lots,offset=0){{
  return lots.map((lot,i)=>{{
    const h=values.charCodeAt(i+offset)/2;
    return h?{{...lot,h}}:lot;
  }});
}}
"""
    (BASE/"public/daegu-rooflines.js").write_text(js,encoding="utf8",newline="\n")

if __name__=="__main__":main()
