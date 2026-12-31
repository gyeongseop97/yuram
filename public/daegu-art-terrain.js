import {paintLots} from "./daegu-park-art.js";
import * as T from "three";
import {transitStops} from "./daegu-transit.js";
import {clearRidge} from "./daegu-apsan.js";
import {stage,cableBase,cableTop} from "./daegu-sites.js";
import {paintOutdoors,bankCanopies} from "./daegu-outdoors.js";
import {paintRail} from "./daegu-rail-details.js";
import {paintCulture} from "./daegu-culture.js";
import {paintStreets} from "./daegu-districts.js";
import {grade} from "./daegu-grade.js";
import {clearWest} from "./daegu-water.js";
import {underDeck} from "./daegu-overpass.js";
import {addWalkways} from "./daegu-sidewalk-scene.js";
import {paintDasaMerge} from "./daegu-dasa-merge.js";
import {riverPaving} from "./daegu-levee-scene.js";
import {cafePaving} from "./daegu-river-cafe-scene.js";
import {stopPaving} from "./daegu-dalgu-scene.js";
import {dasaPaving} from "./daegu-dasa.js";
import {bankTile,splitBank} from "./daegu-embankment.js";
import {paintDistrict,downtown,pavingJoints} from "./daegu-paving.js";
import {pavingSwatch,roadGrain,wetAsphalt} from "./daegu-paving-materials.js";
import {dressGround} from "./ground-texture.js";
import {SIZE} from "./daegu-art-grid.js";
import {roads as cityRoads} from "./daegu-layout.js";
import {createDaeguRoadClearance} from "./daegu-road-clearance.js";
import {lanePlan,paintLanes,seongseoSidewalk,tagPaint,paintRect} from "./daegu-lanes.js";
import {addLaneMarkings} from "./daegu-lane-markings.js";
import {distantCrown} from "./lowpoly-trees.js";
import {randomSeed} from "./gyeongju-mesh.js";
import {openGround} from "./daegu-duryu.js";
import {waterLight,waterSkyShader,pondWater,tickWater} from "./water-shader.js";
import {lakeWake} from "./daegu-wake.js";

const wet=p=>p.kind==="lake"||p.kind==="river";
const rect=p=>[{x:p.x-p.w/2,z:p.z-p.d/2},{x:p.x+p.w/2,z:p.z-p.d/2},
  {x:p.x+p.w/2,z:p.z+p.d/2},{x:p.x-p.w/2,z:p.z+p.d/2}];
let maskCanvas;
function canvas(size){
  const cv=document.createElement("canvas");cv.width=cv.height=size;return cv;
}
function swatch(color,kind){
  const cv=canvas(128),g=cv.getContext("2d");
  const rng=randomSeed(947),image=g.createImageData(128,128),rgb=new T.Color(color).convertLinearToSRGB();
  for(let i=0;i<image.data.length;i+=4){
    const grain=(rng()-.5)*(kind==="grass"?27:14),data=image.data;
    data[i]=rgb.r*255+grain;data[i+1]=rgb.g*255+grain;data[i+2]=rgb.b*255+grain;data[i+3]=255;
  }
  g.putImageData(image,0,0);
  if(kind==="pavers"||kind==="timber"){
    g.strokeStyle=kind==="pavers"?"rgba(83,69,60,.39)":"rgba(77,54,36,.5)";
    g.beginPath();g.lineWidth=1;
    for(let j=.5;j<128;j+=kind==="pavers"?8:4){
      g.moveTo(0,j);g.lineTo(128,j);
      if(kind==="pavers"){g.moveTo(j,0);g.lineTo(j,128);}
    }
    g.stroke();
  }
  return cv;
}

function tileset(){
  return {grass:swatch(0xa4b678,"grass"),forest:swatch(0x678956,"grass"),walk:pavingSwatch("walk"),street:pavingSwatch("street"),
    trail:swatch(0xc39b72,"timber"),park:swatch(0x86ae65,"grass"),plaza:swatch(0xc9bba8,"pavers")};
}

// Ground colours remain visible at distance. Raised granite kerbs and
// pavers follow the near mesh and share its streaming lifetime.
function pavement(tile,px,samples){
  const cv=canvas(px),scale=px/SIZE,close=scale>=4;
  // Keep a readable backing store for shoreline tiles. Their alpha is
  // also sampled by lane paint, footstep and shoreline masks.
  const g=cv.getContext("2d",{willReadFrequently:close&&tile.parks.some(wet)});
  const u=tile.x-SIZE/2,v=tile.z-SIZE/2;
  const paint=(name,fallback)=>close?g.createPattern(samples[name],"repeat"):fallback;
  const paving=paint("walk","#c9bcae"),wood=paint("trail","#c39b72");
  const asphalt=paint("street","#60666c"),park=paint("park","#86ae65");
  const centre=Math.abs(tile.x)<510&&Math.abs(tile.z)<620;
  const forest=grade(tile.x,tile.z)>62&&tile.lots.length<6;
  const urban=centre||tile.lots.length>=11||tile.parks.some(p=>p.name==="동대구역 광장");
  g.fillStyle=urban?paint("plaza","#c9bba8"):forest?paint("forest","#678956"):paint("grass","#a4b678");g.fillRect(0,0,px,px);
  g.lineJoin="round";g.lineCap="round";
  function boundary(p){
    const pts=p.points?.length?p.points:rect(p);
    g.beginPath();g.moveTo((pts[0].x-u)*scale,(pts[0].z-v)*scale);
    for(let i=1;i<pts.length;i++)g.lineTo((pts[i].x-u)*scale,(pts[i].z-v)*scale);
    g.closePath();
  }
  for(const p of tile.parks){
    if(wet(p))continue;
    boundary(p);
    g.fillStyle=p.kind==="plaza"?paving:p.kind==="hill"?paint("forest","#678956"):park;g.fill();
  }
  if(tile.x<-11240&&tile.x>-12100&&tile.z>1450&&tile.z<3140)dasaPaving(g,u,v,scale,SIZE);
  if(tile.x<-11240&&tile.x>-12100&&tile.z>2820&&tile.z<3600)riverPaving(g,u,v,scale,tile);
  let water=false;
  for(const p of tile.parks){
    if(!wet(p))continue;
    water=true;
    boundary(p);g.strokeStyle=p.kind==="lake"?wood:"#96a176";
    g.lineWidth=(p.kind==="lake"?6.1:4.6)*scale;g.stroke();
    // A continuous cutout in the bank allows the shared reflective water
    // material below to follow surveyed bends and islands, even at low LOD.
    g.globalCompositeOperation="destination-out";
    g.fillStyle="#000";g.fill();g.globalCompositeOperation="source-over";
  }
  let hasAggregate=false;
  function line(l,width,color,offset=0,start=0,end=l.len){
    const {a,dx,dz,len}=l;
    const x=(a.x-u+offset*dz/len)*scale,z=(a.z-v-offset*dx/len)*scale;
    const step=scale/len;
    g.beginPath();g.moveTo(x+dx*step*start,z+dz*step*start);g.lineTo(x+dx*step*end,z+dz*step*end);
    g.lineWidth=width*scale;g.strokeStyle=color;g.stroke();
    // The terrain is opaque above its .5 cutout threshold. Tag exposed
    // asphalt with .75 alpha; paint on top of it restores opaque pixels.
    if(scale>=6&&color===asphalt){
      hasAggregate=true;
      g.globalCompositeOperation="destination-out";
      g.strokeStyle="rgba(0,0,0,.25)";g.stroke();
      g.globalCompositeOperation="source-over";
    }else if(width<.25)tagPaint(g);   // 가는 선은 노면 도료다: 줄눈을 긋지 않게 표시해 둔다.
  }
  const roads=tile.roads.filter(l=>!l.road.deck&&!underDeck(l));
  // Continuous paving across the elevated forecourt, taxi access and
  // platforms. Asphalt, walking routes and road markings go on top.
  if(Math.abs(tile.x-2852)<182&&Math.abs(tile.z+1100)<295){
    g.save();g.scale(scale,scale);g.translate(-u,-v);
    g.beginPath();
    for(const [x,z] of [[2781,-1303],[2847,-1312],[2868,-1240],[2917,-1213],
      [2936,-1177],[2942,-933],[2893,-895],[2775,-891],[2781,-954],
      [2774,-1088],[2781,-1172],[2808,-1202]])g.lineTo(x,z);
    g.closePath();g.clip();
    g.fillStyle="#bcbab2";g.fillRect(2760,-1320,200,450);
    g.lineWidth=.08;g.strokeStyle="#a9a8a1";g.beginPath();
    for(let x=2770;x<2960;x+=2.4){g.moveTo(x,-1320);g.lineTo(x,-870);}
    for(let z=-1320;z< -870;z+=2.4){g.moveTo(2760,z);g.lineTo(2960,z);}
    g.stroke();g.lineWidth=.54;g.strokeStyle="#909592";g.beginPath();
    for(let z=-1320;z< -870;z+=12){g.moveTo(2760,z);g.lineTo(2960,z);}
    g.stroke();g.restore();
  }
  // Shopfronts along the short village approach open onto paved shoulders.
  // Do not pave through the fields south of the mountain road.
  if(tile.x<-11590&&tile.x>-12200&&tile.z>2770&&tile.z<3050){
    g.save();g.beginPath();
    g.rect((-12038-u)*scale,(2860-v)*scale,333*scale,98*scale);g.clip();
    for(const l of roads)if(l.road.name==="강정본길")line(l,l.width+8.6,paving);
    g.restore();
  }
  for(const l of roads){
    const type=l.road.kind;
    if(l.road.tunnel)line(l,l.width+2.2,"#878b8a");
    else if(type==="street")line(l,l.width+2*seongseoSidewalk(l.road,l.a,l.width),paving);
    else if(type!=="walk")line(l,l.width,type==="trail"?wood:"#b3afa4");
  }
  for(const l of roads){
    if(l.road.kind!=="walk"||l.road.finish)continue;
    line(l,l.width,paving);
    if(l.width<5||scale<1.5)continue;
    if(l.first||l.last){
      const h=l.width*.25;
      if(l.first)line(l,l.width,"#b7745b",0,0,Math.min(l.len,h));
      if(l.last)line(l,l.width,"#b7745b",0,Math.max(0,l.len-h),l.len);
    }
    line(l,.65,"#777875");
    for(const s of [-1,1])line(l,.10,"#e4b64e",s*.43);
  }
  stopPaving(g,tile,u,v,scale);
  // Carriageways cover paths that cross them. The same width drives both
  // the dashed white lane markings and the traffic simulation.
  if(Math.abs(tile.x-2840)<160&&Math.abs(tile.z+1120)<198){
    for(const l of roads)if(l.road.taxiBay){
      line(l,l.width,asphalt);
      for(const side of [-1,1])line(l,.115,side<0?"#e3b251":"#f2ebd7",side*(l.width/2-.12));
    }
    // Rental apron between the east taxi loop and the northbound lanes.
    g.save();g.scale(scale,scale);g.translate(-u,-v);g.translate(2863.1,-1104);g.rotate(.091);
    g.fillStyle="#737b7f";g.fillRect(-3,-10,6,14);
    g.strokeStyle="#f3edda";g.lineWidth=.14;
    g.beginPath();g.moveTo(-1.64,3.1);g.lineTo(-1.64,-3);g.lineTo(1.64,-3);g.lineTo(1.64,3.1);g.stroke();tagPaint(g);
    g.restore();
  }
  for(const l of roads){
    const plan=lanePlan(l.road);
    if(l.road.kind==="alley"&&l.a.x< -11300&&l.a.x> -12150&&l.a.z>2010&&l.a.z<3150&&
      (l.road.name==="강정본길"||l.road.name==="대실역남로4길"||!l.road.name&&l.a.z>2825)){
      const w=l.width-.22;
      line(l,w,asphalt);
      if(w>4.8){
        line(l,.104,"#e4b84f");
        for(const side of [-1,1])line(l,.097,"#e4e2d6",side*(w*.5-.15));
      }
    }
    if(plan)line(l,plan.width,asphalt);
  }
  // Red high-friction surface inside the west bridge junction. Follow the
  // oblique crossing and leave the three approaches and zebra unobstructed.
  if(tile.x< -11240&&tile.x> -11450&&tile.z>1530&&tile.z<1750){
    g.save();g.scale(scale,scale);g.translate(-u,-v);
    g.fillStyle="rgba(155,53,66,.68)";
    g.beginPath();
    for(const [x,z] of [[-11347,1617],[-11327,1626],[-11326,1650],
      [-11329,1663],[-11348,1655],[-11353,1643]])g.lineTo(x,z);
    g.closePath();g.fill();
    g.restore();
  }
  // 가장 가까운 타일의 차선은 어느 품질에서든 또렷한 면으로 따로 그린다(낮은 품질의 4 칸/m 그림으로는 선이 뭉개진다).
  const marks=scale>=3.9?new Set():null;
  paintLanes(g,roads,u,v,scale,marks);
  if(tile.x< -11270&&tile.x> -11460&&tile.z>1750&&tile.z<1940)paintDasaMerge(g,u,v,scale,asphalt);
  // A motorway segment can have one end on the ground many metres
  // outside the tunnel. Its paint must not run across the road below it.
  const tunnels=roads.filter(l=>l.road.tunnel||l.road.tunnelApproach);
  if(tunnels.length){
    for(const l of tunnels){
      line(l,l.width,asphalt);
      if(l.road.kind==="alley"){
        line(l,.105,"#e5b64d");
        for(const side of [-1,1])line(l,.10,"#f0eee4",side*(l.width/2-.16));
      }
    }
    paintLanes(g,tunnels,u,v,scale,marks);
  }
  // The shared footway across the station bus islands is on a bridge,
  // where automatic junction crossings are deliberately suppressed.
  if(Math.abs(tile.x-2840)<114&&Math.abs(tile.z+1123)<84){
    g.save();g.scale(scale,scale);g.translate(-u,-v);
    const path=cityRoads[11147].points;
    for(const p of path.slice(1,-1)){
      const r=[5746,8116,8115,5738].map(i=>cityRoads[i]).find(r=>r.points.some(q=>q.x===p.x&&q.z===p.z));
      if(!r)continue;
      const half=r.width/2;
      g.save();g.translate(p.x,p.z);g.rotate(.078);
      g.fillStyle="#f4f0e6";
      for(let x=.45-half;x<half-.27;x+=.84)paintRect(g,x,-1.86,.414,3.72);
      paintRect(g,.15-half,p.x<2835?-3.3:2.97,2*half-.3,.33);
      g.restore();
    }
    g.restore();
  }
  if(tile.x<-11870&&tile.x>-12090&&tile.z>2840&&tile.z<3040)cafePaving(g,u,v,scale);
  // The east forecourt is painted by paintRail, clear of Dongdaegu-ro.
  paintDistrict(g,tile,u,v,scale);
  paintOutdoors(g,tile,u,v,scale);
  paintRail(g,tile,u,v,scale);
  paintCulture(g,tile,u,v,scale);
  paintStreets(g,tile,u,v,scale);
  paintLots(g,tile,u,v,scale);
  // Bake shelter paving into the ground, so it follows the road grade.
  for(const q of transitStops){
    if(q.kind!=="bus"||Math.abs(tile.x-q.x)>SIZE/2+6||Math.abs(tile.z-q.z)>SIZE/2+6)continue;
    g.save();g.translate((q.x-u)*scale,(q.z-v)*scale);g.rotate((90+q.heading)*Math.PI/180);
    g.fillStyle=paving;g.fillRect(-4*scale,-1.75*scale,8*scale,3.33*scale);
    g.scale(scale,scale);
    g.fillStyle="#dcb541";g.fillRect(-3.55,1.196,7.1,.221);
    g.fillStyle="#938878";
    for(let i=-4;i<=4;i++)g.fillRect(i*.8,-1.75,.038,2.8);
    g.restore();
  }
  if(Math.hypot(tile.x-stage.x,tile.z-stage.z)<SIZE){
    g.save();g.translate((stage.x-u)*scale,(stage.z-v)*scale);g.rotate(-stage.yaw);g.scale(scale,scale);
    const colors=["#728fb6","#70acaa","#ce885d","#c9ad63","#b96674","#8583a6"];
    for(let j=-5;j<=5;j++)for(let i=-6;i<=6;i++){
      if(Math.hypot(i,j)>5.8)continue;
      g.fillStyle=colors[((i+7)*7+(j+5)*11)%6];g.fillRect(i*.92-.46,j*.82-.41,.915,.815);
    }
    g.restore();
  }
  // 또렷한 면으로 따로 그릴 차선은, 차선을 그린 뒤에 다른 포장이 덮지 않은 자리에만 놓는다.
  // 그 자리에는 알파를 7% 낮춘 표시가 남아 있다(daegu-lanes.js 의 tagRoute). 그림을 절반 크기로 줄여 알파만 읽는다.
  //   표시가 남은 자리: 아스팔트 위 178, 그 밖의 포장 위 237 안팎.  덮인 자리: 새로 깐 아스팔트 191, 새 포장 255.
  let exposed=null;
  if(marks?.size){
    const n=px>>1,small=(maskCanvas??=canvas(n));
    if(small.width!==n)small.width=small.height=n;
    const m=small.getContext("2d",{willReadFrequently:true});
    m.globalCompositeOperation="copy";m.drawImage(cv,0,0,n,n);
    const data=m.getImageData(0,0,n,n).data,alpha=new Uint8Array(n*n),per=scale/2;
    for(let i=0,p=3;i<alpha.length;i++,p+=4)alpha[i]=data[p];
    exposed=(x,z)=>{
      const i=Math.floor((x-u)*per),j=Math.floor((z-v)*per);
      if(i<0||j<0||i>=n||j>=n)return true;
      const a=alpha[j*n+i];
      return a>=128&&a<245&&!(a>=185&&a<=197);
    };
  }
  const map=new T.CanvasTexture(cv);
  map.anisotropy=close?8:2;map.colorSpace=T.SRGBColorSpace;
  return {water,map,hasAggregate,marks,exposed};
}

export function terrain(tile,step){
  if(tile.x<-11240&&tile.x>-12100&&tile.z>2820&&tile.z<3600&&step>3)step=Math.max(3,step/2);
  const raised=bankTile(tile.x-SIZE/2,tile.z-SIZE/2);
  if(raised)step=step===3?1:step<=6?3:step<=12?6:12;
  const n=SIZE/step,s=n+1,count=s*s,worldU=tile.x-SIZE*.5,worldV=tile.z-SIZE*.5;
  const pos=new Float32Array((count+4*n)*3),uv=new Float32Array((count+4*n)*2),idx=[];
  for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){
    const x=worldU+i*step,z=worldV+j*step,a=j*s+i;
    pos[a*3]=x;pos[a*3+1]=grade(x,z)-(x>3420&&x<4220&&z< -2990?Math.min(4,(-2990-z)*.18):0);pos[a*3+2]=z;
    uv[a*2]=i/n;uv[a*2+1]=1-j/n;
    if(i<n&&j<n)idx.push(a,a+s,a+s+1,a,a+s+1,a+1);
  }
  // Skirts cover only the differences between adjacent levels. Pixel and
  // mesh detail can change independently without hairline cracks.
  const ring=[];
  for(let i=0;i<n;i++)ring.push(i);
  for(let i=0;i<n;i++)ring.push(i*s+n);
  for(let i=0;i<n;i++)ring.push(count-1-i);
  for(let i=0;i<n;i++)ring.push((n-i)*s);
  for(let i=0;i<ring.length;i++){
    const next=(i+1)%ring.length,a=ring[i],b=ring[next],c=count+i,d=count+next;
    for(let j=0;j<3;j++)pos[c*3+j]=pos[a*3+j]-(j===1?Math.max(3,step*.58):0);
    uv[2*c]=uv[2*a];uv[2*c+1]=uv[2*a+1];
    idx.push(a,b,c,c,b,d);
  }
  const g=new T.BufferGeometry();
  const verts=raised?splitBank(pos,uv,idx,count):{pos,uv};
  g.setAttribute("position",new T.BufferAttribute(verts.pos,3));
  g.setAttribute("uv",new T.BufferAttribute(verts.uv,2));g.setIndex(idx);g.computeVertexNormals();
  const normal=g.attributes.normal;
  // Skirt normals must not darken the horizontal seams between ground tiles.
  for(const a of ring)normal.setXYZ(a,0,1,0);
  g.computeBoundingSphere();
  return g;
}

const scales={high:[1152,288,96,48],medium:[864,216,72,36],low:[576,144,72,36]};
// Wide rivers span many more pixels at grazing angles than a garden
// pond. Broaden ripples in the distance instead of sampling tiny bright
// glints hundreds of metres away. The two banks share one water level.
// A small repeating, mipmapped slope field. Skewed layers have different
// wavelengths and drift, so there is no standing grid across the reservoir.
function riverSlopes(){
  const size=128,data=new Uint8Array(size*size*2);
  let seed=968124;
  for(let i=0;i<data.length;i++){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    data[i]=seed>>>24;
  }
  const tex=new T.DataTexture(data,size,size,T.RGFormat);
  tex.wrapS=tex.wrapT=T.RepeatWrapping;
  tex.generateMipmaps=true;tex.magFilter=T.LinearFilter;
  tex.minFilter=T.LinearMipmapLinearFilter;tex.needsUpdate=true;
  return tex;
}
function riverWater(){
  return new T.ShaderMaterial({
    fog:true,uniforms:{slopeMap:{value:riverSlopes()},...waterLight(T),...T.UniformsUtils.clone(T.UniformsLib.fog),clock:{value:0},night:{value:0}},
    vertexShader:`
      varying vec3 world;
      #include <fog_pars_vertex>
      void main(){
        world=(modelMatrix*vec4(position,1.)).xyz;
        vec4 mvPosition=viewMatrix*vec4(world,1.);
        gl_Position=projectionMatrix*mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader:`
      varying vec3 world;
      uniform float clock,night;
      uniform sampler2D slopeMap;
      ${waterSkyShader}
      #include <fog_pars_fragment>
      void main(){
        vec3 eye=cameraPosition-world;
        vec2 p=world.xz+vec2(11500.,-2460.);
        float t=clock*.035;
        float range=length(eye);
        vec3 view=eye/max(.01,range);
        vec2 p0=p-breeze.xy*.055;
        vec2 current=texture2D(slopeMap,p0*vec2(.0011,.0028)+vec2(.13,-.22)*t*.06).rg-.5;
        vec2 uv=mat2(.861,.508,-.508,.861)*p0;
        vec2 wave=texture2D(slopeMap,uv*vec2(.006,.020)+current*.004+vec2(-.09,.15)*t).rg-.5;
        float nearField=1.-smoothstep(28.,165.,range);
        vec2 detail=vec2(0.);
        if(surfaceTier>.5){
          detail=texture2D(slopeMap,(p0.yx+.32*current)*vec2(.021,.067)+vec2(.09,-.28)*t).rg-.5;
        }
        float wind=clamp(.55+.28*breeze.z+.21*breeze.w,.54,1.25);
        vec2 slope=(.009*current+.041*wave+.068*detail*nearField)*wind;
        vec3 normal=normalize(vec3(slope.x,1.,slope.y));
        vec3 ray=reflect(-view,normal);
        float facing=clamp(dot(normal,view),0.,1.);
        float fres=.115+.53*pow(1.-facing,3.8);
        vec3 deep=mix(vec3(.026,.111,.119),vec3(.006,.019,.027),night);
        // Sample broad sky colour on the undisturbed plane. A sharp cloud
        // reflected separately by every tiny wave looks like bright holes.
        vec3 sky=waterSkyRay(reflect(-view,normalize(vec3(.29*slope.x,1.,.29*slope.y))));
        vec3 tint=mix(deep,sky,fres);
        float shine=max(0.,dot(ray,sunDir));
        tint+=sunTint*(.056*pow(shine,25.)+(.12+.23*nearField)*pow(shine,280.));
        tint+=vec3(.025,.044,.049)*(wave.x+detail.x*nearField)*(.9-.7*night);
        gl_FragColor=vec4(tint,1.);
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`
  });
}
// Both lakes have level banks. Give each a shoreline of its own so even
// a missing ground texture cannot expose a water sheet under a street.
export function lakeGeometry(pool){
  const shape=new T.Shape(pool.points.map(({x,z})=>new T.Vector2(x,-z)));
  const geometry=new T.ShapeGeometry(shape).rotateX(-Math.PI/2);
  geometry.computeBoundingSphere();
  return geometry;
}

export function terrainTiles(parent,kit){
  const lakes=new Map();
  const samples=tileset(),wetMaterial=pondWater(T,true),river=riverWater(),waterMats=[wetMaterial,river];
  const riverTile=new T.PlaneGeometry(SIZE,SIZE).rotateX(-Math.PI/2);
  const updateWake=lakeWake(T,wetMaterial);
  const active=new Map(),todo=[];
  const canopy=distantCrown(T),leaf=new T.MeshStandardMaterial({roughness:1,flatShading:true,vertexColors:true});
  const lanes=createDaeguRoadClearance(cityRoads),allPaths={accept:()=>true};
  // Uninhabited ridges and large parks seen across the lake and from the lift.
  // Skip streets, structures and shorelines. Near trees have their own meshes.
  function grove(tile,m){
    const park=tile.parks.find(p=>p.kind==="hill"||p.kind==="park");
    const bank=bankCanopies(tile);
    if(!bank?.length&&!park&&(tile.lots.length>=6||grade(tile.x,tile.z)<62))return;
    const rng=randomSeed(Math.abs(tile.key)+918),obj=new T.Object3D(),tint=new T.Color();
    const trees=new T.InstancedMesh(canopy,leaf,bank?.length||96);
    let n=0;
    // Opposite-bank silhouettes use the very same tree anchors as the
    // nearby meshes. No random background trees on the deck or in water.
    if(bank?.length)for(const {x,z} of bank){
      if(!lanes.isClear(x,z,3.25))continue;
      obj.position.set(x,grade(x,z)+2.21,z);
      obj.rotation.y=rng()*6;
      obj.scale.set(2.7,3.1+rng()*1.1,2.7);obj.updateMatrix();
      trees.setMatrixAt(n,obj.matrix);
      trees.setColorAt(n++,tint.setHSL(.239+rng()*.081,.39,.135+rng()*.114));
    }else for(let i=0;i<96;i++){
      const x=tile.x+(rng()-.5)*SIZE,z=tile.z+(rng()-.5)*SIZE;
      if(clearWest(x,z))continue;
      if(park&&(park.has?!park.has(x,z):Math.abs(x-park.x)>park.w*.5||Math.abs(z-park.z)>park.d*.5)||openGround(x,z))continue;
      const t=(x-cableBase.x)/(cableTop.x-cableBase.x);
      if(clearRidge(x,z)||t>-.03&&t<1.03&&Math.abs(z-cableBase.z-t*(cableTop.z-cableBase.z))<10)continue;
      if(tile.walls.some(({b})=>Math.hypot(x-b.x,z-b.z)<Math.hypot(b.w,b.d)/2+4))continue;
      if(tile.parks.some(p=>wet(p)&&p.has(x,z)))continue;
      const r=2.8+rng()*2.9;
      if(!lanes.isClear(x,z,r*1.2,allPaths))continue;
      obj.position.set(x,grade(x,z)+r*.42,z);
      obj.rotation.y=rng()*6;
      obj.scale.set(r,r*(1+rng()*.59),r);obj.updateMatrix();
      trees.setMatrixAt(n,obj.matrix);
      trees.setColorAt(n++,tint.setHSL(.24+rng()*.11,.33+rng()*.22,.091+rng()*.117));
    }
    trees.count=n;
    if(n){trees.computeBoundingSphere();m.userData.grove=trees;m.add(trees);}
  }
  function release(tile){
    const m=active.get(tile.key);if(!m)return;
    m.userData.releaseWalks?.();
    m.userData.lanePaint?.dispose();
    m.removeFromParent();m.userData.grove?.dispose();m.geometry.dispose();m.material.map.dispose();m.material.dispose();
    active.delete(tile.key);
  }
  function publish(tile,level,mode){
    const px=scales[mode][level];
    const {map,water,hasAggregate,marks,exposed}=pavement(tile,px,samples);
    const g=terrain(tile,[3,6,12,24][level]);
    // Dry tiles use alpha for paint classification only. Avoid discarding
    // their fragments so early depth rejection works behind buildings.
    const mat=new T.MeshStandardMaterial({map,roughness:.94,alphaTest:water?.5:0,side:T.DoubleSide});
    if(level===0&&downtown(tile))mat.onBeforeCompile=pavingJoints;
    if(hasAggregate)roadGrain(mat,SIZE);
    else if(level<=1)wetAsphalt(mat,".57*(1.-smoothstep(.028,.098,diffuseColor.g-max(diffuseColor.r,diffuseColor.b)))");
    // 가까운 타일의 풀밭에는 모든 도시가 함께 쓰는 풀 결을 입힌다. 타일 그림에서 풀빛인 자리만 고른다.
    if(level<=1)dressGround(mat,"meadow",{mask:"smoothstep(.03,.085,diffuseColor.g-max(diffuseColor.r,diffuseColor.b))"});
    const m=new T.Mesh(g,mat);m.matrixAutoUpdate=false;m.receiveShadow=true;
    m.userData.terrainDetail=px;
    // Shade the large multisampled terrain after solid facades and vehicles,
    // before the sky. Transparent objects still get the full ground depth.
    if(!water)m.renderOrder=1;
    if(level>=2)grove(tile,m);
    if(water&&tile.x<-9400){
      const waterPlane=new T.Mesh(riverTile,river);
      waterPlane.position.set(tile.x,-33.14,tile.z);
      m.add(waterPlane);
    }else if(water&&tile.parks.some(p=>p.kind==="river")){
      const lake=new T.Mesh(g,wetMaterial);lake.position.y=-.13;
      // The sheet follows the ground; the mirror needs the one level the water itself lies at.
      const pool=tile.parks.find(wet),rim=pool.points?.length?pool.points:[pool];
      lake.userData.waterLevel=grade(rim.reduce((sum,q)=>sum+q.x,0)/rim.length,rim.reduce((sum,q)=>sum+q.z,0)/rim.length);
      m.add(lake);
    }
    release(tile);
    if(level===0)addWalkways(tile,m);
    if(marks?.size)addLaneMarkings(tile,m,marks,exposed);
    active.set(tile.key,m);parent.add(m);
  }
  function plan(tiles,mode){
    for(const sheet of lakes.values())sheet.visible=false;
    for(const tile of tiles)for(const pool of tile.parks){
      if(pool.kind!=="lake")continue;
      let sheet=lakes.get(pool);
      if(!sheet){
        sheet=new T.Mesh(lakeGeometry(pool),wetMaterial);
        sheet.position.y=grade(pool.x,pool.z)-.13;
        sheet.name=pool.name;
        lakes.set(pool,sheet);parent.add(sheet);
      }
      sheet.visible=true;
    }
    const keep=new Set(tiles.map(t=>t.key));
    for(const key of active.keys())if(!keep.has(key))release({key});
    todo.length=0;
    for(const tile of tiles){
      const d=tile.prefetch??tile.distance;
      const m=active.get(tile.key),prev=m?.userData.terrainDetail;
      // Preserve full kerbs and contact meshes across the next turn.
      // Larger exit radii prevent repeated disposal near a tile boundary.
      const level=d<(prev===scales[mode][0]?82:60)**2?0:
        d<(prev>=scales[mode][1]?207:181)**2?1:d<(prev>=scales[mode][2]?465:432)**2?2:3;
      const px=scales[mode][level];
      if(m?.userData.terrainDetail!==px)todo.push({tile,level,mode,priority:!m&&d<195**2?0:1});
    }
    todo.sort((a,b)=>a.priority-b.priority||(a.tile.prefetch??a.tile.distance)-(b.tile.prefetch??b.tile.distance));
  }
  function update(time,night,state,eye,quality){
    updateWake(state,eye,quality);
    tickWater(waterMats,time,night);
    const stop=performance.now()+2.4;
    while(todo.length){
      const {tile,level,mode}=todo[0];
      if(tile.distance>23**2&&performance.now()>=stop)break;
      todo.shift();publish(tile,level,mode);
    }
  }
  // 발밑이 무엇인지. 타일에는 풀·길·광장이 한 장에 그려져 있으므로, 그 그림을 작게 한 번 더 그려 색으로 가린다.
  const feels=new Map(),FEEL_PX=288,feelNames=[null,"grass","stone","asphalt","wood"];
  function feel(tile,x,z){
    let chart=feels.get(tile.key);
    if(!chart){
      const picture=pavement(tile,FEEL_PX,samples).map;
      const data=picture.image.getContext("2d").getImageData(0,0,FEEL_PX,FEEL_PX).data;
      chart=new Uint8Array(FEEL_PX*FEEL_PX);
      for(let i=0,p=0;i<chart.length;i++,p+=4){
        const r=data[p],g=data[p+1],b=data[p+2];
        // 물가는 뚫려 있다. 풀은 초록이 앞서고, 데크는 나무빛(붉은 기와 노란 기가 비슷하다),
        // 붉은 점토 블록과 밝은 면은 포장, 나머지 어두운 면은 아스팔트다(차선이 섞인 자리 포함).
        const warm=r-g,yellow=g-b;
        chart[i]=data[p+3]<128?0:g-Math.max(r,b)>10?1:
          warm>24&&yellow>24&&r-b<120&&warm>yellow*.7&&warm<yellow*1.5+12?4:
          warm>40&&r-b>60?2:r+g+b<420?3:2;
      }
      picture.dispose();
      if(feels.size>=8)feels.delete(feels.keys().next().value);
      feels.set(tile.key,chart);
    }
    const u=Math.min(FEEL_PX-1,Math.max(0,Math.floor((x-tile.x+SIZE/2)/SIZE*FEEL_PX)));
    const v=Math.min(FEEL_PX-1,Math.max(0,Math.floor((z-tile.z+SIZE/2)/SIZE*FEEL_PX)));
    return feelNames[chart[v*FEEL_PX+u]];
  }
  return {plan,update,feel,ready:tile=>active.has(tile.key)};
}
