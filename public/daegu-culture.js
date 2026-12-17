import * as T from "three";
import {SIZE} from "./daegu-art-grid.js";
import {places} from "./daegu-sites.js";

const PI=Math.PI,half=PI/2,ink=0x222e34,mahogany=0x693927,bronze=0x8b654c,cream=0xe7dbc4;
const sheets=new WeakMap();
function disk(g,x,y,r,c){
  g.beginPath();g.arc(x,y,r,0,PI*2);g.fillStyle=c;g.fill();
}
function line(g,x,y,u,v,c,w){
  g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.strokeStyle=c;g.lineWidth=w;g.stroke();
}
function label(g,s,x,y,w,h,col,font="'Malgun Gothic',sans-serif"){
  g.fillStyle=col;g.textAlign="center";g.textBaseline="middle";g.font="700 "+h+"px 'Yuram Sign',"+font;
  const span=g.measureText(s).width;
  if(span>w)g.font="700 "+h*w/span+"px 'Yuram Sign',"+font;
  g.fillText(s,x,y);
}

// Original music motifs for the long curved wall. No pictures, lyrics,
// portraits or third-party lettering are needed for these painted panels.
function mural(g,i){
  const sky=["#eab771","#78afa9","#a1453b","#194161"][i],gold="#ffcb59",paper="#fff3cb";
  g.fillStyle=sky;g.fillRect(0,0,768,256);
  disk(g,162,92,61,i===2?paper:gold);
  for(let j=0;j<3;j++){
    g.fillStyle=["#468887","#315967","#23374c"][j];g.beginPath();g.moveTo(0,256);
    for(let x=0;x<=780;x+=13)g.lineTo(x,162+j*33+21*Math.sin(.018*x+i+j)+13*Math.cos(x*.039+j));
    g.lineTo(780,256);g.fill();
  }
  if(i===1){
    for(let j=0;j<11;j++){
      const x=12+j*24,y=120+33*Math.sin(j*1.26);
      const col=["#d6b68a","#de6c44","#f7e0a4","#4c778e"][j%4];
      g.fillStyle=col;g.fillRect(x,y,22,218-y);g.beginPath();g.moveTo(x-2,y);g.lineTo(x+11,y-13);g.lineTo(x+24,y);g.fill();
      for(let p=y+9;p<206;p+=15){
        line(g,x+5,p,x+8,p,paper,8);line(g,x+13,p,x+16,p,paper,8);
      }
    }
    for(const x of [290,687,710]){line(g,x,140,x,225,"#5e352b",5);disk(g,x,123+x%23,17,"#ae4830");}
  }else if(i===2){
    disk(g,153,122,103,"#172634");
    for(let j=0;j<13;j++){g.beginPath();g.arc(153,122,37+j*5,0,2*PI);g.strokeStyle="#4e5d65";g.lineWidth=1;g.stroke();}
    disk(g,153,122,35,gold);disk(g,153,122,8,paper);
    line(g,249,33,253,133,paper,6);line(g,253,133,220,163,paper,6);line(g,226,156,215,167,"#db6954",11);
  }else{
    g.save();g.translate(128,148);g.rotate(-.65);
    g.beginPath();g.moveTo(-53,0);g.bezierCurveTo(-53,-65,-1,-76,31,-44);
    g.bezierCurveTo(56,-24,81,-62,103,-34);g.bezierCurveTo(115,-21,119,17,103,34);
    g.bezierCurveTo(81,62,56,24,31,44);g.bezierCurveTo(-1,76,-53,65,-53,0);
    g.fillStyle="#a4432a";g.fill();g.lineWidth=3;g.strokeStyle=paper;g.stroke();
    disk(g,46,0,18,gold);disk(g,46,0,14,"#14263b");
    line(g,67,0,177,0,"#4c332c",16);line(g,168,0,201,0,"#1d2731",22);
    for(let j=0;j<11;j++)line(g,72+j*8,-7,72+j*8,7,"#dcad77",1);
    line(g,1,-20,1,20,"#432d23",9);
    for(let j=-2;j<=2;j++)line(g,2,j*2,189,j*2,paper,.9);
    g.restore();
  }
  g.strokeStyle=paper;g.lineWidth=1.6;
  for(let j=0;j<5;j++){
    g.beginPath();
    for(let x=198;x<780;x+=3)g.lineTo(x,197+j*8+19*Math.sin(x/48+i));
    g.stroke();
  }
  for(let j=0;j<9;j++){
    const x=243+j*58,y=198+j%3*8+19*Math.sin(x/48+i);
    disk(g,x,y,6,gold);line(g,x+5,y,x+5,y-23,gold,2.6);
  }
  label(g,["기타와 노래","골목의 오후","한 장의 음반","김광석길"][i],494,85,310,51,i===0?"#623a2c":paper,"'Malgun Gothic', sans-serif");
  label(g,"B A N G C H E O N     •     M U S I C    W A L K",494,130,339,14,i===0?"#623a2c":paper);
  for(let y=0;y<256;y+=9){
    line(g,0,y,768,y,"#16213419",.76);
    for(let x=0;x<768;x+=20)line(g,x+(y%2)*10,y,x+(y%2)*10,y+9,"#16213419",.75);
  }
}

function masonry(g,x,y,w,h){
  g.fillStyle="#5a4541";g.fillRect(x,y,w,h);
  for(let j=0;j<h/5;j++)for(let i=-1;i<w/13;i++){
    g.fillStyle=["#78554a","#784f44","#86594a","#874e42","#84574b"][Math.abs(j*61+i*83+i*j*31)%5];
    g.fillRect(x+i*13+(j%2)*6.5,y+j*5,12,4.36);
  }
}
function gothic(g,x,y,r,base){
  g.beginPath();g.moveTo(x-r,base);g.lineTo(x-r,y);
  g.quadraticCurveTo(x-r,y-r*.82,x,y-r*1.6);
  g.quadraticCurveTo(x+r,y-r*.82,x+r,y);g.lineTo(x+r,base);g.closePath();
}
function lancet(g,door){
  masonry(g,0,0,256,512);
  const base=door?506:483;
  for(const [r,c] of [[115,"#4d3936"],[106,"#a76850"],[95,"#462f2e"],[88,"#69443e"],[79,"#1c252a"]]){
    gothic(g,128,194,r,base);g.fillStyle=c;g.fill();
  }
  g.save();gothic(g,128,194,73,base);g.clip();
  for(let j=0;j<16;j++)for(let i=0;i<8;i++){
    g.fillStyle=["#314858","#435467","#4e6470","#9d4a3e","#647992","#4d637c","#6d4941"][(j*3+i*5)%7];
    g.fillRect(55+i*18.5,81+j*25,15.5,21.5);
  }
  for(let j=0;j<4;j++)line(g,55+j*48.7,155,55+j*48.7,base,"#161f28",6);
  for(let j=0;j<4;j++)line(g,55,207+j*72,201,207+j*72,"#19232a",6);
  if(door){
    g.fillStyle="#321f1b";g.fillRect(48,202,161,310);
    for(let i=0;i<2;i++){
      const u=57+i*74;
      g.fillStyle="#694033";g.fillRect(u,212,68,291);
      for(let j=0;j<3;j++){
        g.fillStyle="#372427";g.fillRect(u+6,221+j*93,56,81);
        g.fillStyle="#50332c";g.fillRect(u+10,225+j*93,48,73);
      }
      line(g,u+(i?9:59),344,u+(i?9:59),380,"#e9b156",4.5);
    }
  }
  g.restore();
  if(!door)line(g,8,484,248,484,"#b09077",16);
}
function rose(g){
  masonry(g,0,0,384,384);
  for(const [r,c] of [[184,"#633e34"],[177,"#ad735c"],[166,"#4b3531"],[157,"#aa7158"],[148,"#202631"]])disk(g,192,192,r,c);
  g.save();g.translate(192,192);
  for(let j=0;j<12;j++){
    g.rotate(PI/6);disk(g,0,113,28,"#cb9b76");disk(g,0,113,22,"#26333c");
    disk(g,0,113,15,["#945051","#6092ae","#ac895a"][j%3]);
    line(g,0,42,0,88,"#bc8a62",7);
  }
  for(const [r,c] of [[55,"#b38764"],[46,"#375266"],[32,"#cb9b76"],[24,"#89604f"]])disk(g,0,0,r,c);
  g.restore();
}
function sheet(k){
  let value=sheets.get(k);
  if(value)return value;
  const cv=document.createElement("canvas");cv.width=1536;cv.height=1024;
  const g=cv.getContext("2d");
  const uv=(x,y,w,h,draw)=>{
    g.save();g.translate(x,y);g.beginPath();g.rect(0,0,w,h);g.clip();draw(g);g.restore();
    return [(x+2)/1536,1-(y+h-2)/1024,(x+w-2)/1536,1-(y+2)/1024];
  };
  const music=Array.from({length:4},(_,i)=>uv(i%2*768,Math.floor(i/2)*256,768,256,g=>mural(g,i)));
  const window=uv(0,512,256,512,g=>lancet(g,false));
  const door=uv(256,512,256,512,g=>lancet(g,true));
  const circle=uv(512,512,384,384,rose);
  const perforated=uv(512,896,384,128,g=>{
    g.fillStyle="#796e65";g.fillRect(0,0,384,128);
    for(let j=0;j<5;j++)for(let i=0;i<54;i++){
      const x=4+i*7.1+j%2*3;
      disk(g,x,51+5*Math.sin(x/29)+j*6.1,1+(i*3+j*5)%6*.314,"#efede2");
    }
  });
  const brick=uv(896,512,640,334,g=>masonry(g,0,0,640,334));
  // The lower right of the same texture sheet holds the domestic storefront.
  const banner=uv(896,846,640,74,g=>{
    g.fillStyle="#f7f2eb";g.fillRect(0,0,640,74);
    g.fillStyle="#dd7568";g.fillRect(0,52,640,22);
    for(let j=0;j<3;j++){
      line(g,12+j*12,40,29+j*12,13+j*5,"#348865",4);
      line(g,29+j*12,13+j*5,46+j*12,40,"#348865",4);
    }
    label(g,"삼덕네",138,28,102,34,"#27272f");
    label(g,"막국수 · 들깨수제비",359,28,310,35,"#9e4236");
    label(g,"손만두",577,29,96,22,"#49362e");
    label(g,"매일  빚는  메밀면        •        포장  됩니다",310,63,451,14,"#402e27");
  });
  const menu=uv(896,920,236,104,g=>{
    g.fillStyle="#eb9588";g.fillRect(0,0,236,104);
    label(g,"메 밀 막 국 수",65,19,102,13,"#3c2324");
    label(g,"들 깨 수 제 비",65,40,102,13,"#3c2324");
    label(g,"수 제 손 만 두",65,61,102,13,"#3c2324");
    label(g,"물  /  비빔",171,19,75,14,"#562d21");
    label(g,"따뜻한 국물",171,40,75,14,"#562d21");
    label(g,"김치  /  고기",171,61,75,14,"#562d21");
    g.fillStyle="#faf0e6";g.fillRect(0,76,236,28);
    label(g,"막국수 직접 뽑습니다",118,90,212,17,"#902e1d");
  });
  const stone=uv(1132,920,404,104,g=>{
    g.fillStyle="#4c4744";g.fillRect(0,0,404,104);
    for(let i=0;i<13;i++)for(let j=-1;j<17;j++){
      g.fillStyle=["#917f71","#85746d","#aa9888","#9c8a80","#ac9f93"][Math.abs(i*61+j*83+i*j*31)%5];
      g.fillRect(j*25+12.5*(i%2),i*8,24,7);
      g.fillStyle="#ffeace33";g.fillRect(j*25+12.5*(i%2),i*8,24,1);
    }
  });
  const map=new T.CanvasTexture(cv);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  const mat=new T.MeshStandardMaterial({map,vertexColors:true,roughness:.89,emissive:0xffffff,emissiveMap:map,emissiveIntensity:.16});
  mat.userData.daeguRange=184;
  function draw(frame,region,x,y,z,w,h,tint=0xffffff){
    const p=frame.point(x,y,z);
    k.stamps.quad(mat,p.x,p.y,p.z,frame.yaw,w,h,tint,region);
  }
  value={music,window,door,circle,brick,perforated,stone,banner,menu,draw};
  sheets.set(k,value);
  return value;
}

function facet(k,f,verts,tri,c){
  k.far.face(verts.map(([u,y,v])=>{const p=f.point(u,y,v);return[p.x,p.y,p.z];}),tri,c);
}
function quad(k,f,a,b,c,d,color){
  facet(k,f,[a,b,c,d],[0,1,2,0,2,3],color);
}
function cross(f,x,y,z,h){
  f.mass(x,y,z,h*.066,h,h*.066,0xc19b64);
  f.mass(x,y+h*.134,z,h*.56,h*.064,h*.065,0xc19b64);
}

export function cathedral(k,b,f,w,d){
  const v=d/2,brick=0x755049,granite=0x918377,dark=0x403830;
  const atlas=sheet(k),roof=0x455357;
  const spire=k.profile("gyesanSpire",()=>new T.ConeGeometry(1,1,8));
  const tower=w*.288,tx=(w-tower)/2;
  const eaves=9.92,gable=15.24,apex=27.2;
  f.mass(0,eaves/2-.09,0,w,eaves+.18,d,brick);
  f.mass(0,.336,0,w+.16,.81,d+.16,granite);
  f.mass(0,10.44,0,w*.424,4.61,d-.07,brick);
  const gableFace=[[w*.213,12.66,v],[0,gable,v],[-w*.213,12.66,v]];
  facet(k,f,gableFace,[0,1,2],brick);
  facet(k,f,gableFace.map(([x,y])=>[x,y,-v]),[2,1,0],brick);
  for(const s of [-1,1]){
    const x=s*tx;
    const ridge=s*(w*.214+.3);
    quad(k,f,[0,gable,-v-.19],[0,gable,v+.19],[ridge,12.6,v+.19],[ridge,12.6,-v-.19],roof);
    quad(k,f,[ridge,11.7,-v],[ridge,11.7,v],[s*(w/2+.21),eaves,v],[s*(w/2+.21),eaves,-v],roof);
    f.beam([0,gable,v+.02],[ridge,12.6,v+.02],.143,dark);
    f.mass(s*w*.5,eaves,0,.54,.36,d+.29,dark);
    const side=k.frame(b.x+s*w/2,b.z,s*half,f.base);
    for(let i=0;i<7;i++){
      const pitch=d/7,u=(i-3)*pitch;
      atlas.draw(side,atlas.brick,u,5.29,.018,pitch,9.08);
      atlas.draw(side,atlas.window,u,5.21,.071,3.43,7.04);
      side.mass(u+pitch*.43,4.553,.201,.571,9.217,.512,0x673b34);
      side.mass(u+pitch*.43,1.68,.323,.762,3.414,.726,0x774639);
      side.mass(u+pitch*.43,3.429,.402,.821,.221,.761,granite);
    }
    // Square belfries, open louvres and folded copper spires.
    const sideFront=v+.336,zc=sideFront-tower/2;
    f.mass(x,8.72,zc,tower,17.47,tower,brick);
    for(let i=0;i<4;i++){
      const yaw=f.yaw+i*half,p=f.at(x,zc);
      const a=k.frame(p.x,p.z,yaw,f.base),depth=tower/2;
      if(i===0){
        atlas.draw(a,atlas.brick,0,5.68,depth+.015,tower-.22,10.68);
        atlas.draw(a,atlas.door,0,2.78,depth+.05,3.41,5.51);
        atlas.draw(a,atlas.window,0,8.67,depth+.064,2.31,4.227);
      }
      for(const t of [-1,1]){
        const u=t*(tower*.5-.33);
        a.mass(u,8.65,depth+.05,.63,17.21,.276,0x613831);
        a.mass(u,1.323,depth+.19,.69,2.58,.412,granite);
        a.mass(u,17.77,depth-.15,.598,.93,.601,brick);
        a.shape(spire,u,18.737,depth-.15,.53,1.12,.53,roof);
        const offset=t*1.41;
        a.mass(offset,13.883,depth+.038,2.15,3.06,.116,0x282827);
        for(let j=0;j<10;j++)a.box(offset,12.69+j*.253,depth+.129,1.98,.094,.167,dark,0,.22);
        for(let j=0;j<10;j++){
          const t0=PI*j/10,t1=PI*(j+1)/10;
          const arc=(angle,r)=>[offset+r*Math.cos(angle),15.36+r*Math.sin(angle),depth+.102];
          facet(k,a,[[offset,15.36,depth+.102],arc(t0,1.13),arc(t1,1.13)],[0,1,2],0x252627);
          a.beam(arc(t0,1.157),arc(t1,1.157),.144,dark);
        }
      }
    }
    for(const y of [.6,5.85,11.24,11.62,16.83,17.22])f.mass(x,y,zc,tower+.52,.204,tower+.52,y===.6?granite:dark);
    f.shape(spire,x,22.22,zc,tower*.551,9.96,tower*.551,roof);
    for(let j=0;j<8;j++){
      const yaw=j*PI/4;
      f.beam([x,apex,zc],[x+Math.sin(yaw)*tower*.551,17.24,zc+Math.cos(yaw)*tower*.551],.061,0x75817b);
    }
    cross(f,x,28.01,zc,1.79);
  }
  const gap=w-2*tower;
  atlas.draw(f,atlas.brick,0,6.52,v+.057,gap,12.38);
  atlas.draw(f,atlas.circle,0,9.18,v+.084,5.11,5.11);
  atlas.draw(f,atlas.door,0,3.213,v+.106,5.89,6.47);
  for(const s of [-1,1]){
    atlas.draw(f,atlas.window,s*4.082,3.65,v+.117,1.842,4.84);
    f.mass(s*gap*.442,6.38,v+.153,.47,12.58,.391,dark);
  }
  for(const y of [6.304,12.18,12.49])f.mass(0,y,v+.084,gap+.076,.181,.368,dark);
  cross(f,0,15.828,v+.021,1.38);
  // The name belongs on a physical plaque near the entrance.
  f.mass(3.916,1.199,v+.221,2.38,.69,.159,0x54483d);
  f.sign(3.916,1.195,v+.315,2.267,.569,"계산성당","GYESAN CATHEDRAL",1);
}
export function guitars(k,b,f,w,d){
  const atlas=sheet(k),v=d/2,h=b.h;
  const mode=["기타와 노래","골목의 오후","한 장의 음반","김광석길"].indexOf(b.name);
  f.mass(0,h/2-.21,0,w,h+.42,d,0x928478);
  atlas.draw(f,atlas.music[Math.max(0,mode)],0,h*.521,v+.021,w-.04,h-.291);
  f.mass(0,.04,v+.031,w,.37,.16,0x675748);
  f.mass(0,h,0,w+.133,.121,d+.18,0x695346);
  const x=-w*.426;
  f.mass(x,h+.354,.051,.06,.719,.068,ink);
  f.box(x,h+.7,.334,.063,.063,.598,ink);
  f.box(x,h+.69,.658,.4,.11,.29,ink,0,-.39);
  f.lamp(x,h+.641,.634,.33,.016,.204,0xffe2ac,0);
  for(let i=0;i<7;i++)f.box((i-3)*w/7,h+.704,.036,w/7+.037,.061,.056,ink);
  for(let i=0;i<14;i++)f.box((i-6.5)*w/14,h+.339,.036,.045,.712,.04,ink);
}

function umbrella(k,f,side){
  const colors=[0xe96354,0xf3c364,0x6eaa88,0x6093b1];
  f.pole(0,1.24,0,.037,2.46,ink);
  for(let i=0;i<10;i++){
    const a=i*PI/5,b=a+PI/5,r=1.32;
    const corner=(t,y)=>[r*Math.sin(t),y,r*Math.cos(t)];
    const color=colors[(i+side)%4];
    facet(k,f,[[0,2.52,0],corner(a,2.07),corner(b,2.07)],[0,1,2],color);
    quad(k,f,corner(a,2.07),corner(b,2.07),corner(b,1.91),corner(a,1.91),color);
    f.beam([0,2.478,0],corner(a,2.035),.016,cream);
  }
  f.box(0,.449,0,1.741,.78,.877,0x6e695a);
  f.box(0,.866,0,1.875,.088,.99,cream);
  for(let j=0;j<3;j++){
    const x=(j-1)*.604;
    f.box(x,.956,0,.561,.147,.84,0x825f3e);
    for(let a=0;a<8;a++){
      const p=f.point(x+(a%2-.5)*.24,1.068,(Math.floor(a/2)-1.5)*.181);
      k.close.geo(k.profile("marketFruit",()=>new T.IcosahedronGeometry(1,0)),p.x,p.y,p.z,.12,.103,.1,
        [0xdf923a,0xb04831,0xa1ad57][(j+side)%3],a*.4);
    }
  }
}

function seomun(k){
  const p=places.seomun;
  const f=k.frame(p.x-26.08,p.z-1,.094);
  const zinc=0x939fa3,sail=0xe8e7dc;
  const r=3.68;
  const arc=(j,z)=>[r*Math.cos(j*PI/12),8.3+1.55*Math.sin(j*PI/12),z];
  for(let j=0;j<12;j++){
    quad(k,f,arc(j,0),arc(j+1,0),arc(j+1,-40),arc(j,-40),j%2?sail:0xdddeda);
  }
  for(let t=0;t>=-40;t-=5){
    for(let j=0;j<12;j++)f.beam(arc(j,t),arc(j+1,t),.072,zinc);
    for(const s of [-1,1]){
      f.mass(s*r,4.16,t,.21,8.44,.21,zinc);
      f.mass(s*r,.33,t,.44,.72,.46,0x7f8486);
      f.beam([s*r,6.65,t],[s*1.78,8.32,t],.074,zinc);
      f.beam([s*r,8.29,t],[0,9.81,t],.058,zinc);
      f.box(s*2.91,7.69,t,.136,.771,.136,zinc);
      f.lamp(s*2.91,7.327,t,.36,.092,.611,0xffedc3);
    }
    f.mass(0,8.315,t,r*2+.21,.19,.159,zinc);
  }
  for(const s of [-1,1]){
    f.mass(s*r,8.29,-20,.29,.31,40.25,zinc);
    for(let j=0;j<40;j++)f.beam([s*r,7.84-(j%2)*.57,-j],[s*r,7.84-((j+1)%2)*.57,-j-1],.057,zinc);
    f.mass(s*r,7.27,-20,.086,.092,40,zinc);
    for(let j=0;j<4;j++)f.lamp(s*2.81,7.76,-5-j*10,.116,.073,2.11,0xffecc3);
  }
  f.mass(0,4.815,-7,6.88,1.308,.146,0x27467b);
  f.sign(0,4.815,-6.902,6.79,1.242,"서문시장","1 지구  ·  원단   한복   생활용품",9);
  for(const [x,z,side] of [[-4.36,1,0],[2.63,-3,1],[-2.65,-8,2],[2.38,-12,3],[-2.49,-16,2],[2.6,-23,1]]){
    const q=f.at(x,z);umbrella(k,k.frame(q.x,q.z,f.yaw),side);
  }
  // Painted arcade end panels. The main fascia and all playable stalls remain clear.
  const a=k.frame(p.x-17.52,p.z-9.53,0);
  const disc=k.profile("marketCircle",()=>new T.CylinderGeometry(1,1,1,24).rotateX(half));
  const dye=[0xed7e73,0xf4ac96,0xf4c564,0x89c8ab,0x5689b1];
  for(let j=0;j<2;j++){
    a.mass(j*2.82,8.414,0,2.8,9.08,.21,dye[j]);
    for(let i=0;i<3;i++){
      const x=j*2.82,y=5.41+i*2.93;
      a.shape(disc,x,y,.133,1.374,1.374,.041,dye[i+j+1]);
      if(j)a.shape(disc,x,y,.156,.696,.696,.043,cream);
      else a.mass(x,y,.191,.486,.486,.074,ink);
    }
  }
}

function streetLamp(k,x,z,yaw){
  const f=k.frame(x,z,yaw);
  f.pole(0,.28,0,.129,.56,ink);
  f.pole(0,2.23,0,.061,4.49,0x45494a);
  f.beam([0,4.05,0],[.68,4.56,0],.041,0x45494a);
  f.box(.783,4.633,0,.537,.112,.226,ink,0,0,.218);
  f.lamp(.802,4.591,0,.381,.08,.179,0xfff0be,.048,true);
}
function gyesan(k){
  const p=places.gyesan,atlas=sheet(k);
  for(const s of [-1,1]){
    for(const z of [-4,9]){
      streetLamp(k,p.x+s*13.69,p.z+z,s<0?0:PI);
      const tree={x:p.x+s*16.22,z:p.z+z-.92};
      k.tree(tree.x,tree.z,z===9?7.46:5.98,"cloud",s>0?"deep":"fresh");
      const f=k.frame(tree.x,tree.z);
      for(const side of [-1,1]){
        f.mass(0,.131,side*1.15,2.17,.27,.18,0xbdb3a5);
        f.mass(side*1.13,.131,0,.117,.27,2.44,0xbdb3a5);
      }
    }
    // Clay brick and tile-capped courtyard walls with an open central path.
    for(let j=0;j<4;j++){
      const f=k.frame(p.x+s*(20.76+j*3.21),p.z-3.86,0);
      f.mass(0,.61,0,3.22,1.356,.279,0x74584e);
      atlas.draw(f,atlas.brick,0,.65,.161,3.21,1.26,0xacb7c1);
      f.mass(-1.5*s,.699,0,.332,1.45,.417,0x6e5549);
      for(const t of [-1,1])f.box(0,1.364,t*.133,3.236,.081,.336,0x414651,0,t*.28);
      f.mass(0,1.451,0,3.208,.096,.078,0x404956);
      for(const dx of [-.61,.78])k.shrub(f.at(dx,.844).x,f.base,f.at(dx,.844).z,.579,"deep");
    }
  }
  // Street entry court. Keep the principal walk and spawn free beside the
  // landscaped island and the red brick parish notice shelter.
  const garden=k.frame(p.x-2.7,p.z-4.18);
  garden.pole(0,.124,0,2.63,.274,0x977d64);
  garden.pole(0,.253,0,2.497,.061,0x626332);
  for(let i=0;i<19;i++){
    const q=garden.at(Math.cos(2*PI*i/19)*2.11,Math.sin(2*PI*i/19)*2.11);
    k.shrub(q.x,garden.base+.268,q.z,.74,"deep");
  }
  for(const [h,w,d] of [[.43,1.74,.34],[.684,1.374,.172],[1.043,1.062,.57],[1.43,1.199,.212]]){
    garden.mass(0,h,0,w,d,w,0xc2b5a5);
  }
  garden.mass(0,2.93,0,.163,2.84,.141,0x493833);
  garden.mass(0,3.63,0,1.481,.156,.149,0x493833);
  for(const s of [-1,1]){
    const q=garden.at(4.62*s,-.4);
    k.tree(q.x,q.z,4.39,"cloud","deep",3.7);
    const tub=k.frame(p.x+s*4.95,p.z+15.91);
    tub.mass(0,.193,0,1.26,.414,.692,0xb68c61);
    tub.mass(0,.408,0,1.331,.106,.745,0xd9b67a);
    for(let i=-3;i<=3;i++){
      const x=i*.154,y=i%2?.037:0;
      tub.pole(x,.496+y,0,.128,.102,0x718f39);
      tub.pole(x,.583+y,0,.109,.081,[0xffc038,0xede0a6,0x874e94][(i+3)%3]);
    }
  }
  const shelter=k.frame(p.x-9.96,p.z+10.98,.168);
  shelter.mass(0,1.013,0,3.85,2.047,1.497,0x875142);
  atlas.draw(shelter,atlas.brick,0,1.04,.762,3.84,1.97);
  shelter.mass(0,1.205,.84,3.36,1.36,.122,0x5d493c);
  shelter.mass(0,1.204,.917,3.22,1.23,.049,0xe7ddd3);
  shelter.sign(0,1.59,.96,3.11,.344,"계산성당 소식","",1);
  for(let i=-2;i<=2;i++){
    shelter.box(i*.597,1,.969,.463,.628,.028,0xfff1dd);
    for(let j=0;j<4;j++)shelter.box(i*.597,1.203-j*.093,.987,.361,.023,.01,0xa39881);
  }
  for(const s of [-1,1]){
    shelter.box(0,2.242,s*.637,4.658,.183,1.444,0x424548,0,s*.382);
    for(let i=-14;i<=14;i++)shelter.box(i*.159,2.319,s*.637,.098,.129,1.441,0x51575c,0,s*.382);
  }
  shelter.mass(0,2.583,0,4.69,.149,.17,0x33353a);
  const f=k.frame(p.x-8.46,p.z-7.02,.41);
  f.mass(0,1.246,0,1.53,.862,.085,0x44382d);
  f.sign(0,1.31,.052,1.46,.44,"계산성당","근대골목",1);
  for(let j=0;j<4;j++)f.box(0,1.081-j*.054,.049,.98-j*.054,.013,.008,cream);
  for(const s of [-1,1])f.mass(s*.6,.464,0,.109,.967,.095,bronze);
}

function kim(k){
  const p=places.kim;
  // The south return of the market has a covered side lane. Keeping this
  // below the main fascia leaves the original east entrance unobstructed.
  const a=k.frame(p.x-31,p.z+14),atlas=sheet(k);
  a.mass(0,4.452,.116,33.82,2.31,.21,0x695f57);
  a.mass(0,5.819,2.262,33.84,.16,4.46,0xabaaa5);
  for(let j=0;j<7;j++){
    const x=(j-3)*5.51;
    a.mass(x,2.916,4.307,.117,5.88,.145,ink);
    a.mass(x,5.647,2.23,.165,.223,4.382,ink);
    a.beam([x,4.496,4.307],[x,5.589,3.05],.047,ink);
    if(j===6)continue;
    const u=x+2.755;
    atlas.draw(a,atlas.perforated,u,4.465,.268,5.51,1.771);
    a.panel(u,1.503,.089,5.361,2.949,0x7f7774,4,1);
    a.mass(u,2.978,.294,5.43,.477,.449,0x454542);
    for(let i=0;i<10;i++){
      const color=i%2?0xcdaf8c:[0x963d44,0x1e5d62,0x583f3c][j%3];
      a.box(u+(i-4.5)*.533,2.905,.939,.536,.067,1.597,color,0,.367);
      a.box(u+(i-4.5)*.533,2.493,1.669,.536,.267,.044,color);
    }
    const shop=["대봉분식","방천국수","온기상회","골목식당","노을다방","정든만두"][j];
    a.sign(u,2.497,1.705,3.11,.261,shop,"",[6,3,0][j%3]);
    a.lamp(u,3.337,.341,4.633,.085,.135,0xffedca);
    a.lamp(u,5.665,3.721,2.318,.061,.098,0xffefc7);
  }
  for(let i=0;i<4;i++)a.mass(0,5.533,.536+1.215*i,33.31,.103,.107,ink);
  const f=k.frame(p.x+5.68,p.z+11.99,-.57);
  for(const s of [-1,1]){
    f.mass(s*3.81,2.273,0,.19,4.969,.19,ink);
    f.beam([s*3.81,3.81,0],[s*2.916,4.805,0],.062,ink);
  }
  f.mass(0,4.751,0,8.13,.178,.214,ink);
  f.mass(0,4.811,0,5.19,1.01,.214,mahogany);
  for(const s of [-1,1])f.sign(0,4.811,s*.125,5.031,.897,"김광석 다시그리기길","KIM GWANGSEOK STREET",6,s>0?0:PI);
}
// The roadside house is a single existing Samdeok lot. Preserve its footprint
// and keep all ground-level geometry inside the original plot except the drain.
export function samdeokHouse(k,b){
  const f=k.frame(b.x,b.z,b.yaw),w=b.w,d=b.d,v=d/2;
  const atlas=sheet(k),pink=0xc99387,metal=0x999995,white=0xe6ded3;
  f.mass(0,3.196,0,w,6.96,d,0x97877e);
  f.mass(0,.136,0,w+.09,.39,d+.09,0x77716c);
  for(let i=0;i<4;i++){
    const a=i?k.frame(b.x,b.z,f.yaw+i*half,f.base):f;
    const span=i%2?d:w,edge=(i%2?w:d)/2;
    for(let j=0;j<3;j++)atlas.draw(a,atlas.stone,0,1.18+2.19*j,edge+.022,span,2.19,i?0xdedbdb:0xffffff);
    if(!i)continue;
    for(const y of [1.76,5.12])for(const s of [-1,1]){
      a.mass(s*3.37,y,edge+.064,2.87,1.54,.153,white);
      a.panel(s*3.37,y,edge+.166,2.713,1.416,0x819592,3,1);
    }
  }
  // Projecting rose lintels, tiled top floor and drain pipes.
  f.mass(0,6.701,0,w+.379,.291,d+.62,pink);
  f.mass(0,6.945,0,w+.501,.192,d+.732,white);
  f.mass(0,6.606,v+.495,w+.037,.497,.836,pink);
  f.mass(0,6.332,v+.493,w+.025,.073,.852,white);
  f.mass(-3.19,7.822,-3.87,4.47,1.657,3.744,0xb1a39d);
  f.mass(-3.19,8.641,-3.87,4.59,.126,3.811,0xc38d82);
  for(const s of [-1,1]){
    f.pole(s*6.658,3.174,v+.218,.091,6.371,metal);
    f.pole(s*6.658,1.311,v+.218,.108,.111,white);
    f.mass(s*4.411,6.264,v+.487,.268,.455,.882,pink);
  }
  for(const [x,y,width,h] of [[-3.77,5.171,3.16,1.61],[1.302,5.171,3.16,1.61],[4.932,5.171,1.881,1.61],[-.394,1.921,3.212,1.297],[4.63,1.332,1.864,2.571]]){
    f.mass(x,y,v+.125,width,h,.206,white);
    f.panel(x,y,v+.247,width-.17,h-.171,0x95a29f,2,1);
    f.box(x,y,v+.294,.063,h,.061,white);
    f.mass(x,y-h/2,v+.202,width+.048,.088,.372,metal);
  }
  f.mass(-4.307,1.611,v+.142,3.983,3.126,.272,0x787877);
  for(let j=0;j<29;j++)f.box(-4.307,.13+j*.103,v+.31,3.882,.09,.14,0xc0c1bd,0,.299);
  f.mass(-4.307,2.221,v+.424,3.552,1.634,.118,white);
  atlas.draw(f,atlas.menu,-4.307,2.221,v+.501,3.474,1.543);
  f.mass(0,3.652,v+.323,w-.44,1.251,.551,0xc6beb7);
  atlas.draw(f,atlas.banner,0,3.652,v+.635,w-.522,1.174);
  f.box(5.04,1.33,v+.347,.047,.47,.072,white);
  for(const x of [2.807,6.047]){
    f.pole(x,.283,v+.419,.248,.54,0x914b39);
    const q=f.at(x,v+.419);k.shrub(q.x,f.base+.443,q.z,.536,"fresh");
  }
}

function samdeok(k){
  const p=places.samdeok;
  // The blocks face the courtyard at a slight angle.
  const angle=-.2464;
  const street=k.frame(p.x,p.z,angle);
  const row=(u,v)=>{const r=street.at(u,v);return k.frame(r.x,r.z,angle);};
  for(const u of [-9,7,23,39,55]){
    const q=street.at(u,-5.01);
    streetLamp(k,q.x,q.z,-half);
    const t=street.at(u+5,-5.27);
    k.tree(t.x,t.z,5.34+(u+9)%3*.27,"cloud",u%3?"deep":"fresh",3.31);
    const planter=row(u+5,-5.27);
    planter.mass(0,.074,0,1.54,.159,1.5,0x97918a);
    planter.mass(0,.162,0,1.27,.049,1.21,0x5b503c);
    for(let j=-3;j<=3;j++)planter.box(j*.165,.202,0,.04,.041,1.19,ink);
  }
  for(const u of [-8,-4,3,7,23,31,41,53]){
    const post=row(u,4.52);
    post.pole(0,.384,0,.073,.795,0x38454d);
    for(const y of [.506,.628])post.pole(0,y,0,.075,.044,0xeec958);
  }
  const sign=row(9,4.23);
  sign.pole(0,1.64,0,.059,3.34,0x737b78);
  sign.box(-.75,2.928,0,1.57,.392,.071,0x1c416b);
  for(const s of [-1,1])sign.sign(-.75,2.928,s*.051,1.552,.377,"삼덕동","Samdeok-dong",9,s>0?0:PI);
  // Set the canopy against the existing office footprint. No new retail lots.
  const front=k.frame(828.1049,458.8578,2.89520554);
  const v=12.043;
  for(const u of [-25.8,-13.6,0,13.6,25.8]){
    front.mass(u,4.37,v+.182,.614,8.85,.378,0xb8b2a6);
    front.mass(u,1.751,v+.289,.757,3.479,.528,0x81786f);
    front.mass(u,5.719,v+.406,.323,.586,.133,0x52595c);
    front.lamp(u,5.625,v+.493,.158,.297,.054,0xffefbc);
  }
  front.mass(0,3.636,v+1.698,11.92,.274,3.38,0xa7abad);
  front.mass(0,3.863,v+3.266,12.06,.718,.193,0x465b67);
  front.sign(0,3.878,v+3.383,3.99,.62,"삼덕동","S A M D E O K",0);
  for(const s of [-1,1]){
    front.pole(s*5.36,1.79,v+2.83,.129,3.561,0x898982);
    front.lamp(s*3.11,3.453,v+2.671,3.9,.047,.079,0xffeed0);
    front.panel(s*2.313,1.749,v+.574,4.49,3.381,0xadd5d2,3,1);
  }
}

const districts=[
  [places.seomun,seomun],[places.kim,kim],[places.gyesan,gyesan],[places.samdeok,samdeok]
];
export function cultureDetails(k,tile){
  for(const [p,draw] of districts){
    if(Math.floor(p.x/SIZE)===tile.u&&Math.floor(p.z/SIZE)===tile.v)draw(k);
  }
}

// Bake plaza edges, brick inlays and apron markings into the terrain itself.
// The coordinates use the same local metres as the buildings and pavement.
export function paintCulture(g,tile,u,v,scale){
  for(const [p] of districts){
    if(Math.abs(tile.x-p.x)>SIZE/2+115||Math.abs(tile.z-p.z)>SIZE/2+173)continue;
    g.save();g.setTransform(scale,0,0,scale,(p.x-u)*scale,(p.z-v)*scale);
    const rect=(x,z,w,d,color)=>{g.fillStyle=color;g.fillRect(x,z,w,d);};
    const strip=(path,w,color)=>{
      g.beginPath();g.lineJoin="round";g.lineCap="butt";
      for(const [x,z] of path)g.lineTo(x,z);
      g.strokeStyle=color;g.lineWidth=w;g.stroke();
    };
    if(p===places.seomun){
      rect(-36,-9.99,68,23.11,"#a69e92");
      for(let i=-36;i<32;i+=.93)rect(i,-10,.049,23,"#918781");
      for(let j=-10;j<13;j+=.93)rect(-36,j,68,.062,"#918781");
      strip([[-78,13],[-25,9],[36,4]],6.2,"#7b7b7a");
      g.rotate(-.094);
      rect(-30.47,-43,8.61,47.5,"#95928d");
      rect(-23.31,-42,.138,44.99,"#ecc05c");
      rect(-30.11,-42,.138,44.99,"#ecc05c");
      for(let i=0;i<6;i++)rect(-25.32,-i*6.59,.349,1.32,"#898882");
    }else if(p===places.gyesan){
      rect(-18.12,-17,36.24,34,"#ad9990");
      rect(-14.18,-11.54,28.36,27.79,"#b8b2a6");
      for(let x=-14;x<14;x+=1.319)rect(x,-11.54,.05,27.79,"#918d86");
      for(let z=-11;z<16;z+=1.319)rect(-14,z,28,.05,"#918d86");
      for(const x of [-10.93,-3.72,3.72,10.93])rect(x,-10,.28,26.4,"#847e77");
      for(const z of [-7,-.2,6.8,13.6])rect(-14,z,28,.28,"#918477");
      rect(-13,-8.67,26,25.69,"#b28f83");
      for(let i=-8;i<17;i+=.39)rect(-13,i,26,.031,"#946f65");
      for(let i=-13;i<13;i+=.66)rect(i,-8.67,.026,25.69,"#966c64");
      strip([[-31,15],[43,15]],2.21,"#b4aba0");
      strip([[-33,20],[42,20]],5.74,"#7b7977");
      for(let i=-4;i<=4;i++)rect(i*.92-.23,17.75,.46,4.49,"#dedad3");
      for(const x of [-12,5])rect(x,22.31,7,.11,"#dfb450");
    }else if(p===places.kim){
      const way=[[12,4],[10,5],[2,18],[-6,30],[-16,55],[-27,77],[-37,99],[-47,122],[-57,146],[-62,157]];
      strip(way,7.68,"#918176");strip(way,6.65,"#b08773");
      strip(way,4.68,"#c2af91");
      rect(-48,14,34,4.74,"#988b7b");
    }else if(p===places.samdeok){
      g.rotate(.2464);
      rect(-18.25,-7.75,83.25,14,"#aca69c");
      rect(-17.2,-15,4.5,26,"#988b84");
      rect(-16.61,-15,.223,26,"#dbab4c");
      rect(-14.23,-3.4,79.23,6.86,"#756f6a");
      for(const i of [-1,1])rect(-12,i*3.19,77,.138,"#e1b25d");
      for(let i=0;i<8;i++)rect(12, i*.833-3.09,2.94,.411,"#e2ded3");
      rect(19.8,3.46,13.2,2.69,"#b5af9f");
    }
    g.restore();
  }
}
