// 모든 도시가 함께 쓰는 거리 단면: 측구(빗물받이 홈) · 화강석 연석 · 보도 포장.
// 대구(daegu-sidewalk.js, daegu-sidewalk-scene.js)와 같은 치수와 음영을 쓰되,
// 대구 도로 자료에 묶이지 않도록 중심선 목록만 받아 계산한다. three 를 쓰지 않으므로
// 검증 스크립트에서도 그대로 불러올 수 있다. 좌표는 {x 동쪽, z 남쪽} 미터.
//
//   streetNetwork(roads, options)  길을 잇고, 길 사이의 여유를 재고, 연석 구간을 만든다
//   lineSections(points, options)  이미 정해진 연석선을 따라 구간을 만든다
//   kerbContact(sections)          연석·보도 위에 섰을 때 발이 올라가는 높이
//   boundaryKerbs(rings, sort)     차도·보도 다각형의 경계에 세우는 연석(서울)
//   sweepKerbs(sections, ground)   구간을 따라 단면을 밀어 만든 정점 묶음
//   ribbon / lineRuns              차도 면과 차선처럼 중심선을 따라가는 띠
export const kerbHeight=.15,gutter=.34,stoneWidth=.28;
// 보도 뒤끝(차도 반대쪽)에 놓는 경계석의 폭.
export const backStone=.15;
// 질감 한 장이 덮는 길이(m). daegu-paving-materials.js 의 pavingMeters 와 같다.
export const kerbUnits={stone:1.2,walk:4.8,street:12};
// 대구 지형 그림(daegu-art-terrain.js)이 쓰는 차선·횡단보도 색.
export const streetPalette={yellow:0xe4b84f,white:0xf0eee4,crossing:0xf4f0e6};
// 연석이 차도 높이까지 내려가는 구간의 길이.
const rampLength=1.58;
const clamp=t=>Math.max(0,Math.min(1,t));

// ── 선분 색인 ─────────────────────────────────────────────────────────────
// 한 점에서 가장 가까운 다른 길의 가장자리까지 남은 거리(음수면 그 길 안쪽).
const CELL=24,PAD=9;
const cellOf=n=>Math.floor(n/CELL),cellKey=(u,v)=>u*8192+v;
// 잘린 끝(다른 길의 가장자리에서 끝나는 곳)은 반듯하게, 나머지 끝은 둥글게 잰다.
function measure(s,x,z,butt){
  const px=x-s.ax,pz=z-s.az,t=(px*s.dx+pz*s.dz)/s.len2;
  const side=Math.abs(px*s.dz-pz*s.dx)/s.len-s.half;
  if(t>=s.t0&&t<=s.t1)return side;
  const end=t<s.t0?s.t0:s.t1;
  if(!butt&&(t<s.t0?s.roundA:s.roundB))return Math.hypot(px-end*s.dx,pz-end*s.dz)-s.half;
  const over=Math.abs(t-end)*s.len;
  return side<=0?over:Math.hypot(over,side);
}
function segmentIndex(){
  const bins=new Map();
  return {
    add(s){
      const pad=s.half+PAD,bx=s.ax+s.dx,bz=s.az+s.dz;
      const u1=cellOf(Math.max(s.ax,bx)+pad),v1=cellOf(Math.max(s.az,bz)+pad);
      for(let u=cellOf(Math.min(s.ax,bx)-pad);u<=u1;u++)for(let v=cellOf(Math.min(s.az,bz)-pad);v<=v1;v++){
        const k=cellKey(u,v);
        let list=bins.get(k);
        if(!list)bins.set(k,list=[]);
        list.push(s);
      }
    },
    // PAD 보다 먼 길은 세지 않는다. 가장 좁은 틈과 그 선분을 돌려준다.
    nearest(x,z,skip,butt){
      const list=bins.get(cellKey(cellOf(x),cellOf(z)));
      let best=Infinity,hit=null;
      if(list)for(const s of list){
        if(s.dead||skip?.(s))continue;
        const space=measure(s,x,z,butt);
        if(space<best){best=space;hit=s;}
      }
      return {space:best,hit};
    }
  };
}

// ── 길 잇기 ───────────────────────────────────────────────────────────────
// 지도 자료는 한 길을 여러 토막으로 나눠 둔다. 끝점이 맞닿는 토막을 한 줄로 이어야
// 토막 경계마다 연석이 끊기지 않는다.
const nodeKey=p=>Math.round(p.x*10)+","+Math.round(p.z*10);
function tidy(points){
  const out=[];
  for(const p of points){
    const last=out.at(-1);
    if(!last||Math.hypot(last.x-p.x,last.z-p.z)>=.03)out.push(p);
  }
  return out;
}
function measureLine(points){
  let length=0;
  points.forEach((p,i)=>{
    if(i)length+=Math.hypot(p.x-points[i-1].x,p.z-points[i-1].z);
    p.d=length;
  });
  return length;
}
// 꺾이는 점의 법선은 두 변의 이등분선이고, 길이를 늘려 양쪽 변과 나란한 선이 되게 한다.
// 머리핀처럼 급하게 꺾이는 곳은 각 변의 법선을 그대로 써서 연석이 차도를 가로지르지 않게 한다.
function corner(points,i,nx,nz,closed){
  const last=points.length-1;
  const a=i>0?points[i-1]:closed?points[last-1]:null,b=points[i],c=i<last?points[i+1]:closed?points[1]:null;
  if(!a||!c)return [nx,nz];
  const d=Math.hypot(b.x-a.x,b.z-a.z),e=Math.hypot(c.x-b.x,c.z-b.z);
  if(d<.03||e<.03)return [nx,nz];
  const u=(a.z-b.z)/d+(b.z-c.z)/e,v=(b.x-a.x)/d+(c.x-b.x)/e,m=u*nx+v*nz;
  return m<.82?[nx,nz]:[u/m,v/m];
}
function frames(points,closed){
  const out=[];
  for(let j=1;j<points.length;j++){
    const p=points[j-1],q=points[j],len=q.d-p.d;
    if(len<.03)continue;
    const dx=(q.x-p.x)/len,dz=(q.z-p.z)/len;
    out.push({p,q,len,dx,dz,a:corner(points,j-1,-dz,dx,closed),b:corner(points,j,-dz,dx,closed)});
  }
  return out;
}
function makeLine(points,roads){
  const length=measureLine(points);
  const closed=points.length>3&&Math.hypot(points[0].x-points.at(-1).x,points[0].z-points.at(-1).z)<.05;
  const list=frames(points,closed),sharp=[];
  // 머리핀처럼 꺾이는 점과 그 안쪽(+1 오른쪽, -1 왼쪽). 안쪽 연석은 다음 변의 차도와 겹치므로 따로 다룬다.
  for(let i=1;i<list.length;i++){
    const f=list[i-1],g=list[i];
    if(f.q===g.p&&f.dx*g.dx+f.dz*g.dz<-.18)sharp.push({d:g.p.d,inner:f.dx*g.dz-f.dz*g.dx>0?1:-1});
  }
  return {points,length,closed,roads,frames:list,sharp};
}
// 지도 자료는 굽은 길을 몇 개의 직선으로 줄여 담는다. 그대로 그리면 차도 가장자리와 연석이 꼭짓점마다
// 뚝뚝 꺾이므로, 꺾인 꼭짓점을 양쪽 변에 접하는 완만한 곡선으로 편다.
//   · 다른 길이 만나는 점(fixed)과 모퉁이처럼 크게 꺾이는 점(most 도 이상)은 그대로 둔다.
//   · 가운데 선이 옮겨 가는 거리는 shift(m)를 넘지 않는다. 버스 노선·충돌 판정처럼 원래 선을 쓰는
//     계산과 눈에 띄게 어긋나지 않는 범위다.
export const softCorner={least:4,most:64,shift:.6,share:.45,cap:16,step:6};
function soften(points,{least,most,shift,share,cap,step}){
  const radians=Math.PI/180,out=[points[0]];
  for(let i=1;i<points.length-1;i++){
    const a=points[i-1],b=points[i],c=points[i+1];
    const l1=Math.hypot(b.x-a.x,b.z-a.z),l2=Math.hypot(c.x-b.x,c.z-b.z);
    if(b.fixed||l1<.03||l2<.03){out.push(b);continue;}
    const ux=(b.x-a.x)/l1,uz=(b.z-a.z)/l1,vx=(c.x-b.x)/l2,vz=(c.z-b.z)/l2;
    const turn=Math.acos(clamp(ux*vx+uz*vz,-1,1));
    // 2차 곡선의 꼭대기는 꼭짓점에서 reach·sin(turn/2)/2 만큼 안쪽으로 들어온다.
    const reach=Math.min(share*l1,share*l2,cap,2*shift/Math.sin(turn/2));
    if(turn<least*radians||turn>most*radians||reach<.8){out.push(b);continue;}
    const count=Math.max(2,Math.ceil(turn/(step*radians)));
    for(let k=0;k<=count;k++){
      const t=k/count,s=1-t,first=s*s,middle=2*s*t,last=t*t;
      out.push({
        x:first*(b.x-ux*reach)+middle*b.x+last*(b.x+vx*reach),
        z:first*(b.z-uz*reach)+middle*b.z+last*(b.z+vz*reach),
        half:b.half,road:k*2<=count?b.road:c.road
      });
    }
  }
  out.push(points.at(-1));
  return out;
}
function chainRoads(roads,kerbed,half,alike,curve){
  const items=[],ends=new Map(),link=new Map();
  for(const road of roads){
    if(!kerbed(road))continue;
    const pts=tidy(road.points);
    if(pts.length>1)items.push({road,pts,n:items.length});
  }
  const tangent=(pts,end)=>{
    const a=end?pts.at(-1):pts[0],b=end?pts.at(-2):pts[1],d=Math.hypot(b.x-a.x,b.z-a.z);
    return {x:(b.x-a.x)/d,z:(b.z-a.z)/d};
  };
  for(const item of items)for(const end of [0,1]){
    const k=nodeKey(end?item.pts.at(-1):item.pts[0]);
    if(!ends.has(k))ends.set(k,[]);
    ends.get(k).push({item,end,dir:tangent(item.pts,end)});
  }
  const join=(a,b)=>{link.set(a.item.n*2+a.end,b);link.set(b.item.n*2+b.end,a);};
  for(const group of ends.values()){
    // 두 토막만 만나는 점은 꺾여 있어도 같은 길이다. 여러 갈래가 만나면 가장 곧은 짝만 잇는다.
    if(group.length===2){
      if(group[0].item!==group[1].item&&alike(group[0].item.road,group[1].item.road))join(group[0],group[1]);
      continue;
    }
    const pairs=[];
    for(let i=0;i<group.length;i++)for(let j=i+1;j<group.length;j++){
      const a=group[i],b=group[j];
      if(a.item===b.item||!alike(a.item.road,b.item.road))continue;
      const straight=-(a.dir.x*b.dir.x+a.dir.z*b.dir.z);
      if(straight>.86)pairs.push({a,b,straight});
    }
    pairs.sort((p,q)=>q.straight-p.straight);
    const used=new Set();
    for(const {a,b} of pairs){
      if(used.has(a)||used.has(b))continue;
      used.add(a);used.add(b);join(a,b);
    }
  }
  const seen=new Set(),chains=[];
  function trace(item,exit){ // exit: 이 토막을 떠나는 끝(1이면 자료 순서대로)
    const points=[],used=new Set();
    while(item&&!seen.has(item)){
      seen.add(item);used.add(item.road);
      const h=half(item.road),source=exit?item.pts:item.pts.slice().reverse();
      source.forEach((p,i)=>{
        const last=points.at(-1);
        if(last&&Math.hypot(last.x-p.x,last.z-p.z)<.03){
          // 폭이 다른 토막이 만나는 점은 두 폭의 평균으로 잇는다.
          if(i===0)last.half=(last.half+h)/2;
          return;
        }
        // 다른 길의 끝이 닿는 점은 교차점이다. 곡선으로 펴지 않고 제자리에 둔다.
        const met=ends.get(nodeKey(p)),inner=i>0&&i<source.length-1;
        points.push({x:p.x,z:p.z,half:h,road:item.road,fixed:inner?Boolean(met):met?.length!==2});
      });
      const next=link.get(item.n*2+exit);
      if(!next)break;
      item=next.item;exit=next.end?0:1;
    }
    if(points.length>1)chains.push(makeLine(curve?soften(points,curve):points,used));
  }
  for(const item of items){
    if(seen.has(item))continue;
    const a=link.has(item.n*2),b=link.has(item.n*2+1);
    if(a&&b)continue; // 가운데 토막은 끝 토막에서 출발해 지나간다.
    trace(item,a?0:1);
  }
  for(const item of items)if(!seen.has(item))trace(item,1); // 고리 모양으로 이어진 길
  return chains;
}
function pointAt(points,d){
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i];
    if(d<=b.d||i===points.length-1){
      const t=b.d>a.d?clamp((d-a.d)/(b.d-a.d)):0;
      return {x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t};
    }
  }
  return {x:points[0].x,z:points[0].z};
}

// ── 길 그물 ───────────────────────────────────────────────────────────────
// options
//   kerbed(road)  연석을 세울 길인가 (이 길들은 한 줄로 이어 chains 로 돌려준다)
//   opens(road)   연석을 끊고 지나가는 길인가 (kerbed 인 길은 언제나 그렇다)
//   half(road)    차도 반폭 (기본: width/2)
//   alike(a,b)    두 길을 한 줄로 이어도 되는가 (기본: 종류가 같을 때)
//   curve         꺾인 꼭짓점을 곡선으로 펼지 (기본: 편다. false 면 자료 그대로, 객체면 softCorner 값을 덮어쓴다)
export function streetNetwork(roads,options={}){
  const {kerbed=()=>true,opens=()=>true,half=r=>r.width/2,alike=(a,b)=>a.kind===b.kind,curve=true}=options;
  const chains=chainRoads(roads,kerbed,half,alike,curve===true?softCorner:curve&&{...softCorner,...curve}),index=segmentIndex();
  const lines=[...chains],lineOf=new Map();
  for(const chain of chains)for(const road of chain.roads)lineOf.set(road,chain);
  for(const road of roads){
    if(kerbed(road)||!opens(road))continue;
    const h=half(road),points=tidy(road.points).map(p=>({x:p.x,z:p.z,half:h,road}));
    if(points.length<2)continue;
    const line=makeLine(points,new Set([road]));
    lines.push(line);lineOf.set(road,line);
  }
  for(const line of lines){
    line.entries=line.frames.map(f=>{
      const s={ax:f.p.x,az:f.p.z,dx:f.q.x-f.p.x,dz:f.q.z-f.p.z,len:f.len,len2:f.len*f.len,
        half:f.q.road===f.p.road?f.q.half:Math.max(f.p.half,f.q.half),t0:0,t1:1,roundA:true,roundB:true,
        line,road:f.q.road,d0:f.p.d,d1:f.q.d};
      index.add(s);
      return s;
    });
  }
  // 다른 길의 한가운데에서 끝나는 길은 그 길의 가장자리까지만 뻗은 것으로 본다.
  // 그래야 세 갈래 길에서 맞은편 연석이 끊기지 않고, 골목 포장이 큰길 위로 올라오지 않는다.
  function leave(line,fromEnd){
    if(line.closed)return null;
    const at=s=>pointAt(line.points,fromEnd?line.length-s:s),other=s=>s.line===line;
    const first=at(0),start=index.nearest(first.x,first.z,other,true);
    if(!(start.space<-.05))return null;
    const limit=Math.min(line.length-.2,40);
    const outside=s=>{const p=at(s);return index.nearest(p.x,p.z,other,true).space>=0;};
    for(let s=.2;s<limit;s+=.2){
      if(!outside(s))continue;
      let inner=s-.2,outer=s;
      while(outer-inner>.01){
        const middle=(inner+outer)/2;
        if(outside(middle))outer=middle;else inner=middle;
      }
      return {s:outer,host:start.hit.road};
    }
    return {s:Math.max(0,limit),host:start.hit.road};
  }
  for(const line of lines)line.trim=[leave(line,false),leave(line,true)];
  for(const line of lines){
    const [a,b]=line.trim;
    for(const s of line.entries){
      if(a){
        if(s.d1<=a.s)s.dead=true;
        else if(s.d0<a.s){s.t0=(a.s-s.d0)/s.len;s.roundA=false;}
        else if(s.d0===a.s)s.roundA=false;
      }
      if(b){
        const cut=line.length-b.s;
        if(s.d0>=cut)s.dead=true;
        else if(s.d1>cut){s.t1=(cut-s.d0)/s.len;s.roundB=false;}
      }
      if(s.t1-s.t0<1e-4)s.dead=true;
    }
  }
  const space=(x,z,skip)=>index.nearest(x,z,skip).space;
  // 나란히 달리는 다른 차도(중앙분리대 건너편). 그 사이는 보도가 아니라 연석만 세운 분리대다.
  const beside=(f,s,x,z)=>{
    if(Math.abs(f.dx*s.dx+f.dz*s.dz)<.94*s.len)return false;
    const t=((x-s.ax)*s.dx+(z-s.az)*s.dz)/s.len2;
    return t>=s.t0&&t<=s.t1;
  };
  // 줄이 끝나는 점. 여러 길이 비스듬히 만나는 곳의 틈을 둥근 판으로 메울 때 쓴다.
  // inside 는 그 끝이 다른 길 안으로 들어가 있는 길이(다른 길 안에서 끝나지 않으면 0).
  const ends=[];
  for(const line of lines){
    if(line.closed)continue;
    [line.points[0],line.points.at(-1)].forEach((p,i)=>ends.push({x:p.x,z:p.z,half:p.half,road:p.road,line,inside:line.trim[i]?.s??0}));
  }

  // 횡단보도가 줄을 가로지르는 지점. 그 폭만큼 연석을 낮춘다.
  function crossingMarks(chain,cuts){
    const marks=[];
    for(const c of cuts){
      const ex=c.b.x-c.a.x,ez=c.b.z-c.a.z,el=Math.hypot(ex,ez);
      if(el<.05)continue;
      for(const f of chain.frames){
        const sx=f.q.x-f.p.x,sz=f.q.z-f.p.z,det=sx*ez-sz*ex;
        if(Math.abs(det)<1e-6)continue;
        const rx=c.a.x-f.p.x,rz=c.a.z-f.p.z,t=(rx*ez-rz*ex)/det,w=(rx*sz-rz*sx)/det;
        if(t<0||t>1||w<0||w>1)continue;
        const sine=Math.abs(det)/(f.len*el);
        marks.push({d:f.p.d+t*f.len,half:(c.width??3.8)/2/Math.max(.5,sine)+.25});
      }
    }
    return marks;
  }

  // options
  //   edge(road)             차도 가장자리에서 연석 앞면까지(기본: 측구 폭). 0이면 측구 없이 세운다.
  //   height(road)           연석 높이
  //   paved(road,side,at)    연석 앞면에서 보도 뒤끝까지의 폭. 0이면 연석만, null이면 그쪽은 비운다.
  //   cuts                   횡단보도 [{a,b,width}]
  //   step                   구간 간격(m)
  function kerbs(options={}){
    const {edge=()=>gutter,height=()=>kerbHeight,paved=()=>2,cuts=[],step=2,own=18}=options;
    const sections=[];
    for(const chain of chains){
      const marks=cuts.length?crossingMarks(chain,cuts):[];
      chain.marks=marks;
      // 급하게 꺾이는 점 너머의 변은 안쪽 연석에게 다른 길과 같다.
      const apart=(s,u,side)=>chain.sharp.some(c=>c.inner===side&&
        (s.d0>=c.d-1e-6&&u<=c.d+1e-6||s.d1<=c.d+1e-6&&u>=c.d-1e-6));
      const mine=(u,side,self)=>s=>s===self||s.line===chain&&u>s.d0-own&&u<s.d1+own&&!apart(s,u,side);
      for(const [k,f] of chain.frames.entries()){
        const road=f.q.road,lead=Math.max(0,edge(road)),bare=!(lead>0),top=height(road);
        const n=Math.max(1,Math.ceil(f.len/step));
        for(const side of [-1,1]){
          let prev=null;
          for(let i=0;i<=n;i++){
            const t=i/n,along=f.len*t,u=f.p.d+along,radius=f.p.half+(f.q.half-f.p.half)*t+lead;
            const nx=side*(f.a[0]+t*(f.b[0]-f.a[0])),nz=side*(f.a[1]+t*(f.b[1]-f.a[1]));
            const cx=f.p.x+f.dx*along,cz=f.p.z+f.dz*along,x=cx+nx*radius,z=cz+nz*radius;
            const nominal=paved(road,side,{x:cx,z:cz,u,nx,nz});
            if(nominal==null||nominal===false){prev=null;continue;}
            // 같은 줄의 가까운 토막은 자기 자신이다. 멀리 돌아와 다시 겹치는 곳만 센다.
            const self=mine(u,side,chain.entries[k]),near=index.nearest(x,z,self),median=near.hit&&beside(f,near.hit,x,z);
            const cross=median?index.nearest(x,z,s=>self(s)||beside(f,s,x,z)).space:near.space;
            const verge=!(nominal>0)||median&&near.space-.36<nominal;
            const width=Math.min(verge?stoneWidth:nominal,(median&&verge?near.space:Math.min(near.space,cross))-.36);
            let gap=cross-(verge?1.45:2.4);
            if(!chain.closed)gap=Math.min(gap,u,chain.length-u);
            for(const mark of marks)gap=Math.min(gap,Math.abs(u-mark.d)-mark.half);
            const next={x,z,u,nx,nz,h:top*clamp(gap/rampLength),width};
            // 나란한 두 차도 사이가 연석 두 줄이 들어갈 만큼 벌어지지 않으면 세우지 않는다.
            if(median&&near.space<1.3)next.width=0;
            if(prev&&Math.min(next.width,prev.width)>(verge?.2:1.06)&&(next.h||prev.h)&&
               // 안쪽으로 접히는 모서리에서 앞면이나 뒤끝이 뒤집히면 그 구간은 버린다.
               (x-prev.x)*f.dx+(z-prev.z)*f.dz>.03&&
               (x+nx*width-prev.x-prev.nx*prev.width)*f.dx+(z+nz*width-prev.z-prev.nz*prev.width)*f.dz>.03){
              sections.push({a:prev,b:next,side,dx:f.dx,dz:f.dz,road,verge,bare,top});
            }
            prev=next;
          }
        }
      }
    }
    return mergeStraight(wholeRuns(sections));
  }
  return {chains,lines,ends,space,kerbs,
    // 가장 가까운 다른 길의 선분과 그 가장자리까지의 거리 {space,hit}.
    near:(x,z,skip)=>index.nearest(x,z,skip),
    line:road=>lineOf.get(road),
    // 다른 길 안에서 끝나는 끝을 그 길의 가장자리까지 물린 [시작, 끝] 거리와 그 길.
    trim:road=>lineOf.get(road)?.trim??[null,null]};
}

// 횡단보도와 교차로 사이처럼 제 높이까지 오르지 못하는 짧은 토막은 턱만 남으므로 버린다.
function wholeRuns(sections){
  const out=[];
  for(let i=0;i<sections.length;){
    let j=i,peak=0;
    do{
      peak=Math.max(peak,sections[j].a.h,sections[j].b.h);j++;
    }while(j<sections.length&&sections[j].a===sections[j-1].b);
    if(peak>=sections[i].top*.75)for(let k=i;k<j;k++)out.push(sections[k]);
    i=j;
  }
  return out;
}

// 이어진 두 구간의 가운데 점이 양 끝을 잇는 직선 위에 있으면(위치·법선·높이·폭 모두)
// 하나로 합쳐도 모양이 같다. 곧은 길의 구간을 합쳐 삼각형 수를 줄인다.
function mergeStraight(sections){
  const out=[];
  for(const s of sections){
    const last=out.at(-1);
    if(last&&last.b===s.a&&last.side===s.side&&last.verge===s.verge&&last.bare===s.bare&&last.road===s.road&&
       Math.abs(last.dx-s.dx)<1e-6&&Math.abs(last.dz-s.dz)<1e-6&&s.b.u-last.a.u<=30){
      const a=last.a,m=s.a,b=s.b,t=(m.u-a.u)/(b.u-a.u);
      const straight=(key,slack)=>Math.abs(m[key]-a[key]-(b[key]-a[key])*t)<slack;
      if(straight("x",.002)&&straight("z",.002)&&straight("nx",2e-4)&&straight("nz",2e-4)&&
         straight("h",2e-4)&&straight("width",.002)){
        last.b=s.b;continue;
      }
    }
    out.push({...s});
  }
  return out;
}

// 광장 가장자리처럼 이미 정해진 연석선(연석 앞면이 지나가는 선)을 따라 구간을 만든다.
// side 는 진행 방향의 오른쪽(+1) 또는 왼쪽(-1)으로, 보도가 놓이는 쪽이다.
export function lineSections(points,options={}){
  const {side=1,paved=0,height=kerbHeight,bare=false,ramp=true,step=2,road=null}=options;
  const line=makeLine(tidy(points).map(p=>({x:p.x,z:p.z})),new Set()),sections=[];
  const verge=!(paved>0),width=verge?stoneWidth:paved;
  for(const f of line.frames){
    const n=Math.max(1,Math.ceil(f.len/step));
    let prev=null;
    for(let i=0;i<=n;i++){
      const t=i/n,along=f.len*t,u=f.p.d+along;
      const nx=side*(f.a[0]+t*(f.b[0]-f.a[0])),nz=side*(f.a[1]+t*(f.b[1]-f.a[1]));
      const gap=ramp&&!line.closed?Math.min(u,line.length-u):Infinity;
      const next={x:f.p.x+f.dx*along,z:f.p.z+f.dz*along,u,nx,nz,h:height*clamp(gap/rampLength),width};
      if(prev&&(next.h||prev.h))sections.push({a:prev,b:next,side,dx:f.dx,dz:f.dz,road,verge,bare,top:height});
      prev=next;
    }
  }
  return mergeStraight(sections);
}

// ── 면 경계의 연석선 ──────────────────────────────────────────────────────
// 차도와 보도가 다각형으로 구워진 지도(서울)에서는 중심선이 없다. 고리의 변을 따라가며
// 한쪽이 차도이고 다른 쪽이 보도인 곳만 이어 연석선을 만든다.
// sort(x,z) 는 그 자리의 바닥을 "road" | "walk" | 그 밖의 값으로 알려 준다.
// 돌려주는 선의 side 는 lineSections 와 같다(진행 방향의 오른쪽 +1, 왼쪽 -1 에 보도).
// open 이면 고리가 아니라 끝이 열린 선(길의 한쪽 가장자리)으로 본다.
// 보도 쪽이 clear 보다 얕으면(차로 사이의 가는 쐐기) 마주 보는 연석끼리 겹치므로 세우지 않는다.
export function boundaryLines(rings,sort,{probe=.3,step=1,least=2.5,open=false,clear=2*stoneWidth+.06}={}){
  const lines=[];
  for(const source of rings){
    const ring=tidy(source);
    if(!open&&ring.length>2&&Math.hypot(ring[0].x-ring.at(-1).x,ring[0].z-ring.at(-1).z)<.03)ring.pop();
    if(ring.length<(open?2:3))continue;
    const pieces=[],edges=open?ring.length-1:ring.length;
    for(let i=0;i<edges;i++){
      const p=ring[i],q=ring[(i+1)%ring.length],len=Math.hypot(q.x-p.x,q.z-p.z);
      if(len<1e-4)continue;
      // 화면(동쪽 +x, 남쪽 +z)에서 진행 방향의 오른쪽.
      const rx=-(q.z-p.z)/len*probe,rz=(q.x-p.x)/len*probe,count=Math.max(1,Math.round(len/step)),deep=clear/probe;
      for(let k=0;k<count;k++){
        const t=(k+.5)/count,x=p.x+(q.x-p.x)*t,z=p.z+(q.z-p.z)*t;
        const right=sort(x+rx,z+rz),left=sort(x-rx,z-rz);
        let side=left==="road"&&right==="walk"?1:right==="road"&&left==="walk"?-1:0;
        if(side&&sort(x+side*rx*deep,z+side*rz*deep)==="road")side=0;
        const u=(k+1)/count;
        pieces.push({side,a:k?null:p,b:{x:p.x+(q.x-p.x)*u,z:p.z+(q.z-p.z)*u},from:{x:p.x+(q.x-p.x)*k/count,z:p.z+(q.z-p.z)*k/count}});
      }
    }
    const n=pieces.length;
    let start=open?0:pieces.findIndex((piece,i)=>piece.side!==pieces[(i+n-1)%n].side);
    const whole=start<0;
    if(whole){
      if(!pieces[0]?.side)continue;
      start=0;
    }
    for(let i=0;i<n;){
      const first=pieces[(start+i)%n],side=first.side;
      const points=[first.from];
      let j=i;
      for(;j<n&&pieces[(start+j)%n].side===side;j++)points.push(pieces[(start+j)%n].b);
      i=j;
      if(!side)continue;
      // 곧은 변을 잘게 나눈 점은 버린다.
      const kept=points.filter((p,k)=>{
        if(!k||k===points.length-1)return true;
        const a=points[k-1],b=points[k+1];
        return Math.abs((p.x-a.x)*(b.z-p.z)-(p.z-a.z)*(b.x-p.x))>1e-6;
      });
      if(whole)kept.push({...kept[0]});
      let length=0;
      for(let k=1;k<kept.length;k++)length+=Math.hypot(kept[k].x-kept[k-1].x,kept[k].z-kept[k-1].z);
      if(length>=least)lines.push({points:kept,side,length,closed:whole});
    }
  }
  return lines;
}
// 경계선 묶음을 연석만 선 구간으로 바꾼다.
export function boundaryKerbs(rings,sort,{height=kerbHeight,...options}={}){
  return boundaryLines(rings,sort,options).flatMap(({points,side})=>lineSections(points,{side,height,paved:0}));
}

// ── 보행 높이 ─────────────────────────────────────────────────────────────
// 연석과 보도 위에 섰을 때 차도 면에서 올라가는 높이(0–연석 높이).
export function kerbContact(sections){
  const bins=new Map(),bin=n=>Math.floor(n/10);
  for(const s of sections){
    const {a,b}=s,ax=a.x+a.nx*a.width,az=a.z+a.nz*a.width,bx=b.x+b.nx*b.width,bz=b.z+b.nz*b.width;
    const u1=bin(Math.max(a.x,b.x,ax,bx)+.1),v1=bin(Math.max(a.z,b.z,az,bz)+.1);
    for(let u=bin(Math.min(a.x,b.x,ax,bx)-.1);u<=u1;u++)for(let v=bin(Math.min(a.z,b.z,az,bz)-.1);v<=v1;v++){
      const k=cellKey(u,v);
      let list=bins.get(k);
      if(!list)bins.set(k,list=[]);
      list.push(s);
    }
  }
  return (x,z)=>{
    const near=bins.get(cellKey(bin(x),bin(z)));
    if(!near)return 0;
    let h=0;
    for(const {a,b,dx,dz,side} of near){
      const v=((z-a.z)*dx-(x-a.x)*dz)*side;
      if(v<-.06||v>Math.max(a.width,b.width)+.05)continue;
      // 두 끝의 절단면은 이음매의 이등분선과 나란하다.
      const p=(x-a.x)*a.nz-(z-a.z)*a.nx,q=(b.x-x)*b.nz-(b.z-z)*b.nx;
      if(p*side<-.002||q*side<-.002)continue;
      const t=clamp(p/(p+q||1)),w=a.width+(b.width-a.width)*t;
      h=Math.max(h,(a.h+(b.h-a.h)*t)*clamp((v+.06)/.145)*clamp((w+.05-v)/.12));
    }
    return h;
  };
}

// ── 단면 ──────────────────────────────────────────────────────────────────
// 구간을 따라 단면을 밀어 정점을 만든다. ground(x,z)는 차도 면의 높이.
// 돌려주는 값: {stone:{position,uv,color,index}, walk:{…}}. color 는 미리 구운 음영이다.
// flat 이면 바닥이 평평하다고 보고 보도 면의 중간 줄을 생략한다.
export function sweepKerbs(sections,ground=()=>0,{flat=false,span}={}){
  const make=()=>({position:[],uv:[],color:[],index:[]});
  const stone=make(),walk=make(),rows=flat?1:3;
  // An elevated route can cross another road at the same x,z.
  const base=(p,v)=>p.roadY??ground(p.x+p.nx*v,p.z+p.nz*v);
  function row(target,p,v,h,shade,st,unit){
    const k=target.position.length/3;
    target.position.push(p.x+p.nx*v,h,p.z+p.nz*v);
    target.uv.push(p.u/unit,st/unit);
    target.color.push(shade,shade,shade);
    return k;
  }
  function ring(p,verge){
    const edge=base(p,0),top=edge+p.h+.008,back=base(p,stoneWidth),inlet=base(p,-gutter),unit=kerbUnits.stone;
    // 차도 가장자리 바깥으로 얕은 콘크리트 홈이 흐르고, 어두운 수직면을 지나
    // 밝게 모따기한 화강석 윗면으로 올라간다.
    const i=row(stone,p,-gutter-.024,inlet+.019,.28,.024,unit);
    row(stone,p,-gutter+.018,inlet+.022,.91,.065,unit);
    row(stone,p,-.046,edge+.014,.75,.34,unit);
    row(stone,p,0,edge+.015,.21,.38,unit);
    row(stone,p,0,edge-.09,.24,.03,unit);
    row(stone,p,0,top-.026,.59,.27,unit);
    row(stone,p,.032,top,1.17,.31,unit);
    row(stone,p,stoneWidth-.023,back+p.h+.008,1.03,.525,unit);
    row(stone,p,stoneWidth,back+p.h-.004,.54,.55,unit);
    row(stone,p,stoneWidth,back-.08,.35,.63,unit);
    if(verge)return [i,-1];
    // 보도 뒤끝의 경계석과 그 아래 옆면. 보도가 풀밭과 선 하나로 뚝 끊기지 않게, 낮게 모따기한 돌 한 줄로 마감한다.
    const outer=base(p,p.width),rise=Math.min(.024,p.h*.3),inner=Math.max(stoneWidth+.32,p.width-backStone);
    row(stone,p,inner,base(p,inner)+p.h+.003,.8,.27,unit);
    row(stone,p,inner+.016,base(p,inner)+p.h+.005+rise,1.13,.31,unit);
    row(stone,p,p.width-.02,outer+p.h+.005+rise,1.04,.525,unit);
    row(stone,p,p.width,outer+p.h-.004+rise,.58,.55,unit);
    row(stone,p,p.width,outer-.13,.4,.63,unit);
    const j=row(walk,p,stoneWidth,back+p.h+.003,.65,0,kerbUnits.walk);
    row(walk,p,stoneWidth+.30,base(p,stoneWidth+.30)+p.h+.005,.79,.30,kerbUnits.walk);
    row(walk,p,stoneWidth+.303,base(p,stoneWidth+.303)+p.h+.005,1,.30,kerbUnits.walk);
    for(let n=1;n<=rows;n++){
      const v=stoneWidth+.303+(p.width-stoneWidth-.303)*n/rows;
      row(walk,p,v,base(p,v)+p.h+.005,1,v-stoneWidth,kerbUnits.walk);
    }
    return [i,j];
  }
  const quad=(target,a,b,c,d,sign)=>{
    if(sign>0)target.index.push(a,b,c,c,d,a);
    else target.index.push(a,d,c,c,b,a);
  };
  // 주철 빗물받이는 같은 화강석 묶음에 얹는 작은 사각형이다. 18 m마다 하나씩 놓는다.
  function drains(a,b,i,j,side){
    const d=b.u-a.u;
    if(d<.9||a.h<.12||b.h<.12)return;
    for(let n=Math.floor(a.u/18)+1;n*18<b.u;n++){
      const at=(n*18-a.u)/d,reach=.36/d;
      if(at-reach<0||at+reach>1)continue;
      const k=stone.position.length/3;
      for(const t of [at-reach,at+reach])for(const q of [1,2]){
        for(let m=0;m<3;m++)stone.position.push(stone.position[(i+q)*3+m]*(1-t)+stone.position[(j+q)*3+m]*t+(m===1?.006:0));
        stone.uv.push(t<at?.017:.983,q===1?.691:.984);stone.color.push(1,1,1);
      }
      quad(stone,k,k+1,k+3,k+2,side);
    }
  }
  let end,prior,last;
  for(let m=0;m<sections.length;m++){
    const s=sections[m],{a,b,side,verge,bare}=s;
    const [i,wi]=end===a&&last.verge===verge?prior:ring(a,verge),[j,wj]=ring(b,verge);
    // 0–2: 측구, 4–8: 연석. 3번은 측구 끝과 연석 밑이 같은 자리라 면을 만들지 않는다.
    for(let k=bare?4:0;k<9;k++)if(k!==3)quad(stone,i+k,i+k+1,j+k+1,j+k,side);
    if(!verge){
      for(let k=10;k<14;k++)quad(stone,i+k,i+k+1,j+k+1,j+k,side);
      for(let k=0;k<2+rows;k++)quad(walk,wi+k,wi+k+1,wj+k+1,wj+k,side);
    }
    // 구간이 시작하고 끝나는 곳의 마구리.
    if(end!==a&&a.h>.01)quad(stone,i+4,i+6,i+8,i+9,side);
    if(sections[m+1]?.a!==b&&b.h>.01)quad(stone,j+4,j+6,j+8,j+9,-side);
    if(!bare)drains(a,b,i,j,side);
    span?.(stone.position,i,j);
    prior=[j,wj];end=b;last=s;
  }
  return {stone,walk};
}

// ── 중심선을 따라가는 띠 ──────────────────────────────────────────────────
// 줄의 [start,end] 구간에서 중심선으로부터 offsets(반폭) → [안쪽, 바깥쪽] 만큼 떨어진 띠를
// 사각형 [[x,z]×4] 목록으로 돌려준다. 연석과 같은 법선을 쓰므로 가장자리가 정확히 맞는다.
export function ribbon(line,offsets,{start=0,end=line.length}={}){
  const quads=[];
  for(const f of line.frames){
    const from=Math.max(start,f.p.d),to=Math.min(end,f.q.d);
    if(to-from<.02)continue;
    const edge=d=>{
      const t=(d-f.p.d)/f.len,along=f.len*t,[o1,o2]=offsets(f.p.half+(f.q.half-f.p.half)*t);
      const nx=f.a[0]+t*(f.b[0]-f.a[0]),nz=f.a[1]+t*(f.b[1]-f.a[1]);
      const cx=f.p.x+f.dx*along,cz=f.p.z+f.dz*along;
      return [[cx+nx*o1,cz+nz*o1],[cx+nx*o2,cz+nz*o2]];
    };
    quads.push([...edge(from),...edge(to)]);
  }
  return quads;
}
// 급하게 꺾여 띠가 벌어지는 점. 둥근 판으로 메운다.
export function hairpins(line){
  const out=[];
  for(let i=1;i<line.frames.length;i++){
    const f=line.frames[i-1],g=line.frames[i];
    if(f.q===g.p&&f.dx*g.dx+f.dz*g.dz<-.18)out.push(f.q);
  }
  return out;
}
// At an acute bend the miter is deliberately split into two normals.
// Fill the outside arc only, never the inside lane or the opposite footway.
export function cornerWalks(line,width){
  const pieces=[],frames=line.frames;
  for(let i=line.closed?0:1;i<frames.length;i++){
    const a=frames[(i+frames.length-1)%frames.length],b=frames[i];
    if(i&&a.q!==b.p)continue;
    const dot=a.dx*b.dx+a.dz*b.dz;
    if(dot>=-.18-1e-8)continue;
    const cross=a.dx*b.dz-a.dz*b.dx,side=cross>0?-1:1;
    const turn=Math.atan2(cross,dot),count=Math.ceil(Math.abs(turn)/.21);
    const p=b.p,angle=Math.atan2(a.dx,-a.dz);
    const pair=t=>{
      const q=angle+turn*t,x=side*Math.cos(q),z=side*Math.sin(q);
      return [p.half-.12,p.half+width].map(r=>[p.x+x*r,p.z+z*r]);
    };
    let prev=pair(0);
    for(let j=1;j<=count;j++){
      const next=pair(j/count);
      pieces.push([...prev,...next]);prev=next;
    }
  }
  return pieces;
}
// 차선. offset 은 중심선에서 오른쪽(+)으로 떨어진 거리(또는 반폭과 그 토막을 받아 거리를 돌려주는 함수),
// dash/gap 이 0이면 실선이다.
// blocked(x,z,u,토막)이 참인 곳(교차로 안, 횡단보도)은 비운다.
export function lineRuns(line,offset,width,{dash=0,gap=0,start=0,end=line.length,blocked}={}){
  const quads=[],period=dash+gap;
  for(const f of line.frames){
    const from=Math.max(start,f.p.d),to=Math.min(end,f.q.d);
    if(to-from<.05)continue;
    const at=(d,shift)=>{
      const t=(d-f.p.d)/f.len,along=f.len*t;
      const nx=f.a[0]+t*(f.b[0]-f.a[0]),nz=f.a[1]+t*(f.b[1]-f.a[1]);
      const o=(typeof offset==="function"?offset(f.p.half+(f.q.half-f.p.half)*t,f):offset)+shift;
      return [f.p.x+f.dx*along+nx*o,f.p.z+f.dz*along+nz*o];
    };
    const clear=(a,b)=>{
      if(!blocked)return true;
      const [x,z]=at((a+b)/2,0);
      return !blocked(x,z,(a+b)/2,f);
    };
    const emit=(a,b)=>quads.push([at(a,-width/2),at(a,width/2),at(b,-width/2),at(b,width/2)]);
    if(period>0){
      for(let n=Math.floor(from/period);n*period<to;n++){
        const a=Math.max(from,n*period),b=Math.min(to,n*period+dash);
        if(b-a>.25&&clear(a,b))emit(a,b);
      }
    }else{
      const n=Math.max(1,Math.ceil((to-from)/2));
      let open=null;
      for(let i=0;i<n;i++){
        const a=from+(to-from)*i/n,b=from+(to-from)*(i+1)/n;
        if(clear(a,b)){open??=a;if(i===n-1)emit(open,b);}
        else if(open!==null){emit(open,a);open=null;}
      }
    }
  }
  return quads;
}
// 길이를 재어 둔 점 목록에서 [from,to] 구간만 잘라 낸다.
export function cutLine(points,from,to){
  const out=[pointAt(points,from)];
  for(const p of points)if(p.d>from+.02&&p.d<to-.02)out.push({x:p.x,z:p.z});
  out.push(pointAt(points,to));
  return out;
}
