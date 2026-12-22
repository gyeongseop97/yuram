import assert from "node:assert/strict";
import {createRentalPins} from "../public/map-rentals.js";
import {bikeDocks,bikeParkDuration} from "../public/sejong-bike.js";
import {planWalk} from "../public/layout.js";
import {inCoastSpace,inDaeguSpace,inGyeongjuSpace,coastPoint,daeguPoint} from "../public/region-coordinates.js";
import {gyeongjuBikeDocks} from "../public/gyeongju-bike.js";
import {spaceWalkRoute,sameGyeongjuArea,busDirection,platformArrival} from "../public/gyeongju-region.js";
import {scooterHubs,scooterParkTime} from "../public/coast-scooters.js";
import {coastWalkingRoute} from "../public/coast-region.js";
import {carRentals} from "../public/daegu-car.js";
import {riverFleet,riverHire} from "../public/daegu-river.js";
import {daeguBikeDocks} from "../public/daegu-bike.js";
import {route} from "../public/daegu-path.js";

const pointCity=p=>inDaeguSpace(p)?"daegu":inCoastSpace(p)?"pohang":inGyeongjuSpace(p)?"gyeongju":"seoul";
const at=1000000;
assert.equal(bikeParkDuration,scooterParkTime);
function svg(parent,type,attrs={},text){
  const node={type,text,attrs,children:[],dataset:{mapRental:attrs["data-map-rental"]},
    getAttribute:k=>attrs[k],setAttribute:(k,v)=>{attrs[k]=String(v);},
    closest:selector=>attrs["data-map-rental"]?node:parent?.closest(selector),
    remove:()=>parent.children.splice(parent.children.indexOf(node),1)};
  parent?.children.push(node);return node;
}
function fixture(city,size=112){
  const map=svg(null,"svg"),mini=svg(null,"svg");
  mini.clientWidth=size;
  const labels=surface=>({reserveRentals:boxes=>{surface.boxes=boxes;}});
  const bikeName={seoul:"따릉이",daegu:"유람자전거",gyeongju:"타실라"}[city];
  const pins=createRentalPins({city,pointCity,map,mini,svg,bikeName,bikeParkDuration,
    mapLabels:labels(map),miniLabels:labels(mini)});
  const update=(me,now=at,indoors=false,units=1,w=352,h=320)=>{
    pins.update(me,now,indoors,{units,view:{x:me.x-w*units/2,y:me.y-h*units/2,w:w*units,h:h*units}});
  };
  const get=kind=>{
    const pin=map.children.find(n=>n.dataset.mapRental===kind);
    if(!pin)return;
    assert.equal(pin.attrs.role,"button");assert.equal(pin.attrs.tabindex,0);
    assert.ok(pin.attrs["aria-label"].includes("길 찾기"));
    return pins.siteFor(pin.children.at(-1));
  };
  return {map,mini,pins,get,update};
}
function checkRoute(steps,site){
  const end=steps.at(-1);
  assert(end&&Math.hypot(end.x-site.x,end.y-site.y)<1.2,site.name);
}
function checkClear(surface,w,h,mini){
  const blockers=[{left:w/2-(mini?8:13),right:w/2+(mini?8:13),top:h/2-(mini?8:29),bottom:h/2+(mini?8:13)}];
  for(const b of surface.boxes){
    assert(b.left>=0&&b.right<=w&&b.top>=0&&b.bottom<=h);
    assert(!blockers.some(r=>r.left<b.right&&r.right>b.left&&r.top<b.bottom&&r.bottom>b.top),JSON.stringify({b,blockers,w,h}));
    blockers.push(b);
  }
}
{
  const {update,mini,map,pins,get}=fixture("seoul");
  const start=bikeDocks.find(l=>l.id==="city-hall").access;
  const me={x:start.x+3,y:start.y,bike:{parked:{...start,at}}};
  update(me);
  const site=get("bike");assert.equal(site.name,"내 따릉이");
  checkRoute(planWalk(me,site),site);
  checkClear(map,352,320,false);checkClear(mini,112,112,true);
  update(me,at+1,true);
  assert(pins.has(site)&&!get("bike"));
  assert.equal(mini.children[0].attrs.display,"none");
  update(me,at+2);
  assert.equal(get("bike"),site);
  update(me,at+bikeParkDuration);
  assert(!pins.has(site)&&!mini.children.length&&!map.children.length);
  me.bike.parked={...gyeongjuBikeDocks[0].access,at};
  update(me);assert(!get("bike"));
}
{
  const {update,mini,get}=fixture("gyeongju");
  const me={...gyeongjuBikeDocks[0].access,bike:{parked:{...gyeongjuBikeDocks[1].access,at}}};
  update(me);
  const site=get("bike");assert.equal(site.name,"내 타실라");
  checkRoute(spaceWalkRoute(me,site),site);
  assert(!sameGyeongjuArea(platformArrival,site));
  assert.equal(busDirection(site),"황리단길행");
  assert.equal(mini.children[0].children[2].attrs.visibility,"visible");
  me.bike={};update(me);assert(!get("bike"));
}
{
  const {update,pins,get}=fixture("pohang");
  const me={...coastPoint(scooterHubs[1]),coast:{scooter:{parked:{...scooterHubs[2],at}}}};
  update(me);
  const site=get("scooter");assert.equal(site.name,"내 킥보드");
  assert.deepEqual({x:site.x,y:site.y},coastPoint(scooterHubs[2]));
  checkRoute(coastWalkingRoute(me,site),site);
  update(me,at+scooterParkTime);assert(!pins.has(site));
  me.coast.scooter.parked={...scooterHubs[0],at:at+100};
  update(me,at+100);assert(get("scooter"));
  me.coast.scooter.parked=null;update(me,at+200);assert(!get("scooter"));
}
{
  const {map,mini,get,update,pins}=fixture("daegu");
  const me={...daeguBikeDocks[0].access,parkedCar:{...daeguPoint(carRentals[0]),id:carRentals[0].id}};
  update(me);
  const first=get("car");
  assert.equal(first.name,"내 렌터카");
  checkRoute(route(me,first),first);
  me.parkedCar={...daeguPoint(carRentals[1]),id:carRentals[1].id};
  update(me);assert(!pins.has(first)&&pins.has(get("car")));
  me.bike={parked:{...daeguBikeDocks[1].access,at}};
  update(me);assert.equal(get("bike").name,"내 유람자전거");
  checkRoute(route(carRentals[1].access,get("bike")),get("bike"));
  assert.equal(map.children.length,2);assert.equal(mini.children.length,2);
  delete me.parkedCar;me.daeguRide={kind:"car",driver:"somebody"};
  update(me);assert(!get("car")&&get("bike"));
  delete me.bike;update(me);assert(!map.children.length&&!mini.children.length);
}
{
  const {pins,get,update,mini,map}=fixture("daegu");
  const me=daeguPoint(riverHire);
  for(const [kind,spec] of Object.entries(riverFleet)){
    me.parkedRiver={...daeguPoint({x:riverHire.x-35,z:riverHire.z-2}),kind,start:at,heading:254};
    update(me);
    const site=get("river");
    assert.equal(site.name,"내 "+spec.name);
    checkRoute(route(me,site),site);
    update(me,at+1200000);assert(pins.has(site));
    checkClear(map,352,320,false);checkClear(mini,112,112,true);
  }
  delete me.parkedRiver;update(me);assert(!map.children.length&&!mini.children.length);
}
// Stress the worst case: parked vehicles share a spot next to the player
// or point toward the same edge after zooming out or travelling across town.
for(const size of [92,112,138]){
  const {map,mini,update}=fixture("daegu",size);
  for(const offset of [0,1,-2,350,1500,-2000]){
    const me=daeguPoint({x:0,z:0});
    const p={x:me.x+offset,y:me.y-offset*.4};
    me.parkedCar={...p,id:"car-station"};me.bike={parked:{...p,at}};
    me.parkedRiver={...p,kind:"formula",start:at,heading:254};
    for(const units of [.2,1,30]){
      for(const [w,h] of [[260,130],[320,240]]){
        update(me,at,false,units,w,h);
        checkClear(map,w,h,false);checkClear(mini,size,size,true);
      }
    }
  }
}
console.log("Rental maps passed: 4 cities, real walking routes, Gyeongju transfer, pickup, expiry, indoor visibility, simultaneous car/bike and zoom.");
