import {metroEntrances} from "./daegu-sites.js";
import {musicSegments} from "./daegu-music.js";
import {bicycle,scooter} from "./daegu-dongseong-furniture.js";
import {SIZE} from "./daegu-art-grid.js";

// Centre of each covered stairway in local metres. Leave the actual fast
// travel marker, the walking line and both ends of the shelter accessible.
const exits=Object.values(metroEntrances).map(({x,z,yaw,name,number})=>[x,z,yaw,name,number]);
const steel=0x838e99,rail=0xb7c1c5,stone=0x858484,navy=0x193665,
  white=0xe6e8e4,metal=0x404c54,yellow=0xf3ba40,ash=0x474846;
const here=(t,x,z)=>Math.floor(x/SIZE)===t.u&&Math.floor(z/SIZE)===t.v;
export function customStreet(x,z){
  // The music walk has its own line of trees behind the murals and cord lights.
  if(x>945&&x<1130&&z>769&&z<1128){
    for(const {a,len,ux,uz} of musicSegments){
      const dx=x-a.x,dz=z-a.z,t=dx*ux+dz*uz;
      if(t>=-2&&t<=len+2&&Math.abs(dx*uz-dz*ux)<6.3)return true;
    }
  }
  return x> -192&&x< -159&&z>393&&z<428||
    x> -139&&x< -126&&z> -209&&z< -186||
    x>384&&x<414&&z> -556&&z< -501;
}
function shelter(k,x,z,yaw,name,number){
  const f=k.frame(x,z,yaw),isTransfer=!!number;
  const stoneEdge=0xa29e96;
  const h=t=>3.58-.216*t*t;
  for(const s of [-1,1]){
    f.mass(s*1.78,.29,0,.24,.8,10.2,stoneEdge);
    f.mass(s*1.78,.705,0,.294,.089,10.27,0xc7c5bf);
    f.beam([s*1.78,1.112,-5.1],[s*1.78,1.112,5.1],.047,rail);
    for(let j=-5;j<=5;j++)f.pole(s*1.78,.912,j,.028,.387,steel);
    for(const v of [-4.91,-1.64,1.64,4.91]){
      f.mass(s*1.77,1.705,v,.119,2.24,.143,white);
      f.box(s*1.77,.84,v,.181,.271,.2,steel);
    }
    f.mass(s*1.81,2.854,0,.094,.186,10.28,white);
  }
  for(let i=0;i<12;i++){
    const u=-1.93+i*3.86/12,q=u+3.86/12,angle=Math.atan2(h(q)-h(u),q-u);
    f.box((u+q)*.5,(h(u)+h(q))*.5,0,Math.hypot(q-u,h(q)-h(u))+.008,.058,10.21,
      i%3===1?0xa3b9c5:0xc1d2d9,0,0,angle);
    for(const v of [-5.09,-1.64,1.64,5.09])
      f.beam([u,h(u),v],[q,h(q),v],.076,white);
  }
  for(const side of [-1,1]){
    f.mass(0,2.79,side*5.012,3.63,.5,.139,white);
    f.sign(0,2.789,side*5.089,3.46,.414,isTransfer?"반월당 지하쇼핑   22":"중앙로역","",9,side>0?0:Math.PI);
    f.lamp(side*1.21,3.14,0,.084,.037,9.4,0xfff7dd);
    f.beam([side*.7,.93,-4.6],[side*.7,.93,3.92],.034,steel);
    for(let j=-4;j<=4;j+=2)f.pole(side*.7,.442,j,.034,.94,steel);
  }
  const px=2.72,pz=4.99;
  f.pole(px,1.148,pz,.073,2.47,steel);
  f.pole(px,.19,pz,.15,.43,stone);
  f.mass(px,3.23,pz,.665,2.933,.665,navy);
  f.mass(px,1.691,pz,.681,.143,.681,rail);
  for(let i=0;i<4;i++){
    const t=i*Math.PI*.5;
    f.sign(px+Math.sin(t)*.342,3.23,pz+Math.cos(t)*.342,.656,2.92,name,number,0,t);
  }
  for(const s of [-1,1]){
    f.pole(-2.39,.747,4.53+s*.756,.043,1.524,ash);
    f.box(-2.386,1.61,4.53,.127,1.47,1.603,ash);
    f.sign(-2.386+s*.071,1.992,4.53,1.512,.551,isTransfer?"반월당":"중앙로","DAEGU METRO",0,s*Math.PI/2);
    f.box(-2.386+s*.071,1.304,4.53,.02,.754,1.505,white);
    for(let i=0;i<2;i++){
      if(i&&!isTransfer)continue;
      const y=1.447-.308*i;
      f.box(-2.386+s*.093,y,4.53,.015,.041,1.312,i?0x229861:0xc34836);
      for(const v of [-.564,-.295,0,.295,.564])f.box(-2.386+s*.105,y,4.53+v,.02,v?.075:.129,.065,v?steel:navy);
    }
  }
}
function mast(k,x,z,yaw,label,english){
  const f=k.frame(x,z,yaw);
  f.pole(0,3.026,0,.106,6.209,steel);
  f.pole(0,.443,0,.175,.913,metal);
  f.beam([0,5.7,0],[-7.89,5.7,0],.069,metal);
  f.beam([0,6.027,0],[-3.72,5.7,0],.046,metal);
  f.mass(-2.32,5.023,0,3.83,1.06,.108,metal);
  f.sign(-2.32,5.024,.062,3.758,.995,label,english,3);
  for(const u of [-5.44,-7.01]){
    f.box(u,5.29,0,1.39,.461,.284,0x212529);
    for(let i=-1;i<=1;i++){
      f.box(u+i*.437,5.439,.21,.29,.058,.206,0x171f21);
      f.lamp(u+i*.437,5.286,.151,.141,.14,.041,i===-1?0xff5542:0x333c38,0,true);
    }
  }
  for(let j=0;j<4;j++){
    f.pole(0,.39,2.07+j*1.86,.079,.838,metal);
    f.pole(0,.692,2.07+j*1.86,.082,.082,yellow);
  }
}
function powerLine(k){
  const line=[];
  for(let i=-1;i<=1;i++){
    const x=403-i*3.65,z=-530+22*i,f=k.frame(x,z,-.163);
    f.pole(0,4.02,0,.154,8.23,0x898985);
    f.pole(0,1.137,0,.16,1.82,ash);
    for(let j=0;j<4;j++)f.pole(0,.657+j*.32,0,.166,.122,0xf0b13d);
    f.box(0,7.801,0,2.233,.104,.13,metal);
    f.box(.162,4.279,0,.497,.628,.302,0xbfc0b5);
    f.beam([0,6.425,0],[-1.42,6.701,0],.039,steel);
    f.lamp(-1.45,6.65,0,.663,.086,.269,0xffe3a3);
    for(const u of [-.806,.81])f.pole(u,7.981,0,.081,.287,white);
    line.push(f);
  }
  for(let i=0;i<2;i++)for(const [u,y] of [[-.81,8.096],[.81,8.096],[.185,5.788],[-.035,5.573]]){
    const a=line[i].point(u,y,0),b=line[i+1].point(u,y,0);
    let prev=a;
    for(let j=1;j<=6;j++){
      const q=j/6,p={x:a.x+(b.x-a.x)*q,y:a.y+(b.y-a.y)*q-q*(1-q)*(y<7?2.09:1.4),z:a.z+(b.z-a.z)*q};
      k.close.beam(prev,p,y<7?.024:.016,0x36373a);prev=p;
    }
  }
}

const shops=[
  ["성안전기","배선기구   조명   전선",12],["삼일전자","음향기기   수리",2],
  ["교동문구","문구   포장   사무용품",0],["가온조명","LED   LIGHTING",7],
  ["두리커피","ROASTERS",3],["한빛전기","전기자재   공구",9]
];
export function businessStreet(x,z){
  return Math.abs(x-398)<109&&Math.abs(z+530)<91||
    Math.abs(x+171)<119&&Math.abs(z-409)<82||
    Math.abs(x+126)<86&&Math.abs(z+204)<71||
    Math.abs(x-144)<91&&Math.abs(z+749)<85;
}
// Attach bay-size service shops to surveyed street-facing walls only.
export function workshop(f,w,h,n){
  const bays=Math.max(1,Math.round(w/5.2)),span=w/bays;
  const fy=Math.min(3.13,h-.68);
  for(let i=0;i<bays;i++){
    const j=(n+i)%shops.length,u=(i-(bays-1)/2)*span,sw=span-.23;
    const [name,sub,t]=shops[j];
    f.mass(u,fy*.5,.071,span-.015,fy,.142,j%2?0xaca699:0x908278);
    if(j===0||j===3){
      f.mass(u,1.2,.141,sw,2.391,.068,0x8c9294);
      for(let l=0;l<17;l++)f.box(u,.11+l*.137,.196,sw,.036,.027,0xb9babc);
      if(j===0)f.sign(u-.41,1.35,.219,1.13,.704,"임 대","상가 문의",12);
      else f.sign(u,1.49,.218,sw*.68,.428,"조명 수리 · 전구 교체","",0);
    }else{
      f.panel(u,1.23,.165,sw,2.38,0xacc4c4,3,1);
      f.mass(u,1.248,.207,.066,2.39,.092,steel);
      f.mass(u,.165,.193,sw,.31,.083,metal);
      for(const s of [-1,1])f.box(u+s*.111,1.06,.31,.043,.503,.055,rail);
      if(j%2===1){
        f.box(u,2.362,.55,sw,.082,.878,0x315681,0,.149);
        f.box(u,2.216,.958,sw,.207,.039,0x25456d);
      }
    }
    f.mass(u,fy,.171,span-.036,1.017,.376,0x3b3a3a);
    f.sign(u,fy,.369,span-.122,.933,name,sub,t);
    if(h<5)continue;
    if(j%2){
      const x=u+sw*.5-.18;
      f.mass(x,4.62,.588,.153,2.217,.892,ash);
      for(const s of [-1,1])f.sign(x+s*.084,4.616,.585,.812,2.147,name.slice(-2),"",t,s*Math.PI/2);
    }else{
      f.box(u-sw*.27,4.096,.303,.973,.706,.57,0xdbd9cd);
      for(let l=-2;l<=2;l++)f.box(u-sw*.27-.101,4.088+.096*l,.603,.602,.033,.024,steel);
      f.beam([u-sw*.27+.48,4.15,.346],[u+sw*.39,4.12,.141],.035,ash);
    }
  }
  if(h>4.7){
    const rows=Math.max(1,Math.round((h-3.71)/3));
    f.mass(0,(h+3.68)/2,.046,w-.033,h-3.68,.089,n%2?0x9b5642:0xc7c2ac);
    for(let i=0;i<bays;i++){
      const u=(i-(bays-1)/2)*span;
      f.panel(u,(h+3.68)/2,.103,span*.68,h-4.3,0xadbbbb,2,rows);
      f.mass(u,3.914,.163,span*.71,.12,.364,rail);
    }
    f.mass(0,h-.09,.112,w,.18,.264,white);
  }
}
export function districtDetails(k,tile){
  for(const exit of exits)if(here(tile,exit[0],exit[1]))shelter(k,...exit);
  if(here(tile,-180.31,400.09))mast(k,-180.31,400.09,.056,"중앙대로","Jungang-daero");
  if(here(tile,-137.2,-216))mast(k,-137.2,-216,.131,"중앙로역","Jungangno Stn.");
  if(here(tile,403,-530)){
    powerLine(k);
    bicycle(k,k.frame(402.04,-524.18,1.54));
    scooter(k,k.frame(405.14,-534.46,-.62));
  }
  if(here(tile,-175.1,407.3)){
    bicycle(k,k.frame(-169.96,408.12,-.27));
    bicycle(k,k.frame(-170.91,408.91,.18));
  }
}
export function paintStreets(g,tile,u,v,scale){
  for(const [x,z,yaw] of exits){
    if(Math.abs(x-tile.x)>SIZE/2+21||Math.abs(z-tile.z)>SIZE/2+21)continue;
    g.save();g.setTransform(scale,0,0,scale,(x-u)*scale,(z-v)*scale);g.rotate(-yaw);
    g.fillStyle="#aca9a5";g.fillRect(-3.2,-7.8,6.4,16.25);
    g.fillStyle="#c4c1bb";
    for(let j=-12;j<13;j++)for(let i=-5;i<5;i++)g.fillRect(i*.64,j*.64,.59,.6);
    for(let j=0;j<26;j++){
      const value=68+Math.abs(j-13)*5;
      g.fillStyle="rgb("+value+","+(value+1)+","+(value+3)+")";
      g.fillRect(-1.69,-5.094+j*.392,3.38,.394);
      g.fillStyle="#999a95";g.fillRect(-1.69,-5.094+j*.392,3.38,.063);
    }
    g.fillStyle="#edbb4a";
    for(const s of [-1,1]){
      g.fillRect(-1.73,s*5.61-.2,3.46,.4);
      g.fillRect(-.18,s*6.733-1.01,.36,2.02);
    }
    g.restore();
  }
  if(Math.abs(tile.x-398)>SIZE/2+23||Math.abs(tile.z+530)>SIZE/2+31)return;
  g.save();g.setTransform(scale,0,0,scale,(393.4-u)*scale,(-530-v)*scale);g.rotate(.168);
  g.fillStyle="#737476";g.fillRect(-3.45,-23,6.9,53);
  for(const s of [-1,1]){
    g.fillStyle="#d9ae5e";
    for(let j=-23;j<29;j+=3.4)g.fillRect(s*3.105,j,.132,2.09);
    g.fillStyle="#535356";
    for(let j=-22;j<29;j+=8.8)g.fillRect(s*3.286-.153,j,.293,.67);
  }
  g.strokeStyle="#ede9de";g.lineWidth=.196;g.beginPath();
  for(const j of [-18,8,22]){
    g.moveTo(0,j);g.lineTo(0,j+2.17);g.lineTo(-.62,j+1.31);
    g.moveTo(0,j+2.17);g.lineTo(.62,j+1.31);
  }
  g.stroke();g.restore();
}
