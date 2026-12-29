// Existing parcels on the Duryu–Seongseo corridor. Keep the measured
// footprint and roofline; signs are fictional, selected by neighbourhood.
import {menus} from "./daegu-food.js";
import {roads} from "./daegu-layout.js";
const bins=new Map(),profiles=new WeakMap();
const key=x=>Math.floor(x/128);
function index(){
  for(const r of roads){
    if(r.name!=="달구벌대로"||r.bridge||r.kind!=="street"||r.width<8)continue;
    for(let i=1;i<r.points.length;i++){
      const a=r.points[i-1],p=r.points[i];
      if(a.x> -2300||a.x< -11200)continue;
      const dx=p.x-a.x,dz=p.z-a.z,len=dx*dx+dz*dz;
      if(len<.1)continue;
      const s={a,dx,dz,len,half:r.width/2};
      for(let n=key(Math.min(a.x,p.x)-95);n<=key(Math.max(a.x,p.x)+95);n++){
        if(!bins.has(n))bins.set(n,[]);
        bins.get(n).push(s);
      }
    }
  }
}
function nearest(x,z){
  let min=Infinity,ux,uz,half;
  for(const s of bins.get(key(x))??[]){
    const a=s.a.x-x,b=s.a.z-z;
    const t=Math.min(1,Math.max(0,-(s.dx*a+s.dz*b)/s.len));
    const u=a+t*s.dx,v=b+t*s.dz,q=u*u+v*v;
    if(q>=min)continue;
    min=q;ux=u;uz=v;half=s.half;
  }
  if(!half)return null;
  const radius=Math.sqrt(min);
  return {gap:radius-half,nx:ux/(radius||1),nz:uz/(radius||1)};
}
export function avenueProfile(b){
  if(b.x> -2420||b.x< -11050||b.z<650||b.z>2440||b.h<3.8)return null;
  if(profiles.has(b))return profiles.get(b);
  if(!bins.size)index();
  const road=nearest(b.x,b.z);
  let profile=null;
  if(road&&road.gap<68+Math.min(69,Math.hypot(b.w,b.d)*.5)){
    const district=b.x> -4420?0:b.x> -6400?1:b.x> -9000?2:3;
    const broad=Math.max(b.w,b.d);
    const type=b.h>46?"highrise":district===2&&road.nz<-.5&&b.h<15&&broad>21?"works":
      b.h>=19&&broad>=27?"office":"commercial";
    const seed=Math.abs(Math.imul(Math.round(b.x*10),2654435761)^Math.round(b.z*10));
    profile={type,seed,district};
  }
  profiles.set(b,profile);
  return profile;
}
export function visibleShop(x,z,nx,nz,type){
  const road=nearest(x,z);
  if(!road||road.gap<1.15||road.gap>65)return false;
  // Back streets retain their own storefronts; secondary faces get
  // boulevard signage only at corners looking out onto the carriageway.
  return road.nx*nx+road.nz*nz>(type>=2&&road.gap<31 ? .23 : .63);
}

// The letter atlas caches by aspect as well as text. Keep each tenant
// to one constant sign shape, irrespective of the bay it is mounted in.
const shops=[
  ["한빛안경","안경  ·  렌즈",9],["다온약국","처방조제",12],["초록정원","꽃  ·  식물",3],["오월제과","빵  ·  케이크",6],
  ["정성김밥","분식  ·  도시락",13],["나무부동산","매매  ·  전월세",9],["동네반찬","우리집 밥상",1],["도원갈비","숯불구이",2],
  ["이곡커피","원두  ·  디저트",0],["골목식당","한식  ·  정식",3],["은행나무","차  ·  다과",5],["따끈국수","멸치국수  ·  비빔국수",2],
  ["달빛포차","안주  ·  호프",8],["청춘분식","떡볶이  ·  튀김",13],["한장인쇄","출력  ·  제본",9],["온음문고","도서  ·  문구",7]
];
const upstairs=[
  ["해솔치과","치과",12],["새봄내과","내과",9],["라온안과","안과",7],["한마음재활의원","재활",3],
  ["채움학원","수학",9],["봄날한의원","한의원",3],["다솜세무","세무",0],["누리어학원","영어",2],
  ["푸른동물병원","동물병원",9],["리듬요가","요가",10],["한결정형외과","정형외과",12],["나래스포츠","헬스",3],
  ["별밤노래방","노래방",8],["소소당구장","당구",3],["봄결헤어","헤어",4],["스터디카페","독서실",0]
];
const workshops=[["성서정밀","금형  ·  기계",12],["대성공구","철물  ·  공구",9],["산단전기","배전  ·  제어",3],["한결모터스","자동차 정비",2]];
const tones=[0x203f5e,0xfcf2dc,0xab3930,0x266051,0x684863,0xe7c07a,0x833726,0xf6e9cd,0x302640,0x24539c,0x65425a,0xc2e6ef,0xebefea,0xe38b24];
const ivory=0xebe8df,granite=0x898c8a,metal=0x405261,glass=0x9db9c7,brass=0xcca965;
function label(f,u,y,z,width,tenant,sub=true){
  const [name,small,t]=tenant,w=Math.min(width,6.6);
  f.mass(u,y,z,width,w/5+.065,.105,tones[t]);
  f.sign(u,y,z+.066,w,w/5,name,sub?small:"",t);
}
function blade(f,x,y,tenant){
  const [,name,t]=tenant;
  f.mass(x,y,.73,.155,3.65,1.02,metal);
  for(const s of [-1,1])f.sign(x+s*.086,y,.73,.94,3.54,name,"",t,s*Math.PI/2);
}
function workplace(f,w,h,seed,small){
  const unit=workshops[seed%4],trim=tones[unit[2]],rise=Math.min(h-1.5,3.8);
  f.mass(0,h*.5,.064,w-.045,h,.135,0xb0babc);
  f.mass(0,h-.215,.15,w-.04,.43,.37,trim);
  if(h>6.5)f.panel(0,h-1.59,.151,w-1.19,1.46,glass,Math.ceil(w/1.4),1);
  const bays=Math.max(1,Math.round(w/8)),step=w/bays;
  for(let j=0;j<bays;j++){
    const x=(j-(bays-1)*.5)*step;
    f.mass(x,rise/2,.15,step-.65,rise,.08,0x72818a);
    if(!small)for(let i=1;i<8;i++)f.box(x,i*rise/8,.207,step-.71,.051,.025,0xadb6b8);
    f.mass(x,rise+.1,.42,step-.2,.13,.73,metal);
    f.mass(x-step*.5+.12,rise*.5,.2,.235,rise,.23,trim);
  }
  label(f,0,rise+.69,.203,Math.min(w-.29,5.2),unit);
}
function residential(f,w,h,seed,front,small){
  const shade=seed%2?0x526376:0x8d7562,top=front?4.3:.56;
  const levels=Math.max(2,Math.round((h-top)/3.05));
  const stripes=Math.max(1,Math.min(6,Math.round(w/5.2))),step=w/stripes;
  f.mass(0,h-.55,.147,w-.02,1.11,.36,shade);
  for(let i=0;i<stripes;i++){
    const x=(i-(stripes-1)*.5)*step;
    const accent=(i+seed)%3===1;
    f.mass(x,(h+top)/2,.09,step-.02,h-top,.21,accent?shade:ivory);
    f.panel(x,(h+top)/2-.4,.22,step*(accent ? .53 : .8),h-top-1.65,
      accent?0xadc3ce:0xdde4e4,Math.max(1,Math.round(step/1.74)),levels);
    if(!small&&accent)f.mass(x+step*.31,(h+top)/2,.24,.21,h-top,.43,ivory);
  }
  if(!front)return;
  f.panel(0,2.06,.076,w-.22,3.95,glass,Math.round(w/1.6),1);
  const entry=Math.min(w-.36,6);
  f.mass(0,3.75,.67,entry,.3,1.32,metal);
  for(const s of [-1,1])f.mass(s*(entry*.5-.13),1.82,.56,.26,3.65,.74,granite);
  f.lamp(0,3.57,.97,entry-.69,.05,.15,0xffe4a9);
}
function shop(f,x,w,tenant,n,small){
  const tint=tones[tenant[2]],door=Math.min(1.53,w*.29),u=x+(w-door)/2-.27;
  if(f.tenant){f.tenant(u,tenant[0]);return;}
  if(menus[tenant[0]])f.sign(u,1.87,.293,Math.min(.7,door-.12),.25,"영업 중","",3);
  f.panel(x,1.32,.077,w-.22,2.53,n%2?0xb2d4df:0x8b9eac,Math.max(2,Math.round(w/1.67)),1);
  f.mass(x,2.84,.274,w-.056,.17,.55,tint);
  f.mass(x-w*.5+.1,1.4,.125,.18,2.82,.214,metal);
  f.mass(x+(w*.5-.097),1.4,.125,.19,2.82,.214,metal);
  f.mass(u,1.28,.157,door,2.56,.137,metal);
  f.panel(u,1.26,.235,door-.085,2.41,0xd8e1e2,2,1);
  if(!small){
    for(const s of [-1,1])f.box(u+s*.094,1.24,.28,.036,.54,.05,brass);
    f.lamp(x,2.725,.423,w-.34,.05,.066,0xffe1ac);
    f.box(x-door*.5,.18,.19,w-door-.5,.34,.28,granite);
    if(n%3===1){
      const span=(w-.2)/7;
      for(let j=0;j<7;j++)f.box(x+span*(j-3),2.59,.53,span,.089,.91,j%2?tint:ivory,0,.285);
    }
  }
  label(f,x,3.47,.208,w-.1,tenant);
}
export function avenueWall(f,w,h,p,front,small,seed){
  if(p.type==="highrise"&&w>3&&h>18){
    residential(f,w,h,p.seed,front,small);
    return true;
  }
  if(!front||w<3.8||h<4.36)return false;
  if(p.type==="works"&&w>=6&&h>=6){
    workplace(f,w,h,seed,small);return true;
  }
  const office=p.type==="office",accent=office?metal:[0x934e40,0x938272,0x6e787b,0xefe6d2][p.seed%4];
  const count=Math.max(1,Math.min(4,Math.round(w/(office?9.7:7.2)))),step=w/count;
  f.mass(0,h-.151,.127,w-.037,.31,.366,accent);
  if(h>5){
    const floors=Math.max(1,Math.round((h-4.25)/3.34)),fh=(h-4.25)/floors;
    f.panel(0,(h+4.25)/2-.1,.044,w-.36,h-4.7,office?0x96bccf:0xc1ced6,Math.ceil(w/(office?1.75:2.28)),floors);
    for(let j=0;j<Math.min(5,floors);j++){
      const y=4.29+j*fh;
      f.mass(0,y,.108,w-.035,.35,.227,accent);
      if(j>=3||small&&j>0||fh<2.05||office&&j!==0&&p.district!==2)continue;
      for(let i=0;i<count;i++){
        if(i>0&&(i+seed+j)%3===0)continue;
        const x=step*(i-(count-1)*.5);
        label(f,x,y+.59,.23,step-.21,upstairs[p.district*4+(seed+j*3+i)%4],false);
      }
    }
    for(const s of [-1,1])f.mass(s*(w*.5-.123),h*.5,.13,.235,h,.269,accent);
    if(h>8.24&&w>5.2)blade(f,w*.5-.34,5.94,upstairs[p.district*4+seed%4]);
  }
  for(let i=0;i<count;i++){
    const n=seed+i,x=step*(i-(count-1)*.5);
    shop(f,x,step,shops[p.district*4+n%4],n,small);
  }
  return true;
}
