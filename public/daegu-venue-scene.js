import * as T from "three";
import {batch} from "./home-scene.js";
import {localDaegu} from "./region-coordinates.js";
import {booth,cafeTables,levels,venueLocal,stagePerformers,venueX} from "./daegu-venue.js";
import {tracks,venueTracks,houseMix} from "./daegu-venue-audio.js";
import {clubBar,pulseFloor} from "./daegu-venue.js";

const pi=Math.PI,navy=0x203956,mint=0x76ebd6,vanilla=0xfff1cd,pink=0xff7e98,amber=0xffbb55,
  steel=0x8ea6b5,oak=0xd09966,ink=0x191f35;
const paint=hex=>typeof hex==="string"?hex:"#"+hex.toString(16).padStart(6,"0");

// A single small sign atlas per floor keeps every wayfinding label in one draw.
function makeRoom(n){
  const root=new T.Group(),b=batch(root),g=batch(root),signs=[];
  root.position.set(venueX,0,levels[Math.max(0,n)].z);
  root.name=n<0?"반짝상가":levels[n].title;
  function label(name,x,y,z,w,h,angle=0,bg=navy,color=vanilla){
    signs.push({name,x,y,z,w,h,angle,bg,color});
  }
  function finish(){
    const shell=b.finish(),lit=g.finish(true);
    shell.receiveShadow=n<1||n===4;
    shell.material.emissive.set(0xfeeadd);
    shell.material.emissiveIntensity=n===2||n===3||n===pulseFloor?.01:.065;
    if(signs.length){
      const canvas=document.createElement("canvas");
      const row=116;
      canvas.width=1024;canvas.height=row*Math.ceil(signs.length/2);
      const ctx=canvas.getContext("2d"),pos=[],uv=[],ids=[];
      signs.forEach(({name,x,y,z,w,h,angle,bg,color},i)=>{
        const x0=512*(i%2),y0=row*Math.floor(i/2),width=Math.min(508,Math.round((row-4)*w/h)),
          height=Math.round(width*h/w),size=Math.min(.68*height,width*1.5/name.length);
        ctx.fillStyle=paint(bg);ctx.fillRect(x0,y0,512,row);
        ctx.fillStyle=paint(color);ctx.textAlign="center";ctx.textBaseline="middle";
        ctx.font="800 "+Math.round(size)+"px 'Yuram Sign','Malgun Gothic',sans-serif";
        ctx.fillText(name,x0+256,y0+row*.53,width*.9);
        const start=i*4;
        ids.push(start,start+1,start+2,start,start+2,start+3);
        for(const [sx,sy] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
          pos.push(x+sx*w*.5*Math.cos(angle),y+sy*h*.5,z-sx*w*.5*Math.sin(angle));
          uv.push((x0+256+sx*width*.5)/canvas.width,1-(y0+row*.5-sy*height*.5)/canvas.height);
        }
      });
      const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
      const geo=new T.BufferGeometry();
      geo.setAttribute("position",new T.Float32BufferAttribute(pos,3));
      geo.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
      geo.setIndex(ids);
      root.add(new T.Mesh(geo,new T.MeshBasicMaterial({map,toneMapped:false})));
    }
    return {root,shell,lit};
  }
  return {root,b,g,label,finish};
}
function flowerpot(b,x,z,y=.04,s=1){
  b.cyl(0xb3634e,x,y+.29*s,z,.37*s,.26*s,.58*s,12);
  b.cyl(0xf2a068,x,y+.53*s,z,.4*s,.4*s,.11*s,12);
  b.cyl(0x533d43,x,y+.588*s,z,.32*s,.32*s,.02*s,12);
  for(let i=0;i<9;i++){
    const a=i*2.4,r=s*(.16+.05*(i%4)),h=s*(1.05+.18*(i%3));
    const u=Math.cos(a),v=Math.sin(a);
    const leaf=new T.SphereGeometry(1,6,4).scale(.145*s,h*.49,.055*s);
    leaf.rotateZ(-.32-r).rotateY(-a);
    b.add(leaf,[0x418764,0x66b479,0x96c674][i%3],x+u*r,y+h*.83,z+v*r);
  }
}
function exterior(){
  const {b,g,label,finish}=makeRoom(-1);
  b.box(0xd6d6d4,0,11.55,0,21.84,13.8,21.84);
  for(let j=0;j<4;j++){
    const h=.05+j*4.58;
    b.box(navy,0,h+4.46,0,22.23,.49,22.22);
    b.box(j===0?0xf7c07d:0xdabc9b,0,h+4.68,0,22.4,.12,22.4);
    for(const side of [-1,1]){
      for(let i=-4;i<=4;i++){
        const u=i*2.27,color=[0x5d8698,0x8cabb4,0x305770,0x3e7086][(i+5+j*3)%4];
        if(j||Math.abs(i)>1){
          b.box(color,11*side,h+2.3,u,.12,2.65,2.03);
          if(j)g.box((j+i)%2?0xffdb9b:0xc6f1fa,11.069*side,h+3.5,u,.04,.09,1.89);
        }
        b.box(color,u,h+2.35,11*side,2.02,2.65,.13);
      }
      for(let i=0;i<3;i++){
        b.box(0xb26550,side*(10.5-i*.32),h+2.11,side*11.04,.18,4.42,.23);
        b.box(0xb26550,side*11.04,h+2.11,-side*(10.5-i*.32),.23,4.42,.18);
      }
    }
  }
  // Folded pearl cladding around a two-storey glazed lobby. The west door
  // stays at the original floor level, centred on the playable entrance.
  const white=0xecebe6,frame=0x202629,leaf=0x407634;
  b.box(white,-11.235,13.27,0,.147,10.26,22.12);
  for(let j=-25;j<=25;j++)b.box(0xd3d8d5,-11.326,13.26,j*.425,.044,10.13,.04);
  for(let j=0;j<5;j++)b.box(0xc1c5c2,-11.321,8.44+j*2.18,0,.04,.029,21.96);
  b.box(frame,-11.348,18.44,0,.429,.235,22.39);
  b.box(white,-11.364,10.54,0,.084,1.885,10.34);
  label("반짝상가",-11.415,10.54,0,7.51,1.85,-pi/2,white,leaf);
  for(const side of [-1,1]){
    const end=side*10.56;
    b.box(frame,-11.344,.117,side*6.033,.23,.154,8.02);
    b.box(white,-11.222,4.33,end,.309,8.66,1.02);
    b.box(frame,-11.323,4.116,side*10.02,.263,8.232,.21);
    b.box(frame,-11.271,1.862,side*2.02,.272,3.724,.175);
    b.box(0xbec9c9,-10.94,1.86,side*6,.169,3.68,7.95);
    for(let j=0;j<4;j++){
      const z=side*(3+2*j);
      b.box(j%2?0x74909d:0x648696,-11.062,1.82,z,.095,3.59,1.991);
      b.box(frame,-11.208,1.827,z+side*.971,.172,3.654,.072);
      b.box(0xafd6dd,-11.119,2.53,z,.01,.041,1.9);
      g.box(0xffeed3,-11.123,3.315,z,.032,.046,1.56);
      b.box(0x3b5155,-11.124,.46,z,.02,.91,1.9);
    }
    for(let j=0;j<3;j++){
      const z=side*(4.12+1.13*j);
      b.box(0x222c32,-11.184,1.757,z,.09,2.08,.924);
      label(levels[j+1].title,-11.245,2.293,z,.887,.307,-pi/2,frame,0xe8ecdc);
      label(levels[j+1].label,-11.247,1.609,z,.835,.812,-pi/2,frame,levels[j+1].hue);
    }
  }
  for(let j=-5;j<5;j++){
    const z=(j+.5)*2;
    b.box(j%3?0x7694a2:0x648598,-11.228,5.917,z,.123,4.43,1.989);
    b.box(0xb6c8c9,-11.299,6.21,z,.013,.065,1.964);
    b.box(frame,-11.322,5.93,j*2,.129,4.43,.074);
  }
  for(const y of [3.65,4.332,8.125])b.box(frame,-11.344,y,0,.23,.154,20.16);
  b.box(frame,-11.651,3.673,0,1.43,.159,5.2);
  g.box(0xfff3d5,-12.328,3.571,0,.039,.051,5.12);
  label("반 짝 상 가",-11.478,3.983,0,3.94,.642,-pi/2,frame,white);
  b.box(frame,-11.347,4.274,-3.42,.256,.136,1.539);
  b.box(frame,-11.872,4.92,-3.42,1.221,1.22,.149);
  for(const side of [-1,1])label("반짝",-11.872,4.92,-3.42+side*.083,1.15,1.15,
    side===1?0:pi,white,leaf);
  for(let i=0;i<9;i++)flowerpot(b,-9.88,-8.8+i*2.2,18.56,1.3);
  return finish();
}
function shell(room,n){
  const {b,g,label}=room,club=n===2||n===3||n===pulseFloor,roof=n===4,tint=levels[n].hue,
    wall=club?0x1f2340:n===1?0xffdeaa:0xffedd9,base=club?0x252944:n===1?0xcf9d6b:roof?0xb48765:0xded8c7;
  b.box(base,0,-.045,0,22,.17,22);
  for(let i=-7;i<=7;i++){
    b.box(club?0x17192f:roof||n===1?0xa57450:0xc1b8ae,0,.041,i*1.4,22,.002,.016);
    if(!roof&&n!==1)b.box(club?0x17192f:0xc1b8ae,i*1.4,.041,0,.016,.002,22);
  }
  for(const s of [-1,1]){
    if(!roof){
      b.box(wall,0,2.32,s*10.9,22,4.6,.2);
      b.box(navy,0,.145,s*10.75,22,.21,.11);
      if(n||s===1)b.box(wall,s*10.9,2.32,0,.2,4.6,22);
      else for(const a of [-1,1])b.box(wall,-10.9,2.32,6.5*a,.2,4.6,9);
      if(n||s>0)b.box(club?0x282843:0xad7557,s*10.76,1.48,0,.09,2.1,19.98);
      if(n===0&&s<0){
        b.box(navy,-10.88,3.92,0,.22,1.16,4.02);
        // Keep the street opening clear, even at a glancing camera angle.
        for(const a of [-1,1])g.box(mint,-10.63,1.58,a*2,.11,3.12,.08);
      }
      g.box(club?tint:0xffe0ac,0,4.18,s*10.69,21.6,.067,.065);
      g.box(club?tint:0xffe0ac,s*10.63,4.18,0,.066,.067,21.45);
    }
    for(let j=-4;j<=4&&!roof;j++){
      if(!n&&s<0&&Math.abs(j)<=1)continue;
      const u=j*2.3;
      b.box(club?navy:0x658a9d,s*10.66,2.19,u,.16,2.33,2.12);
      b.box(club?0x38365b:0xffeacb,s*10.53,1.04,u,.24,.12,2.19);
      if(!club){
        b.box(0xabc2ca,s*10.56,2.92,u,.054,.48,2.02);
        b.box(oak,s*10.53,2.21,u,.072,2.19,.064);
      }
    }
  }
  if(!roof){
    b.box(club?ink:0xffeacc,0,4.58,0,22,.16,22);
    for(const x of [-7,0,7])for(const z of [-7,0,7]){
      b.cyl(navy,x,4.43,z,.58,.55,.15,20);
      g.cyl(club?tint:0xfff3d2,x,4.345,z,.48,.48,.026,20);
    }
  }
  if(n===pulseFloor)return;
  // The mall floors share a cab and stairwell footprint.
  b.box(navy,0,1.83,9.87,3.52,3.58,2.3,.09);
  for(const s of [-1,1]){
    b.box(steel,s*.58,1.44,8.697,1.144,2.77,.067);
    b.box(0xbcd1db,s*1.14,1.44,8.648,.061,2.79,.068);
  }
  g.box(tint,1.409,1.22,8.672,.19,.27,.062);
  label("엘리베이터   "+levels[n].label,0,3.146,8.674,3.12,.58,pi,navy,tint);
  if(n){
    b.box(0x284865,9,1.72,-9.9,3.37,3.36,2.32);
    b.box(0x567288,9,1.32,-8.713,2.46,2.56,.07);
    g.box(mint,8.14,1.04,-8.645,.35,.078,.09);
    label("↓  "+levels[n-1].label+"  내려가기",9,2.919,-8.68,3.18,.48,0,navy,mint);
  }
  if(!roof){
    for(let i=0;i<16;i++){
      const v=(i+.58)*2.28/16,z=4.8-(i+.5)*6/16;
      b.box(club?0x3c4260:0xc7b298,8.914,.04+v*.5,z,3.433,v,.378);
      g.box(i%4===0?tint:0xffefd0,8.914,.036+v,z+.165,3.3,.021,.045);
    }
    b.box(club?0x39455b:0xcbbf9e,8.914,1.18,-2.48,3.433,2.28,2.56);
    b.box(navy,8.914,2.218,-3.74,3.46,4.43,.23);
    for(let i=0;i<9;i++){
      const y=.04+i*2.28/8;
      b.cyl(steel,7,y+.49,4.8-i*.75,.045,.05,.978,8);
    }
    b.line(steel,.075,[[7,1.035,4.81],[7,3.316,-1.2],[7,3.316,-3.56]]);
    b.box(navy,7,1.137,-2.38,.18,2.25,2.67);
    for(let j=0;j<8;j++)b.box(navy,7,(j+.5)*2.28/16,4.425-.75*j,.16,(j+.5)*2.28/8,.75);
    label(levels[n+1].title,8.9,3.57,-3.608,3.16,.62,0,navy,levels[n+1].hue);
    label("↑  "+levels[n+1].label,8.92,3.13,-3.608,2.43,.32,0,navy,vanilla);
    label("↑  계단  "+levels[n+1].label,6.899,1.55,3.25,2.47,.71,-pi/2,navy,vanilla);
  }
}
function ground({b,g,label}){
  const cx=booth.x,z=booth.z;
  // The portrait camera sees these layers from 2.72 m in front of the mat.
  b.box(0x219f9c,cx,1.92,-9.23,8.6,3.76,2.38,.13);
  g.box(0x75cfd0,cx,1.87,-8.018,7.34,3.61,.05);
  g.cyl(0xffe69a,cx+.95,2.21,-7.977,.59,.59,.025,36,pi/2);
  for(let i=-3;i<=3;i++){
    const u=cx+i*1.2;
    g.cyl(i%2?0x24929c:0x40afa7,u,.11,-7.946+i*.002,.92+.18*Math.cos(i*3),1.02,.015,28,pi/2);
    for(let j=0;j<3;j++){
      const k=3*(i+3)+j,h=.34+.39*((k*5)%3);
      g.box(k%2?0x216589:0x355784,u+j*.38-.4,h*.5,-7.919,.38,h,.028);
      g.box(0xffdf93,u+j*.38-.4,h*.7,-7.901,.2,.057,.018);
    }
  }
  for(let i=0;i<18;i++){
    const u=cx-3.24+i*.38,y=1.34+1.74*(.5+.48*Math.sin(i*215)),s=(i%4+1)*.046;
    g.box(vanilla,u,y,-7.906,s,.024,.016);
    g.box(vanilla,u,y,-7.904,.024,s,.016);
  }
  for(const side of [-1,1]){
    const x=cx+side*4.16;
    b.box(0x178183,x,1.91,-6.31,.54,3.76,5.61,.12);
    for(let i=0;i<8;i++)b.cyl(i%2?0x31717e:0x48a9a7,x-side*.27,1.59,-6.75+i*.38,.17,.17,3.12,10);
    g.box(amber,x,1.61,-3.48,.07,3,.05);
  }
  b.box(0x216175,cx,3.54,-3.62,8.69,1.09,.61,.14);
  label("동 성 로   네 컷",cx,3.55,-3.297,6.16,.93,0,0x216175,vanilla);
  b.box(mint,cx,.049,z,3.37,.018,1.44);
  b.box(0x209c9d,cx,.059,z,3.16,.003,1.25);
  for(const side of [-1,1])for(const j of [-1,1])b.oval(mint,cx+.69*side+j*.129,.065,z,.179,.013,.38,side*j*.14);
  label("동성로  →",-10.658,3.94,0,3.54,.64,pi/2,navy,mint);
  // A floor directory immediately opposite the street entrance.
  b.box(navy,6.94,2.21,.16,.28,4.24,4.25,.08);
  levels.forEach((floor,i)=>{
    if(!floor.separate)label(floor.label+"   "+floor.title,6.784,.76+i*.7,.15,3.9,.64,-pi/2,navy,floor.hue);
  });
  // Small capsule collection on brass rails, with a freestanding vanity mirror.
  const tones=[0xe68564,0x9579ab,0x346fa4,0xe39a5b,0x6fa769,0x568daf,0xea7790];
  function rack(x,z,turned){
    function part(c,u,y,v,w,h,d,r=0,rz=0){
      b.box(c,turned?x-v:x+u,y,turned?z+u:z+v,turned?d:w,h,turned?w:d,r,turned?rz:0,0,turned?0:rz);
    }
    part(oak,0,.21,0,5.05,.31,1.49,.1);
    for(const s of [-1,1])part(navy,s*2.28,1.21,0,.077,2.1,.15);
    part(amber,0,2.22,0,4.74,.086,.1);
    for(let i=0;i<7;i++){
      const u=(i-3)*.631,color=tones[(i+(turned?4:0))%7];
      part(ink,u,2.15,0,.04,.19,.034);
      for(const s of [-1,1]){
        part(oak,u+s*.11,2,.00,.31,.045,.06,0,-s*.46);
        part(color,u+s*.245,1.64,0,.19,.56,.25,.04,s*.16);
      }
      part(color,u,1.522,0,.465,.825,.31,.069);
      part(vanilla,u,1.913,turned?.14:-.14,.189,.066,.076,.027);
      part(vanilla,u,1.15,turned?.145:-.145,.44,.042,.079,.017);
    }
  }
  rack(-5.55,8.25,false);rack(4.4,-6,true);
  b.box(0x963d50,-5.55,2.83,8.25,5.12,.91,.24,.11);
  label("내 옷장   /   FITTING",-5.55,2.83,8.109,4.87,.72,pi,0x963d50);
  b.cyl(oak,3.9,.192,3.9,1.22,1.24,.296,30);
  b.box(0x9f523e,3.83,1.58,3.86,1.94,2.52,.31,.153);
  b.box(0xb5dbeb,3.83,1.58,3.693,1.54,2.28,.036);
  for(let j=0;j<8;j++)for(const s of [-1,1])g.oval(vanilla,3.83+s*.86,.59+j*.288,3.68,.093,.093,.092);
  label("내 옷장",3.83,1.83,4.032,1.74,.55,0,0x9f523e);
  flowerpot(b,-8.37,8.56,.04,.98);flowerpot(b,3.84,4.55,.34,.66);
}
function mug(b,x,y,z,col){
  b.cyl(vanilla,x,y+.018,z,.159,.14,.034,13);
  b.cyl(col,x,y+.117,z,.11,.081,.17,16);
  b.cyl(0x76432a,x,y+.204,z,.091,.091,.007,16);
  b.add(new T.TorusGeometry(.065,.016,5,10),col,x+.101,y+.132,z);
}
function cafe({b,g,label}){
  b.box(0x984926,-3,.61,-7.41,9.54,1.14,1.18);
  b.box(oak,-3,.346,-8.636,6.45,.594,1.03,.03);
  for(let j=0;j<37;j++)b.box(oak,j*.247-7.446,.6,-6.788,.177,1.08,.072);
  b.box(0xffe7b9,-3,1.169,-7.39,9.76,.15,1.46,.056);
  b.box(0x4c473c,-3,1.633,-10.5,9.96,3.24,.29);
  b.furnish(add=>{
    for(const s of [-1,1]){
      const x=-3+s*3.56;
      add("cabinet_medium_decorated",x,.04,-9.891,2.59,2.146,.887,0,
        {1:oak,2:0x905039,4:amber,5:0xdbe7bd,8:0x379184});
      add("shelf_B_large_decorated",x,2.238,-10.032,2.541,.716,.61,0,
        {3:oak,8:amber,10:0x428581});
    }
    for(let j=0;j<3;j++){
      b.box(oak,-3,.82+.68*j,-10.07,4.24,.09,.67);
      for(let i=0;i<6;i++)jar(i*.627-4.55,j,i);
    }
    add("cactus_small_B",-3.97,1.245,-7.44,.553,.632,.55,0,{15:vanilla});
  },()=>{
    for(let j=0;j<3;j++){
      b.box(oak,-3,.82+.68*j,-10.07,9.76,.09,.67);
      for(let i=0;i<16;i++)jar(i*.56-7.18,j,i);
    }
  });
  function jar(x,j,i){
    const hue=[0xf6c773,0xe79261,0x59908b,0xdecb97][(i+j)%4];
    b.cyl(hue,x,1.065+.68*j,-9.99,.148,.166,.4,8);
    b.cyl(ink,x,1.269+.68*j,-9.99,.159,.159,.06,8);
  }
  b.box(0x274e48,-3,3.56,-9.96,10.34,1.13,.37,.12);
  label("귤 빛  카 페",-5.5,3.54,-9.761,4.72,.93,0,0x274e48,0xffbd59);
  label("커피  ·  케이크  ·  약과",-.5,3.56,-9.761,4.9,.68,0,0x274e48,vanilla);
  b.box(0x3c4e57,-5.9,1.62,-7.4,1.63,.78,.94,.12);
  b.box(steel,-5.9,1.77,-6.925,1.44,.35,.16,.049);
  for(const u of [-6.25,-5.62]){
    b.cyl(ink,u,1.57,-6.85,.084,.058,.16,10);
    mug(b,u,1.242,-6.843,vanilla);
  }
  for(let i=0;i<4;i++){
    const u=i*.61-1.95;
    b.cyl(vanilla,u,1.278,-7.22,.26,.24,.058);
    b.cyl(i%2?0xe8a34a:0xcf7445,u,1.418,-7.22,.21,.218,.251);
    b.cyl(vanilla,u,1.541,-7.22,.209,.211,.039);
    b.oval(0xeb5559,u+.062,1.623,-7.23,.111,.147,.107);
  }
  for(let i=0;i<3;i++){
    const x=-6.55+i*3.35;
    b.cyl(ink,x,3.697,-6.97,.022,.022,1.62,8);
    b.cyl(0xe38b3e,x,2.74,-6.97,.127,.44,.358);
    g.oval(0xffeb9c,x,2.552,-6.97,.41,.197,.41);
  }
  for(const [x,z] of cafeTables){
    b.cyl(0x4c5049,x,.4,z,.103,.143,.71);
    b.cyl(0x455453,x,.071,z,.41,.49,.061);
    b.cyl(0xf6c481,x,.766,z,.768,.765,.079,32);
    for(const s of [-1,1]){
      const v=z+s*1.18;
      // 0.04 m floor plus 0.46 m seat = the existing bench anchor.
      b.furnish(add=>add("chair_B",x,.04,v+s*.085,.823,1.157,.793,s<0?0:pi,
        {0:0x99532e,10:s<0?0x327666:0xd5853d}),()=>{
        b.cyl(oak,x,.263,v,.097,.197,.446);
        b.box(0x558875,x,.437,v,.83,.133,.766,.059);
        b.box(0x326158,x,.739,v+s*.362,.822,.67,.158,.073,-s*.087);
      });
      mug(b,x+.21*s,.807,z+.388*s,s<0?0xe78648:vanilla);
    }
    b.cyl(0x528686,x,.965,z,.058,.134,.311,12);
    b.oval(amber,x,1.174,z,.219,.171,.198);
    b.oval(0x5d904b,x+.087,1.26,z,.169,.07,.082,0,.47);
  }
  flowerpot(b,-6.94,-7.47,1.246,.51);flowerpot(b,.91,-7.41,1.246,.54);
}
function stage({root,b,g,label},n){
  const club=n===3,tint=levels[n].hue,dark=0x171a35;
  if(!club)b.box(0x65528c,-2,.1275,-6.52,13.8,.175,4.8,.069);
  b.box(dark,-2,2.12,-9.46,14.45,4.15,1.96,.22);
  g.box(club?0x502354:0x313876,-2,2.29,-8.45,10.4,3.29,.085);
  for(const s of [-1,1]){
    const x=-2+s*6.12;
    b.box(ink,x,1.638,-8.65,1.47,3.16,.97,.11);
    for(let i=0;i<3;i++){
      const y=.72+i*.952,r=i===2?.239:.419;
      b.cyl(0x363353,x,y,-8.094,r,r,.159,24,pi/2);
      g.add(new T.TorusGeometry(r,.021,5,22),tint,x,y,-8.009);
      b.cyl(ink,x,y,-8.002,r*.46,r*.35,.047,16,pi/2);
    }
    g.box(tint,-2,2.28+s*1.722,-8.34,10.56,.073,.071);
    g.box(tint,-2+s*5.267,2.28,-8.34,.073,3.492,.071);
    const u=s>0?4.78:-8.9,v=s>0?2:-6;
    b.box(0x342950,u,.275,2.98,1.85,.45,8.61,.11);
    for(let i=0;i<6;i++){
      const z=-.5+i*1.397;
      b.box(club?0x902f62:0x494b92,u,.514,z,1.75,.29,1.372,.141);
      b.box(club?0xae4374:0x5a5ea3,u+.69*s,.94,z,.406,1.04,1.369,.153,0,0,-.115*s);
    }
    for(const k of [-1,1]){
      b.box(0x333458,v,.359,3.15+1.75*k,1.28,.622,.159);
      mug(b,v+.213*k,.769,3.15+1.165*k,vanilla);
    }
    b.box(0x494367,v,.711,3.15,1.475,.109,4.556,.049);
    g.box(tint,v-.72*s,.663,3.15,.058,.063,4.27);
    b.cyl(ink,-2+s*4.47,3.972,-4.23,.263,.301,.46,14,.369);
    g.cyl(tint,-2+s*4.47,3.756,-4.327,.249,.249,.038,14,.369);
  }
  label(club?"R H Y T H M    /    04":"별 밤   노 래 방",-2,3.074,-8.385,7.1,.88,0,club?0x502354:0x313876,vanilla);
  if(club){
    b.box(ink,-2.2,.811,-6.7,5.91,1.53,1.92,.196);
    b.box(0x606581,-2.2,1.589,-6.7,5.92,.167,1.965,.056);
    for(let i=0;i<25;i++){
      const x=-4.84+i*.22;
      g.box(i%3===0?pink:0x904a90,x,.814,-5.726,.084,1.24,.036);
    }
    label("D J",-2.2,.87,-5.687,1.42,.595,0,ink,mint);
    for(const s of [-1,1]){
      b.cyl(ink,-2.2+s*1.71,1.698,-6.7,.801,.802,.072,28);
      g.cyl(s>0?mint:pink,-2.2+s*1.71,1.741,-6.7,.259,.261,.019,18);
      for(let i=0;i<5;i++)g.box(s>0?pink:mint,-2.2+s*.445,1.679,-7.209+i*.257,.164,.083,.156);
    }
    for(let i=-3;i<=3;i++)for(let j=-4;j<6;j++){
      const tone=[0x473f86,0x6b3f7b,0x344672,0x855378][(i+4+j*j)%4];
      g.box(tone,-2+i*.861,.048,j*.861,.834,.011,.835);
    }
  }else{
    for(const s of [-1,1]){
      g.box(mint,-2,.161,-4.106,13.54,.021,.017);
      const x=-2+s*5.25;
      b.cyl(ink,x,.263,-7.84,.321,.349,.091);
      b.cyl(steel,x,.858,-7.84,.026,.046,1.124,8);
      b.cyl(ink,x,1.436,-7.813,.056,.039,.305,12,1.236);
      b.oval(steel,x,1.501,-7.661,.116,.128,.126);
    }
  }
  // One dynamic mesh carries the LED equalizer instead of a point light per bar.
  const leds=batch(root);
  const palette=club?[0x9e79ec,pink,0xffc599]:[0x88adff,mint,0xc6d5ff];
  for(let i=0;i<45;i++)leds.box(palette[Math.floor(i/5)%3],-6.84+i*.22,1.708,-8.358,.153,1.58,.042);
  const mesh=leds.finish(true),attr=mesh.geometry.attributes.position,base=attr.array.slice();
  attr.setUsage(T.DynamicDrawUsage);
  const disc=batch(root),sequin=batch(root);
  for(let i=0;i<44;i++){
    const u=i*2.399,r=1.31+.601*(i%6);
    disc.cyl(i%2===0?mint:pink,r*Math.cos(u),0,r*Math.sin(u),.054,.064,.005,9);
  }
  const wheel=disc.finish(true);wheel.position.set(-2,.062,.51);
  sequin.add(new T.IcosahedronGeometry(.449,1),steel);
  const globe=sequin.finish();globe.position.set(-2,3.57,.516);
  globe.material.flatShading=true;globe.material.roughness=.24;globe.material.metalness=.51;
  b.cyl(steel,-2,4.151,.516,.032,.032,.69,8);
  let prev=-1;
  return (clock,song)=>{
    const t=song?song.age/60000*tracks[song.event.track].tempo:clock*.00047;
    wheel.rotation.y=t*.446;globe.rotation.y=t*.849;
    if(Math.abs(clock-prev)<45)return;
    prev=clock;
    for(let k=1;k<base.length;k+=3){
      const x=base[k-1];
      const h=.42+.36*Math.sin(t*3.14+x*2.28)+.207*Math.sin(x*5.66-t*5.97);
      attr.array[k]=.918+(base[k]-.918)*Math.max(.099,h)*(song?1:.54);
    }
    attr.needsUpdate=true;
  };
}
// A circular dance floor and two banks of booths flank the decks. Keep the
// animated parts in two batches, independent of the number of illuminated tiles.
function pulseClub({root,b,g,label}){
  const cyan=0x62f6eb,violet=0x9359ff,night=0x101728,ice=0xb8e5ff;
  const rings=batch(root),wall=batch(root);
  b.box(night,0,1.91,9.94,3.59,3.77,2.38,.105);
  for(const s of [-1,1]){
    b.box(0x293456,s*.707,1.45,8.715,1.386,2.79,.134,.043);
    g.box(mint,s*1.431,1.52,8.633,.061,2.942,.041);
    b.box(steel,s*.187,1.21,8.585,.045,.611,.117,.012);
    // Velvet lounge seats, brass pedestal tables and illuminated coasters.
    for(let j=-1;j<=1;j++){
      const z=1.45+j*4,x=s*8.95,u=s*6.52;
      b.box(ink,x,.247,z,1.98,.426,3.953,.125);
      for(let i=-1;i<=1;i++){
        b.box(0x265678,x,.516,z+i*1.304,1.922,.322,1.29,.15);
        b.box(0x25617d,x+s*.747,.959,z+i*1.304,.483,1.114,1.29,.16,0,0,-s*.13);
      }
      g.box(violet,x-s*.986,.214,z,.026,.087,3.694);
      b.cyl(night,u,.104,z,.353,.464,.118,24);
      b.cyl(amber,u,.458,z,.091,.164,.698,16);
      b.cyl(steel,u,.818,z,.74,.689,.079,32);
      b.cyl(night,u,.864,z,.74,.742,.041,32);
      g.add(new T.TorusGeometry(.721,.018,5,32),cyan,u,.886,z,pi/2);
      mug(b,u-.21,.886,z-.137,ice);mug(b,u+.193,.886,z+.24,pink);
    }
    // Subwoofers, recessed horns and slanted fins along the back wall.
    const x=s*5.61;
    b.box(night,x,1.764,-8.84,1.658,3.442,1.918,.128);
    for(let j=0;j<3;j++){
      const y=.748+j*1.124,r=j===2?.312:.495;
      b.cyl(0x3e456b,x,y,-7.871,r,r,.134,32,pi/2);
      b.cyl(night,x,y,-7.793,r*.37,r*.87,.068,30,pi/2);
      g.add(new T.TorusGeometry(r,.022,5,32),cyan,x,y,-7.784);
    }
    for(let j=0;j<6;j++){
      const u=s*(6.39+j*.683);
      b.box(0x302751,u,2.132,-10.482,.512,4.021,.382,.043,0,0,-s*.198);
      g.box(j%2?cyan:violet,u,2.132,-10.268,.064,3.969,.041,0,0,0,-s*.198);
    }
  }
  label("나가는 곳     /     EXIT",0,3.322,8.684,3.11,.538,pi,night,mint);
  b.box(night,0,2.23,-10.49,10.824,4.279,.56,.125);
  label("P  U  L  S  E",0,3.381,-10.113,6.669,1.088,0,night,ice);
  for(let i=-28;i<=28;i++){
    wall.box(Math.abs(i)%5?violet:cyan,i*.174,1.69,-10.127,.118,2.006,.032);
  }
  b.box(night,0,.578,-6.6,6,1.08,1.972,.166);
  b.box(0x364865,0,1.139,-6.6,6.078,.149,2.011,.066);
  g.box(cyan,0,1.026,-5.607,5.714,.064,.039);
  label("DJ    /    음악 고르기",0,.614,-5.591,3.51,.578,0,night,ice);
  for(const s of [-1,1]){
    b.cyl(night,1.746*s,1.256,-6.6,.807,.836,.088,36);
    g.add(new T.TorusGeometry(.726,.024,6,40),s<0?cyan:violet,1.746*s,1.302,-6.6,pi/2);
    g.cyl(ice,1.746*s,1.312,-6.6,.134,.14,.033,18);
    for(let i=0;i<5;i++){
      b.box(night,s*.246,1.229,-7.17+i*.26,.364,.044,.085);
      g.box(i%2?cyan:amber,s*(.113+i*.047),1.268,-7.17+i*.26,.071,.063,.124);
    }
  }
  for(let j=0;j<6;j++){
    const r=.713+j*.773;
    g.add(new T.TorusGeometry(r,.021,5,68),0x315575,0,.067,0,pi/2);
    for(let i=0;i<8;i++){
      const angle=pi/4*(i+(j%2)*.45);
      rings.add(new T.RingGeometry(r-.198,r+.007,13,1,angle,.554),
        i%3===0?cyan:j%2?violet:0x288dbc,0,.059,0,-pi/2);
    }
  }
  for(let j=0;j<3;j++){
    const r=1.29+1.564*j;
    b.add(new T.TorusGeometry(r,.082,7,56),night,0,4.178,0,pi/2);
    g.add(new T.TorusGeometry(r,.039,7,56),j%2?cyan:violet,0,4.11,0,pi/2);
  }
  const wheel=rings.finish(true),led=wall.finish(true);
  const pos=led.geometry.attributes.position,base=pos.array.slice();
  pos.setUsage(T.DynamicDrawUsage);
  const tones=[0xffffff,0xffb5e1,0x98deff];
  let last=-Infinity;
  return (clock,song)=>{
    const {age,event}=song??houseMix(clock);
    const t=age*venueTracks(pulseFloor)[event.track].tempo/60000;
    wheel.rotation.y=-t*.197;
    if(clock-last<40)return;
    last=clock;
    wheel.material.color.set(tones[event.track]).multiplyScalar(.57+.27*Math.cos(t*pi)+.13*Math.cos(t*2*pi));
    for(let k=1;k<base.length;k+=3){
      const u=base[k-1];
      const gain=.53+.23*Math.sin(u*4-t*2.9)+.18*Math.sin(t*pi*2+Math.abs(u)*2.81);
      pos.array[k]=.687+(base[k]-.687)*gain;
    }
    pos.needsUpdate=true;
  };
}
function terrace({b,g,label}){
  for(const s of [-1,1]){
    b.box(navy,0,.304,s*10.844,22,.57,.215);
    b.box(navy,s*10.844,.304,0,.215,.57,22);
    b.box(oak,0,1.06,s*10.844,22,.091,.192);
    b.box(oak,s*10.844,1.06,0,.141,.091,22);
    for(let j=-8;j<=8;j++){
      b.box(navy,j*1.32,.79,s*10.844,.062,.61,.062);
      b.box(navy,s*10.844,.79,j*1.32,.062,.61,.062);
    }
    const u=s<0?-7.75:4.9,v=s<0?4:2.86;
    b.box(oak,u,.327,v,2.33,.575,7.69,.12);
    for(let j=-2;j<=2;j++){
      b.box(0xe3b479,u,.672,v+1.478*j,2.16,.181,1.45,.089);
      flowerpot(b,u,v+j*1.468,.761,.93+.164*(j%2));
    }
    for(const z of [-1.5,8.35])b.cyl(ink,u,1.74,z,.068,.094,3.41,12);
  }
  for(const z of [-1.5,8.35]){
    const pts=[];
    for(let j=0;j<=16;j++){
      const t=j/16,x=-7.75+12.65*t,y=3.414-.668*Math.sin(t*pi);
      pts.push([x,y,z]);
      g.oval(j%3?vanilla:amber,x,y-.068,z,.148,.168,.148);
    }
    b.line(ink,.026,pts);
  }
  b.box(oak,-2.7,.398,4.8,2.51,.71,1.546,.116);
  b.box(0x7d9b72,-2.7,.777,4.8,2.41,.119,1.47,.058);
  b.box(oak,-1,.397,-9.1,8.59,.712,1.086,.102);
  b.box(0x56815d,-1,.777,-9.1,8.496,.121,1.034);
  for(const s of [-1,1])flowerpot(b,-1+s*3.77,-9.1,.846,.69);
  label("달빛 전망대",-1,.47,-8.539,2.82,.536,0,navy,vanilla);
  // The rooftop is a separate collision space. Give the view a distant,
  // parallax-correct skyline and a lit observation tower beyond the rooftops.
  for(let i=0;i<82;i++){
    const a=i*2.399,r=44+i%11*2.52,x=r*Math.cos(a),z=r*Math.sin(a);
    const h=7+(i*7%21)+4*Math.sin(a*5);
    b.box([0x7387a3,0x9e9eb1,0x566e8c,0x585f7f][i%4],x,h/2-18,z,5+i%4,h,6.4);
    const s=z>0?-1:1;
    for(let j=0;j<5;j++){
      g.box((i+j)%3?0xffdfa6:0x96e4ff,x,h-19-j*1.27,z+s*3.22,3.9,.294,.083);
    }
  }
  b.cyl(steel,8,-1,-58,1.19,2,34,20);
  b.cyl(0x553f63,8,17,-58,4,1.85,2.7,24);
  g.cyl(0xffba8a,8,19,-58,4.18,4.12,1.32,24);
  b.cyl(ink,8,20.49,-58,1.9,4.19,1.64,24);
  b.cyl(steel,8,24.1,-58,.11,.61,6.69,12);
  g.oval(pink,8,27.52,-58,.44,.44,.44);
  b.cyl(0x43566f,0,-19.25,0,91,91,2,60);
}
function clubCounter({b,g,label},n){
  const {x,z}=clubBar,accent=n===3?pink:mint;
  b.box(ink,x,.535,z,4.68,1,.89,.09);
  b.box(steel,x,1.061,z,4.83,.09,1.069,.038);
  for(const h of [.13,.957])g.box(accent,x,h,z-.454,4.51,.038,.018);
  b.box(ink,x,1.93,10.51,4.73,3.72,.22);
  label("B A R    /    음료 주문",x,3.19,10.32,3.8,.56,pi,ink,accent);
  label(n===3?"R H Y T H M":"P U L S E",x,.54,z-.48,2.37,.4,pi,ink,accent);
  for(let j=0;j<3;j++){
    const y=1.006+j*.57;
    b.box(navy,x,y,10.239,4.65,.064,.339);
    g.box(accent,x,y+.048,10.142,4.46,.024,.125);
    for(let i=0;i<16;i++){
      const u=x+(i-7.5)*.263,v=y+.068,h=.232+.043*((i+j)%3);
      const hue=[0x764a83,0x31898b,0xf6aa56,0x37755e,0x689bcc][(i*3+j)%5];
      b.cyl(hue,u,v+h/2,10.21,.075,.079,h,10);
      b.cyl(hue,u,v+h+.025,10.21,.03,.075,.05,10);
      b.cyl(hue,u,v+h+.096,10.21,.03,.03,.105,10);
      b.cyl(amber,u,v+h+.155,10.21,.036,.036,.024,10);
      b.cyl(vanilla,u,v+.118,10.21,.081,.082,.082,10);
    }
  }
  for(let i=0;i<4;i++)mug(b,x-1.96+i*.29,1.11,z,i%2?vanilla:pink);
  b.box(ink,x+1.47,1.29,z,.65,.38,.156,.03,-.22);
  g.box(mint,x+1.47,1.32,z-.091,.52,.17,.031,0,-.22);
  const center=n===3?-2.2:0;
  b.box(ink,center,n===3?.569:.34,-7.94,2.67,n===3?1.04:.60,.758,.04);
  b.box(ink,x,.286,9.5,4.51,.5,1.02,.03);
}
function buildFloor(n){
  const room=makeRoom(n);
  shell(room,n);
  if(n===0)ground(room);
  if(n===1)cafe(room);
  if(n===3||n===pulseFloor)clubCounter(room,n);
  if(n===4)terrace(room);
  const animate=n===pulseFloor?pulseClub(room):n===2||n===3?stage(room,n):null;
  return {...room.finish(),animate};
}
function instrument(kind){
  const root=new T.Group(),b=batch(root);
  if(kind==="sing"){
    b.cyl(ink,0,.032,0,.028,.019,.207,12);
    b.cyl(pink,0,.091,0,.029,.029,.024,12);
    b.oval(steel,0,.162,0,.089,.096,.089);
    b.cyl(ink,0,.162,0,.045,.045,.009,12);
  }else{
    b.add(new T.TorusGeometry(.132,.019,6,23),pink,0,.122,0);
    for(let i=0;i<8;i++){
      const a=(i+.5)*pi/4;
      b.cyl(0xffbb46,.134*Math.cos(a),.122+.134*Math.sin(a),0,.026,.026,.013,12,pi/2);
    }
  }
  b.finish();return root;
}
export function createVenue(outdoors,kit,ground=0){
  let building=null,active=null;
  const floors=[],held=[],target=new T.Vector3(),pitch=new T.Quaternion(),angle=new T.Euler();
  return function update(state,night,camera,models,walkerModels){
    if(!state?.me)return;
    const p=localDaegu(state.me),a=venueLocal(p),n=a?.n??-1;
    const d=Math.max(Math.abs(p.x-venueX),Math.abs(p.z-levels[0].z));
    if(n<=0&&d<180){
      building??=exterior();
      building.root.position.y=ground;
      if(!building.root.parent)outdoors.add(building.root);
    }else building?.root.removeFromParent();
    const floor=n>=0?n:(d<30?0:-1);
    if(active&&active!==floors[floor]){active.root.removeFromParent();active=null;}
    for(const h of held)h.root.visible=false;
    if(floor<0)return;
    if(!active){
      active=floors[floor]??=buildFloor(floor);
      active.root.position.y=floor===0?ground:0;
      outdoors.add(active.root);
    }
    if(!active.animate)return;
    const players=stagePerformers(state,n);
    active.animate(state.clock,players.find(p=>p.event.mode!=="tambourine")??(n===3?houseMix(state.clock):null));
    let used=0;
    for(const {event,actor,age,duet} of players){
      if(event.mode==="dj"||used>=12)continue;
      const model=models?.get(actor.id),sing=event.mode==="sing";
      if(!model?.arms||actor.groundSit||actor.seat!=null||model.parcel?.visible||model.tray?.visible)continue;
      const first=sing?0:1;
      const hand=model.itemPivots?.[first]?.pivot.visible?1-first:first;
      if(duet&&hand!==first||model.itemPivots?.[hand]?.pivot.visible||duet&&model.itemPivots?.[0]?.pivot.visible)continue;
      const arm=model.arms[hand]?.end;
      if(!arm)continue;
      let h=held.find((v,i)=>i>=used&&v.kind===event.mode);
      if(!h){
        h={kind:event.mode,root:instrument(event.mode)};
        outdoors.add(h.root);held.push(h);
      }
      const j=held.indexOf(h);held[j]=held[used];held[used++]=h;
      h.root.visible=true;
      const sign=hand===0?-1:1;
      if(walkerModels?.gripTool&&model.chest){
        const beat=Math.sin(age*.021);
        if(sing)target.set(sign*.111,.43+.012*Math.sin(age*.007),.451);
        else target.set(sign*(.362+beat*.092),.44+.118*beat,.271);
        walkerModels.gripTool(model,hand,target);
        model.chest.getWorldQuaternion(h.root.quaternion);
        pitch.setFromEuler(angle.set(sing?-.497:.15,0,sing?.237*sign:.53*beat));
        h.root.quaternion.multiply(pitch);
      }else h.root.rotation.set(-.38,-(actor.heading??0)*pi/180,sing?.3:.63*Math.sin(age*.021));
      arm.localToWorld(h.root.position.set(0,-.042,.023));
    }
  };
}
