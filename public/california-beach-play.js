import {beachPoolGates,beachServiceAt,inCaliforniaBeach} from "./california-beach-layout.js";
import {beachWaterAt,beachRiver,riverOffset} from "./california-beach-water.js";
import {gyeongjuPoint,localGyeongju} from "./region-coordinates.js";
import {swimwearOptions} from "./beach-swimming.js";

export function playerWater(player,clock){
  if(!player||player.bus||player.bikeRide||player.bike&&!player.bike.parked||player.seat!=null)return null;
  return beachWaterAt(localGyeongju(player),clock);
}
export const inSwimmingDepth=water=>water?.kind==="wave"&&water.depth-water.level>.53;
export function beachAppearance(player,clock){
  if(!inCaliforniaBeach(localGyeongju(player)))return player;
  const water=playerWater(player,clock);
  return {...player,beachSuit:player.beachGear?.suit??null,beachSwimming:inSwimmingDepth(water)};
}
const entryPoints={wave:{x:6331,z:272},river:{x:6299,z:239},kids:{x:6369,z:266}};
const poolLabels={wave:"파도풀 들어가기",river:"유수풀 튜브 타기",kids:"조약돌풀 들어가기"};
export function createBeachControls({me,available,time,changed,toast,setActivity,walkTo,sound,reset}){
  const get=id=>document.getElementById(id),changing=get("cb-changing"),choices=get("beach-suits");
  function nearby(){
    if(!available()||!inCaliforniaBeach(localGyeongju(me)))return null;
    const water=playerWater(me,time());
    if(water)return {water};
    const service=beachServiceAt(me);
    if(service)return {service};
    const q=localGyeongju(me),pool=beachPoolGates.find(s=>Math.hypot(q.x-s.gate.x,q.z-s.gate.z)<4.9);
    return pool?{pool}:null;
  }
  function gear(delta){
    me.beachGear={...me.beachGear,...delta};changed();
  }
  const title=get("cb-changing-title"),vest=get("cb-rent-vest"),returnSuit=get("cb-return-suit");
  function showGear(){
    const rental=nearby()?.service?.type==="rental";
    title.textContent=rental?"종합대여소":"여울빛 워터파크 탈의실";
    vest.hidden=!rental;returnSuit.hidden=!rental||!me.beachGear?.rentedSuit;
    vest.textContent=me.beachGear?.vest?"구명조끼 반납":"구명조끼 대여";
    for(const b of choices.children){
      b.hidden=rental&&!b.dataset.suit;
      b.disabled=!rental&&Boolean(b.dataset.suit)&&!me.beachGear?.rentedSuit;
      b.setAttribute("aria-pressed",String(b.dataset.suit===(me.beachGear?.suit??"")));
    }
  }
  vest.onclick=()=>{if(nearby()?.service?.type!=="rental")return;gear({vest:!me.beachGear?.vest});sound.clink();showGear();};
  returnSuit.onclick=()=>{if(nearby()?.service?.type!=="rental")return;gear({suit:null,rentedSuit:false});showGear();};
  for(const [id,label] of [[null,"평상복"],...Object.entries(swimwearOptions).map(([k,v])=>[k,v.name])]){
    const b=document.createElement("button");b.type="button";b.className="quiet";b.textContent=label;b.dataset.suit=id??"";
    b.onclick=()=>{
      const type=nearby()?.service?.type;
      if(type==="rental"&&id){gear({suit:id,rentedSuit:true});sound.clink();showGear();toast(label+"을 대여해 입었어요.");}
      else if(type==="changing"&&(!id||me.beachGear?.rentedSuit)){gear({suit:id});changing.close();}
    };
    choices.append(b);
  }
  get("cb-changing-close").onclick=()=>changing.close();
  get("waterpark-action").onclick=()=>{
    const v=nearby();if(!v)return;
    if(v.pool){walkTo(gyeongjuPoint(entryPoints[v.pool.id]));return;}
    if(v.water){
      let exit=beachPoolGates.find(s=>s.id===v.water.kind).gate;
      if(v.water.kind==="river"){
        const p=localGyeongju(me);
        const distance=q=>(q.x-p.x)**2+(q.z-p.z)**2;
        const bend=beachRiver.reduce((best,q)=>distance(q)<distance(best)?q:best);
        exit=riverOffset(bend,bend.half+1.25);
      }
      walkTo(gyeongjuPoint(exit));return;
    }
    if(["rental","changing"].includes(v.service.type)){
      showGear();
      reset();changing.showModal();
    }
  };
  get("waterpark-splash").onclick=()=>{
    if(!nearby()?.water||time()-(me.beachSplash??0)<1350)return;
    me.beachSplash=time();sound.splash();changed();
  };
  return {update(){
    const v=nearby();
    const label=v?.water?"풀 밖으로 나오기":v?.pool?poolLabels[v.pool.id]:v?.service?.type==="changing"?"수영복 갈아입기":
      v?.service?.type==="rental"?"수영복·구명조끼 대여 및 반납":null;
    setActivity("waterpark-action",label);
    setActivity("waterpark-splash",v?.water?"물 튀기기":null,time()-(me.beachSplash??0)<1350);
    if(changing.open&&!["changing","rental"].includes(v?.service?.type))changing.close();
  }};
}
