"""Extract lane audit data from a local ITS MOCT_LINK shapefile and a Korea OSM PBF.

Use the two subcommands separately if pyosmium and pyproj live in different environments.
"""
import argparse
import json
from pathlib import Path

WEST,SOUTH,EAST,NORTH = 128.44,35.78,128.67,35.905


def xy(lon,lat):
    return [round((lon-128.5955)*90310,2),round((35.8689-lat)*110960,2)]


def national(source):
    import shapefile
    from pyproj import Transformer

    proj=Transformer.from_crs(4326,5186,always_xy=True)
    inverse=Transformer.from_crs(5186,4326,always_xy=True)
    bounds=proj.transform_bounds(WEST,SOUTH,EAST,NORTH)
    with shapefile.Reader(str(source),encoding="cp949",encodingErrors="replace") as reader:
        for shape in reader.iterShapes(bbox=bounds):
            record=reader.record(shape.oid)
            if not record or not record.LANES or len(shape.points)<2:
                continue
            path=[xy(*inverse.transform(*point[:2])) for point in shape.points]
            yield [record.LINK_ID,record.ROAD_NAME,int(record.LANES),record.ROAD_RANK,
                   record.ROAD_TYPE,record.MAX_SPD,path]


def osm(source):
    import osmium

    class Roads(osmium.SimpleHandler):
        def __init__(self):
            super().__init__()
            self.rows=[]

        def way(self,w):
            if not w.tags.get("highway") or len(w.nodes)<2:
                return
            first=w.nodes[0]
            if not first.location.valid() or not (WEST-.01<=first.lon<=EAST+.01 and SOUTH-.01<=first.lat<=NORTH+.01):
                return
            tags={k:v for k,v in w.tags if "lane" in k or k in (
                "name","name:ko","oneway","highway","width","bridge","tunnel","maxspeed",
                "junction","turn","ref","access","destination","destination:ref","layer")}
            pts=[xy(p.lon,p.lat) for p in w.nodes if p.location.valid()]
            if len(pts)>1:
                self.rows.append([w.id,tags,pts])

    handler=Roads()
    handler.apply_file(str(source),locations=True,idx="flex_mem")
    return handler.rows


if __name__=="__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("kind",choices=["national","osm"])
    parser.add_argument("source",type=Path)
    parser.add_argument("output",type=Path)
    args=parser.parse_args()
    rows=list(national(args.source) if args.kind=="national" else osm(args.source))
    with args.output.open("w",encoding="utf-8") as out:
        json.dump(rows,out,ensure_ascii=False,separators=(",",":"))
    print(args.kind,len(rows))
