import {duryuFacade} from "./daegu-duryu-art.js";
import {stationMall} from "./daegu-rail-details.js";
import {shopfront} from "./daegu-shopfront.js";
import {places} from "./daegu-sites.js";

import {frontAngle} from "./daegu-art-kit.js";
import {surfaceAt} from "./daegu-art-grid.js";
import {roof} from "./gyeongju-architecture.js";


const ink=0x253746,metal=0x48616a,ivory=0xf8ebcf,wood=0x9d6043,brass=0xd49f53,light=0xffd487;
const walls=[0xe9d7ba,0xdfc9a9,0xb46650,0xf7ebe1,0x5c6e75,0x954b37,0xd8cebc,0xb59279,0x719199,0xd9c9bc];
const accents=[0x195360,0x9f4531,0x32715d,0xd2a348,0xb26566,0x33517e,0x874762,0x1c3949];
const trades=[
 ["깊은밤 서점","AFTER HOURS BOOKS"],["하루소품","THE THINGS WE LOVE"],["새벽제과","MORNING BAKERY"],
 ["나리 사진관","FILM & CAMERA"],["골목식당","LOCAL KITCHEN"],["비밀정원","FLOWER STUDIO"],
 ["레코드 상점","LISTENING ROOM"],["고양이와 별","STATIONERY"],["만화다방","BOOKS & COFFEE"],
 ["대구양복점","HAND MADE TAILOR"],["로즈문","TEA & DESSERT"],["원데이안경","OPTICAL STORE"],
 ["소문상회","SELECT SHOP"],["봉산아트","DESIGN GALLERY"],["보랏빛 밤","BISTRO"],["우리문고","BOOK CLUB"]
];

function overhang(f,w,v,y,accent,n){
  const count=Math.max(5,Math.floor(w/.53)|1),width=(w-.2)/count;
  for(let i=0;i<count;i++){
    const x=(i-(count-1)*.5)*width,c=i%2&&n%3?ivory:accent;
    f.box(x,y,v+.52,width+.001,.072,1.12,c,0,.27);
    f.box(x,y-.239,v+1.047,width+.001,.21,.057,c);
  }
  for(const s of [-1,1]){
    const x=s*(w*.47-.09);
    f.beam([x,y-.51,v],[x,y-.15,v+1.02],.032,metal);
  }
}
function storefront(k,b,f,w,d,n){
  const cafe=b.kind==="cafe",arcade=b.kind==="arcade",v=d*.5,accent=accents[n%accents.length];
  const studio=b.name==="동성로 스튜디오";
  const name=studio?"동성로 스튜디오":b.name||trades[n%trades.length][0];
  const labelTheme=arcade?8:(name.charCodeAt(0)+name.length)%12;
  const sub=studio?"H O M E    ·    2 F":cafe?"COFFEE ROASTERS":arcade?"★    GAME   CLUB    ★":b.name?"D A E G U    ·    Y U R A M":trades[n%trades.length][1];
  const trim=cafe?wood:n%4===0?ink:metal,door=Math.min(1.92,w*.39),shop=(w-door)/2;
  f.mass(0,1.58,v+.022,w,3.14,.072,trim);
  // Inset brass thresholds, a central double door and two illuminated display bays.
  for(const s of [-1,1]){
    const x=s*(door+shop)*.5;
    f.panel(x,1.39,v+.082,shop*.92,2.05,cafe?0xa79888:0x8ebbc6,Math.max(1,Math.round(shop/1.5)),1);
    f.box(x,.245,v+.135,shop,.45,.23,n%2?accent:trim);
    f.box(x,.493,v+.155,shop+.038,.066,.32,ivory);
    f.lamp(x,2.42,v+.129,shop*.82,.053,.105,light);
    f.panel(s*door*.243,1.175,v+.089,door*.46,2.22,0x749daa,1,1);
    f.pole(s*.117,1.026,v+.181,.022,.49,brass);
    f.box(s*door*.515,1.27,v+.13,.115,2.53,.24,trim);
    if(shop>1.8){
      f.box(x,1.04,v+.15,shop*.85,.046,.23,wood);
      const count=Math.floor(shop*.75);
      for(let i=0;i<count;i++){
        const a=x+(i-(count-1)*.5)*.68,c=[ivory,0xb67855,brass,accent][(n+i)%4];
        if(cafe||n%4===0){
          f.pole(a,1.18,v+.185,.104,.23,c);
          f.pole(a,1.308,v+.185,.113,.038,ivory);
        }else{
          f.box(a,1.309,v+.175,.375,.495,.12,c,0,0,i%2?.11:-.05);
          f.box(a,1.362,v+.244,.267,.099,.026,ivory);
        }
      }
    }
  }
  f.box(0,.057,v+.11,door+.23,.079,.28,0x998879);
  f.mass(0,2.96,v+.088,w,1.01,.262,accent);
  if(cafe||n%4===0)overhang(f,w,v+.08,2.60,accent,n);
  else{
    f.box(0,2.54,v+.29,w,.106,.72,metal);
    f.lamp(0,2.488,v+.53,w*.985,.055,.053,arcade?0x66e7ff:light);
  }
  const sw=Math.min(6.5,w*.91);
  f.sign(0,2.984,v+.237,sw,.85,name,sub,labelTheme);
  if(w>6&&b.h>5&&(n%3||arcade)){
    const x=w*.42;
    f.box(x,4.72,v+.48,.119,1.224,1.42,ink);
    for(const s of [-1,1]){
      f.sign(x+s*.074,4.72,v+.48,1.307,.582,name.slice(0,5),"",labelTheme,s*Math.PI/2);
      f.lamp(x+s*.072,4.22,v+.51,.042,.078,1.3,arcade?0xf667c8:light);
    }
  }
  if(arcade){
    for(const s of [-1,1]){
      const x=s*(w*.5-.19);
      f.lamp(x,1.28,v+.162,.089,2.49,.114,0x72e5ff);
      for(let i=0;i<5;i++)f.lamp(x-s*.216,.48+i*.39,v+.19,.08,.08,.08,i%2?0xfc85d3:0xffbe4d,0,true);
    }
  }
}

// Keep the player-facing shop windows and their actual doors clear. Frame
// each with the finish of its stretch of 6-gil rather than a repeated awning.
export function upperShop(b,f,w,d){
  const v=d/2,h=b.h,deck=3.436;
  const blue=b.name==="반달 옷장",salon=b.name==="교차로 헤어";
  const flagship=b.name==="스튜디오 옷장";
  const color=blue?0x314159:salon?0x29343e:flagship?0x22242d:0xcbb9a7;
  const trim=blue?0x7796d2:salon?0x1c2533:0xe6dccc;
  const top=h-deck;
  f.mass(0,deck+top/2,v+.05,w,top,.108,color);
  if(flagship){
    f.panel(0,8.6,v+.122,w-.44,7.7,0x74969e,6,2);
    for(let i=-3;i<=3;i++)f.mass(i*(w-.45)/6,8.6,v+.21,.09,7.9,.20,0x282b2f);
    f.sign(0,4.16,v+.16,w-.8,1.12,"S T U D I O    /    6","",15);
    f.mass(0,8.2,v+.23,w,.181,.21,0x333336);
  }else if(blue){
    const rise=(h-5.82)/5;
    for(let i=0;i<=5;i++)f.box(0,5.82+i*rise,v+.116,w,.025,.025,trim);
    for(let j=-3;j<=3;j++)f.box(j*w/7,(5.82+h)/2,v+.113,.032,h-5.82,.03,trim);
    f.mass(0,4.63,v+.137,w-.38,2.39,.12,0x807e80);
    for(let j=-2;j<=2;j++)f.box(j*1.9,4.67,v+.2,.031,2.245,.048,0x626366);
    f.sign(0,4.61,v+.245,3.99,1.068,"반 달","M O O N    /    S T U D I O",9);
  }else if(salon){
    f.panel(0,(h+deck)/2,v+.12,w-.54,top-.41,0x90b6c7,6,3);
    for(let j=-3;j<=3;j++)f.mass(j*(w-.42)/6,(h+deck)/2,v+.18,.097,top,.158,trim);
    for(let j=1;j<=3;j++)f.mass(0,deck+j*top/3-.079,v+.15,w,.189,.242,trim);
  }else{
    const fins=Math.floor(w/.51);
    for(let j=0;j<fins;j++)f.mass(w*((j+.5)/fins-.5),(h+deck)/2,v+.136,.063,top,.131,trim);
    f.sign(0,4.736,v+.227,4.28,.96,"나 무 집","FORM   /   LIVING",1);
  }
  for(const s of [-1,1])f.mass(s*(w/2-.088),h/2,v+.125,.176,h,.246,color);
  f.mass(0,3.433,v+.238,w,.128,.493,trim);
  f.lamp(0,3.366,v+.455,w-.18,.047,.051,light);
}

function block(k,b,f,w,d,n){
  const h=b.h,office=b.kind==="office",mall=b.kind==="mall",facade=walls[n%walls.length];
  const fill=mall?0xc8b097:office?[0xd7dbd8,0xb3b8b7,0x75858d,0xc1ad9b][n%4]:facade;
  const deck=office?3.8:3.58,floors=Math.max(1,b.levels?Math.min(b.levels-1,Math.floor((h-deck)/2.5)):Math.round((h-deck)/3.1)),height=(h-deck)/floors;
  f.mass(0,h*.5,0,w,h,d,fill);
  f.mass(0,h-.091,0,w+.26,.179,d+.26,n%3?ink:ivory);
  if(h>6){
    f.mass(-w*.18,h+.78,-d*.11,w*.29,1.58,d*.32,0x9d998f);
    f.mass(-w*.18,h+1.61,-d*.11,w*.305,.094,d*.334,metal);
    const flush=office&&n%3===0;
    for(let side=0;side<4;side++){
      const u=side%2?d:w,v=(side%2?w:d)*.5;
      const a=side===0?f:k.frame(b.x,b.z,f.yaw+side*Math.PI/2,f.base);

      if(mall&&side===0)continue;
      const pane=Math.max(1,Math.round((u-.8)/(flush?1.6:2.4)));
      if(flush||floors>7){
        a.panel(0,(h+deck)/2,v+.028,u-.36,h-deck-.43,0x8eafb7,pane,floors);
        for(const s of [-1,1])a.mass(s*(u*.5-.23),(h+deck)/2,v+.12,.32,h-deck,.26,ivory);
      }else{
        for(let j=0;j<floors;j++){
          const y=deck+height*(j+.49);
          a.panel(0,y,v+.03,u-.71,height*(office?.70:.54),n%2?0xafcad2:0x94a9ae,pane,1);
          if(side===0||u>15)a.box(0,y-height*.32,v+.092,u-.41,.119,.21,n%2?metal:ivory);
          if(j===0&&!office&&side===0&&u>9&&n%2){
            a.mass(-u*.23,y,v+.187,u*.406,1.05,.123,ink);
            a.sign(-u*.23,y,v+.262,Math.min(u*.4,5.4),.88,trades[(n+2)%trades.length][0],"2 F",(n%16)%12);
          }
        }
        if(side===0&&n%3!==1)for(let j=1;j<pane;j++){
          a.box((j/pane-.5)*(u-.71),(deck+h)/2,v+.052,.16,h-deck-.22,.136,fill);
        }
      }
      if(side!==0){
        a.panel(0,1.68,v+.028,u-.87,2.44,0x698995,pane,1);
        if(!mall&&Math.abs(b.x)<190&&Math.abs(b.z)<260&&u>4.8){
          const color=accents[(n+side)%accents.length],sign=trades[(n+side)%trades.length];
          a.mass(0,3.11,v+.091,u-.13,.933,.20,color);
          a.sign(0,3.12,v+.204,Math.min(u*.86,5.8),.87,sign[0],sign[1],(n+side)%12);
          a.mass(0,.28,v+.10,u-.67,.52,.205,color);
          a.box(0,2.54,v+.22,u-.42,.12,.556,ink);
          a.lamp(0,2.471,v+.45,u-.53,.044,.048,light);
          for(const end of [-1,1])a.box(end*(u/2-.37),1.49,v+.065,.16,2.48,.16,metal);
        }
      }
    }
  }
  if(mall){
    const v=d/2;
    f.panel(0,h*.52,v+.036,w*.97,h*.87,0x789aac,Math.ceil(w/2),Math.round(h/3));
    for(let i=0;i<5;i++){
      const y=h*(.25+.15*i);
      f.mass(0,y,v+.52,w+.72,h*.092,1.22,i%2?0xc9b294:0xe4d2b6);
      f.lamp(0,y-h*.046,v+1.143,w+.7,.071,.055,light);
    }
    f.mass(-w*.22,h*.536,v+1.32,w*.372,h*.616,.62,0x3b4956);
    f.sign(-w*.22,h*.56,v+1.65,w*.341,h*.118,b.name||"동대구 쇼핑센터","D A E G U    D E P A R T M E N T",0);
  }
  if(office||mall){
    const v=d*.5,count=Math.max(1,Math.round(w/3.3));
    f.panel(0,1.64,v+.044,w-.39,3.12,0x86acb3,count,1);
    f.mass(0,3.32,v+.85,w+.3,.31,2.04,ink);
    f.lamp(0,3.19,v+1.88,w,.066,.053,light);
    for(let i=0;i<=count;i++)f.pole((w-.32)*(i/count-.5),1.61,v+.31,.145,3.16,0xd8d9cd);
    if(b.name&&!mall)f.sign(0,2.8,v+.35,Math.min(w*.74,5.3),.77,b.name,"",0);

  }else storefront(k,b,f,w,d,n);
}

function traditional(k,b,f,w,d,n){
  const h=Math.min(b.h*.8,3.6),v=d*.5,wall=b.kind==="pavilion"?0xae4636:0x784330;
  if(b.kind!=="pavilion")f.mass(0,h/2,0,w,h,d,ivory);
  f.mass(0,.16,0,w+.16,.32,d+.16,0x97938b);
  const count=Math.max(2,Math.round(w/2.2));
  for(const s of [-1,1]){
    for(let i=0;i<=count;i++)f.pole((w-.19)*(i/count-.5),h*.5,s*v,.121,h,wall);
    f.mass(0,h-.28,v*s,w+.43,.45,.46,wall);
    if(b.kind!=="pavilion")for(let i=0;i<count;i++){
      const dx=w/count,x=dx*(i-(count-1)*.5);
      f.box(x,h*.48,s*(v+.041),dx-.18,h-.97,.17,wood);
      f.box(x,h*.48,s*(v+.13),dx-.32,h-1.14,.021,0xded2ac);
      for(const a of [-1,0,1])f.box(x+a*.19*dx,h*.48,s*(v+.153),.04,h-1.12,.041,wood);
      for(const a of [-1,1])f.box(x,h*.48+a*.41,s*(v+.163),dx-.29,.055,.055,wood);
    }
  }
  roof(k.far,b.x,h+f.base,b.z,w+1.3,Math.min(2.49,d*.21),d+1.58,f.yaw);
  f.sign(0,h-.33,v+.261,Math.min(3.26,w*.6),.61,b.name||"한옥다방","",0);
}

// A walk-up counter, brass lamps, striped canvas and food on low trays.
function market(k,b,f,w,d,n){
  const v=d*.5,h=b.h;
  f.mass(0,h/2,0,w,h,d,n%2?0xe5ba83:0xbb7751);
  f.mass(0,h,0,w+.52,.27,d+.43,ink);
  // A continuous tangerine fascia and the triangular mint & coral textile
  // pattern above the individual counters at Seomun's southern entrance.
  const day=b.name==="서문시장",teal=0x227777;
  const tint=day?0xea8925:0x206067;
  f.mass(0,(h+3)*.5,v+.12,w+.17,h-3,.284,tint);
  const border=day?[0xe99536,0x81cdb1,0xf5e3b6,0xec9a8b]:[0x329d9a,0xeca439,0x9bdadb,0x437b83];
  const row=2*Math.ceil(w/5);
  for(let i=0;i<row;i++){
    const x=i*w/row-w*.5,dx=w/row;
    const y=3.35,top=Math.min(y+dx*.87,h*.64);
    const tri=[f.point(x,y,v+.282),f.point(x+dx,y,v+.282),f.point(x+dx*.5,top,v+.282)];
    k.far.face(tri.map(p=>[p.x,p.y,p.z]),[0,1,2],border[i%4]);
  }
  const board=Math.min(18,w*.42);
  f.sign(0,h*.74,v+.307,board,Math.min(h*.36,3.84),b.name,
    day?"S E O M U N    M A R K E T":"D A E G U    ·    M A R K E T",day?13:3);
  for(const s of [-1,1]){
    const x=w*.379*s;
    f.panel(x,h*.747,v+.287,w*.209,h*.298,0xd8e5cc,Math.round(w/9),1);
    f.mass(x,h*.604,v+.381,w*.217,.134,.38,teal);
    f.mass(x,h*.90,v+.381,w*.217,.196,.38,teal);
  }
  f.box(0,3.222,v+1.136,w+.34,.143,2.46,0xf6efdb,0,.151);
  f.mass(0,3.028,v+2.32,w+.51,.18,.21,teal);
  f.lamp(0,2.966,v+2.427,w+.25,.055,.042,0xffe8a1);
  for(let i=0;i<=8;i++){
    const x=(i/8-.5)*(w-.21);
    f.beam([x,2.69,v+.131],[x,3.016,v+2.22],.074,teal);
  }
  const count=Math.max(1,Math.floor(w/4.39)),length=w/count;
  const vendors=["납작만두","떡볶이","어묵 한 그릇","달걀빵","씨앗호떡","닭강정","꼬마김밥","잔치국수"];
  for(let i=0;i<count;i++){
    const left=length*(i-(count-1)*.5),accent=[0xad3831,0x198282,0xc68820,0xc35640][(i+n)%4];
    const at=f.at(left,0),stall=k.frame(at.x,at.z,f.yaw,f.base);
    stall.box(0,1.34,v+.058,length-.08,1.76,.13,0x543832);
    stall.box(0,.42,v+.35,length-.12,.82,.72,accent);
    stall.box(0,.85,v+.391,length,.088,.84,0xefe1c4);
    stall.sign(0,2.465,v+.085,length-.14,.62,vendors[(i+n)%vendors.length],"",2+(i+n)%8%3);
    for(const s of [-1,1])stall.pole(s*(length/2-.089),1.34,v+.38,.054,2.65,wood);
    overhang(stall,length,v,2.06,accent,n+i);
    for(let j=-1;j<=1;j++){
      stall.box(j*.83,.94,v+.44,.773,.083,.57,metal);
      for(let s=0;s<6;s++)stall.lamp(j*.83+(s%3-1)*.212,1.02,v+.32+Math.floor(s/3)*.25,.12,.11,.1,
        [0xf4d4a5,0xf59f3a,0xdd4522][j+1],0,true);
    }
    for(const s of [-1,1])stall.lamp(s*length*.39,1.77,v+.411,.137,.17,.137,light,0,true);
  }
}

function kiosk(k,b,f,w,d,n){
  const accent=accents[n%accents.length];
  f.box(0,.433,0,w,.816,d,accent);
  f.box(0,.148,0,w+.04,.123,d+.042,ink);
  f.box(0,.875,0,w+.13,.106,d+.124,wood);
  f.box(0,1.436,-d*.464,w,.98,.06,0x453636);
  for(const s of [-1,1]){
    f.pole(s*(w*.5-.057),1.465,.378,.044,1.624,brass);
    f.pole(s*(w*.5-.057),1.465,-.36,.044,1.624,ink);
    f.lamp(s*.947,1.822,.31,.111,.149,.113,0xffcc68,0,true);
  }
  for(let i=0;i<9;i++){
    const dx=(w+.2)/9;
    f.box((i-4)*dx,2.266,.054,dx+.001,.102,1.50,i%2?ivory:accent,0,.094);
    f.box((i-4)*dx,2.106,.795,dx+.001,.179,.067,i%2?ivory:accent);
  }
  f.box(0,2.462,0,w-.28,.469,.28,ink);
  for(const turn of [0,Math.PI])f.sign(0,2.462,turn?-.16:.16,w-.32,.414,b.name,"",n%12,turn);
  f.box(.768,1.074,.127,.432,.281,.151,ink,.15);
  f.lamp(.768,1.089,.205,.318,.154,.022,0x96d8e6,.15);
  f.box(-.43,.961,.033,1.315,.057,.67,metal);
  for(let i=0;i<6;i++){
    const x=(i%3)*.353-.787,z=i<3?.227:-.137;
    if(b.stock[0]==="friedChicken"){
      f.box(x,1.056,z,.302,.146,.288,i%2?ivory:0xda673d);
      for(const s of [-1,1])f.mass(x+.052*s,1.142,z+s*.027,.126,.128,.152,s>0?0xe79f43:0xc77a31);
    }else if(b.stock[0]==="hotteok"||b.stock[0]==="sikhye"){
      f.pole(x,1.04,z,.145,.091,0xc5823c);
      f.pole(x,1.093,z,.137,.065,0xedb75f);
    }else{
      f.pole(x,1.147,z,.117,.306,[ivory,0x7db8b1,0xe39773][i%3]);
      f.pole(x,1.302,z,.128,.039,ivory);
      f.pole(x,1.377,z,.012,.121,0xdc6749);
    }
  }
}

// A fitted footprint retains its measured rotation. The lower wall extends
// to the lowest corner even on a steep cut in the slope.
const streetsWithStores=["station","marketRail","seomun","gyesan","samdeok","kim",
  "myeongdeok","namsan","cheongna","daebong","beom","geondeul","suseong"].map(id=>places[id]);
function neighborhood(k,b,f,w,d,n,base,market=false){
  const h=Math.max(2.71,b.h),levels=Math.max(1,b.levels?Math.min(b.levels,Math.floor(h/2.5)):Math.floor(h/3));
  f.mass(0,(h-base)/2,0,w,h+base,d,walls[n%walls.length]);
  f.mass(0,h-.133,0,w+.123,.259,d+.123,n%4===0?metal:ivory);
  if(h>9&&Math.min(w,d)>5)f.mass(w*.142,h+.67,-d*.117,w*.34,1.37,d*.24,0x958b7e);
  for(let i=0;i<4;i++){
    const span=i%2?d:w,depth=i%2?w:d;
    if(span<2.1)continue;
    const a=i?k.frame(b.x,b.z,f.yaw+i*Math.PI/2,f.base):f;
    if(i===0&&span>=4.2&&span<33&&b.h>=4.5&&(market||b.frontDistance>=.18&&b.frontDistance<=14&&
        streetsWithStores.some(p=>(b.x-p.x)**2+(b.z-p.z)**2<115**2))){
      const q=a.at(0,depth*.5),door=k.frame(q.x,q.z,a.yaw);
      const height=h+a.base-door.base;
      if(height>=3.6&&Math.abs(height-h)<.55){
        shopfront(k,{...b,h:height},door,span,n,market);
        continue;
      }
    }
    const columns=Math.max(1,Math.round(span/2.56));
    a.panel(0,h*.52,depth*.5+.038,span-.84,h-.968,0x99b5bc,columns,levels);
    if(i===0&&span>4.8){
      a.mass(0,1.16,depth*.5+.106,1.65,2.29,.142,ink);
      a.panel(0,1.12,depth*.5+.188,1.41,2.16,0x82a2a7,2,1);
      a.mass(0,2.37,depth*.5+.361,2.17,.141,.816,n%2?wood:metal);
    }
  }
}

export function streetside(k,b,compact=false){
  const yaw=(b.yaw??0)+(frontAngle[b.front]??0),side=b.front==="e"||b.front==="w";
  const w=side?b.d:b.w,d=side?b.w:b.d;
  const f=k.frame(b.x,b.z,yaw),n=Math.abs(Math.round(b.x*97+b.z*131));
  let base=.124;
  for(const u of [-w/2,w/2])for(const v of [-d/2,d/2]){
    const p=f.at(u,v);
    base=Math.max(base,f.base-surfaceAt(p.x,p.z)+.126);
  }
  if(b.x< -3000&&b.z>1700&&b.z<2800&&duryuFacade(k,b,f,w,d,base))return;
  if(b.kind==="mall"&&stationMall(k,b,f,w,d,n,base))return;
  const arcade=!b.district&&b.yaw!=null&&b.x> -1226&&b.x< -1209&&b.z> -162&&b.z< -34&&b.h>4;
  if(arcade){
    // Keep the actual lot and its street setback. Shops on this side of
    // the viaduct face the tracks, even when the service alley is closer.
    const turn=Math.round((Math.PI*.5-yaw)/(Math.PI*.5)),swap=Math.abs(turn)%2;
    const east=k.frame(b.x,b.z,yaw+turn*Math.PI*.5);
    return neighborhood(k,b,east,swap?d:w,swap?w:d,n,base,true);
  }
  if(compact||w<3||d<2||b.h<4&&b.kind!=="kiosk")return neighborhood(k,b,f,w,d,n,base);
  f.mass(0,-base/2,0,w,base+.06,d,0x88837b);
  if(b.kind==="kiosk")kiosk(k,b,f,w,d,n);
  else if(b.kind==="hanok"||b.kind==="pavilion")traditional(k,b,f,w,d,n);
  else if(b.kind==="market")market(k,b,f,w,d,n);
  else block(k,b,f,w,d,n);
}
