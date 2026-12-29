import * as T from "three";
import {insideParcel} from "./daegu-parcels.js";
import {roadLines} from "./daegu-geography.js";
import {roads} from "./daegu-layout.js";
import {createDaeguRoadClearance} from "./daegu-road-clearance.js";
import {SIZE,surfaceAt} from "./daegu-art-grid.js";
import {makeRidingBike} from "./sejong-bike-model.js";
import {profile} from "./model-profiles.js";

// Surveyed centreline metres, south to north. Distances here refer to the
// bends in the way, not a straight line through the surrounding buildings.
const ways=roadLines.filter(r=>r.name==="동성로"&&r.kind==="walk");
const spine=ways.filter(r=>r.points[0].x===-175.7||r.points.at(-1).z===-172.4);
const pieces=[],props=[];
let length=0;
for(const road of spine)for(let i=1;i<road.points.length;i++){
  const a=road.points[i-1],b=road.points[i],dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz);
  if(!len)continue;
  pieces.push({x:a.x,z:a.z,dx:dx/len,dz:dz/len,len,start:length});
  length+=len;
}
function at(m,side){
  const seg=pieces.find(s=>s.start+s.len>=m);
  if(!seg)return;
  const {x,z,dx,dz,start}=seg;
  return {x:x+dx*(m-start)-dz*side,z:z+dz*(m-start)+dx*side,yaw:Math.atan2(-dx,-dz)};
}
function row(kind,offset,distances){
  for(const m of distances){
    const point=at(m,offset);
    if(point)props.push({...point,kind,m});
  }
}
// The tree pits follow the brickwork beside the granite band. The alternating
// banner standards are offset so the centreline stays clear for routed walks.
row("tree",-1.02,[25,51,82,101,125,158,181,203,230,252,286,309,333,355,386,411]);
row("music",1.05,[37,89,114,166,196,267,305,346,394]);
row("coral",1.04,[63,135,242,296,328,379,419]);
row("coral",2.61,[221]);
row("cover",.32,[30,68,103,151,187,226,258,283,316,343,381,418]);
row("drain",-2.17,[47,98,122,175,211,234,265,317,357,397]);
row("cycle",-1.44,[230]);
// The cable run steps inward through the two tight bends. Leave a full
// metre of clearance from walls along each span, including the crossarms.
function cableRun(anchors,alley=false){
  const line=anchors.map((p,i)=>({...p,kind:"wire",alley,entry:alley&&!i}));
  for(let i=0;i<line.length;i++)props.push({...line[i],next:line[i+1]});
}
cableRun([[33,-3.09],[60,-1.27],[89,-1.28],[114,-2.38],[132,-2.38],[161,-2.38],[183,-3.09]]
  .map(([m,offset])=>at(m,offset)));
row("board",3.53,[44,121,168,206,259,339,392]);

function sideStreet(kind,x,z,yaw=.11){
  props.push({kind,x,z,yaw,m:Math.round(Math.abs(x))});
}
// Dongseong-ro 5-gil, from the brick retail alley to the narrower one-way
// section. Route the overhead utilities along the north edge of the latter.
const five=roadLines.find(r=>r.name==="동성로5길"&&r.points[0].x===-11.4);
if(five){
  const [a,b]=five.points,yaw=Math.atan2(a.x-b.x,a.z-b.z);
  const along=(x,v)=>({x,z:a.z+(x-a.x)*(b.z-a.z)/(b.x-a.x)+v,yaw});
  cableRun([[-8.6,-1.57],[13.5,-2.31],[39,-2.9],[66,-2.8],[93,-1.89]].map(p=>along(...p)),true);
  for(const [kind,x,offset] of [["cone",8,5],["cone",9.5,5],["drain",2.5,1.9],["drain",11.6,1.92],
    ["drain",39.74,1.84],["cover",26.68,-1.18],["cover",54.26,.61],["cover",82.18,-.57]]){
    props.push({...along(x,offset),kind});
  }
}
sideStreet("board",-21,111.58,1.65);
sideStreet("board",-23,110.84,2.12);
sideStreet("board",-27,104.59,1.95);
sideStreet("board",-29,104.03,1.69);
sideStreet("cover",-24,107.31,1.84);
sideStreet("cover",-55,98.72,1.84);

// Side street, Dongseong-ro 6-gil. Leave stage seats and all shop entrances clear.
sideStreet("pink",.96,14.95,-.04);
sideStreet("scooter",.43,13.4,Math.PI+.22);
sideStreet("board",.94,10.23,-.25);
sideStreet("cover",-2.82,23.25);
sideStreet("drain",.62,25.8);
sideStreet("board",-6.38,32.84,.43);
sideStreet("pink",-8.1,50.73);
sideStreet("board",-8.39,40.4,.27);
sideStreet("cover",-5,48.7);
sideStreet("drain",-1.26,56.4);
sideStreet("drain",-2.05,3.78);
sideStreet("cover",-.58,-6.9);
sideStreet("pink",-2.32,-10.5);
sideStreet("board",4.08,-13.73,-.49);
sideStreet("camera",5.32,-16.29,-.785);
sideStreet("cover",1.62,-16.12);
sideStreet("drain",2.96,-15.74,-.71);
sideStreet("cycle",10.19,-25.49,-1.21);
for(const [x,z] of [[7,-23.6],[9.2,-23.94],[11.4,-24.32],[13.6,-24.54],[15.8,-24.8]])sideStreet("guard",x,z);

// Junction at Dongseong-ro 2-gil, and the approaches from Jungang-daero.
sideStreet("column",12.82,-114.96,.13);
sideStreet("cover",11.82,-112.06);
sideStreet("cover",13.72,-111.03);
sideStreet("pedestrian",20.38,-113.4,-1.39);
sideStreet("board",15.75,-111.48,-.91);
sideStreet("scooter",-48.55,-107.49,1.85);
sideStreet("board",-39.46,-108.41,-1.17);
sideStreet("board",-30.38,-109.23,-1.64);
sideStreet("cover",-51.68,-105.32);
sideStreet("drain",-47,-107.51,1.66);
sideStreet("board",-57.29,-37.97,.86);
sideStreet("cover",-56.16,-35.32,1.02);
sideStreet("drain",-60.1,-40.26,1.02);
sideStreet("cover",14.57,-174.1);
sideStreet("column",10.29,-171.45);
sideStreet("tree",6.49,-175.81);
sideStreet("cover",-142.35,180.39,.68);
sideStreet("board",-140.85,180.89,-1.32);

// Gyeongsanggamyeong-gil bends at the jewellery street. Reflective guards
// follow the two kerbs. Keep breaks at the crossing and alley entrances.
for(const dx of [-14.8,-12.35,-9.9,-7.45,-5,-2.55,2.55,5,7.45,9.9]){
  for(const s of [-1,1])sideStreet("guard",29.2+dx,-381+Math.abs(dx)*.257+s*4.28);
}
sideStreet("pedestrian",22.85,-384.42,1.82);
sideStreet("sculpture",24.61,-385.73,1.65);
sideStreet("scooter",24.86,-387.54,2.36);
sideStreet("tree",23.36,-373.35);
sideStreet("tree",30.89,-390.52);
sideStreet("pink",27.61,-387.63,1.78);
sideStreet("cover",27.15,-379.27);
sideStreet("cover",27.75,-384.55);
sideStreet("drain",34.54,-383.39,1.31);
sideStreet("drain",22.82,-375.66,1.82);
sideStreet("column",25.51,-552.72);
sideStreet("cover",22.34,-553.11);
sideStreet("cover",26.53,-537.05);
sideStreet("drain",26.64,-549.83);
sideStreet("drain",23.49,-525.62);
sideStreet("coral",27.65,-533.33,.09);
sideStreet("column",28.93,-515.15,.09);
sideStreet("pink",30.48,-495.84,.06);
sideStreet("cover",29.53,-490.41);

export function replacesPlanting(x,z){
  if(x>11&&x<43&&z> -398&&z< -365)return true;
  if(z> -558&&z< -485&&Math.abs(x-23.3-(z+556)*.088)<4.9)return true;
  if(x>10&&x<24&&z> -122&&z< -109)return true;
  if(x< -191||x>25||z< -181||z>201)return false;
  if(x> -82&&x< -11&&Math.abs(z-91.3-(82+x)*.273)<4.5)return true;
  if(x> -4&&x<21&&z> -29&&z< -13)return true;
  if(z>=-17.5&&z<=62&&Math.abs(x+.106*z+.85)<5)return true;
  for(const a of pieces){
    const u=x-a.x,v=z-a.z,t=Math.max(0,Math.min(a.len,u*a.dx+v*a.dz));
    if((u-a.dx*t)**2+(v-a.dz*t)**2<6**2)return true;
  }
  return false;
}

const iron=0x242731,edge=0x535b64,steel=0x9aa6ae,cream=0xf5efe1,tar=0x25262c;
const faces=[0,1,2,2,3,0];
function surface(f,u,v,y){
  const {x,z}=f.at(u,v);
  return [x,surfaceAt(x,z)+y,z];
}
function strip(k,f,u,v,w,d,y,color){
  const a=u-w/2,b=u+w/2,c=v-d/2,e=v+d/2;
  k.close.face([surface(f,a,c,y),surface(f,a,e,y),surface(f,b,e,y),surface(f,b,c,y)],faces,color);
}
// Ironwork follows the triangular ground mesh instead of using the altitude
// of the tile origin. Parts can meet both sides of a street with a crossfall.
function grate(k,f,tree){
  const w=tree?1.33:.42,d=tree?1.33:.76;
  strip(k,f,0,0,w,d,.008,iron);
  const count=tree?15:7;
  for(const s of [-1,1]){
    strip(k,f,s*(w/2-.022),0,.044,d,.012,edge);
    strip(k,f,0,s*(d/2-.022),w,.044,.012,edge);
  }
  for(let i=1;i<count;i++){
    const x=w*(i/count-.5),y=d*(i/count-.5);
    strip(k,f,x,0,.019,d-.08,.013,0x62636a);
    if(tree)strip(k,f,0,y,w-.08,.018,.013,edge);
  }
  if(tree)strip(k,f,0,0,.38,.38,.016,0x51372d);
}
function cover(k,f){
  for(let i=0;i<3;i++){
    const r=[.342,.318,.287][i],vertices=[surface(f,0,0,.008+i*.003)],indices=[];
    for(let j=0;j<24;j++){
      const a=Math.PI*j/12;
      vertices.push(surface(f,r*Math.sin(a),r*Math.cos(a),.008+i*.003));indices.push(0,j+1,(j+1)%24+1);
    }
    k.close.face(vertices,indices,[0x47494a,0x787675,0x4a4f53][i]);
  }
  for(let i=-3;i<=3;i++)strip(k,f,0,i*.064,.47-.021*i*i,.019,.018,0x808080);
  for(const s of [-1,1])strip(k,f,s*.218,0,.047,.09,.021,iron);
}


// Original event prints share one small atlas across every banner and board.
function posters(){
  const cv=document.createElement("canvas");cv.width=1024;cv.height=1024;
  const g=cv.getContext("2d");
  function word(str,y,px,c,x=128){
    g.font="900 "+px+"px 'Yuram Sign','Malgun Gothic', sans-serif";
    g.fillStyle=c;g.textAlign="center";g.fillText(str,x,y,234);
  }
  function circle(x,y,r,c){
    g.fillStyle=c;g.beginPath();g.arc(x,y,r,0,2*Math.PI);g.fill();
  }
  for(let i=0;i<8;i++){
    g.save();g.translate(i%4*256,i>=4?512:0);
    g.beginPath();g.rect(0,0,256,512);g.clip();
    const dark="#30232f",white="#fff8f1",gold="#ffdb43";
    const bg=["#ef96a0","#f4a0a9","#c33245","#fff6e6","#34333c","#bde082","#131822","#cd6655"][i];
    g.fillStyle=bg;g.fillRect(0,0,256,512);
    if(i<=1){
      for(const [x,y] of [[5,88],[226,271],[0,362],[219,120]]){
        circle(x-16,y+7,21,white);circle(x+17,y+5,22,white);circle(x,y,26,white);
      }
      word("대구 중구",45,30,white);
      if(!i){
        for(const [j,s] of [..."청년의날"].entries()){
          word(s,142+j*91,88,"#9f4954",131);word(s,137+j*91,88,gold);
        }
        word("♫",253,62,dark,214);
      }else{
        word("9.20",161,78,gold);word("14:00",222,51,white);word("동성로 광장",298,32,dark);
        circle(111,358,29,dark);word("♪",382,71,white,184);
        g.save();g.rotate(-.33);g.fillStyle=dark;g.fillRect(-23,369,20,104);g.restore();
      }
      word("Y O U T H   D A Y",486,25,dark);
    }else if(i<=3){
      const ink=i===2?white:dark;
      word("D A E G U",55,39,ink);
      if(i===2){
        for(const [j,s] of [..."음악회"].entries())word(s,157+j*111,93,white);
        word("거리공연",474,31,white);
      }else{
        circle(125,217,100,"#e98e70");word("♫",285,175,dark);
        word("토 · 일",381,43,dark);word("17:00",457,57,dark);
      }
    }else if(i<6){
      word("동성로",68,49,i===4?white:"#263332");
      for(const [j,s] of [...(i===4?"문화축제":"예술거리")].entries())word(s,163+j*92,80,i===4?white:dark);
      word("DONGSEONG-RO",485,24,i===4?gold:dark);
    }else{
      word(i===6?"COFFEE":"오늘의",86,49,white);
      word(i===6?"& CAKE":"메뉴",146,48,gold);
      circle(126,261,87,white);circle(126,261,72,i===6?"#835338":"#dca453");
      word(i===6?"♥":"맛",290,77,white);
      word(i===6?"수제 디저트":"골목식당",415,35,white);
      word("O P E N",477,28,white);
    }
    g.restore();
  }
  const map=new T.CanvasTexture(cv);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  const mat=new T.MeshStandardMaterial({map,roughness:.92,emissive:0xffffff,emissiveMap:map,emissiveIntensity:.21,vertexColors:true});
  mat.userData.daeguRange=108;
  return mat;
}
function print(k,f,i,x,y,z,w,h,turn=0){
  const material=k.profile("dongseong-event-prints",posters),p=f.at(x,z);
  const u=i%4*.25,v=i>=4?0:.5;
  k.stamps.quad(material,p.x,y+f.base,p.z,f.yaw+turn,w,h,0xffffff,[u+.004,v+.004,u+.246,v+.496]);
}
function standard(k,f,kind){
  const first=kind==="pink"?0:kind==="coral"?2:4;
  f.pole(0,.15,0,.134,.36,iron);
  f.pole(0,2.25,0,.08,4.52,iron);
  for(const y of [.35,1.86,3.62,4.31])f.pole(0,y,0,.096,.063,edge);
  f.beam([-.72,3.6,0],[.72,3.6,0],.02,edge);
  f.beam([0,4.28,0],[0,4.48,-.39],.042,iron);
  f.box(0,4.47,-.54,.288,.106,.48,iron);
  f.lamp(0,4.408,-.54,.227,.038,.402,0xfff1d0);
  for(const s of [-1,1]){
    const x=.391*s,i=s<0?first:first+1,turn=s*.068;
    f.box(x,2.786,0,.618,1.56,.015,cream,turn);
    for(const face of [-1,1])print(k,f,i,x,2.786,.014*face,.624,1.56,turn+(face<0?Math.PI:0));
    f.beam([s*.098,1.991,.021],[s*.695,1.991,-.023],.012,edge);
  }
}
function board(k,f,i){
  for(const s of [-1,1]){
    f.box(0,.647,s*.124,.574,.902,.032,iron);
    print(k,f,i,0,.647,s*.152,.501,.833,s<0?Math.PI:0);
    for(const u of [-.26,.26]){
      f.beam([u,-.04,s*.231],[u,1.165,s*.057],.026,iron);
      if(s===1)f.beam([u,.18,-.214],[u,.18,.214],.016,edge);
    }
  }
  f.beam([-.315,1.155,0],[.315,1.155,0],.034,steel);
}
function utilityPole(k,f,p){
  f.pole(0,4.09,0,.143,8.31,p.alley?0xc5c2bb:0x999793);
  for(const y of [1.72,4.08,5.38,7.15])f.pole(0,y,0,.152,.05,iron);
  for(const y of [7.05,8.01]){
    f.box(0,y,0,1.63,.071,.062,iron);
    for(const x of [-.68,.68])f.pole(x,y+.113,0,.054,.181,0x889893);
  }
  f.box(.153,1.342,0,.081,.64,.244,0x82837f);
  if(p.alley){
    f.pole(-.148,2.841,.093,.038,5.79,steel);
    f.box(.201,3,0,.221,.457,.248,edge);
    if(p.entry){
      f.beam([-.068,2.25,.106],[-.186,2.25,.258],.036,edge);
      const q=f.point(-.161,0,.219);
      redDisk(k,k.frame(q.x,q.z,f.yaw,q.y),true);
    }
    return;
  }
  // Diagonal caution tape wrapped around the concrete base.
  f.pole(0,1.074,0,.155,1.15,edge);
  for(let j=0;j<12;j++){
    const vertices=[];
    for(let i=0;i<=5;i++){
      const a=(j+i/5)*Math.PI/6;
      vertices.push([.161*Math.sin(a),.501,.161*Math.cos(a)],[.161*Math.sin(a+.97),.821,.161*Math.cos(a+.97)]);
    }
    k.close.face(vertices.map(([u,y,v])=>{const p=f.point(u,y,v);return [p.x,p.y,p.z];}),
      [0,1,2,2,1,3,2,3,4,4,3,5,4,5,6,6,5,7,6,7,8,8,7,9,8,9,10,10,9,11],j%2?0xefa840:iron);
  }
}
function wires(k,f,to){
  for(const u of [-.68,.68,0]){
    const y=u?8.19:5.38,a=f.point(u,y,0),b=to.point(u,y,0);
    let prev=a;
    for(let i=1;i<=6;i++){
      const t=i/6,p={x:a.x+t*(b.x-a.x),z:a.z+t*(b.z-a.z),y:a.y+t*(b.y-a.y)-4*t*(1-t)*(u?.52:.78)};
      k.close.beam(prev,p,u?.014:.024,iron);prev=p;
    }
  }
}


export function bicycle(k,f){
  const bike=makeRidingBike(T);
  const a=surface(f,0,.418,0)[1],b=surface(f,0,-.418,0)[1],p=f.at(0,0);
  bike.group.position.set(p.x,(a+b)/2+.003,p.z);
  bike.group.rotation.set(-Math.atan2(a-b,.836),f.yaw,.092,"YXZ");
  bike.update(.16,-.23);
  k.close.staticModel(bike.group);
  f.beam([0,.231,-.19],[.163,-.014,-.286],.011,iron);
}
export function scooter(k,f){
  // Parked step-through with a pressed rear fairing, swept fork and two mirrors.
  const tire=k.profile("ds-tyre",()=>new T.TorusGeometry(.18,.049,7,28));
  const rim=k.profile("ds-spoke-wheel",()=>new T.TorusGeometry(.132,.014,5,24));
  const side=f.yaw+Math.PI/2;
  for(const v of [-.566,.566]){
    const {x,z}=f.at(0,v),h=surfaceAt(x,z)+.228;
    k.close.geo(tire,x,h,z,1,1,1,tar,side);
    k.close.geo(rim,x,h,z,1,1,1,steel,side);
    for(let i=0;i<8;i++){
      const a=i*Math.PI*.25;
      f.beam([0,h-f.base,v],[0,h-f.base+.13*Math.cos(a),v+.13*Math.sin(a)],.013,edge);
    }
    for(const s of [-1,1])f.beam([s*.069,h-f.base,v],[s*.058,.794,.57*v],.024,steel);
  }
  const fairing=profile(T,[[-.76,.056,.066],[-.66,.165,.113],[-.47,.211,.149],[-.13,.187,.138],[.07,.067,.102],[.18,.031,.054]],
    {axis:"z",power:.83,key:"dongseong-body",shape:(x,y,z)=>[x,y+z*.188,z]});
  const seat=profile(T,[[-.68,.08,.028],[-.56,.161,.065],[-.30,.162,.072],[-.10,.147,.061],[.025,.064,.046]],
    {axis:"z",key:"dongseong-seat",shape:(x,y,z)=>[x,y+z*.17,z]});
  const p=f.at(0,0);
  k.close.geo(fairing,p.x,f.base+.467,p.z,1,1,1,0xc2ced3,f.yaw);
  k.close.geo(seat,p.x,f.base+.635,p.z,1,1,1,tar,f.yaw);
  f.box(0,.34,.218,.341,.075,.458,tar);
  f.box(0,.575,.391,.28,.511,.109,0xbac3c6,0,-.164);
  f.box(0,.733,.356,.355,.188,.178,iron);
  f.box(0,.782,.464,.222,.127,.073,cream);
  f.box(0,.61,-.734,.177,.061,.072,0xbb3230);
  f.box(0,.517,-.738,.162,.123,.022,cream);
  f.beam([.156,.269,-.741],[.151,.249,-.237],.061,edge);
  f.beam([0,.317,-.145],[.204,-.018,-.24],.019,iron);
  for(const s of [-1,1]){
    f.beam([0,.842,.409],[s*.324,.909,.284],.019,edge);
    f.beam([s*.239,.888,.314],[s*.36,.918,.269],.029,iron);
    f.beam([s*.218,.883,.367],[s*.347,1.109,.395],.01,edge);
    f.box(s*.358,1.114,.396,.124,.084,.036,iron,s*.3);
    f.box(s*.354,1.117,.376,.102,.068,.013,steel,s*.3);
  }
}

function teakBench(k,f){
  // Slats on a recessed steel skirt. The floor and collision-free approach
  // use the same base as the two seat positions in outdoorBenches.
  for(const s of [-1,1]){
    f.box(s*.76,.196,0,.089,.429,.497,iron,0,0,-s*.397);
    f.box(0,.208,s*.244,1.56,.418,.075,iron,0,s*.184);
    f.box(0,.403,s*.297,1.82,.04,.036,edge);
  }
  for(let j=-3;j<=3;j++){
    f.box(0,.452,j*.082,1.8,.056,.076,[0x85583c,0x995f3b,0x754832][(j+3)%3]);
  }
}
function column(k,f){
  f.pole(0,.23,0,.093,.498,iron);
  f.pole(0,1.67,0,.064,3.39,iron);
  for(const y of [.52,1.15,3.32])f.pole(0,y,0,.072,.046,0xaf8a51);
  f.box(0,3.566,0,.176,.503,.177,edge);
  for(const s of [-1,1])f.lamp(0,3.573,s*.09,.157,.467,.029,cream);
  f.box(0,3.842,0,.195,.038,.195,iron);
  f.box(-.258,2.45,0,.501,.227,.034,iron);
  for(const s of [-1,1])f.sign(-.258,2.45,s*.021,.485,.21,"금연거리","",8,s===1?0:Math.PI);
}
function guard(f){
  f.pole(0,.056,0,.087,.171,steel);
  f.pole(0,.409,0,.078,.647,iron);
  for(const y of [.433,.552,.671])f.pole(0,y,0,.081,.049,cream);
}
function cameraPole(f){
  const yellow=0xe5a539;
  f.pole(0,3.81,0,.092,7.74,0x7e8588);
  f.pole(0,.248,0,.114,.601,edge);
  f.pole(0,4.37,0,.147,.196,yellow);
  f.beam([0,4.37,0],[-3.81,4.37,0],.059,yellow);
  f.beam([0,4.91,0],[-2.97,4.37,0],.014,iron);
  f.pole(-3.7,4.18,0,.047,.31,iron);
  f.pole(-3.7,4,0,.136,.169,cream);
  f.pole(-3.7,3.864,0,.091,.12,iron);
  f.box(.031,1.93,-.185,.312,.461,.25,steel);
  f.box(-1.77,4.251,0,.592,.186,.04,yellow);
  f.sign(-1.77,4.251,.023,.581,.175,"방범용 CCTV","",13);
  f.box(.364,3.07,0,.675,.237,.044,edge);
  f.sign(.364,3.07,.025,.664,.226,"동성로6길","",9);
}
function cone(k,f){
  const p=f.at(0,0),red=0xff582b;
  f.box(0,.019,0,.338,.067,.338,edge);
  const shell=profile(T,[[.031,.155],[.049,.149],[.409,.041],[.412,.038]],{key:"ds-traffic-cone"});
  k.close.geo(shell,p.x,f.base,p.z,1,1,1,red);
  const tape=profile(T,[[.204,.106],[.266,.087]],{key:"ds-cone-tape"});
  k.close.geo(tape,p.x,f.base,p.z,1,1,1,cream);
}
function signFace(k,f,vertices,z,color){
  const indices=[];
  for(let i=2;i<vertices.length;i++)indices.push(0,i-1,i);
  k.close.face(vertices.map(([u,y])=>{const p=f.point(u,y,z);return [p.x,p.y,p.z];}),indices,color);
}
function redDisk(k,f,lettering=false){
  for(const s of [1,.928]){
    const color=s===1?cream:0xd72e3b,z=s===1?.049:.053;
    const disk=[];
    for(let j=0;j<24;j++){
      const a=j*Math.PI/12;
      disk.push([s*.285*Math.cos(a),2.208+s*.285*Math.sin(a)]);
    }
    signFace(k,f,disk,z,color);
  }
  f.box(0,2.208,.058,.418,.082,.012,cream);
  if(lettering)f.sign(0,2.208,.066,.422,.088,"진 입 금 지","",12);
}
function pedestrian(k,f){
  f.pole(0,1.527,0,.036,3.117,steel);
  f.pole(0,.051,0,.08,.153,edge);
  redDisk(k,f);
  for(const s of [1,.928]){
    signFace(k,f,[[-.337*s,2.78-.201*s],[.337*s,2.78-.201*s],[0,2.78+.409*s]],s===1?.049:.053,s===1?cream:0x1966ab);
  }
  for(const s of [-1,1]){
    const x=s*.078;
    f.beam([x,2.849,.061],[x,2.747,.061],.023,cream);
    f.beam([x,2.899,.061],[x,2.909,.061],.03,cream);
    f.beam([x,2.841,.061],[0,2.792,.061],.016,cream);
    for(const sign of [-1,1])f.beam([x,2.765,.061],[x+.044*sign,2.678,.061],.013,cream);
  }
}
function sculpture(f){
  f.pole(0,.023,0,.993,.114,0xb2bfca);
  f.pole(0,.089,0,.944,.021,0x94bdd4);
  f.pole(0,1.689,0,.048,3.23,steel);
  for(let i=0;i<10;i++){
    const y=.93+i*.165,x=.497-.036*i;
    f.beam([0,y,0],[x,y+.81,.07*i],.021,cream);
    if(i)f.beam([x+.036,y+.645,.07*i-.07],[x,y+.81,.07*i],.014,edge);
  }
  for(let j=0;j<12;j++){
    const a=j*Math.PI/6,b=(j+1)*Math.PI/6,u=Math.sin(a),v=Math.cos(a);
    f.beam([u,-.033,v],[u,.221,v],.012,steel);
    f.beam([u,.221,v],[Math.sin(b),.221,Math.cos(b)],.013,steel);
  }
}
const clearance={tree:1.97,cover:.48,drain:.57,cycle:1,scooter:1,board:.61,column:.64,guard:.34,cone:.39,sculpture:1.21,pedestrian:.61};
function blocked(tile,p){
  const pad=clearance[p.kind]??.99;
  for(const {b,c,s} of tile.walls){
    const x=p.x-b.x,z=p.z-b.z;
    if(Math.abs(x*c-z*s)>b.w*.5+pad||Math.abs(x*s+z*c)>b.d*.5+pad)continue;
    if(!b.points||insideParcel(p.x,p.z,b,pad))return true;
  }
  if(p.kind==="cover"||p.kind==="drain")return false;
  if(tile.clear.some(q=>(p.x-q.x)**2+(p.z-q.z)**2<1.25**2))return true;
  const radius=p.kind==="sculpture"?1.62:p.kind==="scooter"||p.kind==="cycle"?1.16:.84;
  for(const seg of tile.roads){
    const x=p.x-seg.a.x,z=p.z-seg.a.z;
    const t=Math.max(0,Math.min(1,(x*seg.dx+z*seg.dz)/(seg.len*seg.len)));
    if((x-seg.dx*t)**2+(z-seg.dz*t)**2<radius*radius)return true;
  }
  return false;
}

import {stalls} from "./dongseong-market.js";
import {popups} from "./dongseong-stalls.js";
export function dongseongFurniture(k,tile){
  popups(k,tile);
  for(const b of tile.seats)if(b.teak)teakBench(k,k.frame(b.x,b.z,b.yaw));
  for(const source of props){
    if(source.x<tile.x-SIZE/2||source.x>=tile.x+SIZE/2||source.z<tile.z-SIZE/2||source.z>=tile.z+SIZE/2)continue;
    let p=source;
    if(p.kind==="tree"){
      // Move the whole 1.33 m square tree pit, ironwork and trunk together.
      const site=createDaeguRoadClearance(roads).moveToVerge(p.x,p.z,1);
      if(!site)continue;
      p={...p,...site};
    }
    if(stalls.some(t=>Math.hypot(t.x-p.x,t.z-p.z)<(p.kind==="tree"?3.6:2.27)))continue;
    if(blocked(tile,p))continue;
    const f=k.frame(p.x,p.z,p.yaw);
    switch(p.kind){
      case "tree":
        grate(k,f,true);
        k.tree(p.x,p.z,5.12+(p.m%4)*.125,p.m%7===0?"column":"cloud",
          ["deep","fresh","olive","deep"][p.m%4],p.m%7===0?2.8:3.08);
        break;
      case "wire":{
        utilityPole(k,f,p);
        const {next}=p;
        if(next)wires(k,f,k.frame(next.x,next.z,next.yaw));
        break;
      }
      case "cover":cover(k,f);break;
      case "drain":grate(k,f,false);break;
      case "cycle":bicycle(k,f);break;
      case "scooter":scooter(k,f);break;
      case "board":board(k,f,Math.round(p.x)%2?6:7);break;
      case "column":column(k,f);break;
      case "guard":guard(f);break;
      case "camera":cameraPole(f);break;
      case "cone":cone(k,f);break;
      case "pedestrian":pedestrian(k,f);break;
      case "sculpture":sculpture(f);break;
      default:standard(k,f,p.kind);
    }
  }
}
