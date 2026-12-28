import * as T from "three";
import {glazing as glassFinish} from "./finish.js";
import {parts} from "./travel-parts.js";
import {profile} from "./model-profiles.js";
import {surfaceAt} from "./daegu-art-grid.js";
import {cableBase,cableTop} from "./daegu-sites.js";
import {cablePoint,cableClock,cableSeats,cableSupports} from "./daegu-cable.js";
import {lookout,yaw,ridge} from "./daegu-apsan.js";

const pi=Math.PI,iron=0x283842,steel=0x62808b,pearl=0xf1efdc,wood=0x955930,
  gold=0xffb844,amber=0xffd793,sides=[-1,1],red=0xc83624,green=0x087964;
const slab=new T.BoxGeometry(),ball=new T.SphereGeometry(.5,18,12);
const lit=new T.MeshStandardMaterial({vertexColors:true,roughness:.42,metalness:.12});
const glass=glassFinish(new T.MeshStandardMaterial({color:0x85ccdb,transparent:true,opacity:.106,
  depthWrite:false,side:T.DoubleSide,roughness:.16}));

function mesh(parent,kit,material=lit){
  const child=new T.Mesh(kit.finish(),material);
  parent.add(child);child.receiveShadow=material===lit;
  return child;
}

// The hook is above the cabin's centre of gravity. The windows and doors
// have separate batches so the centre of the doorway is actually open.
const hook=3.67;
function makeCabin(parent,line){
  const shell=parts(T),glazing=parts(T),root=new T.Group(),panels=[];
  const paint=line===0?red:green,openSide=line===0?-1:1;
  const box=(x,y,z,w,h,d,tint,rx,ry,rz)=>shell.add(slab,tint,x,y,z,w,h,d,rx,ry,rz);
  const pane=(...args)=>glazing.add(slab,0xffffff,...args);
  root.name="앞산 케이블카 "+(line+1);parent.add(root);
  const cap=profile(T,[[-.15,1.50,2.24],[-.08,1.621,2.38],[0,1.637,2.417],[.027,1.58,2.31]],
    {power:.15,sides:32,key:"apsan-belly"});
  shell.add(cap,iron,0,-.027,0);
  box(0,-.023,0,3.215,.044,4.67,0x929a96);
  for(let i=-4;i<=4;i++)box(i*.34,.0003,0,.016,.002,4.124,0x687576);
  const top=profile(T,[[0,1.666,2.434],[.09,1.674,2.445],[.181,1.62,2.34],[.235,1.5,2.23]],
    {power:.14,sides:32,key:"apsan-canopy"});
  shell.add(top,pearl,0,2.305,0);
  box(0,2.314,0,3.21,.06,4.71,pearl);
  box(0,2.572,0,1.68,.11,1.55,iron);
  box(0,hook+.12,0,.31,.342,1.43,steel);
  for(const end of sides){
    box(0,3.10,end*.343,.162,1.19,.136,iron,-end*.435);
    box(0,hook,end*.492,.397,.175,.178,iron);
    const x=end*1.609,z=end*2.326;
    box(end*.91,2.261,0,.119,.061,3.18,0xffedbd);
    box(0,.266,z,3.19,.524,.118,paint);
    box(0,.546,z,3.198,.075,.124,pearl);
    box(0,2.194,z,3.19,.239,.126,paint);
    pane(0,1.333,z,3.133,1.51,.023);
    for(const j of [-1,0,1])box(j*1.56,1.324,z,.069,1.568,.117,iron);
    for(const side of sides){
      box(x,1.163,side*2.196,.127,2.32,.138,iron);
      box(end*1.561,1.176,side*2.291,.123,2.331,.185,iron,0,-end*side*.644);
    }
    const door=end===openSide;
    box(x,2.194,0,.111,.237,4.428,paint);
    box(x,2.074,0,.125,.065,4.433,iron);
    for(const sign of sides){
      const span=door?1.523:2.186,mid=sign*(2.193-span*.5);
      box(x,.26,mid,.106,.522,span,paint);
      box(x,.541,mid,.127,.071,span,pearl);
      box(x,.596,mid,.128,.046,span,iron);
      pane(x,1.338,mid,.018,1.466,span);
      box(x,1.332,sign*(door?.659:0),.113,1.55,.066,iron);
      const y=1.142;
      box(end*1.508,y,mid,.044,.044,span,steel);
      box(x,1.288,mid,.071,.065,.077,steel);
    }
    box(0,.215,end*2.101,3.01,.41,.47,0x575f5d);
    for(const sign of sides){
      box(sign*1.528,.718,end*1.722,.045,.878,.046,iron);
      box(sign*1.528,1.161,end*1.976,.045,.046,.551,iron);
      box(sign*1.076,.214,end*2.398,.282,.043,.039,gold);
    }
  }
  for(const seat of cableSeats){
    const sign=Math.sign(seat.v);
    const cushion=profile(T,[[0,.401,.239],[.036,.439,.268],[.098,.431,.252],[.122,.381,.231]],
      {power:.31,sides:16,key:"apsan-seat"});
    shell.add(cushion,0x28445b,-seat.u,seat.y-.122,seat.v);
    shell.add(cushion,0x43617c,-seat.u,.694,seat.v+sign*.218,.99,1,.982,-sign*1.475);
  }
  mesh(root,shell);mesh(root,glazing,glass);
  for(const s of sides){
    const part=parts(T),window=parts(T),panel=new T.Group();
    for(const j of sides)part.add(slab,iron,0,1.026,j*.297,.077,2.052,.056);
    part.add(slab,paint,0,.267,0,.066,.534,.61);
    part.add(slab,pearl,0,.555,0,.068,.057,.611);
    part.add(slab,iron,0,2.007,0,.07,.099,.613);
    part.add(slab,gold,0,1.096,0,.074,.046,.61);
    window.add(slab,0xffffff,0,1.265,0,.019,1.4,.566);
    mesh(panel,part);mesh(panel,window,glass);
    root.add(panel);panels.push({panel,s});
  }
  return (time,eye)=>{
    const p=cableClock(line,time);
    root.visible=(p.x-eye.x)**2+(p.z-eye.z)**2<790**2;
    if(!root.visible)return;
    root.position.set(p.x,p.h,p.z);root.rotation.y=yaw;
    for(const {panel,s} of panels)panel.position.set(openSide*1.694,0,s*(.327+p.doors*.692));
  };
}

function way(k){
  for(let line=0;line<2;line++){
    let prev;
    for(let i=0;i<=122;i++){
      const p=cablePoint(i/122,line),q={x:p.x,y:p.h+hook,z:p.z};
      if(prev)k.far.beam(prev,q,.046,iron);
      prev=q;
    }
  }
  for(const t of cableSupports){
    const p=cablePoint(t),q=cablePoint(t,1),y=p.h+hook;
    const f=k.frame((p.x+q.x)/2,(p.z+q.z)/2,yaw,y);
    const h=y-surfaceAt((p.x+q.x)/2,(p.z+q.z)/2)+2;
    const n=Math.ceil(h/5.3);
    for(const s of sides){
      for(const j of sides){
        const foot=f.at(s*1.042,j*1.17),v=surfaceAt(foot.x,foot.z)-y-.64;
        f.mass(s*1.042,v/2,j*1.17,.215,-v,.215,steel);
        f.mass(s*1.042,v+.461,j*1.17,.848,1.164,.825,0xbbb6a3);
      }
      for(let i=0;i<n;i++){
        const a=-h*i/n,b=-h*(i+1)/n;
        f.mass(s*1.042,a,0,.14,.14,2.51,iron);
        f.mass(0,a,s*1.17,2.18,.14,.14,iron);
        for(const j of sides){
          k.far.beam(f.point(1.042*j,a,s*1.17),f.point(-1.042*j,b,s*1.17),.054,steel);
          k.far.beam(f.point(1.042*s,a,j*1.17),f.point(1.042*s,b,-j*1.17),.054,steel);
        }
      }
      k.far.beam(f.point(1.04*s,-1.87,0),f.point(3.15*s,.71,0),.135,iron);
      f.mass(3.51*s,.443,0,.259,.499,.46,iron);
    }
    f.mass(0,.793,0,8.85,.388,1.34,steel);
    f.mass(0,1.076,0,8.92,.179,1.44,pearl);
  }
}

function station(k,p,upper){
  const f=k.frame(p.x,p.z,yaw,surfaceAt(p.x,p.z));
  const dir=upper?1:-1;
  // The central island is at the height of the walkable terrain. The
  // slotted canopy leaves both hanger tracks unobstructed to the hillside.
  f.mass(0,-.09,0,3.52,.235,9.52,0xc5b59f);
  f.mass(0,4.67,0,12.33,.237,10.38,iron);
  f.mass(0,4.85,0,12.62,.149,10.49,steel);
  f.mass(0,4.95,0,12.68,.076,10.57,pearl);
  for(const side of sides){
    const u=side*5.698;
    f.mass(u,1.972,0,.114,3.82,9.85,steel);
    f.panel(u+side*.083,2.07,0,9.63,2.812,0x96c2cf,6,1,side*pi/2);
    f.mass(u,.613,0,.204,1.127,9.86,wood);
    f.mass(u,4.22,0,.264,.672,9.86,iron);
    f.mass(side*3.51,4.22,1.83*dir,.313,.674,5.51,iron);
    f.mass(side*3.51,.009,0,3.41,.02,8.69,0x4e5757);
    f.box(side*1.47,.043,0,.199,.027,7.744,0xe8ad32);
    f.box(side*1.723,.037,0,.061,.019,8.779,iron);
    f.lamp(side*.913,4.478,.2,.146,.071,7.9,amber);
    for(const sign of sides){
      f.mass(u,2.343,sign*4.896,.423,4.696,.346,wood);
      f.mass(side*1.648,1.064,sign*1.96,.068,.071,2.423,iron);
      f.mass(side*1.648,.352,sign*1.96,.047,.046,2.423,iron);
      for(const d of [.774,1.937,3.155])f.pole(side*1.648,.558,sign*d,.036,1.082,iron);
      for(let i=0;i<5;i++)f.box(side*1.073,.041,sign*(.98+i*.56),.304,.017,.098,pearl);
    }
    f.mass(side*3.52,3.29,dir*4.63,4.117,.81,.19,side>0?red:green);
    f.sign(side*3.52,3.29,dir*4.764,3.78,.734,side>0?"1호차":"2호차",
      upper?"TO  KEUNGOL":"TO  APSAN",side>0?2:3,upper?0:pi);
  }
  f.mass(0,3.857,dir*4.788,6.427,.977,.295,iron);
  f.sign(0,3.85,dir*4.98,6.27,.92,upper?"앞산 산정승강장":"앞산 케이블카",
    upper?"APSAN    ·    UPPER STATION":"KEUNGOL    ·    LOWER STATION",0,upper?0:pi);
  f.mass(0,2.914,dir*4.673,3.525,.813,.141,iron);
  f.sign(0,2.921,dir*4.591,3.361,.703,upper?"우측  전망대":"큰골  출구",
    upper?"RIDGE WALK    300 m":"KEUNGOL    EXIT",3,upper?pi:0);
}

// On the survey point the lookout faces north, toward the city. The deck
// has a south opening onto the mapped ridge path, with rails on three sides.
function deck(parent,k){
  const f=k.frame(lookout.x,lookout.z);
  f.mass(0,-.28,0,18.19,.502,12.19,wood);
  for(const side of sides){
    for(const d of [.179,.568,1.012]){
      f.box(side*9,d,0,.082,.062,12.02,iron);
      f.box(side*6.076,d,6,5.912,.062,.082,iron);
      f.box(0,d,-6,18,.061,.078,iron);
    }
    for(let j=-4;j<=4;j++)f.pole(side*9,.523,j*1.5,.045,1.073,iron);
    for(let j=2;j<=6;j++)f.pole(side*j*1.5,.523,6,.045,1.073,iron);
    f.mass(side*9,1.063,0,.122,.066,12.14,wood);
    f.mass(side*6,1.063,6,6,.066,.122,wood);
    f.lamp(side*9,.929,0,.047,.018,11.92,amber);
    for(let j=1;j<6;j++)f.mass(1.5*j*side,-.334,-6,.311,.817,.346,iron);
  }
  for(let i=-6;i<=6;i++)f.pole(i*1.5,.53,-6,.042,1.081,iron);
  f.mass(0,1.064,-6,18.08,.069,.126,wood);
  f.lamp(0,.944,-6,17.99,.029,.034,amber);
  // A glinting moon arch over the photo spot, with a luminous inner ring.
  const arch=parts(T);
  const arc=r=>Array.from({length:25},(_,i)=>[r*Math.cos(pi*i/24),.422+r*Math.sin(pi*i/24),0]);
  arch.tube(0xd89030,.15,arc(3.79),40,10);
  arch.tube(0xffdc86,.051,arc(3.599),40,8);
  for(const s of sides){
    arch.add(slab,0xbb7523,s*3.79,.23,0,.298,.471,.31);
    arch.add(slab,0x805623,s*3.79,.094,0,.621,.18,.661);
  }
  const arcMesh=mesh(parent,arch);
  arcMesh.position.set(lookout.x,f.base,lookout.z-2.67);
  f.mass(0,3.953,-2.643,2.853,.537,.19,0x8c5826);
  f.sign(0,3.953,-2.519,2.779,.488,"앞산전망대","A P S A N    ·    D A E G U",1);
  // Original moon-rabbit sculpture. A single baked geometry for the whole
  // figure, including the star held in its paws.
  const rabbit=parts(T),cream=0xfff0cf,ink=0x42352c,pink=0xe89b91;
  const ell=(col,x,y,z,w,h,d,lean=0)=>rabbit.add(ball,col,x,y,z,w,h,d,0,0,lean);
  rabbit.add(new T.CylinderGeometry(1.014,1.083,.208,36),0xac8367,0,.104,0);
  ell(cream,0,.842,0,1.172,1.321,1.008);
  ell(cream,0,1.68,.038,1.412,1.25,1.232);
  for(const s of sides){
    ell(cream,s*.346,2.502,-.041,.412,1.27,.405,-s*.161);
    ell(pink,s*.375,2.577,.066,.225,.933,.205,-s*.161);
    ell(ink,s*.253,1.716,.611,.087,.146,.079);
    ell(pink,s*.377,1.598,.554,.201,.112,.076);
    ell(cream,s*.378,.358,.326,.557,.363,.786,s*.083);
    ell(cream,s*.413,1.028,.447,.403,.606,.413,-s*.674);
  }
  ell(ink,0,1.595,.657,.118,.062,.048);
  ell(gold,0,1.068,.679,.698,.698,.698);
  ell(cream,0,.695,-.52,.437,.462,.43);
  for(const s of sides)rabbit.tube(ink,.012,[[0,1.572,.655],[s*.05,1.538,.653],[s*.109,1.57,.645]],5,6);
  const animal=mesh(parent,rabbit);
  animal.position.set(lookout.x-4.47,f.base,lookout.z+1.3);
  animal.rotation.y=.54;
  f.lamp(-4.019,1.104,1.922,.166,.218,.146,amber,0,true);
  return eye=>{
    const near=(eye.x-lookout.x)**2+(eye.z-lookout.z)**2<320**2;
    animal.visible=arcMesh.visible=near;
  };
}

// Wayfinding along the ridge trail. Timber edging follows the actual height
// samples, so there is no separate floating floor on steep parts.
function trail(k){
  const mark=(x,z,angle,name,small)=>{
    const f=k.frame(x,z,angle);
    f.pole(0,.882,0,.094,1.917,wood);
    f.mass(0,1.613,0,2.552,.591,.084,iron);
    f.sign(0,1.613,.053,2.47,.55,name,small,3);
    f.sign(0,1.613,-.053,2.47,.55,"산정승강장","C A B L E    C A R",0,pi);
    f.lamp(0,1.941,0,2.53,.066,.195,amber);
  };
  mark(-1483.98,5173.7,1.658,"앞산전망대","숲길    ·    약 300 m");
  mark(-1473.19,5158.12,.21,"전망대","B I P A S A N");
  mark(-1482.83,5063.95,-.14,"앞산전망대","약 190 m");
  mark(-1449.74,4992,.17,"비파산","전망대   115 m");
  mark(-1447.32,4915.46,.15,"앞산전망대","전망 데크   35 m");
  for(let i=3;i<ridge.length-1;i++){
    const a=ridge[i-1],b=ridge[i];
    const dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz),n=Math.ceil(len/2.89);
    for(const s of sides){
      const d=2.078*s,point=(j,y)=>{
        const x=a.x+j*dx/n+d,z=a.z+j*dz/n;
        return {x,z,y:surfaceAt(x,z)+y};
      };
      const rail=i===18||i===19||i>=4&&i<=9&&s>0;
      for(let j=0;j<n;j++){
        if(rail){
          const p=point(j,0);
          const f=k.frame(p.x,p.z);
          f.pole(0,.471,0,.062,1.045,wood);
          for(const y of [.536,.937])k.close.beam(point(j,y),point(j+1,y),.041,wood);
        }
        if(!j&&(i+s)%2===0){
          const p=point(j,0),f=k.frame(p.x,p.z);
          f.box(0,.374,0,.167,.787,.166,iron);
          f.lamp(0,.687,0,.182,.135,.181,amber);
        }
      }
    }
  }
  // A small hiker shelter beside the mapped mast and summit footpath.
  const f=k.frame(-1456,4972.8,.238),tiles=0x27353f;
  f.mass(0,.142,0,5.403,.292,5.403,wood);
  for(const s of sides)for(const t of sides){
    f.pole(s*2.157,1.332,t*2.157,.12,2.626,wood);
    f.box(s*2.148,2.613,0,.283,.283,4.973,wood);
    f.box(0,2.613,s*2.148,4.97,.283,.283,wood);
  }
  f.shape(new T.CylinderGeometry(.147,1,1,4).rotateY(pi/4),0,3.165,0,4.607,1.174,4.607,tiles);
  f.mass(0,2.56,0,6.512,.14,6.512,tiles);
  const antenna=k.frame(-1449.2,4962.1);
  antenna.pole(0,8.4,0,.183,17.4,steel);
  for(let i=0;i<3;i++){
    antenna.box(0,13+i*1.18,0,1.85,.06,.074,iron,i*1.07);
    antenna.box(.714*Math.cos(i*1.07),13+i*1.18,-.714*Math.sin(i*1.07),.213,.811,.624,pearl,i*1.07);
  }
  antenna.lamp(0,17.14,0,.21,.22,.21,red,0,true);
}

export function buildCable(parent,k){
  way(k);
  station(k,cableBase,false);station(k,cableTop,true);
  trail(k);
  const renderDeck=deck(parent,k);
  const cars=[makeCabin(parent,0),makeCabin(parent,1)];
  return (state,camera)=>{
    renderDeck(camera.position);
    for(const update of cars)update(state.clock,camera.position);
  };
}
