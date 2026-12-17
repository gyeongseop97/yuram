import {duryu,hall,freedom,playgrounds,seongdang,islandRings,boardwalks} from "./daegu-duryu.js";
import {SIZE,surfaceAt} from "./daegu-art-grid.js";

const pi=Math.PI,iron=0x25404a,wood=0x91583a,bone=0xf4edd6,teal=0x196663,gold=0xd79a41;
const near=(tile,x,z,r)=>Math.abs(tile.x-x)<=SIZE/2+r&&Math.abs(tile.z-z)<=SIZE/2+r;
const owns=(tile,x,z)=>Math.floor(x/SIZE)===tile.u&&Math.floor(z/SIZE)===tile.v;
const tennis=[];
for(const i of [-2,-1,0,1,2])for(const j of [-1,1]){
  const a=-.37,x=i*20.3,z=j*22.8;
  tennis.push([-2880+x*Math.cos(a)+z*Math.sin(a),2094-x*Math.sin(a)+z*Math.cos(a),a]);
}
const turf="#99bc6e",sand="#ddb985",pave="#d7cdb8",stone="#897f72";
export function paintDuryu(g,tile,u,v,scale){
  if(!near(tile,duryu.x,duryu.z,900))return;
  g.save();g.setTransform(scale,0,0,scale,-u*scale,-v*scale);
  g.lineCap="round";g.lineJoin="round";
  function path(points,c,w){
    g.beginPath();g.strokeStyle=c;g.lineWidth=w;
    for(const [x,z] of points)g.lineTo(x,z);
    g.stroke();
  }
  function ring(x,z,rx,rz,c,w=0,a=0){
    g.beginPath();g.ellipse(x,z,rx,rz,a,0,pi*2);
    if(w){g.strokeStyle=c;g.lineWidth=w;g.stroke();}
    else{g.fillStyle=c;g.fill();}
  }
  function walk(points,w=3,c=pave){
    path(points,stone,w+.35);path(points,c,w);
  }
  if(near(tile,freedom.x,freedom.z,163)){
    const {x,z}=freedom;
    for(const [r,c] of [[90,stone],[89.5,pave],[84,"#b26c52"],[81.5,"#d8c499"],[80,turf]])
      ring(x,z,r,r+8,c,0,.446);
    for(const a of [-1.57,0,1.57,3.14]){
      const c=Math.cos(a),s=Math.sin(a);
      const p=[x+80*c,z+87*s];
      walk([p,[x+97*c,z+101*s]],5);
    }
    walk([[-3208,1993],[-3160,1972],[-3130,1972]],6);
    walk([[-3157.6,1854.5],[-3125,1876],[-3104,1899]],4);
    walk([[-3129,2008],[-3167,2052]],4);
    walk([[-2997,1905],[-2949,1941],[-2934,1977]],3);
    for(const a of [0,pi])for(let i=-4;i<=4;i++){
      const t=a+i*.058+.48;
      ring(x+Math.cos(t)*74,z+Math.sin(t)*83,2.6,1.85,["#df9891","#f4d66d","#83a14d"][(i+4)%3]);
    }
    ring(-3160,1972,9,9,stone);ring(-3160,1972,8.6,8.6,pave);
    ring(-3160,1972,6.9,6.9,"#bba77d",.28);
  }
  if(near(tile,-3230,1904,46)){
    walk([[-3230,1904],[-3224,1924],[-3199.7,1956.5]],5);
    ring(-3230,1904,12.3,12.3,stone);ring(-3230,1904,12,12,pave);
    ring(-3230,1904,9.1,9.1,stone,.32);
  }
  if(near(tile,hall.x,hall.z,169)){
    const field=playgrounds[3].points.map(p=>[p.x,p.z]);
    path([...field,field[0]],"#ccaa7e",3.2);
    for(let i=0;i<4;i++){
      g.beginPath();g.arc(hall.x,hall.z,27.5+i*3.4,1.78,3.05);
      g.strokeStyle=i%2?"#c2beb0":"#b7b4a0";g.lineWidth=3.37;g.stroke();
    }
    walk([[-3694,2079],[-3642,2056],[-3583,2006]],3);
  }
  if(near(tile,-2880,2094,117))for(const [x,z,a] of tennis){
    g.save();g.translate(x,z);g.rotate(-a);
    g.fillStyle="#418a7f";g.fillRect(-9.58,-18.2,19.16,36.4);
    g.fillStyle="#4781a8";g.fillRect(-5.49,-11.89,10.98,23.78);
    g.lineWidth=.128;g.strokeStyle="#fffcdd";
    g.strokeRect(-5.49,-11.89,10.98,23.78);g.strokeRect(-4.12,-11.89,8.24,23.78);
    g.strokeRect(-4.12,-6.4,8.24,12.8);path([[0,-6.4],[0,6.4]],"#fffcdd",.12);g.restore();
  }
  if(near(tile,-2946,2643,70)){
    for(const [r,c] of [[34,"#ddd6c7"],[30.4,"#ba7568"],[21,"#609391"]])ring(-2946,2643,r,r,c);
    for(let i=1;i<4;i++)ring(-2946,2643,21+i*2.34,21+i*2.34,"#ede9cc",.12);
  }
  if(near(tile,-2998,2488,95)){
    g.save();g.translate(-2998,2488);g.rotate(-.676);
    g.fillStyle="#ddd6bc";g.fillRect(-58,-30,118,60);
    g.fillStyle="#379cc2";g.fillRect(7,-18,52,36);
    for(let i=-4;i<=4;i++)path([[8,i*3.8],[58,i*3.8]],"#aee9e8",.43);
    ring(-30,0,24,25,"#48bed3");ring(-30,0,16,15,"#8ddce0");g.restore();
  }
  if(near(tile,seongdang.x,seongdang.z,158)){
    // Return the OSM islands to the opaque layer, then bridge only the
    // surveyed crossings. The surrounding lake uses the common water mesh.
    for(const island of islandRings){
      g.beginPath();for(const q of island.points)g.lineTo(q.x,q.z);
      g.closePath();g.strokeStyle="#998b72";g.lineWidth=1;g.stroke();g.fillStyle="#86ac64";g.fill();
    }
    for(const p of boardwalks){
      walk(p,3.48,"#af845e");
      if(scale>2){g.setLineDash([.032,.19]);path(p,"#89684b",3.42);g.setLineDash([]);}
    }
  }
  g.restore();
}

function board(f,y,w,h,title,subtitle,theme=3,z=0){
  f.mass(0,y,z,w+.14,h+.14,.146,teal);
  f.sign(0,y,z+.078,w,h,title,subtitle,theme);
  f.sign(0,y,z-.078,w,h,title,subtitle,theme,pi);
}
function plaque(k,x,z,a,name,en){
  const f=k.frame(x,z,a);
  for(const side of [-1,1])f.pole(1.56*side,1.07,0,.061,2.25,iron);
  board(f,1.82,3.36,.855,name,en);
}
function directions(k,x,z,a,rows){
  const f=k.frame(x,z,a);
  f.pole(0,1.55,0,.075,3.24,iron);f.pole(0,3.17,0,.097,.121,gold);
  for(let i=0;i<rows.length;i++){
    const [text,side]=rows[i],y=2.899-i*.421,u=side*.916;
    f.mass(u,y,0,2.16,.385,.095,i%2?iron:teal);
    for(const s of [1,-1]){
      f.sign(u,y,.051*s,1.86,.368,text,"",i%2?0:3,s<0?pi:0);
      for(const h of [-1,1])f.beam([side*1.839,y+h*.105,s*.066],[side*1.947,y,s*.066],.022,bone);
    }
  }
}
function monument(k){
  const f=k.frame(-3230,1904,.282);
  for(let i=0;i<4;i++)f.mass(0,.185+i*.31,0,8.86-i*.81,.371,8.86-i*.81,i===3?0x55504d:0xbebbb1);
  f.mass(0,2.13,0,5.15,2.11,4.66,0x525451);
  f.sign(0,2.26,2.343,4.52,.86,"2·28민주운동기념탑","FEBRUARY 28   ·   1960",0);
  for(const a of [0,pi*.5,pi,pi*1.5]){
    const ff=k.frame(-3230,1904,a+.282);
    for(let i=0;i<4;i++){
      const h=4.1-i*.52;
      ff.mass(0,3+h*.5+i*(4.1-.26*(i-1)),1.4-i*.23,2.59-i*.38,h,.64,0xddd9ce);
    }
    ff.mass(0,16.95,.554,1.29,1.4,.48,0xc4bb9f);
    for(let j=0;j<5;j++)ff.box(j*.32-.64,6.7,1.753,.036,6.1,.011,0x958c7b);
  }
}
function square(k,tile){
  if(!near(tile,freedom.x,freedom.z,300))return;
  if(owns(tile,-3160,1972)){
    const f=k.frame(-3154,1967,-1.79);
    f.mass(0,.125,0,6.97,.25,1.03,0x908b7b);
    for(let i=0;i<26;i++){
      const h=1.97+.19*Math.sin(i*.37);
      f.box(i*.247-3.08,.22+h*.5,0,.211,h,.58,i%2?0x94623e:0xaa7346);
    }
    board(f,1.32,5.78,1.34,"두류공원","D U R Y U   P A R K",3,.31);
    directions(k,-3151,1978,-1.42,[["야외음악당",1],["2·28기념탑",1],["인물동산",-1],["성당못",-1]]);
    const arch=k.frame(-3127,1970,-1.79);
    for(const j of [-1,1]){
      arch.mass(7.4*j,1.736,0,.374,3.82,.614,bone);
      arch.mass(7.81*j,1.51,0,.154,2.89,.39,teal);
    }
    arch.mass(0,3.68,0,16.55,.237,.71,teal);
    board(arch,3.788,7.11,1.082,"2·28자유광장","F R E E D O M   S Q U A R E",3,.45);
  }
  if(owns(tile,-3230,1904))monument(k);
  if(owns(tile,-3268,2096)){
    plaque(k,-3268,2096,-.53,"인물동산","M E M O R I A L   G A R D E N");
  }
  for(let i=0;i<6;i++){
    const x=-3320+i*11,z=2069-i*2.9;
    if(!owns(tile,x,z))continue;
    const f=k.frame(x,z,.32);
    f.mass(0,.7,0,1.22,1.45,1.05,0x787c75);
    f.mass(0,1.53,0,1.39,.17,1.16,0xa9a48e);
    f.mass(0,1.95,0,.86,.725,.432,0x475547);
    f.lamp(0,2.53,0,.303,.367,.292,0x405048,0,true);
    f.box(0,.915,.549,.748,.36,.072,0xb49a60);
  }
  for(let i=0;i<66;i++){
    const a=i*pi/33;
    if(Math.abs(Math.sin(a))<.115||Math.abs(Math.cos(a))<.137)continue;
    const x=freedom.x+Math.cos(a)*95,z=freedom.z+Math.sin(a)*105;
    if(!owns(tile,x,z))continue;
    if(x<-3133&&Math.abs(z-1972)<23)continue;
    if(i%4===0){
      const f=k.frame(x,z);
      f.pole(0,2.12,0,.081,4.28,iron);f.lamp(0,4.3,0,.27,.297,.27,0xffe5a3,0,true);
    }else{
      k.tree(x,z,5.95+i%4*.48,i%3?"cloud":"column",i%5?"fresh":"ginkgo",4.25);
      k.shrub(x,surfaceAt(x,z),z,.91,"deep");
    }
  }
}
function concert(k,b){
  const f=k.frame(b.x,b.z,-.816);
  f.mass(0,5.19,-4,44,15.72,25,0xafa594);
  f.mass(0,.41,9,47,1.04,20,0xb9b8b3);
  for(let i=0;i<3;i++)f.mass(0,.162+i*.314,20.9-i*.81,40,.316,1.23,0xd8d0c1);
  f.mass(0,6.34,9,32,10.6,1.8,0x182b30);
  for(let j=-12;j<=12;j++)f.box(j*1.135,6.18,9.98,.167,9.8,.21,j%2?0x4d4940:0x796954);
  for(const s of [-1,1]){
    f.mass(18.2*s,6.22,10.1,6.34,12.41,10.7,0x566471);
    f.mass(18.2*s,6.37,15.57,6.95,6.13,.75,iron);
    f.panel(18.2*s,6.4,15.968,6.61,5.82,0x608a95,3,2);
    f.sign(18.2*s,6.412,16.004,6.37,3.19,"두류 피크닉","D U R Y U   ·   L I V E",3);
  }
  for(let i=-10;i<=10;i+=2.5){
    f.beam([i,11.4,11],[i*.92,12.6,15],.092,iron);
    f.lamp(i,11.3,13,.28,.29,.283,0xffda89,0,true);
  }
  f.sign(0,12.11,11.54,16.92,1.64,"야외음악당","O U T D O O R   C O N C E R T   H A L L",0);
  // Curved glass shell over the bandstand, formed from linked rib profiles.
  const arch=(a,z)=>[26*Math.sin(a),10.01+9.43*Math.cos(a)-.009*(z-10)**2,z];
  for(let i=-13;i<13;i++){
    const a=i*pi/26,b=(i+1)*pi/26;
    for(const z of [-10,-2,6,14]){
      const v=[arch(a,z),arch(b,z),arch(b,z+8),arch(a,z+8)];
      k.far.face(v.map(v=>{const p=f.point(...v);return [p.x,p.y,p.z];}),
        [0,2,1,0,3,2],i%2?0x86aeb9:0x87a5b3);
      if(i%2)f.beam(v[0],v[3],.114,bone);
      f.beam(v[2],v[3],z===14?.285:.101,bone);
      if(z===14){
        f.beam(v[2],[v[3][0],v[3][1]-.56,v[3][2]],.079,bone);
        f.beam([v[2][0],v[2][1]-.56,v[2][2]],[v[3][0],v[3][1]-.56,v[3][2]],.094,bone);
      }
    }
  }
}
export function duryuFacade(k,b,f,w,d,base){
  if(Math.abs(b.x-hall.x)<1&&Math.abs(b.z-hall.z)<1){concert(k,b);return true;}
  const site=[[-3167,1808,"두류도서관","DURYU LIBRARY"],[-3262,2645,"대구문화예술회관","DAEGU ARTS CENTER"],
    [-3331,2751,"팔공홀","PALGONG HALL"],[-3393,1997,"대구관광정보센터","TOURIST INFORMATION"]]
    .find(([x,z])=>Math.abs(b.x-x)<1.2&&Math.abs(b.z-z)<1.2);
  if(!site)return false;
  const h=site[0]===-3331?16:11;
  f.mass(0,(h-base)*.5,0,w,h+base,d,0xcebfac);
  for(const j of [-1,1]){
    const v=j*(d*.5+.05),a=j===1?0:pi;
    f.panel(0,h*.55,v,w*.97,h*.63,0x3e697b,Math.round(w/2.7),3,a);
    for(let x=-w*.5+1;x<w*.5;x+=3.8)f.mass(x,h*.5,v,.41,h,.65,0xebe2d8);
    f.mass(0,4.61,v,w+1.83,.615,2.42,0xc5ad91);
    f.mass(0,h-.31,v,w+.68,.78,.671,bone);
    f.mass(0,2.26,v+j*.238,w*.27,4.5,.28,0x31454d);
    f.sign(0,5.627,v+j*.51,Math.min(16,w*.54),1.538,site[2],site[3],0,a);
  }
  return true;
}

function waterPark(k){
  const f=k.frame(-2998,2488,.676);
  for(let i=-4;i<=4;i++){
    f.box(33,.114,i*3.8,51.9,.135,.121,bone);
    f.mass(59.41,.182,i*3.8+1.9,.72,.37,.72,teal);
  }
  for(const i of [-1,1])for(const j of [-1,1])f.mass(-30+i*2,4.1,j*2,.39,8.7,.39,iron);
  f.mass(-30,8.46,0,6,.39,6,bone);
  for(const s of [-1,1]){
    let p=[-30+s*2,8.8,0];
    for(let i=1;i<=30;i++){
      const t=i/30,r=3+14*t,a=t*pi*2.36;
      const q=[-30+s*r*Math.cos(a),8.8-8.6*t,s*r*Math.sin(a)];
      f.beam(p,q,.85,s>0?gold:0x197cbc);
      if(i%7===0)f.pole(q[0],q[1]*.5,q[2],.142,q[1],iron);
      p=q;
    }
  }
}
function bridges(k,tile){
  for(const path of boardwalks.slice(1))for(let i=1;i<path.length;i++){
    const [x,z]=path[i-1],[u,v]=path[i],cx=(x+u)/2,cz=(z+v)/2;
    if(!owns(tile,cx,cz))continue;
    const len=Math.hypot(u-x,v-z),f=k.frame(cx,cz,Math.atan2(u-x,v-z));
    for(const side of [-1,1]){
      f.mass(side*1.57,1,0,.123,.112,len,wood);
      for(const h of [.36,.68])f.box(side*1.57,h,0,.057,.06,len,wood);
      const n=Math.ceil(len/2.51);
      for(let j=0;j<=n;j++)f.mass(side*1.57,.5,len*(j/n-.5),.14,1.18,.14,wood);
    }
  }
  for(const {x,z} of islandRings.slice(1))if(owns(tile,x,z)){
    k.tree(x,z,5.52,"cloud","fresh",4.6);
    for(const s of [-1,1])k.shrub(x+s*2,surfaceAt(x,z),z,.99,"deep");
  }
}
export function duryuDetails(k,tile){
  if(!near(tile,duryu.x,duryu.z,900))return;
  square(k,tile);
  if(near(tile,seongdang.x,seongdang.z,176))bridges(k,tile);
  for(const [x,z,a] of tennis)if(owns(tile,x,z)){
    const f=k.frame(x,z,a);
    for(const s of [-1,1])f.pole(6.19*s,.537,0,.052,1.14,iron);
    f.box(0,.48,0,12.4,.874,.024,0x476665);
    f.box(0,.953,0,12.4,.054,.054,bone);
  }
  if(owns(tile,-2998,2488))waterPark(k);
  for(const p of [
    [-2937,2050,-1.07,"두류테니스장","TENNIS COURTS"],
    [-2971,2516,.62,"두류워터파크","DURYU WATER PARK"],
    [-2979,2628,-1.97,"인라인스케이트장","INLINE SKATING"],
    [-3216,2789,-2.72,"성당못","SEONGDANG POND"],
    [-3610,2070,-.48,"야외음악당","OUTDOOR CONCERT HALL"]
  ])if(owns(tile,p[0],p[1]))plaque(k,...p);
  if(owns(tile,-3208,1989))directions(k,-3208,1989,.16,[["2·28자유광장",1],["야외음악당",-1],["기념탑",-1]]);
  if(owns(tile,-3222,2783))directions(k,-3222,2783,-2.91,[["부용정",-1],["팔공홀",1],["예술회관",1]]);
}
