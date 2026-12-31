// 잔디·흙과 보도가 만나는 자리에 놓는 낮은 화강석 경계석.
// 풀밭과 포장이 선 하나로 뚝 끊기지 않도록, 그 사이에 돌 한 줄을 세운다.
// 도시마다 길을 만드는 방식이 달라 여기서는 선(포장의 가장자리)만 받는다. 돌은 차도 연석과 같은 화강석 질감을 쓴다.
import * as T from "three";
import {kerbMaterials} from "./street-kit-mesh.js";
import {kerbUnits} from "./street-kit.js";
import {snowBank} from "./snow-bank.js";

// 단면: [가장자리에서 바깥으로 나간 거리(폭에 대한 비), 높이(0=밑, 1=윗면), 구운 음영, 질감의 세로 자리]
const FULL=[[0,0,.46,.04],[0,.72,.64,.26],[.12,1,1.13,.31],[.88,1,1.05,.5],[1,.72,.6,.545],[1,0,.42,.62]];
// 평지에서 쓰는 가벼운 단면(줄 수가 적다).
const SLIM=[[0,0,.5,.2],[.14,1,1.12,.31],[.86,1,1.05,.5],[1,0,.48,.6]];

// lines: [{points:[{x,z},…], side, closed, lift}] 화면 좌표의 꺾은선. 선은 포장의 가장자리이고,
//        돌은 진행 방향의 오른쪽(side=+1) 또는 왼쪽(-1)으로 width 만큼 놓인다. lift 는 그 포장이 바닥에서 올라온 높이.
// ground(x,z): 그 자리 바닥의 높이. 지형에 입히는 메시라면 0 을 돌려주면 된다.
// keep(x,z,nx,nz): 돌을 놓아도 되는 자리인지(nx,nz 는 바깥쪽 방향). 다른 길이 지나가는 자리는 false 를 돌려 건너뛴다.
//        선마다 따로 정하려면 선에 keep 을 달아 둔다.
// flat: 바닥이 평평하면 곧은 구간을 잘게 나누지 않고 한 덩어리로 잇는다(step 은 keep 을 살피는 간격으로만 쓰인다).
// slim: 줄 수가 적은 가벼운 단면을 쓴다.
export function edgingGeometry(lines,{ground=()=>0,keep=null,width=.13,rise=.045,sink=.11,step=1.1,flat=false,slim=false,banks}={}){
  const position=[],uv=[],color=[],index=[],unit=kerbUnits.stone,PROFILE=slim?SLIM:FULL;
  const rows=PROFILE.length,top=PROFILE.findIndex(row=>row[1]===1),far=PROFILE.findLastIndex(row=>row[1]===1);
  // 끊기는 자리의 마구리.
  const cap=(at,end,side)=>end?quad(at,at+top,at+far,at+rows-1,side>0):quad(at,at+rows-1,at+far,at+top,side>0);
  let lift=0;
  function ring(p,u){
    const first=position.length/3;
    for(const [across,up,shade,st] of PROFILE){
      const x=p.x+p.nx*width*across,z=p.z+p.nz*width*across;
      position.push(x,ground(x,z)+lift+(up?rise*up:-sink),z);
      uv.push(u/unit,st);color.push(shade,shade,shade);
    }
    return first;
  }
  const quad=(a,b,c,d,flip)=>flip?index.push(a,d,c,c,b,a):index.push(a,b,c,c,d,a);
  for(const {points,side=1,closed=false,lift:raised=0,keep:own} of lines){
    const count=points.length,allowed=own??keep;
    if(count<2)continue;
    lift=raised;
    // 꼭짓점마다 이웃한 두 변의 법선을 이등분해, 꺾이는 자리에서도 폭이 일정하게 한다.
    const edges=[];
    for(let i=0;i<count-(closed?0:1);i++){
      const a=points[i],b=points[(i+1)%count],dx=b.x-a.x,dz=b.z-a.z,length=Math.hypot(dx,dz)||1e-6;
      edges.push({a,b,length,nx:-side*dz/length,nz:side*dx/length});
    }
    const normalAt=i=>{
      const before=edges[closed?(i-1+edges.length)%edges.length:Math.max(0,i-1)],after=edges[closed?i%edges.length:Math.min(edges.length-1,i)];
      let nx=before.nx+after.nx,nz=before.nz+after.nz;
      const size=Math.hypot(nx,nz)||1;nx/=size;nz/=size;
      // 날카로운 모서리에서 돌이 길게 삐져나가지 않게 막는다.
      const reach=Math.min(2.2,1/Math.max(.2,nx*before.nx+nz*before.nz));
      return [nx*reach,nz*reach];
    };
    let travelled=0,open=null;
    for(const [i,edge] of edges.entries()){
      const pieces=Math.max(1,Math.ceil(edge.length/step));
      const [ax,az]=normalAt(i),[bx,bz]=normalAt(i+1);
      const at=s=>({x:edge.a.x+(edge.b.x-edge.a.x)*s,z:edge.a.z+(edge.b.z-edge.a.z)*s,nx:ax+(bx-ax)*s,nz:az+(bz-az)*s});
      const kept=Array.from({length:pieces},(_,piece)=>{
        if(!allowed)return true;
        const centre=at((piece+.5)/pieces),reach=Math.hypot(centre.nx,centre.nz)||1;
        return allowed(centre.x+centre.nx*width*.5,centre.z+centre.nz*width*.5,centre.nx/reach,centre.nz/reach);
      });
      for(let piece=0;piece<pieces;piece++){
        if(!kept[piece]){
          if(open!=null){cap(open,true,side);open=null;}
          continue;
        }
        if(open==null){open=ring(at(piece/pieces),travelled+edge.length*piece/pieces);cap(open,false,side);}
        if(flat&&piece+1<pieces&&kept[piece+1])continue;   // 다음 토막과 한 덩어리로 잇는다
        const to=ring(at((piece+1)/pieces),travelled+edge.length*(piece+1)/pieces);
        if(banks)for(const row of [open,to]){
          const a=row*3,b=(row+rows-1)*3;
          banks.push(position[a],position[a+1]+sink,position[a+2],
            position[b],position[b+1]+sink+rise,position[b+2],rise);
        }
        for(let row=0;row<rows-1;row++)quad(open+row,open+row+1,to+row+1,to+row,side<0);
        open=to;
      }
      travelled+=edge.length;
    }
    if(open!=null&&!closed)cap(open,true,side);
  }
  if(!index.length)return null;
  const geometry=new T.BufferGeometry();
  geometry.setAttribute("position",new T.Float32BufferAttribute(position,3));
  geometry.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
  geometry.setAttribute("color",new T.Float32BufferAttribute(color,3));
  geometry.setIndex(index);geometry.computeVertexNormals();geometry.computeBoundingSphere();
  return geometry;
}

export function edgingMesh(lines,options){
  const banks=[],geometry=edgingGeometry(lines,{...options,banks});
  if(!geometry)return null;
  const mesh=new T.Mesh(geometry,kerbMaterials()[0]);
  mesh.name="잔디 경계석";mesh.receiveShadow=true;
  return snowBank(mesh,banks,true);
}

// 닫힌 고리의 안쪽(+1)·바깥쪽(-1)에 돌을 놓으려면 어느 side 를 써야 하는지 알려 준다.
export function ringSide(points,inside=true){
  let area=0;
  for(let i=0;i<points.length;i++){const a=points[i],b=points[(i+1)%points.length];area+=a.x*b.z-b.x*a.z;}
  return (area>0)===inside?1:-1;
}

// 띠 모양 길({left,right}: 지도 좌표 {x,y} 점열)들이 덮은 자리를 알려 주는 함수를 만든다.
// 돌려주는 covered(x,y,self) 는 self 가 아닌 길이 그 자리를 덮었는지 말해 준다. extra 는 그 밖에 비워 둘 고리들.
export function ribbonCover(paths,extra=[]){
  const boxed=(ring,path)=>({ring,path,minX:Math.min(...ring.map(p=>p.x)),maxX:Math.max(...ring.map(p=>p.x)),
    minY:Math.min(...ring.map(p=>p.y)),maxY:Math.max(...ring.map(p=>p.y))});
  const taken=extra.map(ring=>boxed(ring,null));
  for(const path of paths)for(let i=1;i<path.left.length;i++)taken.push(boxed([path.left[i-1],path.right[i-1],path.right[i],path.left[i]],path));
  const within=(ring,x,y)=>{
    let inside=false;
    for(let i=0,j=ring.length-1;i<ring.length;j=i++){
      const a=ring[i],b=ring[j];
      if((a.y>y)!==(b.y>y)&&x<(b.x-a.x)*(y-a.y)/(b.y-a.y)+a.x)inside=!inside;
    }
    return inside;
  };
  return (x,y,self=undefined)=>taken.some(t=>t.path!==self&&x>=t.minX&&x<=t.maxX&&y>=t.minY&&y<=t.maxY&&within(t.ring,x,y));
}

// 띠 모양 길의 양쪽 가장자리 선. 다른 길이 덮은 자리와 skip(x,y,nx,ny) 가 참인 자리는 비운다.
// wx, wz 는 지도 좌표를 장면 좌표로 옮기는 함수, lift 는 길 면이 바닥에서 올라온 높이(값 또는 길마다의 함수).
export function ribbonEdgeLines(paths,{wx,wz,lift=0,covered=ribbonCover(paths),skip=null}){
  const ox=wx(0),oz=wz(0),lines=[];
  for(const path of paths){
    const centre={x:(path.left[0].x+path.right[0].x)/2,y:(path.left[0].y+path.right[0].y)/2};
    const keep=(X,Z,nx,nz)=>{
      const x=X-ox,y=Z-oz;
      return !covered(x,y,path)&&!(skip&&skip(x,y,nx,nz,path));
    };
    for(const edge of [path.left,path.right]){
      const a=edge[0],b=edge[1];
      lines.push({points:edge.map(p=>({x:wx(p.x),z:wz(p.y)})),keep,lift:typeof lift==="function"?lift(path):lift,
        side:(b.x-a.x)*(centre.y-a.y)-(b.y-a.y)*(centre.x-a.x)>0?-1:1});
    }
  }
  return lines;
}

// 선을 구획별로 나눠, 멀리 있는 경계석을 통째로 건너뛸 수 있게 한다.
export function edgingCells(lines,size=96){
  const cells=new Map();
  for(const line of lines){
    let run=null,last=null;
    for(const [i,point] of line.points.entries()){
      const key=Math.floor(point.x/size)+","+Math.floor(point.z/size);
      if(key!==last){
        if(run)run.points.push(point);   // 구획이 바뀌는 점은 앞뒤 구획이 함께 갖는다
        run={points:[point],side:line.side,lift:line.lift,keep:line.keep,closed:false};
        if(!cells.has(key))cells.set(key,[]);
        cells.get(key).push(run);last=key;
      }else run.points.push(point);
    }
    if(line.closed&&line.points.length>2)run.points.push(line.points[0]);
  }
  return [...cells.values()].map(list=>list.filter(line=>line.points.length>1)).filter(list=>list.length);
}
