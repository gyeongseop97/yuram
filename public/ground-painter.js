// 땅과 포장의 결 그림을 그린다. three 를 쓰지 않으므로 워커에서도, 본 스레드에서도 돈다.
// paintGround(name) 은 틈틈이 쉬어 가며 그리는 생성기이고, 끝나면 {size,color,normal,gain} 을 돌려준다.
//  - color: RGBA 8비트(sRGB). 첫 줄이 v=0 이다(뒤집지 않고 그대로 올린다).
//  - normal: 요철(법선) 그림. x 는 u 쪽, y 는 v 쪽 기울기.
//  - gain: 그림의 평균을 1 로 맞추는 배율 셋과, 요철의 평균 기울기 제곱.
// 그림은 흰색 둘레의 밝고 어두운 결만 담는다. 색은 재질이 정한다.
const SIZE=512;

function randomFrom(seed){return()=>(seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;}
const smooth=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
// 가장자리가 이어지는 부드러운 얼룩. 0~1 좌표를 받아 0~1 값을 준다. 가로·세로 칸 수를 달리하면 한쪽으로 긴 결이 된다.
function mottle(random,across,down=across){
  const grid=Float32Array.from({length:across*down},random);
  const at=(i,j)=>grid[((j%down+down)%down)*across+(i%across+across)%across];
  return(u,v)=>{
    const x=u*across,y=v*down,i=Math.floor(x),j=Math.floor(y),fx=x-i,fy=y-j;
    const sx=fx*fx*(3-2*fx),sy=fy*fy*(3-2*fy);
    const a=at(i,j),b=at(i+1,j),c=at(i,j+1),d=at(i+1,j+1);
    return a+(b-a)*sx+(c-a)*sy+(a-b-c+d)*sx*sy;
  };
}
function sheet(size=SIZE){
  let canvas;
  if(typeof OffscreenCanvas!=="undefined")canvas=new OffscreenCanvas(size,size);
  else{canvas=document.createElement("canvas");canvas.width=canvas.height=size;}
  return canvas.getContext("2d",{willReadFrequently:true});
}
// 색 그림과 높이 그림에 같은 모양을 함께 그린다. 가장자리에 걸친 것은 반대편에도 그려 이음매를 없앤다.
function pair(){
  const color=sheet(),height=sheet();
  const both=(draw,x,y,reach)=>{
    for(const dx of [0,x<reach?SIZE:x>SIZE-reach?-SIZE:null])if(dx!=null)
      for(const dy of [0,y<reach?SIZE:y>SIZE-reach?-SIZE:null])if(dy!=null)draw(x+dx,y+dy);
  };
  return {color,height,both};
}
const grey=level=>{const v=Math.round(Math.max(0,Math.min(255,level)));return `rgb(${v},${v},${v})`;};

// 고운 알갱이를 색 그림에 더하고, 높이 그림에도 같은 알갱이를 살짝 더한다.
// 넓은 얼룩은 여기서 넣지 않는다(그림이 되풀이될 때 바둑판처럼 드러난다). 얼룩은 셰이더가 따로 곱한다.
function weather(color,height,random,{swing=.03,grit=9,lift=10}){
  const fine=mottle(random,24);
  const paint=color.getImageData(0,0,SIZE,SIZE),relief=height.getImageData(0,0,SIZE,SIZE);
  for(let y=0,i=0;y<SIZE;y++)for(let x=0;x<SIZE;x++,i+=4){
    const soft=fine(x/SIZE,y/SIZE)-.5,grain=random()-.5,tone=1+soft*2*swing;
    for(let c=0;c<3;c++)paint.data[i+c]=Math.max(0,Math.min(255,paint.data[i+c]*tone+grain*grit));
    const level=Math.max(0,Math.min(255,relief.data[i]+grain*lift+soft*lift*1.4));
    relief.data[i]=relief.data[i+1]=relief.data[i+2]=level;
  }
  color.putImageData(paint,0,0);height.putImageData(relief,0,0);
}

// 그림 안의 넓은 밝기 차이를 걷어 낸다. 한 장 안에 큰 얼룩이 남아 있으면 그림이 되풀이될 때
// 몇 미터 간격의 격자처럼 드러난다. 잎 하나하나나 잔돌 같은 고운 결은 그대로 남는다.
function level(color,cells=32,reach=2){
  const paint=color.getImageData(0,0,SIZE,SIZE),data=paint.data,step=SIZE/cells;
  let field=new Float64Array(cells*cells),total=0;
  for(let y=0,i=0;y<SIZE;y++)for(let x=0;x<SIZE;x++,i+=4){
    const light=data[i]+data[i+1]+data[i+2];
    field[Math.floor(y/step)*cells+Math.floor(x/step)]+=light;total+=light;
  }
  // 칸 평균을 가장자리를 넘어 이어지게 세 번 뭉갠다. 뭉개지 않으면 칸마다 꺾인 자리가 잔 격자로 보인다.
  const wrap=v=>(v%cells+cells)%cells;
  for(let pass=0;pass<3;pass++){
    for(const [dx,dy] of [[1,0],[0,1]]){
      const next=new Float64Array(cells*cells);
      for(let y=0;y<cells;y++)for(let x=0;x<cells;x++){
        let sum=0;
        for(let k=-reach;k<=reach;k++)sum+=field[wrap(y+k*dy)*cells+wrap(x+k*dx)];
        next[y*cells+x]=sum/(reach*2+1);
      }
      field=next;
    }
  }
  const mean=total/cells/cells,at=(i,j)=>field[wrap(j)*cells+wrap(i)];
  for(let y=0,i=0;y<SIZE;y++){
    const v=(y+.5)/step-.5,j=Math.floor(v),fy=v-j;
    for(let x=0;x<SIZE;x++,i+=4){
      const u=(x+.5)/step-.5,k=Math.floor(u),fx=u-k;
      const local=(at(k,j)*(1-fx)+at(k+1,j)*fx)*(1-fy)+(at(k,j+1)*(1-fx)+at(k+1,j+1)*fx)*fy;
      const even=mean/local;
      for(let c=0;c<3;c++)data[i+c]=Math.max(0,Math.min(255,data[i+c]*even));
    }
  }
  color.putImageData(paint,0,0);
}
// 캔버스에 그린 색·높이 그림을 숫자 배열로 넘긴다.
function drawn(color,height,relief){
  const levels=height.getImageData(0,0,SIZE,SIZE).data,field=new Float32Array(SIZE*SIZE);
  for(let i=0;i<field.length;i++)field[i]=levels[i*4];
  return {size:SIZE,color:color.getImageData(0,0,SIZE,SIZE).data,height:field,relief};
}

// 풀: 어두운 밑동 위에 짧은 잎을 어두운 것부터 밝은 것 순으로 겹쳐 그린다. 높이도 그 순서로 올라간다.
function* grass(random){
  const {color,height,both}=pair();
  color.fillStyle="#8f9479";color.fillRect(0,0,SIZE,SIZE);
  height.fillStyle=grey(64);height.fillRect(0,0,SIZE,SIZE);
  // 그늘진 잎에서 볕을 받은 잎까지. 푸른 기와 누른 기를 조금씩 달리해 한 가지 색으로 뭉개지지 않게 한다.
  const shades=["#788860","#889d67","#a0b47a","#c2ce91","#dbe1a8","#e9eebf","#fbf4d3"];
  const clump=mottle(random,9),tuft=mottle(random,23);
  color.lineCap=height.lineCap="round";
  for(const [layer,shade] of shades.entries()){
    color.beginPath();height.beginPath();
    const share=6200*(layer<2?1.3:layer>5?.6:1);
    for(let n=0;n<share;n++){
      const x=random()*SIZE,y=random()*SIZE;
      // 무더기진 곳은 밝은 잎이 많고, 성긴 곳은 밑동이 비친다.
      const lush=clump(x/SIZE,y/SIZE)*.55+tuft(x/SIZE,y/SIZE)*.45;
      if(random()>.42+lush*1.05-layer*.05)continue;
      const angle=random()*3.1+lush*5,reach=3+random()*8;
      const dx=Math.cos(angle)*reach,dy=Math.sin(angle)*reach,bend=(random()-.5)*reach*.55;
      both((px,py)=>{
        for(const ctx of [color,height]){
          ctx.moveTo(px,py);ctx.quadraticCurveTo(px+dx*.5-dy/reach*bend,py+dy*.5+dx/reach*bend,px+dx,py+dy);
        }
      },x,y,reach+1);
    }
    color.strokeStyle=shade;color.lineWidth=1.3+layer*.05;color.stroke();
    height.strokeStyle=grey(92+layer*26);height.lineWidth=1.6;height.stroke();
    yield;
  }
  // 마른 잎 몇 가닥과 잎 사이의 어두운 틈.
  color.beginPath();
  for(let n=0;n<1500;n++){
    const x=random()*SIZE,y=random()*SIZE,angle=random()*Math.PI*2,reach=3+random()*6;
    both((px,py)=>{color.moveTo(px,py);color.lineTo(px+Math.cos(angle)*reach,py+Math.sin(angle)*reach);},x,y,reach+1);
  }
  color.strokeStyle="rgba(244,230,188,.7)";color.lineWidth=1.1;color.stroke();
  color.fillStyle="rgba(84,90,72,.45)";
  for(let n=0;n<2600;n++)color.fillRect(random()*SIZE,random()*SIZE,1.4,1.4);
  yield;
  weather(color,height,random,{swing:.035,grit:7,lift:8});
  yield;
  level(color);
  return drawn(color,height,1.9);
}

// 알갱이: 작은 돌을 흩뿌린다. 돌마다 볼록하게 솟고, 한쪽 가장자리에 옅은 그늘이 진다.
function stones(color,height,both,random,count,[small,large],tones,lift=[150,235]){
  for(let n=0;n<count;n++){
    const x=random()*SIZE,y=random()*SIZE,r=small+random()*random()*(large-small);
    const squash=.62+random()*.38,turn=random()*Math.PI,tone=tones[Math.floor(random()*tones.length)];
    const top=lift[0]+random()*(lift[1]-lift[0]);
    both((px,py)=>{
      color.fillStyle="rgba(70,66,58,.30)";
      color.beginPath();color.ellipse(px+r*.22,py+r*.26,r*1.06,r*squash*1.06,turn,0,Math.PI*2);color.fill();
      color.fillStyle=tone;
      color.beginPath();color.ellipse(px,py,r,r*squash,turn,0,Math.PI*2);color.fill();
      const dome=height.createRadialGradient(px,py,0,px,py,r*1.05);
      dome.addColorStop(0,grey(top));dome.addColorStop(.7,grey(top*.86));dome.addColorStop(1,"rgba(110,110,110,0)");
      height.fillStyle=dome;
      height.beginPath();height.ellipse(px,py,r*1.05,r*squash*1.05,turn,0,Math.PI*2);height.fill();
    },x,y,r*1.3+1);
  }
}
function speckle(color,random,list){
  for(const [tone,count,[small,large]] of list){
    color.fillStyle=tone;
    for(let n=0;n<count;n++){const s=small+random()*(large-small);color.fillRect(random()*SIZE,random()*SIZE,s,s);}
  }
}
// 다져진 흙: 고운 흙에 굵은 모래와 잔돌이 드문드문 박혀 있다.
function* earth(random){
  const {color,height,both}=pair();
  color.fillStyle="#d6d1c4";color.fillRect(0,0,SIZE,SIZE);
  height.fillStyle=grey(110);height.fillRect(0,0,SIZE,SIZE);
  speckle(color,random,[["rgba(150,142,126,.55)",5200,[.8,2.1]],["rgba(248,244,232,.60)",4200,[.8,2.1]],["rgba(112,104,92,.45)",1600,[.8,2.1]]]);
  yield;
  stones(color,height,both,random,330,[1.4,4.6],["#c9c3b4","#b9b2a2","#e4dfd2","#a59d8d","#d3c8b2","#efeade"]);
  yield;
  weather(color,height,random,{swing:.05,grit:11,lift:16});
  yield;
  level(color);
  return drawn(color,height,1.15);
}
// 마사토와 자갈: 흙보다 밝고, 잔돌이 빽빽하다.
function* gravel(random){
  const {color,height,both}=pair();
  color.fillStyle="#cfcabd";color.fillRect(0,0,SIZE,SIZE);
  height.fillStyle=grey(96);height.fillRect(0,0,SIZE,SIZE);
  speckle(color,random,[["rgba(138,131,118,.6)",7000,[.9,2.4]],["rgba(250,247,238,.7)",6500,[.9,2.4]]]);
  yield;
  stones(color,height,both,random,2600,[1.1,3.6],["#cfc9bb","#bdb6a6","#e9e5d9","#a8a091","#d9d0bd","#f3f0e6","#b3aea4","#c7b9a2"],[140,245]);
  yield;
  weather(color,height,random,{swing:.04,grit:9,lift:12});
  yield;
  level(color);
  return drawn(color,height,1.5);
}
// 모래밭: 아주 고운 알갱이에, 바람이 낸 잔물결이 얕게 깔린다.
function* sand(random){
  const {color,height}=pair();
  const warp=mottle(random,4),drift=mottle(random,9),fade=mottle(random,6);
  const paint=color.createImageData(SIZE,SIZE),relief=height.createImageData(SIZE,SIZE);
  for(let y=0,i=0;y<SIZE;y++)for(let x=0;x<SIZE;x++,i+=4){
    const u=x/SIZE,v=y/SIZE;
    // 물결 마루 아홉 줄이 그림을 가로지른다(줄 수가 정수라 위아래가 이어진다). 군데군데 끊기고 휜다.
    const wave=Math.sin((v*9+warp(u,v)*2.6+drift(u,v)*1.1)*Math.PI*2);
    const crest=(.5+.5*wave)*Math.min(1,Math.max(0,fade(u,v)*2.2-.35)),grain=random()-.5;
    const light=228+crest*10+grain*17;
    paint.data[i]=Math.min(255,light+4);paint.data[i+1]=Math.min(255,light);paint.data[i+2]=Math.max(0,light-9);paint.data[i+3]=255;
    const high=118+crest*62+grain*26;
    relief.data[i]=relief.data[i+1]=relief.data[i+2]=high;relief.data[i+3]=255;
  }
  color.putImageData(paint,0,0);height.putImageData(relief,0,0);
  yield;
  // 조개 부스러기와 검은 모래알.
  speckle(color,random,[["rgba(255,252,244,.8)",900,[.8,2]],["rgba(120,110,96,.5)",1300,[.8,2]]]);
  return drawn(color,height,.8);
}

// ---- 포장 ----
// 줄눈으로 나뉜 돌·벽돌·블록. 한 장 한 장의 자리(줄, 칸)는 셰이더가 같은 식으로 다시 셈하므로
// (장마다 다른 밝기는 셰이더가 준다. 그림에 넣으면 그림이 되풀이될 때 줄무늬로 드러난다.)
// 칸 수와 어긋남(shift)은 ground-texture.js 의 bond 값과 맞아야 한다.
function* masonry(random,o){
  const {size,cols,rows,shift=.5}=o,w=size/cols,h=size/rows,n=size*size;
  const color=new Uint8ClampedArray(n*4),height=new Float32Array(n),count=cols*rows;
  // 돌마다 조금씩 다른 밝기·색 기운·높이·기울기.
  const tone=new Float32Array(count),warm=new Float32Array(count),lift=new Float32Array(count),lean=new Float32Array(count*2);
  for(let i=0;i<count;i++){
    tone[i]=1+(random()-.5)*o.vary;warm[i]=(random()-.5)*o.warmth;lift[i]=(random()-.5)*o.uneven;
    lean[i*2]=(random()-.5)*o.lean;lean[i*2+1]=(random()-.5)*o.lean;
  }
  const broad=mottle(random,o.cloud??7),fine=mottle(random,o.fine??44),tiny=mottle(random,o.tiny??150);
  const half=o.joint*.5,cast=o.jointCast??[1,1,1],[darkShare,darkDrop]=o.dark,[paleShare,paleRise]=o.pale;
  for(let y=0,i=0;y<size;y++){
    const row=Math.floor((y+.5)/h),dv=y+.5-row*h;
    for(let x=0;x<size;x++,i++){
      let u=x+.5+(row%2)*shift*w;if(u>=size)u-=size;
      const col=Math.floor(u/w),du=u-col*w,id=row*cols+col,s=x/size,t=y/size;
      const speck=tiny(s,t)-.5,soft=fine(s,t)-.5,grit=random()-.5,chip=random();
      // 돌 가장자리까지의 거리(픽셀). 모서리는 둥글리고, 가장자리 선은 조금 거칠게 한다.
      const a=Math.min(du,w-du),b=Math.min(dv,h-dv),r=o.round;
      const edge=(a<r&&b<r?r-Math.hypot(r-a,r-b):Math.min(a,b))+speck*o.ragged;
      // Thin mineral deposits in the pores next to the joint. Bake once into
      // the existing albedo and relief atlas instead of sampling another map.
      const notch=Math.max(0,-speck*2.6-soft*.74-.52);
      const face=smooth(half,half+o.bevel,edge-notch*o.bevel*.61);
      const rim=1-smooth(half+o.bevel,half+o.bevel+o.wear*2.6,edge);
      const deposit=rim*(.27+notch+Math.max(0,soft));
      let light=o.base*tone[id]*(1+(broad(s,t)-.5)*o.cloudy+soft*o.mottled)+grit*o.grit;
      if(chip<darkShare)light-=darkDrop;else if(chip>1-paleShare)light+=paleRise;
      // 모서리는 닳아서 조금 밝다.
      light+=face*(1-smooth(half+o.bevel,half+o.bevel+o.wear,edge))*o.arris*1.8;
      light-=deposit*13;
      light+=speck*o.grit*1.65+soft*o.grit*.72;
      const seam=o.jointLight+grit*o.grit*1.5,heat=warm[id]*face+o.cast;
      const p=i*4;
      color[p]=(seam*cast[0])*(1-face)+(light+heat)*face;
      color[p+1]=(seam*cast[1])*(1-face)+light*face;
      color[p+2]=(seam*cast[2])*(1-face)+(light-heat*1.3)*face;
      color[p+3]=255;
      const fu=du/w-.5,fv=dv/h-.5;
      const top=o.rise-deposit*13+lift[id]+lean[id*2]*fu+lean[id*2+1]*fv+soft*o.rough+grit*o.pit+(o.dome??0)*(1-(fu*fu+fv*fv)*4);
      height[i]=o.sunk+(top-o.sunk)*face+(1-face)*grit*o.pit*2;
    }
    if(y%48===47)yield;
  }
  return {size,color,height,relief:o.relief};
}
const stoneLooks={
  // 600×300 화강석 판석, 반칸 어긋나게. 도시 인도의 기본.
  slab:{size:512,cols:4,rows:8,joint:2.2,bevel:2.4,round:3,ragged:.7,base:214,vary:0.02,warmth:2.5,cast:1.5,cloudy:.05,mottled:.07,
    grit:10,dark:[.035,22],pale:[.04,14],arris:4,wear:3,jointLight:142,rise:205,sunk:92,uneven:12,lean:9,rough:10,pit:6,relief:1.25},
  // 900×600 큰 화강석 판석. 광장.
  flag:{size:1024,cols:4,rows:6,joint:2.8,bevel:3,round:4,ragged:.8,base:216,vary:0.02,warmth:2,cast:1,cloudy:.045,mottled:.06,
    grit:9,dark:[.04,20],pale:[.045,13],arris:3,wear:4,jointLight:138,rise:206,sunk:96,uneven:9,lean:7,rough:9,pit:5,cloud:9,fine:80,tiny:300,relief:1.4},
  // 200×100 콘크리트 보도블록. 모서리를 따 낸 꼴.
  block:{size:512,cols:8,rows:16,joint:2,bevel:3.2,round:4.5,ragged:.6,base:212,vary:0.03,warmth:2.5,cast:1,cloudy:.04,mottled:.09,
    grit:13,dark:[.02,16],pale:[.02,10],arris:2,wear:2,jointLight:150,rise:198,sunk:84,uneven:9,lean:7,rough:12,pit:8,relief:1.15},
  // 240×120 점토 벽돌. 구워진 정도에 따라 색이 조금씩 다르고, 줄눈에는 모래가 차 있다.
  brick:{size:512,cols:8,rows:16,joint:2.3,bevel:2,round:3,ragged:.8,base:210,vary:0.035,warmth:4,cast:0,cloudy:.04,mottled:.08,
    grit:8,dark:[.018,20],pale:[.012,10],arris:3,wear:2,jointLight:158,jointCast:[1,1.1,1.2],rise:200,sunk:100,uneven:8,lean:6,rough:9,pit:6,relief:1.1},
  // 100 mm 화강석 사고석. 윗면이 볼록하고 줄눈이 넓다.
  sett:{size:512,cols:16,rows:16,joint:3.4,bevel:4,round:7,ragged:2.2,base:212,vary:0.05,warmth:4,cast:1,cloudy:.04,mottled:.1,
    grit:12,dark:[.05,26],pale:[.05,16],arris:5,wear:3,jointLight:118,rise:186,sunk:70,uneven:16,lean:12,rough:12,pit:9,dome:26,relief:1.2},
  // 400 mm 정사각 타일. 매끈하고 줄눈이 가늘다.
  tile:{size:512,cols:4,rows:4,shift:0,joint:2,bevel:1.6,round:2,ragged:.3,base:216,vary:0.015,warmth:1.5,cast:.5,cloudy:.04,mottled:.035,
    grit:6,dark:[.012,12],pale:[.012,8],arris:2,wear:2,jointLight:150,rise:204,sunk:120,uneven:4,lean:3,rough:5,pit:3,relief:1}
};

// 박석: 궁궐 마당에 깔린, 크기도 모양도 제각각인 거친 돌. 사이사이 흙이 메워져 있다.
function* bakseok(random){
  const size=1024,cells=6,n=size*size;
  const color=new Uint8ClampedArray(n*4),height=new Float32Array(n),seeds=[];
  for(let j=0;j<cells;j++)for(let i=0;i<cells;i++)seeds.push({
    x:(i+.5+(random()-.5)*.6)/cells,y:(j+.5+(random()-.5)*.6)/cells,sx:.78+random()*.5,sy:.78+random()*.5,
    tone:1+(random()-.5)*.13,warm:(random()-.5)*9,lift:(random()-.5)*26,lx:(random()-.5)*260,ly:(random()-.5)*260
  });
  const ragged=mottle(random,52),fine=mottle(random,96),broad=mottle(random,9),pits=mottle(random,230);
  for(let y=0,i=0;y<size;y++){
    const v=(y+.5)/size,cj=Math.floor(v*cells);
    for(let x=0;x<size;x++,i++){
      const u=(x+.5)/size,ci=Math.floor(u*cells);
      // 가장 가까운 돌과 둘째로 가까운 돌. 네모에 가까운 거리로 재서 돌 모양이 각지게 한다.
      let near=9,next=9,own=null,ox=0,oy=0;
      for(let dj=-1;dj<=1;dj++)for(let di=-1;di<=1;di++){
        const gi=ci+di,gj=cj+dj,seed=seeds[((gj+cells)%cells)*cells+(gi+cells)%cells];
        const dx=(u-seed.x-Math.floor(gi/cells))*seed.sx,dy=(v-seed.y-Math.floor(gj/cells))*seed.sy;
        const d=Math.max(Math.abs(dx),Math.abs(dy))*.82+Math.hypot(dx,dy)*.18;
        if(d<near){next=near;near=d;own=seed;ox=dx;oy=dy;}else if(d<next)next=d;
      }
      const soft=fine(u,v)-.5,grit=random()-.5,chip=random();
      const edge=(next-near)*size*.5+(ragged(u,v)-.5)*7,face=smooth(2.6,6.4,edge);
      let light=213*own.tone*(1+(broad(u,v)-.5)*.07+soft*.11)+grit*12;
      if(chip<.04)light-=24;else if(chip>.955)light+=15;
      const seam=146+grit*20,heat=own.warm*face+2,p=i*4;
      color[p]=(seam*1.03)*(1-face)+(light+heat)*face;
      color[p+1]=seam*(1-face)+light*face;
      color[p+2]=(seam*.93)*(1-face)+(light-heat*1.3)*face;
      color[p+3]=255;
      const top=188+own.lift+own.lx*ox+own.ly*oy+soft*30+(pits(u,v)-.5)*16+grit*7;
      height[i]=74+(top-74)*face+(1-face)*grit*16;
    }
    if(y%32===31)yield;
  }
  return {size,color,height,relief:1.3};
}

// 나무 데크: 폭 140 mm 널. 결은 널 길이를 따라 흐르고, 널 사이에 좁은 틈이 있다.
function* deck(random){
  const size=512,rows=16,h=size/rows,n=size*size;
  const color=new Uint8ClampedArray(n*4),height=new Float32Array(n);
  const boards=Array.from({length:rows},()=>({
    tone:1+(random()-.5)*.14,warm:(random()-.5)*10,slide:random(),ends:[random()*size,random()<.45?random()*size:-99],
    knot:random()<.45?[random()*size,(.25+random()*.5)*h,2.5+random()*3.5]:null
  }));
  const streak=mottle(random,5,170),thread=mottle(random,9,300),slow=mottle(random,6);
  for(let y=0,i=0;y<size;y++){
    const row=Math.floor(y/h),dv=y+.5-row*h,board=boards[row];
    for(let x=0;x<size;x++,i++){
      const u=x/size+board.slide,v=y/size,grit=random()-.5;
      const grain=streak(u,v)-.5,hair=thread(u,v)-.5;
      let gap=Math.min(dv,h-dv);
      for(const end of board.ends)if(end>=0){const d=Math.abs(x+.5-end);gap=Math.min(gap,Math.min(d,size-d));}
      const face=smooth(1,2.6,gap);
      let light=206*board.tone*(1+grain*.2+hair*.1+(slow(x/size,v)-.5)*.06)+grit*6;
      if(board.knot){
        const [kx,ky,kr]=board.knot,dx=Math.abs(x-kx),d=Math.hypot(Math.min(dx,size-dx)/1.9,dv-ky)/kr;
        if(d<1.6)light*=.6+.4*smooth(.35,1.6,d);
      }
      const p=i*4,heat=board.warm+5;
      color[p]=70*(1-face)+(light+heat)*face;
      color[p+1]=64*(1-face)+light*face;
      color[p+2]=58*(1-face)+(light-heat*1.5)*face;
      color[p+3]=255;
      height[i]=40+(150+grain*34+hair*14+grit*5)*face;
    }
    if(y%48===47)yield;
  }
  return {size,color,height,relief:.9};
}

// 아스팔트: 검은 역청에 잔 골재가 빽빽이 박혀 있다. 군데군데 밝은 골재와 어두운 얼룩.
function* asphalt(random){
  const size=SIZE,n=size*size,color=new Uint8ClampedArray(n*4),height=new Float32Array(n);
  const patchy=mottle(random,16),fine=mottle(random,64),tiny=mottle(random,200);
  for(let y=0,i=0;y<size;y++){
    for(let x=0;x<size;x++,i++){
      const u=x/size,v=y/size,grit=random()-random(),chip=random();
      // 골재 한 알은 두세 픽셀. 알갱이 결과 그보다 넓은 얼룩을 겹친다.
      const stone=tiny(u,v)-.5,soft=fine(u,v)-.5;
      let light=188+stone*53+soft*21+(patchy(u,v)-.5)*16+grit*22;
      if(chip<.05)light-=26;else if(chip>.94)light+=34;
      const tint=(random()-.5)*5,p=i*4;
      color[p]=light-5+tint;color[p+1]=light;color[p+2]=light+5-tint;color[p+3]=255;
      height[i]=120+stone*120+soft*30+grit*26+(chip>.94?30:chip<.05?-34:0);
    }
    if(y%64===63)yield;
  }
  return {size,color,height,relief:.9};
}

// 화강석 통돌: 줄눈 없이 다듬은 돌의 겉. 흰 장석과 회색 석영 사이에 검은 운모가 박혀 있고, 옅은 물때가 번져 있다.
// 기단·난간·조각처럼 한 덩어리로 깎은 돌에 쓴다.
function* granite(random){
  const size=SIZE,n=size*size,color=new Uint8ClampedArray(n*4),height=new Float32Array(n);
  const stain=mottle(random,5),cloud=mottle(random,13),fine=mottle(random,56),tiny=mottle(random,170),hue=mottle(random,9);
  for(let y=0,i=0;y<size;y++){
    for(let x=0;x<size;x++,i++){
      const u=x/size,v=y/size,grit=random()-.5,chip=random();
      const crystal=tiny(u,v)-.5,soft=fine(u,v)-.5;
      let light=207+crystal*36+soft*18+(cloud(u,v)-.5)*13+(stain(u,v)-.5)*9+grit*15;
      // 검은 운모 알갱이와 흰 장석 알갱이.
      const mica=chip<.05,spar=chip>.93;
      if(mica)light-=30+random()*26;else if(spar)light+=19;
      const warm=(hue(u,v)-.5)*7+(mica?-2:2),p=i*4;
      color[p]=light+warm;color[p+1]=light;color[p+2]=light-warm*1.3;color[p+3]=255;
      height[i]=128+crystal*64+soft*38+grit*20+(mica?-24:spar?12:0);
    }
    if(y%64===63)yield;
  }
  return {size,color,height,relief:.8};
}

const painters={grass,earth,gravel,sand,bakseok,deck,asphalt};
for(const [name,look] of Object.entries(stoneLooks))painters[name]=random=>masonry(random,look);
// 그림마다 난수의 씨앗이 차례에서 나오므로, 새 그림은 맨 뒤에 붙인다.
painters.granite=granite;
export const groundPictures=Object.keys(painters);

// 높이 그림에서 요철(법선) 그림을 만든다. 가장자리는 반대편과 이어서 계산한다.
function normalsOf(height,size,strength){
  const out=new Uint8ClampedArray(size*size*4),scale=strength/255*2.2*.25;
  const at=(x,y)=>height[((y+size)%size)*size+(x+size)%size];
  for(let y=0,i=0;y<size;y++)for(let x=0;x<size;x++,i+=4){
    // 바로 옆 이웃과 비스듬한 이웃을 함께 봐서 한 점짜리 잡음에 덜 흔들리게 한다.
    const dx=(at(x+1,y)-at(x-1,y))*2+at(x+1,y-1)-at(x-1,y-1)+at(x+1,y+1)-at(x-1,y+1);
    const dy=(at(x,y+1)-at(x,y-1))*2+at(x-1,y+1)-at(x-1,y-1)+at(x+1,y+1)-at(x+1,y-1);
    const nx=-dx*scale,ny=-dy*scale,inverse=1/Math.hypot(nx,ny,1);
    out[i]=(nx*inverse*.5+.5)*255;out[i+1]=(ny*inverse*.5+.5)*255;out[i+2]=(inverse*.5+.5)*255;out[i+3]=255;
  }
  return out;
}
// 화면에 보이는 밝기는 선형 값의 평균을 따른다. 그 역수를 곱하면 그림의 평균이 1 이 된다.
// 넷째 값은 요철 그림의 평균 기울기(제곱)다. 울퉁불퉁한 면은 볕을 덜 받아 어두워지므로 셰이더가 그만큼 되돌린다.
function gainOf(color,normal){
  const sum=[0,0,0],linear=v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4;
  let slope=0,count=0;
  for(let i=0;i<color.length;i+=16,count++){
    for(let c=0;c<3;c++)sum[c]+=linear(color[i+c]/255);
    slope+=(normal[i]/127.5-1)**2+(normal[i+1]/127.5-1)**2;
  }
  return [...sum.map(v=>count/v),slope/count];
}

export function* paintGround(name){
  const paint=painters[name];
  if(!paint)throw new Error(`모르는 땅 그림: ${name}`);
  const {size,color,height,relief}=yield* paint(randomFrom(7919*(groundPictures.indexOf(name)+3)));
  yield;
  const normal=normalsOf(height,size,relief);
  yield;
  return {size,color,normal,gain:gainOf(color,normal)};
}

// 워커로 불렸을 때: 이름을 받으면 그려서 돌려준다.
if(typeof WorkerGlobalScope!=="undefined"&&globalThis instanceof WorkerGlobalScope){
  globalThis.onmessage=({data:name})=>{
    try{
      const job=paintGround(name);
      let step=job.next();
      while(!step.done)step=job.next();
      const {size,color,normal,gain}=step.value;
      postMessage({name,size,color,normal,gain},[color.buffer,normal.buffer]);
    }catch(error){postMessage({name,failed:String(error)});}
  };
}
