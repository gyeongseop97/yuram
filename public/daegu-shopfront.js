import {uses} from "./dongseong-tenants.js";
import {menus} from "./daegu-food.js";
import * as T from "three";
import {drawSymbol,signSymbol} from "./sign-symbols.js";

// A single fixed sheet per art kit. Every sign, display and poster in the
// district is a UV region, not an individual texture, draw or font request.
const ink=0x22252c,pearl=0xece8dd,nickel=0x8a9296,brass=0xbd934c;
const shops=[
  // Name, smaller inscription, fascia, lettering, trade (two windows each).
  ["오월양품","CLOTHING  /  SELECT",0xe9e5da,ink,0],
  ["비늘안경","EYEWEAR  ·  동성로점",0x214464,0xf9fbff,4],
  ["노을떡볶이","납작만두   김밥   어묵",0xc13525,0xfff4dd,2],
  ["MEWU","WOMENSWEAR",0xfff7f2,0x803e4c,0],
  ["앨범골목","CD   LP   POSTER",0x253047,0xfad8ac,5],
  ["여섯컷 상점","SELF PHOTO STUDIO",0xf7bcca,0x7d2548,6],
  ["파도제과점","소금빵   카스텔라   단팥빵",0x154735,0xfeedc5,2],
  ["ONDO²","ROASTERS",0x593129,0xffe8cd,1],
  ["달구벌약국","처방조제   일반의약품",0xfaf6ee,0xad1c20,3],
  ["오후 네시","수제 밀크티  ·  에이드",0xf2c45c,0x562924,1],
  ["R.O.ME","STREETWEAR",0x181b22,0xffffff,0],
  ["동성 액세서리","귀걸이    목걸이    반지",0xfdf9e6,0x63503f,4],
  ["거품상회","HANDMADE  ·  생활소품",0x6a9090,0xfff6e5,3],
  ["새벽냉면","물냉면  •  비빔냉면",0xf5edda,0x31251e,2],
  ["나비색","BEAUTY  &  NAIL",0x4f3760,0xffe5f4,3],
  ["NO:AM","SELECT SHOP",0x252523,0xe9fa80,0],
  ["앞산커피","DAEGU   ROASTERY",0x1e3a30,0xfff9df,1],
  ["우주오락실","ARCADE  ★  GAME",0x292346,0x9ef5ff,6],
  ["온음문고","도서  ·  문구  ·  음반",0xf3efdf,0x2a4c37,5],
  ["동그랑안경","1 HOUR OPTICAL",0xfaeeca,0x0f5c83,4],
  ["달다방","쌍화차   단팥죽   팥빙수",0x8c332b,0xfff0cb,1],
  ["다정소품","STATIONERY  &  MORE",0xf1ebc5,0x2c5755,5],
  ["MELIQUE","PARFUMS",0xd9c9b0,0x342c24,3],
  ["동성통신","스마트폰  ·  알뜰요금",0x10579b,0xffffff,6],
  ["바삭만두","손만두     쫄면     우동",0xd66e2e,0xfff8d8,2],
  ["송이옷방","MADE IN DAEGU",0x903d50,0xffedcf,0],
  ["반월 음반","VINYL & CASSETTE",0x292a2b,0xffce3c,5],
  ["D:CORE","SPORTS  •  RUNNING",0xdedfd9,0x191a1f,0],
  ["프리즘 렌즈","COLOR LENSES",0x91cee6,0x121d46,4],
  ["아침카페","BREAD  &  COFFEE",0x22438f,0xfcf4dc,1],
  ["멜로사진관","COLOR FILM LAB",0xf6c9bc,0x652232,6],
  ["거리잡화점","양말   가방   모자",0x21435e,0xf8f2c8,3],
  ["금빛당","GOLD  HOUSE",0x211e20,0xe6bf79,8],
  ["은하주얼리","JEWELRY",0x6e4a3c,0xffde9f,8],
  ["칠보금방","금   은   예물",0xe8dfd0,0x47341e,8],
  ["금은백화점","GOLD  SHOP",0x515560,0xffe8af,8],
  ["반지와 진주","JEWELRY",0x8a2431,0xffe3bc,8],
  ["동문귀금속","JEWELS",0x192947,0xe5c490,8],
  ["초록커피","CAFE",0x247787,0xf5f1e7,1],
  ["가방가게","가방   지갑   양말",0x922531,0xffeed8,5],
  ["쌍화커피","COFFEE",0xf3dccc,0x482a21,1],
  ["세모살롱","BEAUTY",0xaf7643,0xffedc2,3],
  ["소담슈즈","SHOES",0xedeae5,0xb22b2d,0],
  ["S:38","FASHION",0x9f2039,0xfdf6e9,0],
  ["달빛포차","BEER   /   BAR",0x32273a,0xffe798,2],
  ["골목식당","한상차림   ·   정식",0x674639,0xfff8dc,2],
  ["청춘분식","떡볶이   ·   만두",0xd25532,0xffffff,2],
  ["하루마트","DAILY   MARKET",0x225d72,0xeafdee,3]
];
export const shopLabels=shops;
const upstairs=[
  ["노래연습장","동성 코인노래",0x3a1f54,0xffe265],
  ["머리하는 날","미용실",0xfbf3e0,0x513126],
  ["보드게임","놀이터",0x20525b,0xffd494],
  ["나래치과","치과의원",0xf6f3ec,0x195081],
  ["당구클럽","동성당구장",0x1c3550,0xfaffcf],
  ["리듬댄스","댄스학원",0xef5762,0xfffff8],
  ["피부과","피부의원",0xfcfcff,0x472951],
  ["현상소","필름사진관",0xf6cd56,0x282a31],
  ["만화카페","만화여행",0xc94828,0xffeed7],
  ["은하빌딩","임대문의",0x3f4447,0xece7da],
  ["피아노","음악학원",0xf3eadd,0x24343e],
  ["달밤호프","시원한맥주",0x1d131d,0xffb051],
  ["참빛안과","안과의원",0xf6fcff,0x166476],
  ["라온스터디","독서실",0x1e5a50,0xece2b1],
  ["모퉁이식당","돈가스",0xffe5c2,0xa82a31],
  ["유성PC방","피시방",0x14152d,0x79e7fd]
];
const color=n=>"#"+n.toString(16).padStart(6,"0");
const sans='"Yuram Sign","Malgun Gothic","Apple SD Gothic Neo",sans-serif';
const serif='Batang,"AppleMyungjo",serif';
function type(g,text,x,y,size,fill,width,font=sans,weight=800){
  g.font=weight+" "+size+"px "+font;g.fillStyle=fill;
  const measured=g.measureText(text).width;
  if(measured>width)g.font=weight+" "+(size*width/measured)+"px "+font;
  g.textAlign="center";g.textBaseline="middle";g.fillText(text,x,y);
}
function fill(g,c,x,y,w,h){g.fillStyle=c;g.fillRect(x,y,w,h);}
function disk(g,c,x,y,r){g.fillStyle=c;g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill();}
function tint(g,x,y,a,b){
  const grad=g.createLinearGradient(0,x,0,y);
  grad.addColorStop(0,a);grad.addColorStop(1,b);return grad;
}

function fascia(g,i){
  const [name,sub,bg,fg]=shops[i],c=color(fg),font=(i%5===0||i===13)?serif:sans;
  fill(g,color(bg),0,0,384,90);
  if(i===8){
    disk(g,c,48,45,31);type(g,"약",48,46,42,"white",52);
    type(g,name,216,45,52,c,236);return;
  }
  if(i%4===0||i===13){
    g.strokeStyle=c;g.lineWidth=1.6;g.strokeRect(9,8,366,74);
  }
  if(i%4===1&&i!==9){
    disk(g,c,52,45,28);
    if(!drawSymbol(g,signSymbol(name)||signSymbol(sub),52,45,38,color(bg)))type(g,name.charAt(0),52,45,37,color(bg),42,font);
    type(g,name,221,33,47,c,241,font);
    type(g,sub,221,67,16,c,249,sans,600);
  }else if(i%4===3){
    const spaced=Array.from(name.replace(/\s/g,"")).join(name.length>5?"":" ");
    type(g,spaced,192,46,52,c,336,i%3===0?serif:sans,700);
  }else{
    type(g,name,192,35,49,c,324,font);
    type(g,sub,192,67,16,c,321,sans,600);
  }
  fill(g,tint(g,0,90,"#00000027","#ffffff08"),0,0,384,90);
}
function directory(g,i,blade){
  const [line,vertical,bg,fg]=upstairs[i],c=color(fg);
  if(blade){
    fill(g,color(bg),0,0,72,280);
    fill(g,c,5,5,62,44);
    type(g,"2F",36,29,28,color(bg),50);
    const step=208/vertical.length;
    [...vertical].forEach((ch,j)=>type(g,ch,36,56+(j+.5)*step,Math.min(50,step*.94),c,53));
  }else{
    fill(g,color(bg),0,0,256,72);
    fill(g,c,204,7,44,58);
    type(g,"2F",226,37,23,color(bg),38);
    type(g,line,105,37,39,c,174,i%4===2?serif:sans);
  }
}
function poster(g,i){
  const bg=["#dd3830","#f7e2b6","#353255"][i],fg=["#fff5de","#5d3326","#cdc3ff"][i];
  fill(g,bg,0,0,128,280);
  type(g,["SALE","카페라테","FILM"][i],64,35,29,fg,104);
  if(i===0){
    type(g,"30",64,123,95,fg,109);
    type(g,"% OFF",64,188,31,fg,105);
  }else if(i===1){
    disk(g,"#fffbdb",62,136,56);fill(g,fg,34,89,57,109);
    fill(g,"#dfbb7b",30,84,66,15);fill(g,"#996945",34,113,57,24);
    type(g,"₩ 3,500",63,214,23,fg,106);
  }else{
    for(let j=0;j<3;j++){
      const y=52+j*57;
      fill(g,"#f6f8ef",20,y,88,54);fill(g,["#f199b3","#a4c5e1","#85b9b2"][j],23,y+2,82,48);
      for(const x of [49,79]){
        disk(g,"#393446",x,y+22,11);fill(g,"#393446",x-11,y+33,23,14);
      }
    }
  }
  type(g,["시즌 오프","오늘의 커피","셀프 사진"][i],64,246,16,fg,111);
}

// Painted stock sits behind the physical mullions, door handles and lintels.
// This preserves depth and avoids a separate mesh for every shelf item.
function path(g,c,p){
  g.fillStyle=c;g.beginPath();g.moveTo(p[0],p[1]);
  for(let i=2;i<p.length;i+=2)g.lineTo(p[i],p[i+1]);
  g.closePath();g.fill();
}
function mannequin(g,x,feet,scale,coat,pants,skirt){
  g.save();g.translate(x,feet);g.scale(scale,scale);
  const white="#f1e9d9";
  fill(g,"#15192290",-35,-3,74,4);
  for(const s of [-1,1]){
    g.save();g.scale(s,1);
    fill(g,white,8,-86,10,81);
    path(g,pants,[0,-107,19,-107,22,-9,7,-9,0,-78]);
    path(g,white,[8,-10,19,-10,27,-4,27,-2,7,-2]);
    fill(g,white,26,-93,7,10);
    g.restore();
  }
  fill(g,white,-6,-164,12,19);
  disk(g,tint(g,-182,-154,"#fff9ec","#cdc8bb"),0,-169,13);
  path(g,coat,[-17,-151,-25,-146,-34,-92,-24,-92,-18,-130,-18,-105,
    -22,-97,22,-97,19,-132,26,-92,35,-92,25,-146,16,-151,8,-153,-8,-153]);
  if(skirt)path(g,coat,[-18,-102,17,-102,31,-58,-32,-58]);
  path(g,"#ffffff95",[-9,-153,9,-153,0,-126]);
  path(g,"#0003",[-14,-150,-6,-137,-12,-135,0,-121,-7,-151]);
  fill(g,"#0003",0,-129,1.5,29);
  for(let i=0;i<3;i++)disk(g,white,1,-119+i*8,1.25);
  g.restore();
}

function showcase(g,i){
  const kind=i>>1,odd=i&1;
  const palette=["#d9b479","#a24234","#eae7dc","#283047","#a7bebe","#dca58b"];
  const wood=odd?"#78543b":"#aa7754";
  fill(g,tint(g,0,288,odd?"#342924":"#473c35","#161b25"),0,0,192,288);
  fill(g,"#ffd89025",13,56,166,174);
  path(g,"#d2b69559",[0,281,22,231,171,231,192,281]);
  for(let j=0;j<4;j++){
    fill(g,"#e0c0911c",18+45*j,34,6,201);
    fill(g,"#fff9c5",16+45*j,24,21,3);
    fill(g,"#ffdda8",26+42*j,47,9,2);
  }
  if(kind===0){
    fill(g,"#c7bba8",12,108,168,3);
    for(let j=0;j<18;j++){
      const x=11+j*9;
      fill(g,palette[(j>>2)%6]+"ad",x,115+Math.abs(j%5-2),8,46+j%3*4);
      fill(g,"#c4a894",x+3,110,2,6);
    }
    mannequin(g,odd?126:58,263,1.05,odd?"#c24427":"#3a4f68",odd?"#262630":"#466270",false);
    mannequin(g,odd?57:129,267,.97,odd?"#f8e1c2":"#ad7551","#433946",!odd);
  }else if(kind===1){
    fill(g,"#1b231d",21,68,150,71);type(g,"C O F F E E",96,82,14,"#fff4c9",117);
    for(let j=0;j<5;j++){
      fill(g,"#cec9ac",37,93+j*8,27+j%3*9,2);
      fill(g,"#cec9ac",103,93+j*8,31+j%3*12,2);
    }
    for(const x of [30,154]){
      fill(g,"#141414",x,0,2,74);
      path(g,"#e3a751",[x-15,87,x-7,66,x+7,66,x+15,87]);fill(g,"#fffcd5",x-11,87,22,3);
    }
    fill(g,wood,5,173,182,56);
    for(let j=6;j<182;j+=7)fill(g,"#32110044",j,175,2,54);
    fill(g,"#f5dbb1",1,169,190,7);
    for(let j=0;j<7;j++){fill(g,"#e9c5a6",13+j*11,156-j%2*4,9,13+j%2*4);}
    fill(g,"#a9aaad",99,143,57,23);fill(g,"#303030",94,141,68,7);
    for(const x of [39,125]){
      fill(g,"#17171b",x,219,5,48);fill(g,"#1a1715",x+26,219,5,48);
      fill(g,"#b67340",x-4,213,40,9);
    }
  }else if(kind===2&&odd){
    fill(g,"#603b27",8,52,176,96);
    for(let x=14;x<180;x+=9)fill(g,"#31181088",x,52,2,96);
    for(const x of [55,137]){
      fill(g,"#271f17",x-38,65,76,57);
      type(g,x===55?"차림표":"오늘의 추천",x,76,11,"#ffd48a",66);
      for(let j=0;j<4;j++){
        fill(g,"#eacda7",x-29,89+j*8,22+j%3*5,3);
        fill(g,"#ead5c4",x+15,89+j*8,13,3);
      }
    }
    for(const x of [31,158]){
      fill(g,"#241611",x,0,2,40);
      disk(g,"#ffe6ae",x,52,8);
      path(g,"#ac3421",[x-17,52,x-6,36,x+6,36,x+17,52]);
    }
    fill(g,"#412b24",4,173,184,64);
    for(let x=8;x<188;x+=7)fill(g,"#93522e",x,178,5,55);
    fill(g,"#fae0b7",2,167,188,9);
    for(const x of [12,99]){
      fill(g,tint(g,143,168,"#eee4da","#716761"),x,143,80,24);
      fill(g,x===12?"#b5381c":"#955934",x+3,145,74,11);
      for(let j=0;j<10;j++)disk(g,x===12?"#ff9150":"#ffe0ae",x+8+j*7,146+j%3*3,4);
      fill(g,"#271b1a",x+18,218,5,48);fill(g,"#271b1a",x+53,218,5,48);
      fill(g,"#a52a1c",x+14,210,48,12);
      fill(g,"#f29367",x+15,210,46,3);
    }
  }else if(kind===6){
    fill(g,odd?"#5ed4ef":"#fdaacf",16,54,160,153);
    fill(g,"#423958",19,57,154,147);
    for(let j=0;j<2;j++){
      const x=34+j*69,y=103-12*j;
      fill(g,"#fff",x,y,56,79);fill(g,odd?"#598aa8":"#c47595",x+3,y+4,50,59);
      disk(g,"#312a37",x+28,y+25,12);fill(g,"#292436",x+9,y+37,38,26);
    }
    type(g,odd?"STUDIO":"PHOTO",96,77,20,"#fff8fa",130);
  }else if(kind===7){
    // Glass sliding door. More shadow than the display bays behind the jambs.
    fill(g,"#252832",35,52,122,179);
    for(const x of [37,135])for(let j=0;j<6;j++){
      fill(g,"#b2815975",x,83+j*23,22,16);fill(g,"#ffd9aa70",x,99+j*23,22,2);
    }
    path(g,"#e2b17b54",[0,288,67,191,126,191,192,288]);
    fill(g,"#ffe3b038",0,142,192,7);fill(g,"#fffbe291",0,152,192,2);
    fill(g,odd?"#172b3e":"#84362f",108,108,48,21);
    type(g,"OPEN",132,119,13,"#fff",43);
  }else{
    for(let row=0;row<5;row++){
      const y=82+row*36;
      fill(g,wood,6,y,180,6);fill(g,"#ffe9af",7,y,178,2);
      const count=[0,0,6,10,4,14][kind];
      for(let j=0;j<count;j++){
        const x=9+(j+.5)*174/count,v=(row+3*j+odd)%6,c=palette[v];
        if(kind===2){
          disk(g,v%2?"#d68b43":"#f4c270",x,y-9,10);fill(g,"#ffe2a5",x-5,y-15,10,3);
        }else if(kind===3){
          const h=13+v*2;fill(g,c,x-6,y-h,12,h);fill(g,"#e8e1d3",x-4,y-h-5,8,5);
          fill(g,"#f7eee9",x-4,y-h+4,8,6);
        }else if(kind===4){
          fill(g,"#fce5ba",x-14,y-11,28,2);
          for(const m of [-8,8]){disk(g,c,x+m,y-9,7);disk(g,"#3b3936",x+m,y-9,5);}
        }else{
          const h=18+v*2;fill(g,c,x-5,y-h,10,h);fill(g,"#36435d",x-4,y-h+4,8,2);
        }
      }
    }
    fill(g,wood,6,232,180,34);
  }
  // Reflected sky and diagonal light on the street-facing glass.
  fill(g,tint(g,0,288,"#8cc2d841","#7da4bf14"),0,0,192,288);
  path(g,"#d7f2ff18",[0,165,122,0,164,0,0,225]);
  path(g,"#e5f6ff1f",[11,242,192,2,192,14,11,253]);
  fill(g,tint(g,0,51,"#171b22a8","#171b2200"),0,0,192,51);
}

function jewellery(g,i){
  const dark=i===0,base=dark?"#272222":"#c5bdb1",velvet=dark?"#e3ceae":"#342a28";
  fill(g,tint(g,0,288,"#565151",base),0,0,192,288);
  for(let j=0;j<3;j++){
    fill(g,"#ffe9bc",11+64*j,19,34,5);
    const x=35+j*62,y=115+(j===1?0:18);
    path(g,velvet,[x-24,y-32,x-10,y-40,x-8,y-59,x+8,y-59,x+10,y-40,x+24,y-32,x+14,y+25,x-14,y+25]);
    g.strokeStyle="#e6b452";g.lineWidth=3;g.beginPath();
    g.moveTo(x-12,y-39);g.quadraticCurveTo(x,y+28,x+12,y-39);g.stroke();
    disk(g,"#f7edad",x,y-1,5);
  }
  for(let row=0;row<3;row++){
    const y=174+row*28;
    fill(g,"#edc479",0,y,192,3);fill(g,velvet,10,y+7,172,20);
    for(let j=0;j<11;j++)disk(g,"#d69d44",18+15*j,y+16,3);
  }
  fill(g,"#c8eeff26",0,0,192,288);
  path(g,"#fafafa1c",[0,180,121,0,168,0,0,253]);
}

function arch(g,i){
  fill(g,i?"#e0dbcf":"#af7643",0,0,192,288);
  g.beginPath();g.arc(96,97,87,Math.PI,Math.PI*2);
  g.lineTo(183,288);g.lineTo(9,288);g.closePath();
  g.fillStyle=tint(g,0,288,"#354356","#a0acae");g.fill();
  g.lineWidth=7;g.strokeStyle="#322d2b";g.stroke();
  for(let j=0;j<4;j++)fill(g,"#342e29",7,97+j*52,177,5);
  for(let j=1;j<4;j++){
    const x=6+j*44,y=j===2?10:21;
    fill(g,"#3e342a",x,y,5,288-y);
  }
}

function plaque(g,i){
  fill(g,i===0?"#ca202a":"#232329",0,0,120,120);
  type(g,i===0?"오월":"R.O.",60,38,41,"white",92);
  type(g,i===0?"양품":"ME",60,84,41,"white",92);
}

// Alternate tall displays for the continuous glass fronts on the fashion walk.
function fashion(g,i){
  const back=["#dfd5c7","#b9c4cb","#e1b5ab","#3c414e"][i];
  fill(g,tint(g,0,288,i===3?"#262534":"#786059",back),0,0,192,288);
  if(i===0){
    path(g,"#a4625d",[0,0,125,0,41,288,0,288]);
    type(g,"SEASON",96,38,25,"#fffced",161,serif);
    type(g,"Collection",96,61,18,"#fff9e6",152,serif,500);
    mannequin(g,95,269,1.06,"#293547","#373235",false);
  }else if(i===1){
    fill(g,"#eee6d6",17,66,158,7);
    for(let j=0;j<10;j++){
      const x=20+15*j;
      fill(g,"#676464",x+5,72,3,9);
      path(g,["#783523","#efcd93","#52383a","#d5dadb","#4b4855"][j>>1],
        [x+7,80,x+17,91,x+16,172,x,169,x,90]);
    }
    for(const y of [214,252]){
      fill(g,"#3c2e2a",13,y,167,7);
      for(let j=0;j<3;j++)for(let h=0;h<4;h++){
        fill(g,["#b57e58","#66483c","#2d3851","#daa593"][(h+j)%4],24+j*49+2*(h%2),y-h*6-6,41,5);
      }
    }
  }else if(i===2){
    for(let j=0;j<14;j++){
      const x=(33+j*83)%192,y=(j*73)%288;
      for(let m=0;m<5;m++)disk(g,"#fff4f2a0",x+9*Math.cos(m*1.257),y+9*Math.sin(m*1.257),7);
      disk(g,"#ffe495",x,y,5);
    }
    type(g,"FLEUR",96,130,50,"#922e49",175,serif);
    type(g,"봄 컬렉션",96,170,21,"#561c37",149);
  }else{
    fill(g,"#b52234",143,0,49,288);type(g,"URBAN",79,32,31,"white",137);
    mannequin(g,71,246,.86,"#cea590","#222c3f",false);
    mannequin(g,122,272,1.04,"#364060","#242436",false);
  }
  path(g,"#daf1ff20",[0,144,94,0,136,0,0,218]);
}

function makeSheet(){
  const canvas=document.createElement("canvas");
  canvas.width=1920;canvas.height=1882;
  const g=canvas.getContext("2d",{alpha:false});
  const regions=(count,cols,top,w,h,draw,left=0)=>Array.from({length:count},(_,i)=>{
    const x=left+i%cols*w,y=top+Math.floor(i/cols)*h;
    g.save();g.translate(x,y);draw(g,i);g.restore();
    return [(x+4)/canvas.width,1-(y+h-4)/canvas.height,(x+w-4)/canvas.width,1-(y+4)/canvas.height];
  });
  const brands=regions(32,4,0,384,90,fascia);
  const tenants=regions(16,6,720,256,72,(g,i)=>directory(g,i,false));
  const blades=regions(16,16,936,72,280,(g,i)=>directory(g,i,true));
  const posters=regions(3,3,936,128,280,poster,1152);
  const glass=regions(16,8,1216,192,288,showcase);
  brands.push(...regions(12,2,0,192,72,(g,i)=>{
    g.scale(.5,.8);fascia(g,32+i);
  },1536));
  brands.push(...regions(4,4,1792,384,90,(g,i)=>fascia(g,44+i)));
  glass.push(...regions(2,2,432,192,288,jewellery,1536));
  const arches=regions(2,2,720,192,288,arch,1536);
  const plaques=regions(2,2,1008,120,120,plaque,1536);
  const outfits=regions(4,2,1128,192,288,fashion,1536);
  const [emblem]=regions(1,1,1008,134,120,g=>{
    fill(g,"#373940",0,0,134,120);
    path(g,"#eef0fa",[9,68,44,16,111,16,94,40,58,40,39,68]);
    path(g,"#eef0fa",[125,52,90,104,23,104,40,80,76,80,95,52]);
    disk(g,"#c3e0f1",67,60,12);
  },1778);
  const [lightbox]=regions(1,1,1706,96,86,g=>{
    fill(g,tint(g,0,86,"#ecfe5f","#6abc2e"),0,0,96,86);
    disk(g,"#fbe676",42,54,25);
    path(g,"#dbfb98",[0,86,34,15,48,26,90,58,96,86]);
    for(let j=0;j<86;j+=3)fill(g,"#35521b47",0,j,96,1);
  },1540);
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  const material=new T.MeshBasicMaterial({map,vertexColors:true,toneMapped:false});
  material.userData.daeguRange=148;
  return {brands,tenants,blades,posters,glass,arches,plaques,outfits,emblem,lightbox,material};
}

// Register the two broad fashion corners and the contrasting fronts along
// the bend by street coordinates. These are finishes, never extra buildings.
function boutique(x,z,id){
  // Preserve the identity of a corner tenant on both returns and alternate
  // small shops between the larger fashion stores.
  switch(id){
    case 9881:return 4;
    case 9883:return 11;
    case 9885:return 14;
    case 9895:return 28;
    case 9896:return 7;
    case 24007:return 15;
    case 24012:return 4;
    case 24001:return 22;
    case 24002:return 10;
    case 23999:return 16;
  }
  if(x>=14&&x<45&&z>=-128&&z< -115)return 101; // black corner
  if(x>=14&&x<39&&z>=-115&&z< -90)return 102; // facing cream & red
  if(x>=-16&&x<5&&z>=-78&&z< -62)return 103;
  if(x>=10&&x<24&&z>=-97&&z< -63)return 104;
  if(x< -32&&x> -59&&z> -107&&z< -94)return 105;
  if(x< -55&&x> -85&&z> -37&&z< -18)return 106;
  if(x< -57&&x> -88&&z> -52&&z<= -37)return 107;
  if(x>0&&x<56&&z> -611&&z< -256)return 108;
  if(z>84&&z<141){
    const across=x-(-102+.47*(136-z));
    if(across<0&&across>-14&&z>109)return 100; // white cladding, red hanging plaque
    if(across>0&&across<13)return z>118?10:27;
  }
  if(z>-26&&z<36){
    const across=x-(-47+.60*(25-z));
    if(across<0&&across>-16)return z>5?25:0;
    if(across>0&&across<14)return z>11?27:3;
  }
  if(z>=-60&&z<6&&x>=-16&&x<0)return 15;
  if(x>=0&&x<=17&&z>=-57&&z<=-14)return 10;
  return null;
}

// The mall at the turn has a stone podium with blind bays, an arched
// entrance and thin ribbons of glass high above the pedestrian level.
function departmentStore(f,w,h,front,stamp,arches){
  const podium=8.1,stone=0xb09989,trim=0x624d49;
  const bays=Math.max(1,Math.round(w/6)),step=w/bays;
  const upper=h-podium,rows=Math.max(1,Math.round(upper/3.6));
  f.mass(0,podium/2,.031,w,podium,.072,stone);
  f.mass(0,podium+upper/2,.031,w,upper,.072,0xe2e2e4);
  for(let j=0;j<bays;j++){
    const x=step*(j-(bays-1)/2);
    if(front&&j===Math.floor(bays/2)){
      stamp(arches[1],x,3.09,.099,step-.15,6.18);
      f.mass(x,1.37,.113,step-.41,2.74,.05,0x372d2b);
      for(const s of [-1,1])f.panel(x+s*step*.22,1.24,.145,step*.38,2.44,0x627383,2,1);
      f.mass(x,2.71,.29,step-.2,.21,.63,trim);
      f.sign(x,7.05,.104,Math.min(step-.36,4),.94,"달구벌백화점","",5);
      continue;
    }
    f.mass(x,4,.081,step*.8,7.24,.064,trim);
    f.mass(x,4,.12,step*.75,6.98,.037,0xbda698);
    f.mass(x,1.64,.146,step*.75,2.19,.028,0xddd4c8);
    for(const t of [-.25,0,.25])f.box(x+t*step,5.18,.15,.021,4.58,.022,0x9c8379);
    f.mass(x,2.77,.166,step*.77,.124,.13,trim);
    f.box(x-step*.45,4.19,.147,.18,.94,.17,trim);
    f.lamp(x-step*.45,4.19,.243,.105,.62,.022,0xffe3be);
  }
  const band=w*.131;
  for(let j=0;j<rows;j++){
    const y=podium+upper*j/rows;
    f.mass(0,y,.088,w,.066,.055,0x90939e);
    if(!front||j>=3)f.panel(0,y+upper*.48/rows,.093,w-.51,1.27,0xc7d7e8,Math.round(w/2.3),1);
  }
  if(front){
    f.panel(w*.363,podium+upper/2,.128,band,upper-.18,0xc1d9f6,1,rows);
    for(const side of [-1,1])f.mass(w*.363+side*band*.5,podium+upper/2,.154,.115,upper,.145,0xbdbec4);
  }
  f.mass(0,podium,.154,w,.128,.26,trim);
}

// Key the finishes of the two shopping lanes to the underlying surveyed
// parcels, so that the signs turn the corner with the shop.
function laneFront(id,x,z){
  switch(id){
    case 9884:return "graphite";
    case 6286:return "ivory";
    case 2225:return z< -10?"chemist":"bronze";
    case 23982:return "studio";
    case 23991:return "portrait";
    case 9893:return "gifts";
    case 2209:return "coffee";
    case 10259:case 10258:return "beauty";
    case 10269:return "apparel";
    case 10268:return "corner";
  }
  return null;
}
const laneBrand={graphite:10,ivory:27,bronze:15,chemist:8,studio:10,portrait:5,
  gifts:0,coffee:9,beauty:22,apparel:3,corner:28};

function laneUpper(f,w,deck,tower,kind,stamp,sheet){
  const {brands,emblem,lightbox,tenants}=sheet;
  const y=deck+tower/2;
  const metal=kind==="graphite"||kind==="bronze",dark=kind==="studio";
  const tint=kind==="bronze"?0xab7d68:kind==="graphite"?0x383940:
    kind==="beauty"?0x939998:dark?ink:0xeeeae7;
  const count=Math.max(2,Math.round(w/1.86));
  f.mass(0,y,.032,w,tower,.066,tint);
  if(metal){
    const bronze=kind==="bronze",rows=Math.ceil(tower/(bronze?.49:2.15));
    const edge=bronze?Math.min(.67,w*.12):.12;
    for(let j=0;j<rows;j++)f.box(0,deck+(j+.5)*tower/rows,.082,w-edge*2,.027,.033,bronze?0x755349:0x22252c);
    for(const s of [-1,1])f.mass(s*(w-edge)*.5,y,.106,edge,tower,.166,bronze?pearl:ink);
    if(!bronze){
      const size=Math.min(2.52,w*.39,tower*.64);
      stamp(emblem,0,y-.18*tower,.134,size,size);
      for(let j=1;j<count;j++)f.box((j/count-.5)*w,y,.087,.024,tower,.036,0x22252c);
    }else{
      const sw=Math.min(w*.58,4.2);
      stamp(brands[15],0,deck+.07*tower,.124,sw,Math.min(tower*.13,.85));
      for(let j=0;j<5;j++)f.mass(0,deck+tower*(.82+.031*j),.133,w-edge*2,.079,.164,0x493e38);
    }
  }else if(kind==="ivory"){
    const gap=w*.26;
    f.panel(gap*.7,y-.1*tower,.094,w*.49,tower*.67,0xd7e6f8,3,1);
    f.mass(-w*.27,y-.136*tower,.084,gap,tower*.52,.06,0xb0b0ab);
    f.mass(-w*.27,y-.098*tower,.117,gap-.1,tower*.44,.019,0x62656a);
    f.mass(w*.14,y+tower*.33,.104,w*.22,.251*tower,.142,0xefbb30);
    stamp(brands[9],w*.14,y+tower*.33,.19,w*.21,.121*tower);
  }else{
    const rows=Math.max(1,Math.round(tower/3.55));
    f.panel(0,y,.08,w-.36,tower-.54,dark?0x9aabba:0xe8f1fc,count,rows);
    for(let j=1;j<rows;j++)f.mass(0,deck+tower*j/rows,.11,w,.18,.143,dark?ink:nickel);
    if(kind==="beauty"){
      const sw=Math.min(w*.19,1.75);
      stamp(lightbox,w*.24,y,.152,sw,tower-.32);
      for(let j=0;j<6;j++)f.box((j*.078+.034)-w/2,y,.117,.037,tower,.093,0xd3d4d4);
    }else if(kind==="gifts"||kind==="coffee"){
      const a=Math.min(1.6,tower*.29);
      f.mass(0,deck+tower-a/2,.13,w,a,.131,0xf2c45c);
      stamp(brands[9],0,deck+tower-a/2,.214,Math.min(a*4.2,w-.14),a-.041);
      if(tower>5)stamp(brands[21],0,deck+2.08,.206,Math.min(w-.6,5),1);
    }else if(kind==="chemist"||kind==="portrait"){
      const sw=Math.min(w-.38,4.3);
      stamp(tenants[kind==="chemist"?12:7],0,deck+.81,.139,sw,.99);
    }
  }
  f.mass(0,deck+tower-.088,.118,w,.176,.235,metal||dark?ink:nickel);
}

const sheets=new WeakMap();
// The normal of f points out of a surveyed wall; u runs along the shopfront.
export function shopfront(k,b,f,w,n,primary){
  if(w<2.7||b.h<2.8)return;
  let sheet=f.tenant?{}:sheets.get(k);
  if(!sheet){sheet=makeSheet();sheets.set(k,sheet);}
  const {brands,tenants,blades,posters,glass,arches,plaques,outfits,material}=sheet;
  function stamp(uv,x,y,z,width,height,turn=0){
    const p=f.point(x,y,z);
    k.stamps.quad(material,p.x,p.y,p.z,f.yaw+turn,width,height,0xffffff,uv);
  }
  const mid=f.at(0,0);
  if(b.footprint===1769&&mid.z> -60&&mid.x<40&&b.h>9.6){
    if(f.tenant)return;
    departmentStore(f,w-.04,b.h,mid.x<15,stamp,arches);
    return;
  }
  const lane=laneFront(b.footprint,mid.x,mid.z);
  const anchor=lane?laneBrand[lane]:boutique(mid.x,mid.z,b.footprint);
  const floral=anchor===3;
  const jeweller=anchor===108;
  const isGlassJeweller=jeweller&&mid.z>=-421&&mid.z<=-385;
  const feature=anchor!==null&&(!!lane||anchor>=100&&anchor<=104||[0,3,10,15,25,27].includes(anchor));
  const main=primary||anchor!==null;
  const seed=(Math.imul(n,2654435761)>>>9)^(Math.round(Math.abs(mid.z)*17));
  const style=feature?1:jeweller?3:seed%6;
  const h=b.h,deck=Math.min(h-.11,feature?4.04:3.49);
  const trim=[ink,pearl,0x675a49,0x525c67,0xc4b18e,0x786352][style];
  const width=w-.08,half=width/2;
  const smallUnits=lane==="gifts"||lane==="studio"||lane==="coffee";
  const suites=smallUnits?Math.min(4,Math.max(1,Math.round(w/5.7))):
    feature?1:Math.min(main?4:2,Math.max(1,Math.floor((w+1)/(6.5+(seed%4)*.7))));
  const span=width/suites,tenant=(seed>>>6)%upstairs.length;
  const first=jeweller?(isGlassJeweller?35:32+seed%6):
    anchor>=100?[0,10,43,41,42,38,39,40][anchor-100]:anchor??seed%32;
  function unit(i){
    const loc=f.at((i-(suites-1)*.5)*span,0);
    const use=uses[Math.round(loc.x*10)+":"+Math.round(loc.z*10)];
    if(use!=null)return use;
    const mix=lane==="gifts"?[9,21,13,16]:lane==="studio"?[28,10,22,17]:[9,2,24,11];
    const brand=smallUnits?mix[i]:jeweller?32+(first-32+i*5)%6:i===0?first:(first+i*11)%32;
    // Keep all special façades and the existing food signs. Fit more cafés
    // and diners among the repeat tenants on ordinary ground floors.
    return anchor==null&&![1,2].includes(shops[brand]?.[4])&&(n+i)%5<3?
      [2,6,7,9,13,16,20,24,29][(seed+13*i)%9]:brand;
  }
  if(f.tenant){
    for(let i=0;i<suites;i++)f.tenant((i-(suites-1)*.5)*span,shops[unit(i)][0],b.footprint);
    return;
  }
  const tower=h-deck;
  const levels=Math.max(1,Math.round(tower/3.25));
  const glassTint=[0x7fa7bf,0xc0d3d5,0xa1adbd,0xced6e3,0x9aa6b3,0xbda596][style];
  const divisions=Math.max(1,Math.round(w/2.15));
  if(tower>1.4){
    if(lane){
      laneUpper(f,width,deck,tower,lane,stamp,sheet);
    }else if(anchor===101||isGlassJeweller){
      // Glass above the crossing and a coloured pier on its corner.
      const accent=isGlassJeweller?0x998878:0xad223b;
      const pier=Math.min(1.21,width*.18);
      f.mass(0,deck+tower/2,.023,width,tower,.051,isGlassJeweller?0x867e72:ink);
      f.panel(0,deck+tower/2,.067,width-.19,tower-.46,0xe0f0fe,Math.ceil(width/2.3),levels);
      for(let j=1;j<levels;j++){
        const y=deck+tower*j/levels;
        f.mass(0,y,.139,width,isGlassJeweller?.078:.245,.17,isGlassJeweller?nickel:ink);
      }
      if(!isGlassJeweller){
        const corner=pier*.5-half;
        f.mass(corner,h*.5,.181,pier,h-.04,.365,accent);
        for(const q of [-1,1])f.box(corner+q*(pier/2-.1),h*.5,.379,.061,h-.06,.059,0x8d1530);
        for(let j=1;j<levels+1;j++){
          const y=deck+tower*j/levels-.2;
          f.mass(corner,y,.381,pier,.15,.119,accent);
        }
        stamp(plaques[1],corner,deck+tower*.49,.389,pier*.81,pier*.81);
      }
    }else if(anchor===102||anchor===104){
      const stone=0xe5d5c4,bays=Math.min(10,Math.max(1,Math.floor(width/2.87))),step=width/bays;
      f.mass(0,deck+tower/2,.034,width,tower-.05,.065,stone);
      const upperRows=Math.min(4,levels),rise=tower/upperRows;
      for(let j=0;j<upperRows;j++){
        const y=deck+rise*(j+.5);
        f.mass(0,y-rise*.45,.135,width,.19,.22,0xf1e3d2);
        if(anchor===104&&j===0){
          f.panel(0,y,.088,width-.54,rise*.81,0xabc6cc,divisions,1);
          continue;
        }
        for(let col=0;col<bays;col++){
          const x=(col-(bays-1)*.5)*step;
          const aperture=Math.min(1.58,step*.69);
          if(anchor===104)stamp(arches[1],x,y,.094,aperture,rise*.69);
          else f.panel(x,y,.095,aperture,rise*.62,0xa9b3c4,1,1);
          if(j===0)f.mass(x,y-rise*.34,.132,aperture+.26,.118,.261,0xefe2d7);
        }
      }
    }else if(anchor===103){
      f.mass(0,deck+tower/2,.032,width,tower-.05,.064,0xaf7643);
      stamp(arches[0],0,deck+tower*.46,.087,Math.min(width-.55,5.49),tower*.92);
      for(const s of [-1,1])f.mass(s*(half-.13),deck+tower*.5,.098,.239,tower,.212,0x82502b);
    }else if(feature){
      // Full-height plate glass under the deep upper parapet. The same store
      // wraps its return wall rather than switching to an unrelated tenant.
      const shell=anchor===10?ink:anchor===25?0x704632:floral?0xdb9f9e:pearl;
      f.mass(0,deck+tower/2,.028,width,tower-.05,.055,shell);
      const tall=Math.min(3.25,tower-.67);
      const upper=deck+tall/2+.09;
      const panes=Math.max(2,Math.round((width-.71)/2.5));
      for(let j=0;j<panes;j++){
        const pw=(width-.71)/panes;
        const u=(j-(panes-1)/2)*pw;
        if(floral&&j%2===0)stamp(outfits[2],u,upper,.09,pw-.04,tall);
        else if(j%3===1)stamp(outfits[j%4],u,upper,.09,pw-.04,tall);
        else f.panel(u,upper,.09,pw-.04,tall,0xe6efff,1,1);
      }
      f.mass(0,deck+tall+.17,.116,width,.14,.243,shell);
      for(const s of [-1,1])f.mass(s*(half-.142),upper,.118,.276,tall+.22,.184,shell);
      if(anchor===25||anchor===27){
        const count=Math.min(11,Math.round(width/1.68));
        for(let j=1;j<count;j++)f.box((j/count-.5)*width,upper,.125,.037,tall,.112,anchor===25?brass:nickel);
      }
      if(tower>tall+1.42){
        const top=tower-tall-.41;
        const y=deck+tall+top/2+.24;
        if(top>4)f.panel(0,y,.075,width-.61,top-.7,glassTint,divisions,Math.round(top/3));
        else stamp(brands[first],0,y,.084,Math.min(width-.69,top*3.7,7.3),Math.min(1.66,top*.79));
      }
    }else if(style===0||style===3||levels>7){
      // Curtain wall with projecting transoms and a metal edge.
      f.panel(0,deck+tower*.5,.045,width-.23,tower-.46,glassTint,divisions,levels);
      for(const s of [-1,1])f.mass(s*(half-.105),deck+tower*.5,.071,.21,tower,.145,trim);
      if(main){
        const bars=Math.max(2,Math.round(w/3.9));
        for(let j=1;j<bars;j++)f.mass((j/bars-.5)*width,deck+tower*.5,.1,.095,tower,.182,nickel);
      }
    }else{
      // Narrow older lots have individual coursed windows and stone lintels.
      const rise=tower/levels,kh=style===4?.48:.64;
      for(let j=0;j<levels;j++){
        const y=deck+(j+.508)*rise;
        f.panel(0,y,.032,width-.62,kh*rise,glassTint,divisions,1);
        f.mass(0,y-kh*rise*.5-.063,.112,width-.24,.122,.231,trim);
      }
      if(main&&style===4){
        const bars=Math.max(2,Math.round(w/2.57));
        for(let j=1;j<bars;j++)f.mass((j/bars-.5)*width,deck+tower*.5,.07,.265,tower,.105,pearl);
      }
    }
    f.mass(0,h-.096,.125,width,.19,.24,trim);
    if(anchor===null&&main&&tower>2.4&&style!==3){
      const sw=Math.min(5.62,width*.78),u=seed%2?(width-sw)*.37:(sw-width)*.37;
      const y=deck+.53;
      f.mass(u,y,.206,sw+.086,1.05,.24,ink);
      stamp(tenants[tenant],u,y,.349,sw,.971);
    }
  }

  for(let i=0;i<suites;i++){
    const brand=unit(i);
    const [,,bg,,trade]=shops[brand],u=(i-(suites-1)*.5)*span;
    const door=Math.min(span*.37,feature?2.06:1.66),bay=(span-door-.28)/2;
    const bar=lane==="bronze"||lane==="beauty"?ink:anchor===10||anchor===101?ink:feature?pearl:jeweller?brass:trade===1?0x5b453c:trim;
    const glassH=deck-(feature?1.21:.998),doorY=glassH/2;
    const fasciaH=deck-glassH-.05;
    f.mass(u,doorY,.028,span-.018,glassH,.058,bar);
    const plate=feature?2.20:2.57;
    const parts=Math.max(1,Math.min(5,Math.round(bay/plate)));
    const pane=bay/parts;
    for(const s of [-1,1]){
      for(let j=0;j<parts;j++){
        const a=u+s*(door*.5+.058+(j+.5)*pane);
        const alternate=(j+(s>0?1:0)+i)%2;
        const window=(seed+j+(s>0?parts:0))%6;
        const stock=trade===0?(window<2?glass[window]:outfits[window-2]):trade===2?glass[brand===6?4:5]:glass[trade*2+alternate];
        stamp(stock,a,doorY+.028,.077,pane-.022,glassH-.25);
        if(main&&j>0)f.box(a-s*pane*.5,doorY,.092,.049,glassH,.074,nickel);
      }
      f.mass(u+s*(span/2-.052),deck/2,.088,.102,deck,.165,bar);
      if(main){
        f.box(u+s*door*.5,doorY,.09,.086,glassH,.137,bar);
        f.box(u+s*.104,1.069,.142,.027,.516,.059,feature?nickel:brass);
      }
    }
    stamp(glass[14+(brand%2)],u,doorY,.076,door-.019,glassH-.076);
    f.mass(u,doorY,.099,.046,glassH,.097,bar);
    if(menus[shops[brand][0]])f.sign(u,1.87,.196,Math.min(.7,door-.12),.25,"영업 중","",3);
    f.mass(u,.078,.086,span-.016,.155,.173,bar);
    f.mass(u,glassH+fasciaH/2,.11,span-.014,fasciaH,.224,bg);
    if(lane==="beauty"){
      const sw=Math.min(span*.49,4.22);
      for(const s of [-1,1])for(let j=0;j<8;j++){
        f.box(u+s*(span*.49-(span-sw)*.055*j),glassH+fasciaH*.5,.235,.044,fasciaH,.038,0x827f79);
      }
      stamp(sheet.lightbox,u+span*.24,doorY,.174,Math.min(span*.19,1.75),glassH-.184);
    }
    if(anchor!==100&&lane!=="bronze"){
      const ratio=brand>=32?4.5:4.58,sw=Math.min((fasciaH-.049)*ratio,span-.21);
      stamp(brands[brand],u,glassH+fasciaH/2,.245,sw,sw/ratio);
    }
    if(main){
      f.box(u,glassH+.041,.271,span-.02,.122,.36,bar);
      f.lamp(u,glassH-.022,.29,span-.245,.033,.073,0xffebc9);
      if(!smallUnits&&(anchor===25||jeweller||trade===1||trade===2||anchor===105)&&i%2===0){
        const shade=anchor===25?0x674233:jeweller?(isGlassJeweller?0xb02342:brass):anchor===105?ink:bg;
        f.box(u,glassH-.081,.54,span-.14,.055,.715,shade,0,.21);
        f.box(u,glassH-.214,.877,span-.14,.132,.055,shade);
      }
      if(trade!==2&&bay>.99&&!jeweller&&lane!=="beauty"&&(i===1||seed%4===1||lane==="studio"||lane==="gifts"||lane==="coffee")){
        const ad=trade===1?1:trade===6?2:0,x=u+(i%2?-1:1)*(span/2-.673);
        stamp(posters[ad],x,doorY+.025,.135,.73,1.5);
      }
    }
  }
  if(smallUnits&&tower>2){
    for(let i=0;i<suites;i++){
      const x=(i-(suites-1)/2)*span;
      const tenantId=(tenant+3*i)%tenants.length;
      stamp(tenants[tenantId],x,deck+.69,.242,span-.15,1.22);
      const px=x+span*.5-.29;
      f.mass(px,deck+.89,.622,.118,2.37,.928,ink);
      for(const side of [-1,1])stamp(blades[tenantId],px+side*.066,deck+.89,.615,.89,2.31,side*Math.PI/2);
      f.box(x,deck-1.12,.412,span-.09,.106,.712,i%2?0xb13430:0xe6a333,0,.154);
      if(lane==="gifts"&&!i){
        for(const side of [-1,1])f.mass(x+side*(span*.5-.11),1.47,.214,.184,2.92,.269,0xf2b82b);
        for(let j=-3;j<=3;j++)f.lamp(x+span*.124*j,deck-1.264,.695,.063,.063,.063,0xffedb0,0,true);
      }
    }
  }else if(main&&tower>1.3&&width>3.7){
    const u=half-.51;
    if(anchor===100){
      const plaque=0xc81f2a;
      f.mass(u-.31,deck+.24,.507,.16,1.078,1.06,plaque);
      for(const s of [-1,1])stamp(plaques[0],u-.31+s*.086,deck+.24,.51,1.044,1.047,s*Math.PI/2);
      stamp(plaques[0],.62-half,deck-.58,.244,.861,.861);
    }else if(!feature&&!jeweller&&(style!==1||seed%2===1)){
      const x=seed%2===0?u:-u,height=Math.min(2.91,tower+.27),y=deck+height/2-.49;
      f.mass(x,y,.567,.154,height,.827,ink);
      for(const s of [-1,1]){
        f.box(x,y+s*height*.39,.163,.106,.102,.302,nickel);
        stamp(blades[tenant],x+s*.098,y,.567,.783,height-.066,s*Math.PI/2);
      }
    }
  }
}
