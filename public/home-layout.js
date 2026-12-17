// Same floor coordinates in the scene, editor and server. r counts quarter turns
// around +Y, so the front of a chair at r=0 points toward the entrance (+Z).
export const playerRadius=.26;
export const baseKinds=["sofa","table","bed","lamp"];
export const pieces={
  sofa:{name:"소파",w:2.6,d:1.05,x:-.35,z:-2.25,r:0},
  table:{name:"거실 테이블",w:1.35,d:.8,x:-.35,z:-.6,r:0},
  bed:{name:"침대",w:1.6,d:2.15,x:3.45,z:-2.35,r:0},
  lamp:{name:"장스탠드",w:.55,d:.55,x:1.55,z:-2.85,r:0},
  cabinet:{name:"원목 수납장",w:1.5,d:.52,x:-4.55,z:-1.85,r:1},
  cooler:{name:"냉장고",w:.85,d:.85,x:4.35,z:1.3,r:3},
  rug:{name:"패턴 러그",w:3.4,d:2.4,x:-.35,z:-.9,r:0,flat:true},
  plant:{name:"몬스테라",w:.76,d:.76,x:-2.45,z:-2.85,r:0},
  desk:{name:"원목 책상",w:1.4,d:.72,x:-4.45,z:.25,r:1},
  chair:{name:"패브릭 안락의자",w:.94,d:.94,x:-3.35,z:.25,r:3},
  shelf:{name:"여행 책장",w:1.2,d:.42,x:4.6,z:-.15,r:3},
  radio:{name:"레코드 플레이어",w:1.2,d:.56,x:-4.5,z:2.5,r:1}
};
const halfW=5,halfD=4,epsilon=1e-8;
const entry={x:0,z:3,w:2.4,d:2};
const owned=home=>[...baseKinds,...(home?.furniture??[])];
const copy=({kind,x,z,r})=>({kind,x,z,r});

function bounds({x,z,r,kind}){
  const {w,d}=pieces[kind];
  return r%2?{x,z,w:d,d:w}:{x,z,w,d};
}
function overlaps(a,b){
  return Math.abs(a.x-b.x)<(a.w+b.w)/2-epsilon && Math.abs(a.z-b.z)<(a.d+b.d)/2-epsilon;
}
function placementIssue(item,others){
  const box=bounds(item);
  if(Math.abs(box.x)+box.w/2>halfW+epsilon||Math.abs(box.z)+box.d/2>halfD+epsilon)
    return "가구를 벽 안쪽에 놓아 주세요.";
  if(pieces[item.kind].flat)return "";
  if(overlaps(box,entry))return "현관 앞은 손님이 들어오도록 비워 주세요.";
  if(others.some(other=>!pieces[other.kind].flat&&overlaps(box,bounds(other))))
    return "가구가 겹쳐요. 조금 더 옮겨 주세요.";
  return "";
}

export function layoutIssue(home,layout){
  const inventory=new Set(owned(home));
  if(!Array.isArray(layout)||layout.length!==inventory.size)return "보유한 가구를 모두 놓아 주세요.";
  const placed=[];
  for(const item of layout){
    if(!item||!inventory.delete(item.kind)||!Object.hasOwn(pieces,item.kind))return "보유한 가구를 확인해 주세요.";
    if(!Number.isFinite(item.x)||!Number.isFinite(item.z)||!Number.isInteger(item.r)||item.r<0||item.r>3)
      return "위치와 방향을 확인해 주세요.";
    const error=placementIssue(item,placed);
    if(error)return error;
    placed.push(item);
  }
  return "";
}
export const validLayout=(home,layout)=>!layoutIssue(home,layout);

// Old houses start furnished. For purchases, prefer the original spot, then
// the nearest free spot along an existing edge. Never move already placed items.
function placeNew(kind,layout){
  const item=copy({...pieces[kind],kind});
  if(!placementIssue(item,layout))return item;
  const obstacles=[entry,...layout.filter(p=>!pieces[p.kind].flat).map(bounds)];
  for(const r of [item.r,(item.r+1)%4]){
    const {w,d}=bounds({...item,r});
    const xs=[item.x,-halfW+w/2,halfW-w/2],zs=[item.z,-halfD+d/2,halfD-d/2];
    for(const b of obstacles){
      xs.push(b.x-(w+b.w)/2,b.x+(w+b.w)/2);
      zs.push(b.z-(d+b.d)/2,b.z+(d+b.d)/2);
    }
    let best,nearest=Infinity;
    for(const x of xs)for(const z of zs){
      const dist=(x-item.x)**2+(z-item.z)**2;
      const candidate={kind,x,z,r};
      if(dist<nearest&&!placementIssue(candidate,layout)){
        nearest=dist;best=candidate;
      }
    }
    if(best)return best;
  }
  throw Error("가구를 놓을 자리가 부족해요. 먼저 집을 정리해 주세요.");
}
export function defaultLayout(home){
  const layout=home?.layout?.map(copy)??[];
  for(const kind of owned(home)){
    if(!layout.some(item=>item.kind===kind))layout.push(placeNew(kind,layout));
  }
  return layout;
}

export function canStand(layout,x,z){
  if(!Number.isFinite(x)||!Number.isFinite(z)||Math.abs(x)>halfW-playerRadius||Math.abs(z)>halfD-playerRadius)return false;
  for(const item of layout){
    const p=pieces[item.kind];
    if(p.flat)continue;
    const dx=Math.max(0,Math.abs(x-item.x)-(item.r%2?p.d:p.w)/2);
    const dz=Math.max(0,Math.abs(z-item.z)-(item.r%2?p.w:p.d)/2);
    if(dx*dx+dz*dz<playerRadius*playerRadius-epsilon)return false;
  }
  return true;
}
