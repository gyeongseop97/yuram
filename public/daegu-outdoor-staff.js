import {daeguPoint,localDaegu} from "./region-coordinates.js";
import {kiosks} from "./daegu-art-kiosks.js";
import {retail,cafe} from "./daegu-fronts.js";
import {carRentals} from "./daegu-car.js";
import {parkPoint} from "./daegu-pools.js";
import {riverCafe,cafeBarista,cafeInside} from "./daegu-river-cafe.js";

const counters=[
  ["overalls","#267060","bun","따뜻한 호떡 드세요!"],
  ["shirt","#795842","parted","오늘도 고생 많았어요."],
  ["knit","#da5353","ponytail","시원한 커피 어때요?"],
  ["tee","#267060","curly","기차 타기 전에 들러요!"],
  ["shirt","#69caca","bob","호수 보며 쉬었다 가세요."],
  ["overalls","#b35439","crop","갓 튀긴 치킨이에요! 강 쪽 잔디밭에 돗자리를 펴 보세요."]
];
const shopLooks={
  cafe:["overalls","#795842","crop","커피 한 잔 하실래요?"],
  fashion:["jacket","#a28bdb","wavy","옷 한번 입어 보세요!"],
  hair:["shirt","#252d38","bun","어떤 머리가 좋을까요?"],
  furniture:["overalls","#b97950","parted","집에 놓을 가구 보세요!"]
};
const rental=["shirt","#20457a","parted","어떤 차로 드릴까요?"];
const heading=(x,z)=>Math.atan2(x,-z)*180/Math.PI;
function posts(){
  const list=[];
  function add(name,p,nx,nz,out,tangent,[outfit,color,hair,line],hat){
    const x=p.x+nx*out+nz*tangent,z=p.z+nz*out-nx*tangent;
    const woman=["bun","bob","ponytail","wavy","long"].includes(hair),i=list.length;
    const look={outfit,hair,topColor:color,eyes:["soft","round","gentle","bright"][i%4],
      hairColor:["dark","black","chestnut","brown"][i%4],headwear:hat,pantsColor:"#252d38"};
    list.push({name,line,rest:heading(nx,nz),actor:{...daeguPoint({x,z}),look,
      character:woman?"woman":"man",heading:0,stepping:false,running:false,wave:0}});
  }
  for(const [i,b] of kiosks.entries()){
    const dx=b.front==="e"?1:b.front==="w"?-1:0;
    add(b.name,b,dx,dx?0:1,1.11,-.82,counters[i]);
  }
  for(const f of [cafe,...retail]){
    const outfit=f===retail[3]?["tee","#252d38","curtain","신상 보러 오세요!"]:shopLooks[f.kind];
    add(f.name,f.wall,f.nx,f.nz,1.06,1.62,outfit);
  }
  for(const [i,lot] of carRentals.entries()){
    const a=lot.heading*Math.PI/180,nx=lot.side*Math.cos(a),nz=lot.side*Math.sin(a);
    const look=i%2?rental:["shirt","#20457a","bob","이쪽에서 차를 빌릴 수 있어요."];
    add(lot.name,lot,nx,nz,2.28,-1.34*lot.side,look);
  }
  add("두류워터파크",parkPoint(4.4,2.26),-.65,-.76,0,0,["tee","#da5353","short","수영장은 양쪽에 있어요!"],"cap");
  add("인라인스케이트장",{x:-2979,z:2628},.91,.41,1.11,1.02,["tee","#699cf1","ponytail","인라인 타고 한 바퀴 어때요?"],"cap");
  add(riverCafe.name,cafeBarista,0,1,0,0,["overalls","#426459","bun","어서 오세요! 창가 자리가 시원해요."]);
  return list;
}

// These are local greeters. They never enter pathfinding, road traffic or
// the multiplayer roster. The closest door has the floor for one greeting.
export function createStreetStaff(parent,walkerModels,surface,chatTexture){
  const stations=posts(),active=new Set(),spare=[];
  let nextGreeting=0;
  function release(post){
    const {model}=post;
    walkerModels.clearChat?.(model);
    model.group.visible=false;
    post.model=post.actor.chat=post.actor.gesture=null;
    active.delete(post);
    spare.push(model);
  }
  return (state,indoor)=>{
    const {me,clock}=state;
    if(indoor){
      for(const post of active)release(post);
      return;
    }
    let nearest=null,best=3.75**2;
    for(const post of stations){
      const {actor}=post,dx=me.x-actor.x,dz=me.y-actor.y;
      post.distance=dx*dx+dz*dz;
      if(post.model&&post.distance>31**2)release(post);
      if(post.distance<best){
        nearest=post;best=post.distance;
      }
    }
    if(nearest&&!nearest.greeted&&clock>=nextGreeting&&!me.daeguRide){
      nearest.greeted=true;
      nearest.actor.gesture={kind:"wave",at:clock};
      nearest.actor.chat={id:nearest.name+clock,text:nearest.line,at:clock};
      nextGreeting=clock+6500;
    }
    for(const post of stations){
      const {actor,distance}=post;
      if(!post.model){
        if(distance>28**2)continue;
        const model=post.model=spare.pop()??walkerModels.create(0x20457a,null,null,"street-"+post.name);
        if(model.group.parent!==parent)parent.add(model.group);
        model.group.name=post.name+" 안내";
        post.floor=surface(actor)+(cafeInside(localDaegu(actor))?.04:0);post.last=null;active.add(post);
      }
      if(post.last!==null&&clock>=post.last&&clock-post.last<(distance>14**2?165:distance>7**2?75:0))continue;
      const dt=Math.max(.001,Math.min(.25,(clock-(post.last??clock))/1000));
      post.last=clock;
      actor.heading=distance<6**2&&distance>.16?heading(me.x-actor.x,me.y-actor.y):post.rest;
      const {model}=post;
      walkerModels.update(model,actor,{clock,now:clock,delta:dt,turnEase:1-Math.exp(-5*dt),
        floor:post.floor,chatTexture});
      walkerModels.setDistant?.(model,distance>11**2);
      if(model.chatSprite)model.chatSprite.position.set(0,1.54,0);
    }
  };
}
