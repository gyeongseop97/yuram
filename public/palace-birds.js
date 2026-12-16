import {plumage} from "./bird-plumage.js";
import {clearSegment,court,fountain,palacePond,pavilions,route,solidAt,stoneFountain,ticketApproach,walkable} from "./layout.js";
import {isInsideMuseum} from "./visit-layout.js";
import {gbBirdGrounds,gbBounds,inGyeongbok} from "./gyeongbok-layout.js";
import {insidePlazaPolygon,plazaAt,plazaBounds,plazaGroundHeight,plazaOrigin,plazaOutline} from "./plaza-layout.js";
import {expansionWildlife} from "./expansion-wildlife.js";
import {outsideGroundOffset} from "./gyeongbok-terrain.js";

const species={
  pigeon:{body:0x9296a4,belly:0xadb0bb,head:0x626b7a,neck:0x528076,throat:0x776481,
    wing:0x727d90,bar:0x373d48,tail:0x515967,feet:0xb57770,bill:0x454650,eye:0xd08a4f,size:1},
  magpie:{body:0x233038,belly:0xf0eee4,head:0x1c2629,neck:0x253033,throat:0x202b2d,
    wing:0x314f65,bar:0xeeeae0,tail:0x254351,feet:0x3a3c40,bill:0x313439,eye:0x625441,size:1.08}
};
const jeonggwanheon=pavilions.find(pavilion=>pavilion.name==="정관헌");
const flocks=[
  [ticketApproach,[[4,-2],[5,1],[1,4,"magpie"],[8,-6],[9,4],[5,8],[2,-8,"magpie"]]],
  [fountain,[[-4,-3],[1,5],[5,-1,"magpie"],[-8,1],[6,5],[-5,7],[3,-8,"magpie"]]],
  [stoneFountain,[[5.7,3],[1.5,7.1],[-5,1,"magpie"],[-6,5.5],[-6.5,-5],[5.5,-5],[10,-5,"magpie"]]],
  [court,[[5,-2],[-5,4,"magpie"],[8,1],[-7,0],[2,8,"magpie"]]],
  [route[2],[[-1,2],[4,-1,"magpie"]]],
  [route[4],[[0,0],[6,1],[-4,-2,"magpie"]]],
  [route[6],[[2,1,"magpie"],[-5,0]]],
  [route[8],[[0,0]]],
  [palacePond,[[14,6],[-16,-2,"magpie"],[-10,17],[13,-17,"magpie"]]],
  [jeonggwanheon,[[-14,5,"magpie"],[11,9]]]
];
const deoksugungBounds={minX:45,maxX:560,minY:30,maxY:420};
const deoksugungSpots=flocks.reduce((sum,[,members])=>sum+members.length,0);
// Gyeongbokgung gets a flock at each gathering place, with the group size varying by spot.
const flockShape=[[4,-2],[5,1],[1,4,"magpie"],[8,-6],[9,4],[5,8],[2,-8,"magpie"]];
gbBirdGrounds.forEach((anchor,index)=>flocks.push([anchor,flockShape.slice(0,3+index%5)]));
function outOfBounds(x,y){
  const palace=inGyeongbok(x,y),margin=palace?8:0;
  const {minX,maxX,minY,maxY}=palace?gbBounds:deoksugungBounds;
  return x<minX+margin||x>maxX-margin||y<minY+margin||y>maxY-margin;
}
const flockSpots=groups=>groups.flatMap(([anchor,members])=>members.map(([dx,dy,kind="pigeon"],index)=>({
  anchor,dx,dy,kind,cruises:index===0&&members.length>=4||index===4&&members.length>=7
})));
const spots=flockSpots(flocks);
const plazaAnchors=[[-21,10],[-18,42],[-21,74],[-8,121],[-32,151],[-15,183],[-18,215],[-12,246],
  [-19,284],[-26,319],[-17,353],[-12,387],[-18,424],[-21,459],[-18,492],[-23,522]];
const plazaSpots=flockSpots(plazaAnchors.map(([e,n],i)=>[plazaAt(e,n),flockShape.slice(0,4+i%3)]));
const plazaPerchFixtures=[[-33,174,.855],[-35,177,.855],[-38,209,.855],[-44.8,289.56,6.29],
  [-44.8,309.02,6.29],[-44.8,328.48,6.29],[-34,404,1.385],[-29,105,1.045],[-14,130,1.045]];
const drawRange=130,drawRangeSquared=drawRange**2;
const nearFlocks=(viewer,{minX,maxX,minY,maxY})=>!viewer||
  viewer.x>=minX-drawRange&&viewer.x<=maxX+drawRange&&viewer.y>=minY-drawRange&&viewer.y<=maxY+drawRange;
const ordinaryArches=[2.5,3.8,5.2,6.6],escapeArches=[5.4,7.6,10.2,12.8];
// Journeys between feeding grounds rise over the trees and palace roofs.
const journeyArches=[7,10,13.5,17,21,26];
const emptyGround=Object.freeze([]);
const distance=(a,b)=>Math.hypot(b.x-a.x,b.y-a.y);
const mix=(a,b,t)=>a+(b-a)*t;
const heading=(from,to)=>Math.atan2(to.x-from.x,to.y-from.y);
const modulo=(value,n)=>((value%n)+n)%n;
const ground=(x,y)=>walkable(x,y)&&!isInsideMuseum(x,y);
const plazaLand=(x,y)=>insidePlazaPolygon(x,y,plazaOutline)&&plazaGroundHeight({x,y})===null&&ground(x,y);
const plazaOutside=(x,y)=>x<plazaOrigin.x-66||x>plazaOrigin.x+29||y<plazaOrigin.y-536||y>plazaOrigin.y+4;
const palaceArea={land:ground,outside:outOfBounds};
const plazaArea={land:plazaLand,outside:plazaOutside};

function rng(seed){
  let state=2166136261;
  for(const c of seed)state=Math.imul(state^c.codePointAt(0),16777619);
  return ()=>{
    state=(Math.imul(state,1664525)+1013904223)>>>0;
    return state/4294967296;
  };
}

function flightPoint(leg,t){
  const {from,to,arch,loop}=leg;
  if(loop){
    const {width,length,sine,cosine}=loop,angle=t*Math.PI*2;
    const side=width*(1-Math.cos(angle)),forward=length*Math.sin(angle);
    const sidewaysSpeed=width*Math.sin(angle),forwardSpeed=length*Math.cos(angle);
    return {x:from.x+side*cosine+forward*sine,y:from.y-side*sine+forward*cosine,
      height:from.height+arch*Math.sin(Math.PI*t)**.7,
      turn:Math.atan2(sidewaysSpeed*cosine+forwardSpeed*sine,-sidewaysSpeed*sine+forwardSpeed*cosine)};
  }
  const progress=mix(t,t*t*(3-2*t),.6);
  return {x:mix(from.x,to.x,progress),y:mix(from.y,to.y,progress),
    height:mix(from.height,to.height,t)+arch*Math.sin(Math.PI*t),turn:heading(from,to)};
}

function flightClear(leg,length,outside){
  const steps=Math.max(12,Math.ceil(length/.4));
  for(let i=1;i<steps;i++){
    const {x,y,height}=flightPoint(leg,i/steps);
    if(outside(x,y)||solidAt(x,y,height-.09-outsideGroundOffset({x,y})))return false;
  }
  return true;
}

function flight(from,to,speed,escaping=false,journey=false,outside=outOfBounds){
  const length=distance(from,to);
  const time=Math.max(escaping?3250:1050,length/speed*1000+520);
  for(const arch of escaping?escapeArches:journey?journeyArches:ordinaryArches){
    const leg={from,to,arch,time,mode:"flight"};
    if(flightClear(leg,length,outside))return leg;
  }
  return null;
}

function* cruise(home,random,outside){
  const initial=random()*Math.PI*2;
  for(const [width,length,arch] of [[7,15,7.2],[5,12,6.5],[3.5,9.5,5.8]])for(let i=0;i<10;i++){
    const angle=initial+i*Math.PI/5,span=Math.PI*(width+length);
    const leg={from:home,to:home,arch,time:span/5.1*1000,mode:"flight",
      loop:{width,length,sine:Math.sin(angle),cosine:Math.cos(angle)}};
    if(flightClear(leg,span,outside))return leg;
    if(i%3===2)yield;
  }
  return null;
}

function sample(leg,t){
  t=Math.max(0,Math.min(1,t));
  const {from,to,mode}=leg;
  if(mode==="flight")return {...flightPoint(leg,t),mode,spread:Math.min(1,t*9,(1-t)*8)};
  const turn=leg.turn??heading(from,to);
  return {x:mix(from.x,to.x,t),y:mix(from.y,to.y,t),height:mix(from.height,to.height,t),turn,mode,spread:0};
}

function* perchSites(T,parent,kit,trees,walls){
  const sites=[];
  for(const [index,{a,b,height,groundAt}] of walls.entries()){
    if(index&&index%32===0)yield;
    for(const t of [.28,.62]){
      const x=mix(a.x,b.x,t),y=mix(a.y,b.y,t),top=height+.025;
      if(!solidAt(x,y,top))sites.push({x,y,height:top+(groundAt?.({x,y})??0),kind:"wall"});
    }
  }
  const crowns=new Map(),bucket=(col,row)=>col+row*1000;
  if(trees.some(tree=>!tree.top))parent.traverse(mesh=>{
    if(mesh.name!=="Tree crown"&&mesh.name!=="Palace tree crown")return;
    mesh.updateWorldMatrix(true,false);
    const position=new T.Vector3().setFromMatrixPosition(mesh.matrixWorld);
    const key=bucket(Math.floor(position.x/8),Math.floor(position.z/8));
    if(!crowns.has(key))crowns.set(key,[]);
    crowns.get(key).push({mesh,position});
  });
  const ray=new T.Raycaster(),from=new T.Vector3(),down=new T.Vector3(0,-1,0);
  const originX=kit.wx(0),originZ=kit.wz(0);
  for(const [index,tree] of trees.entries()){
    if(index&&index%32===0)yield;
    if(tree.top){
      // Low-poly trees report the top of their highest crown directly.
      const x=tree.top.x-originX,y=tree.top.z-originZ,height=tree.top.y+.015;
      if(!solidAt(x,y,height))sites.push({x,y,height,kind:"tree"});
      continue;
    }
    const col=Math.floor(tree.x/8),row=Math.floor(tree.z/8),reach=tree.height*.22;
    let crown;
    for(let x=col-1;x<=col+1;x++)for(let z=row-1;z<=row+1;z++){
      for(const candidate of crowns.get(bucket(x,z))??[]){
        const {position}=candidate,dx=position.x-tree.x,dz=position.z-tree.z;
        if(position.y<tree.height*.65||position.y>tree.height*1.20||dx*dx+dz*dz>reach*reach)continue;
        if(!crown||position.y>crown.position.y)crown=candidate;
      }
    }
    if(!crown)continue;
    const {position,mesh}=crown;
    ray.set(from.set(position.x,position.y+5,position.z),down);
    const top=ray.intersectObject(mesh,false)[0]?.point;
    if(!top)continue;
    const x=top.x-originX,y=top.z-originZ,height=top.y+.015;
    if(!solidAt(x,y,height))sites.push({x,y,height,kind:"tree"});
  }
  return sites;
}

// Open spots all over the palace and the stone-wall road where birds may land to feed.
function* feedingGrounds(random){
  const grounds=[];
  for(let attempt=0;attempt<900&&grounds.length<54;attempt++){
    if(attempt&&attempt%32===0)yield;
    const x=60+random()*485,y=40+random()*370;
    if(!ground(x,y)||![[1.6,0],[-1.6,0],[0,1.6],[0,-1.6]].every(([dx,dy])=>ground(x+dx,y+dy)))continue;
    if(grounds.some(spot=>distance(spot,{x,y})<9))continue;
    grounds.push({x,y});
  }
  // The same again across the far larger Gyeongbokgung grounds.
  for(let attempt=0,found=0;attempt<1600&&found<90;attempt++){
    if(attempt&&attempt%32===0)yield;
    const x=gbBounds.minX+60+random()*480,y=gbBounds.minY+30+random()*930;
    if(!ground(x,y)||![[1.6,0],[-1.6,0],[0,1.6],[0,-1.6]].every(([dx,dy])=>ground(x+dx,y+dy)))continue;
    if(grounds.some(spot=>distance(spot,{x,y})<12))continue;
    grounds.push({x,y});found++;
  }
  return grounds;
}

function plazaFeedingGrounds(random){
  const grounds=[];
  for(let n=11;n<529;n+=17)for(const e of [-39,-26,-14,-5]){
    const point=plazaAt(e+(random()-.5)*5,n+(random()-.5)*8);
    if(![[0,0],[1.2,0],[-1.2,0],[0,1.2],[0,-1.2]].every(([dx,dy])=>plazaLand(point.x+dx,point.y+dy)))continue;
    grounds.push(point);
  }
  return grounds;
}

// Each bird keeps a home, but its day is a tour: it feeds there, flies on to other
// grounds across the map, rests on a tree or wall along the way and finally returns.
function* makePatrol(home,random,sites,used,kind,floor,cruises,grounds,area){
  const legs=[];
  let time=0;
  function add(leg){legs.push({...leg,start:time});time+=leg.time;}
  function forage(spot,hops){
    const points=[spot];
    for(let i=0;i<hops;i++)for(let attempt=0;attempt<12;attempt++){
      const angle=random()*Math.PI*2,radius=1.25+random()*4.2;
      const x=spot.x+Math.sin(angle)*radius,y=spot.y+Math.cos(angle)*radius;
      const point={x,y,height:floor({x,y})},previous=points.at(-1);
      if(distance(previous,point)<.75||!area.land(x,y)||!clearSegment(previous,point,.24)||!clearSegment(point,spot,.24))continue;
      points.push(point);break;
    }
    points.push(spot);
    for(let i=1;i<points.length;i++){
      const from=points[i-1],to=points[i],turn=heading(from,to),length=distance(from,to);
      add({from,to:from,time:1300+random()*2800,mode:"peck",turn});
      if(length>.1)add({from,to,time:length/(.58+random()*.27)*1000,mode:"walk",turn});
    }
  }
  function perch(from,back){
    const candidates=sites.filter(site=>!used.has(site)&&distance(from,site)>3&&distance(from,site)<28);
    candidates.sort((a,b)=>distance(from,a)-distance(from,b)+(a.kind===b.kind?0:
      a.kind===(kind==="magpie"?"tree":"wall")?-5:5));
    for(const site of candidates.slice(0,6)){
      const outbound=flight(from,site,4.2,false,false,area.outside);
      if(!outbound)continue;
      used.add(site);add(outbound);
      add({from:site,to:site,time:4300+random()*7200,mode:"perch",turn:heading(site,back)});
      add({...outbound,from:site,to:from});
      return true;
    }
    return false;
  }
  forage(home,3);
  yield;
  let rested=perch(home,home);
  if(cruises){
    const circuit=yield* cruise(home,random,area.outside);
    if(circuit)add(circuit);
  }
  let here=home;
  const speed=kind==="magpie"?7.2:8.4,visits=3+Math.floor(random()*3),seen=new Set();
  for(let visit=0;visit<visits;visit++){
    const options=grounds.filter(spot=>!seen.has(spot)&&distance(here,spot)>22&&distance(here,spot)<150);
    for(let attempt=0;attempt<5&&options.length;attempt++){
      yield;
      const base=options.splice(Math.floor(random()*options.length),1)[0];
      const x=base.x+(random()-.5)*5,y=base.y+(random()-.5)*5;
      if(!area.land(x,y))continue;
      const spot={x,y,height:floor({x,y})};
      // Only fly somewhere the bird can also leave again toward home.
      const outbound=flight(here,spot,speed,false,true,area.outside),homeward=flight(spot,home,speed,false,true,area.outside);
      if(!outbound||!homeward)continue;
      seen.add(base);add(outbound);
      forage(spot,1+Math.floor(random()*3));
      if(!rested||random()<.4)rested=perch(spot,here)||rested;
      here=spot;break;
    }
  }
  if(here!==home){
    yield;
    const homeward=flight(here,home,speed,false,true,area.outside);
    if(homeward)add(homeward);
    add({from:home,to:home,time:1500+random()*2500,mode:"peck",turn:heading(here,home)});
  }
  return {legs,time};
}



export function addPalaceBirds(T,parent,kit,{trees=[],walls=[],seed,deferNorth=false,deferPopulation=false}={}){
  const perches=[],birdsById=new Map();
  const treeCount=trees.length,wallCount=walls.length;
  const floor=point=>kit.floorHeight?.(point)??0;
  const group=new T.Group();group.name="궁의 까치와 비둘기";parent.add(group);
  const material=new T.MeshStandardMaterial({roughness:.78});
  const feather=new T.MeshStandardMaterial({roughness:.82,vertexColors:true,side:T.DoubleSide});
  const bodyGeometry=new T.IcosahedronGeometry(1,1);
  const birds=Object.fromEntries(Object.keys(species).map(k=>[k,plumage(T,k,species[k])]));

  function batch(geometry,capacity,name,surface=material){
    const mesh=new T.InstancedMesh(geometry,surface,capacity);mesh.name=name;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.frustumCulled=false;mesh.count=0;
    group.add(mesh);return mesh;
  }
  function flockMeshes(capacity,label){
    const body=batch(bodyGeometry,capacity*14,label+" details");
    const parts={},batches=[body];
    for(const [kind,set] of Object.entries(birds)){
      const part=parts[kind]={};
      for(const [id,g] of Object.entries(set)){
        part[id]=batch(g,capacity,label+" "+kind+" "+id,feather);
        batches.push(part[id]);
      }
    }
    return {body,parts,batches};
  }
  const palaces={members:[],spots,perches,area:palaceArea,meshes:flockMeshes(spots.length,"Bird")};
  const plaza={id:"plaza",members:[],spots:plazaSpots,perches:[],area:plazaArea,meshes:null};
  const expanded=expansionWildlife.map(({id,bounds,trails,perches,birdCount,land})=>{
    const points=trails.flat(),count=Math.ceil(birdCount/3);
    const anchors=Array.from({length:count},(_,i)=>points[Math.floor(i*points.length/count)]);
    const spots=flockSpots(anchors.map(anchor=>[anchor,[[0,0],[.8,1.1],[1.3,-1.5,"magpie"]]])).slice(0,birdCount);
    const outside=(x,y)=>x<bounds.minX-12||x>bounds.maxX+12||y<bounds.minY-12||y>bounds.maxY+12;
    return {id,bounds,perches,members:[],spots,anchors,meshes:null,
      area:{land:(x,y)=>!outside(x,y)&&ground(x,y)&&(!land||land(x,y)),outside}};
  });
  const flocks=[palaces,plaza,...expanded];
  const part=new T.Object3D(),root=new T.Object3D(),joint=new T.Object3D();
  const matrix=new T.Matrix4(),attached=new T.Matrix4(),color=new T.Color();
  let roomSeed,checkAt=0,walkers=[],groundAt=-Infinity,groundSnapshot,sparse=false;
  let northPerchesReady=!deferNorth,northLoaded=!deferNorth,plazaLoaded=false;
  let initialPerches=perchSites(T,parent,kit,trees.slice(0,treeCount),walls.slice(0,wallCount));

  function* preparePalaces(){
    while(initialPerches){
      const step=initialPerches.next();
      if(step.done){perches.push(...step.value);initialPerches=null;}
      else yield;
    }
    while(!palaces.population.grounds){
      const step=palaces.population.feedingSites.next();
      if(step.done){palaces.population.grounds=step.value;palaces.population.feedingSites=null;}
      else yield;
    }
  }

  function* buildBird(flock){
    const {population,members,area}=flock,{random,used,grounds}=population;
    const index=population.index,{anchor,dx,dy,kind,cruises}=flock.spots[index];
    for(let attempt=0;attempt<20;attempt++){
      const radius=attempt?1+attempt*.24:0,angle=random()*Math.PI*2;
      const x=anchor.x+dx+Math.cos(angle)*radius,y=anchor.y+dy+Math.sin(angle)*radius;
      if(!area.land(x,y)||members.some(bird=>distance(bird.home,{x,y})<.9))continue;
      const home={x,y,height:floor({x,y})};
      const patrol=yield* makePatrol(home,random,flock.perches,used,kind,floor,cruises,grounds,area);
      const district=flock.id??(index>=deoksugungSpots?"gyeongbokgung":"deoksugung");
      return {id:`${flock.id?flock.id+"-bird":"bird"}-${index}`,kind,home,patrol,district,flock,offset:random()*patrol.time,
        size:species[kind].size*(.89+random()*.18),angle:null};
    }
    return null;
  }
  function resetPlaza(seed){
    plaza.members.length=0;
    plaza.population={random:rng(seed+":plaza birds"),used:new Set(),grounds:plazaFeedingGrounds(rng(seed+":plaza feeding grounds")),index:0};
  }
  function resetExpansion(flock,seed){
    flock.members.length=0;
    flock.population={random:rng(seed+":"+flock.id+" birds"),used:new Set(),
      grounds:flock.anchors.filter(point=>flock.area.land(point.x,point.y))
        .map(point=>({...point,height:floor(point),kind:"ground"})),index:0};
  }
  function* populateFlock(flock,limit){
    while(flock.population.index<limit){
      if(flock===palaces)yield* preparePalaces();
      const population=flock.population;
      if(population.index>=limit)return;
      population.pending??=buildBird(flock);
      const step=population.pending.next();
      if(step.done){
        population.pending=null;population.index++;
        if(step.value){flock.members.push(step.value);birdsById.set(step.value.id,step.value);}
      }
      yield;
    }
  }
  function needsPopulation(){
    return palaces.population.index<(northLoaded?spots.length:deoksugungSpots)||
      plazaLoaded&&plaza.population.index<plazaSpots.length||
      expanded.some(flock=>flock.ready&&flock.population.index<flock.spots.length);
  }
  function* populate(){
    while(needsPopulation()){
      yield* populateFlock(palaces,northLoaded?spots.length:deoksugungSpots);
      if(plazaLoaded)yield* populateFlock(plaza,plazaSpots.length);
      for(const flock of expanded)if(flock.ready)yield* populateFlock(flock,flock.spots.length);
    }
  }
  function setSeed(value){
    const next=String(value??"preview");
    if(next===roomSeed)return;
    roomSeed=next;palaces.members.length=0;birdsById.clear();checkAt=0;walkers=[];
    groundAt=-Infinity;groundSnapshot=undefined;
    palaces.population={random:rng(next+":palace birds"),used:new Set(),feedingSites:feedingGrounds(rng(next+":feeding grounds")),index:0};
    if(plaza.meshes)resetPlaza(next);
    for(const flock of expanded)if(flock.meshes)resetExpansion(flock,next);
    if(!deferPopulation)for(const _ of populate()){}
  }
  function* loadNorth(){
    yield* populateFlock(palaces,deoksugungSpots);
    if(!northPerchesReady){
      perches.push(...(yield* perchSites(T,parent,kit,trees.slice(treeCount),walls.slice(wallCount))));
      northPerchesReady=true;
    }
    // Keep the seeded random stream, flock indices, and existing birds intact.
    yield* populateFlock(palaces,spots.length);
    northLoaded=true;
  }
  function* loadPlaza(treeTops=[]){
    if(!plaza.meshes){
      const fixtures=plazaPerchFixtures.map(([east,north,height])=>({...plazaAt(east,north),height,kind:"wall"}));
      plaza.perches=[...fixtures,...treeTops].filter(({x,y,height})=>Number.isFinite(height)&&!plazaOutside(x,y)&&!solidAt(x,y,height));
      plaza.meshes=flockMeshes(plazaSpots.length,"Plaza bird");
      resetPlaza(roomSeed);
    }
    yield* populateFlock(plaza,plazaSpots.length);
    plazaLoaded=true;
  }
  function* loadExpansion(id){
    const flock=expanded.find(value=>value.id===id);
    flock.meshes??=flockMeshes(flock.spots.length,id+" birds");
    if(!flock.population)resetExpansion(flock,roomSeed);
    yield* populateFlock(flock,flock.spots.length);
    flock.ready=true;
  }
  setSeed(seed);

  function nearestWalker(position){
    let threat=null,best=Infinity;
    for(const player of walkers){
      const range=player.running?5.25:2.65,dx=player.x-position.x,dy=player.y-position.y;
      const height=Math.max(0,position.height-player.height-.75);
      const gap=dx*dx+dy*dy+height*height;
      if(gap>range*range||gap>=best)continue;
      threat=player;best=gap;
    }
    return threat;
  }
  function startEscape(bird,position,threat,clock,phase){
    const {flock}=bird;
    const away=distance(position,threat)<.12?position.turn:heading(threat,position);
    const candidates=flock.perches.filter(site=>distance(position,site)>=14&&distance(position,site)<=45);
    const turns=[0,-.36,.36,-.72,.72,-1.08,1.08,-1.39,1.39];
    if(flock===plaza)turns.push(-1.62,1.62,-1.91,1.91);
    for(const turn of turns)for(const length of [42,34,27,21,16,13]){
      const x=position.x+Math.sin(away+turn)*length,y=position.y+Math.cos(away+turn)*length;
      if(flock.area.land(x,y))candidates.push({x,y,height:floor({x,y}),kind:"ground"});
    }
    const sine=Math.sin(away),cosine=Math.cos(away);
    const ranked=candidates.map(site=>({site,length:distance(position,site),
      forward:sine*(site.x-position.x)+cosine*(site.y-position.y)})).filter(({site,length,forward})=>
      forward>length*(flock===plaza?-.35:.24)&&distance(site,threat)>=14);
    const score=({site,length,forward})=>forward*.68+length*.32+(site.kind==="ground"?0:4);
    ranked.sort((a,b)=>Number(b.forward>b.length*.24)-Number(a.forward>a.length*.24)||
      Number(b.length>=20)-Number(a.length>=20)||score(b)-score(a));
    for(const {site} of ranked){
      const outbound=flight(position,site,bird.kind==="magpie"?6.7:7.6,true,false,flock.area.outside);
      if(!outbound)continue;
      bird.escape={outbound,site,clock,phase,returnAt:clock+outbound.time+(site.kind==="ground"?6200:8600)};
      return true;
    }
    bird.calmUntil=clock+650;
    return false;
  }
  function recentGround(clock){return parent.visible&&Math.abs(clock-groundAt)<=250;}
  function groundTargets(clock=groundAt){
    if(!recentGround(clock))return emptyGround;
    if(!groundSnapshot){
      const targets=[];
      for(const flock of flocks)for(const bird of flock.members){
        if(!bird.onGround)continue;
        const {x,y}=bird.onGround;
        targets.push(Object.freeze({id:bird.id,x,y,kind:bird.kind}));
      }
      groundSnapshot=Object.freeze(targets);
    }
    return groundSnapshot;
  }
  function soundSource(point,maxDistance){
    if(!parent.visible||!point||!Number.isFinite(maxDistance)||maxDistance<=0||isInsideMuseum(point.x,point.y))return null;
    const ear=point.height??(floor(point)+1.28);
    let nearest=null,best=maxDistance**2;
    for(const flock of flocks)for(const {soundPose:pose} of flock.members){
      if(!pose)continue;
      const gap=(pose.x-point.x)**2+(pose.y-point.y)**2+(pose.height-ear)**2;
      if(gap<best){nearest=pose;best=gap;}
    }
    return nearest&&{x:nearest.x,y:nearest.y,height:nearest.height,distance:Math.sqrt(best)};
  }
  function scare(id,clock,threat){
    const bird=birdsById.get(id),pose=bird?.onGround;
    if(!pose||bird.escape||!recentGround(clock)||!ground(threat?.x,threat?.y)||
       distance(pose,threat)>2.2||!clearSegment(threat,pose,.24))return false;
    if(!startEscape(bird,pose,threat,clock,bird.groundPhase))return false;
    bird.onGround=null;groundSnapshot=undefined;
    return true;
  }
  function escapePose(bird,clock){
    const {outbound,site,clock:start,phase}=bird.escape;
    const since=clock-start;
    if(since<outbound.time)return sample(outbound,since/outbound.time);
    if(clock>=bird.escape.returnAt&&!bird.escape.returning){
      if(nearestWalker(outbound.from))bird.escape.returnAt=clock+1600;
      else bird.escape.returning=true;
    }
    const elapsed=clock-bird.escape.returnAt;
    if(elapsed<0)return {...site,mode:site.kind==="ground"?"peck":"perch",turn:heading(site,outbound.from),spread:0};
    if(elapsed<outbound.time)return sample({...outbound,from:site,to:outbound.from},elapsed/outbound.time);
    bird.offset=phase-(bird.escape.returnAt+outbound.time);
    bird.escape=null;bird.calmUntil=clock+1100;
    return null;
  }

  function instance(mesh,base,tint,x,y,z,sx,sy,sz,pitch=0,yaw=0,roll=0){
    part.position.set(x,y,z);part.rotation.set(pitch,yaw,roll);part.scale.set(sx,sy,sz);part.updateMatrix();
    matrix.multiplyMatrices(base,part.matrix);
    const index=mesh.count++;
    mesh.setMatrixAt(index,matrix);mesh.setColorAt(index,color.setHex(tint));
  }
  function jointAt(x,y,z,pitch,yaw,roll){
    joint.position.set(x,y,z);joint.rotation.set(pitch,yaw,roll,'YXZ');joint.updateMatrix();
    return attached.multiplyMatrices(root.matrix,joint.matrix);
  }
  function paint(bird,pose,clock,seconds,{body,parts}){
    const coat=species[bird.kind],magpie=bird.kind==="magpie",walk=pose.mode==="walk",air=pose.mode==="flight";
    const stride=clock*.012+bird.home.x,peck=pose.mode==="peck"?Math.max(0,Math.sin(clock*.008+bird.home.y))**8:0;
    const step=walk?Math.sin(stride):0,flap=air?Math.sin(clock*(magpie?.036:.048)+bird.home.y)*pose.spread:0;
    const turn=bird.angle==null?0:modulo(pose.turn-bird.angle+Math.PI,Math.PI*2)-Math.PI;
    bird.angle=bird.angle==null?pose.turn:bird.angle+turn*(1-Math.exp(-14*seconds));
    root.position.set(kit.wx(pose.x),pose.height+(walk?Math.abs(step)*.018:0)-peck*.045,kit.wz(pose.y));
    root.rotation.set(air?-.055+flap*.035:0,bird.angle,air?flap*.07:0);
    root.scale.setScalar(bird.size);root.updateMatrix();
    const base=root.matrix;
    const skin=parts[bird.kind];
    instance(skin.trunk,base,0xffffff,0,0,0,1,1,1);
    instance(skin.tail,base,0xffffff,0,.185,-.18,1,1,1,.10+step*.04);
    const head=jointAt(0,.286,.126,.98*peck+.11*step,0,0);
    instance(skin.head,head,0xffffff,0,0,0,1,1,1);
    for(const side of [-1,1]){
      instance(body,head,coat.eye,side*.071,.056,.068,.017,.016,.018);
      instance(body,head,0x1b1818,side*.081,.057,.071,.009,.012,.012);
      instance(body,head,0xfffefa,side*.088,.062,.076,.0038,.0038,.0038);
    }
    for(const side of [-1,1]){
      const offset=step*side*.058,fold=1-pose.spread;
      if(!air||pose.spread<.65){
        instance(body,base,coat.feet,side*.060,.065,-.018+offset,.011,.052,.011);
        instance(body,base,coat.feet,side*.060,.019,.016+offset,.014,.009,.04);
        for(const toe of [-1,1])instance(body,base,coat.feet,side*.060+toe*.015,.018,.011+offset,.007,.008,.034,0,toe*.56);
      }
      const wing=jointAt(side*(.086+(magpie?.015:.031)*fold),.213,.099*fold-.021,-fold*1.12,side*(.10+fold*1.445),side*flap*.91);
      const width=.672+pose.spread*.328;
      instance(side<0?skin.left:skin.right,wing,0xffffff,0,0,0,width,1-.34*fold,1-.46*fold);
    }
  }

  function updateFlock(flock,viewer,clock,seconds,check,nearby){
    const {members,meshes}=flock;
    for(const mesh of meshes.batches)mesh.count=0;
    for(const [index,bird] of members.entries()){
      bird.onGround=bird.soundPose=null;
      if(!nearby[bird.district]||sparse&&index%2)continue;
      let pose=bird.escape?escapePose(bird,clock):null;
      if(!pose){
        const phase=modulo(clock+bird.offset,bird.patrol.time);
        const leg=bird.patrol.legs.find(item=>phase<item.start+item.time)??bird.patrol.legs.at(-1);
        pose=sample(leg,(phase-leg.start)/leg.time);
        if(check&&pose.mode!=="flight"&&clock>=(bird.calmUntil??0)){
          const player=nearestWalker(pose);
          if(player)startEscape(bird,pose,player,clock,phase);
        }
        if(!bird.escape&&(pose.mode==="walk"||pose.mode==="peck")){
          bird.onGround=pose;bird.groundPhase=phase;
        }
      }
      bird.soundPose=pose;
      if(!viewer||(pose.x-viewer.x)**2+(pose.y-viewer.y)**2<drawRangeSquared)paint(bird,pose,clock,seconds,meshes);
    }
    for(const mesh of meshes.batches)if(mesh.count){
      mesh.instanceMatrix.needsUpdate=true;if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
    }
  }
  function update(clock,seconds,actors=[]){
    if(!parent.visible)return;
    groundAt=clock;groundSnapshot=undefined;
    const viewer=actors[0],check=clock>=checkAt;
    if(check){
      checkAt=clock+135;
      walkers=actors.filter(player=>!isInsideMuseum(player.x,player.y))
        .map(player=>({x:player.x,y:player.y,height:floor(player),running:player.running}));
    }
    // Begin displaying nearby flocks while the walker approaches their district.
    const nearby={deoksugung:nearFlocks(viewer,deoksugungBounds),gyeongbokgung:nearFlocks(viewer,gbBounds),
      plaza:plaza.meshes&&nearFlocks(viewer,plazaBounds)};
    for(const flock of expanded)if(flock.meshes)nearby[flock.id]=nearFlocks(viewer,flock.bounds);
    updateFlock(palaces,viewer,clock,seconds,check,nearby);
    if(plaza.meshes)updateFlock(plaza,viewer,clock,seconds,check,nearby);
    for(const flock of expanded)if(flock.meshes)updateFlock(flock,viewer,clock,seconds,check,nearby);
  }
  const census=()=>({deoksugung:palaces.members.filter(bird=>bird.district==="deoksugung").length,
    gyeongbokgung:palaces.members.filter(bird=>bird.district==="gyeongbokgung").length,plaza:plaza.members.length,
    touring:palaces.members.filter(bird=>bird.patrol.legs.some(leg=>leg.mode==="flight"&&distance(leg.from,leg.to)>20)).length,
    ...Object.fromEntries(expanded.map(flock=>[flock.id,flock.members.length]))});
  const setSparse=value=>{sparse=Boolean(value);};
  return {update,setSeed,groundTargets,soundSource,scare,census,setSparse,populate,
    get needsPopulation(){return needsPopulation();},loadNorth,loadPlaza,loadExpansion};
}
