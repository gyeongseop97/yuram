import {sheen,paneCells} from "./finish.js";
// 구역 건물의 외벽·지붕과 바닥에 쓰는 타일 한 장. 외벽은 한 장이 창 한 칸이다.
// 가까이 다가가도 창틀과 줄눈이 뭉개지지 않게 512 픽셀로 그린다(좌표는 128 칸 기준).
export function districtTile(T,color,kind){
  const size=512;
  const canvas=document.createElement("canvas");canvas.width=canvas.height=size;
  const ctx=canvas.getContext("2d");
  ctx.scale(size/128,size/128);
  ctx.fillStyle=color;ctx.fillRect(0,0,128,128);
  let seed=2850;
  const random=()=>(seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
  if(kind==="brick"){
    // 벽돌 켜. 반 장씩 어긋나고, 장마다 구워진 정도가 조금씩 다르다.
    for(let row=0;row<16;row++)for(let x=(row%2)*8-16;x<128;x+=16){
      const tone=random();
      ctx.fillStyle=tone<.5?`rgba(40,22,14,${((.5-tone)*.2).toFixed(3)})`:`rgba(255,226,196,${((tone-.5)*.16).toFixed(3)})`;
      ctx.fillRect(x,row*8,16,8);
    }
    ctx.fillStyle="rgba(226,214,198,.34)";
    for(let row=0;row<16;row++){
      ctx.fillRect(0,row*8,128,.8);
      for(let x=(row%2)*8;x<128;x+=16)ctx.fillRect(x,row*8,.8,8);
    }
  }
  if(kind==="windows"||kind==="brick"){
    // 층을 나누는 띠.
    ctx.fillStyle=kind==="brick"?"#8b7567":"#6f7a79";ctx.fillRect(0,0,128,3);
    ctx.fillStyle="rgba(0,0,0,.16)";ctx.fillRect(0,3,128,1);
    // 창: 벽 안으로 들어간 틀과 유리 두 짝.
    ctx.fillStyle="rgba(0,0,0,.18)";ctx.fillRect(20,19,88,74);
    ctx.fillStyle="#3b4d53";ctx.fillRect(21,20,86,72);
    const glass=ctx.createLinearGradient(0,22,0,90);
    glass.addColorStop(0,"#7f989e");glass.addColorStop(.45,"#5c767d");glass.addColorStop(1,"#465f67");
    ctx.fillStyle=glass;ctx.fillRect(23,22,82,68);
    // 유리에 비친 하늘빛.
    ctx.fillStyle="rgba(255,255,255,.09)";
    for(const [a,b,c,d] of [[29,43,30,23],[77,86,72,66]]){
      ctx.beginPath();ctx.moveTo(a,22);ctx.lineTo(b,22);ctx.lineTo(c,90);ctx.lineTo(d,90);ctx.closePath();ctx.fill();
    }
    // 창살과 그 그늘.
    ctx.fillStyle="#c6cbc6";ctx.fillRect(62.4,22,2.6,68);ctx.fillRect(23,48.3,82,2.4);
    ctx.fillStyle="rgba(0,0,0,.2)";ctx.fillRect(65,22,.7,68);ctx.fillRect(23,50.7,82,.7);
    // 창턱, 그 아래 그늘과 빗물 자국.
    ctx.fillStyle="#b1ab9d";ctx.fillRect(17,92,94,5);
    ctx.fillStyle="rgba(255,255,255,.24)";ctx.fillRect(17,92,94,1);
    ctx.fillStyle="rgba(0,0,0,.2)";ctx.fillRect(18,97,92,1.5);
    for(let i=0;i<7;i++){
      const x=22+random()*84,reach=9+random()*17,streak=ctx.createLinearGradient(0,98.5,0,98.5+reach);
      streak.addColorStop(0,"rgba(40,36,30,.11)");streak.addColorStop(1,"rgba(40,36,30,0)");
      ctx.fillStyle=streak;ctx.fillRect(x,98.5,.8+random()*1.5,reach);
    }
  }else if(kind==="path"||kind==="stone"||kind==="street"){
    // 반 칸씩 어긋난 돌. 장마다 밝기가 조금 다르고, 줄눈 아래로 옅은 그늘이 진다.
    for(let row=0;row<4;row++)for(let x=row%2*32-64;x<128;x+=64){
      const tone=random();
      ctx.fillStyle=tone<.5?`rgba(45,40,33,${((.5-tone)*.13).toFixed(3)})`:`rgba(250,244,232,${((tone-.5)*.12).toFixed(3)})`;
      ctx.fillRect(x,row*32,64,32);
    }
    for(let row=0;row<4;row++){
      ctx.fillStyle="rgba(65,53,43,.30)";ctx.fillRect(0,row*32,128,1);
      for(let x=row%2*32;x<128;x+=64)ctx.fillRect(x,row*32,1,32);
      ctx.fillStyle="rgba(255,250,240,.14)";ctx.fillRect(0,row*32+1,128,.6);
      for(let x=row%2*32;x<128;x+=64)ctx.fillRect(x+1,row*32,.6,32);
    }
  }else if(kind==="tiles"){
    ctx.fillStyle="#5b6664";ctx.fillRect(0,0,15,128);ctx.fillStyle="#222b2c";ctx.fillRect(109,0,19,128);
    ctx.fillStyle="#505b59";ctx.fillRect(0,0,128,4);
  }
  // 고운 얼룩. 유리 위에는 옅게만 남는다.
  for(let i=0;i<9000;i++){
    ctx.fillStyle=i%2?"rgba(45,40,33,.05)":"rgba(245,239,228,.06)";
    const dot=.3+random()*.7;
    ctx.fillRect(random()*128,random()*128,dot,dot);
  }
  const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;texture.wrapS=texture.wrapT=T.RepeatWrapping;
  texture.anisotropy=4;
  const material=new T.MeshStandardMaterial({map:texture,roughness:.93,side:T.DoubleSide});
  // 창 칸의 유리에는 그날의 하늘이 비친다. 창살(밝은 줄)은 빼고 고른다.
  if(kind==="windows"||kind==="brick")sheen(material,{front:.24,ripple:.04,gloss:.14,depth:.8,
    mask:paneCells([23/128,1-90/128,105/128,1-22/128])+"sheenMask*=1.-smoothstep(.3,.42,dot(sampledDiffuseColor.rgb,vec3(.2126,.7152,.0722)));"});
  return material;
}
