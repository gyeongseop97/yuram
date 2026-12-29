"""Build the compact roadside footprint layer. Inputs: Overture Buildings z14 vector tiles."""
from pathlib import Path
import math,json,sys
import mapbox_vector_tile
from shapely.geometry import shape,LineString
from shapely.ops import transform, unary_union
root=Path(__file__).resolve().parents[1]/'public'
line=json.loads((root/'palgong-line.js').read_text(encoding='utf8').split('mountainLine=')[1].strip(';\n'))
road=LineString([p[:2] for p in line])
region=road.buffer(135)
parts={}
for path in sorted(Path(sys.argv[1]).glob('*.mvt')):
 x,y=map(int,path.stem.split('-'))
 data=mapbox_vector_tile.decode(path.read_bytes())['building']
 def project(i,j):
  lon=(x+i/data['extent'])*360/16384-180
  lat=math.degrees(math.atan(math.sinh(math.pi*(1-2*(y+1-j/data['extent'])/16384))))
  return ((lon-128.5955)*90310,(35.8689-lat)*110960)
 for f in data['features']:
  meta=f['properties']
  if meta.get('is_underground'):continue
  geom=transform(project,shape(f['geometry'])).buffer(0)
  if region.intersects(geom):
   height=meta.get('height') or (meta.get('num_floors') or 0)*3.25
   parts.setdefault(meta['id'],[[],height])[0].append(geom)
out=[]
for uid,(geoms,height) in parts.items():
 g=unary_union(geoms)
 if g.area<23 or g.area>12000:continue
 rect=g.minimum_rotated_rectangle
 x,z=rect.centroid.coords[0]
 s=road.project(rect.centroid)
 if z>-3026 or road.distance(rect)<(6 if s<13300 else 9.5 if s<23900 else 12):continue
 if 19830<s<20345:continue
 a,b,c,*_=rect.exterior.coords
 w,d=math.dist(a,b),math.dist(b,c)
 if min(w,d)<3:continue
 yaw=math.atan2(a[1]-b[1],b[0]-a[0])
 out.append([round(v*10) for v in (x,z,w,d,height)]+[round(yaw*1000),round(s)])
print(len(out),'buildings',sum(bool(i[4]) for i in out),'known heights')
(root/'palgong-lots.js').write_text('// Overture Maps Buildings 2026-12-16. ODbL © OpenStreetMap contributors. East Asian Buildings (CC BY 4.0) https://doi.org/10.5281/zenodo.8174931\n// Oriented footprint bounds, decimetres and milliradians. Zero means unknown height.\nexport const passLots='+json.dumps(sorted(out),separators=(',',':'))+';\n',encoding='utf8')