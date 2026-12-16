import {ITEMS,diningTray} from "./activities.js";
import {freeItemSlot,itemAnimating,validItemSlot} from "./held-items.js";
import {plushItems} from "./plush-items.js";
import {inCoastSpace,seaPoint} from "./region-coordinates.js";
import {atRodRental} from "./coast-rod-rental.js";

export const BAG_SIZE=15, PARK_LOCKER_SIZE=6;
export const wearSlots=["plushHead","plushBack"];
export const portable=kind=>Object.hasOwn(ITEMS,kind)&&!ITEMS[kind].meal&&kind!=="fishingRod";
export const rodInHand=a=>a.secondItem?.kind==="fishingRod"&&a.secondItem.remaining===1;
export const validSavedHand=(p,slot)=>p?.kind==="fishingRod"?slot==="secondItem"&&p.remaining===1:validPacked(p)&&!rentalGear(p.kind);
export const packedBoard={kind:"surfboard",remaining:1,started:0};
export const canPackBoard=a=>inCoastSpace(a)&&Boolean(a.coast)&&a.coast.mode!=="surf";
export const rentalGear=kind=>kind==="surfboard"||kind==="paraglider"||kind==="fishingRod";
export const validPacked=p=>p&&(rentalGear(p.kind)?p.remaining===1:portable(p.kind)&&Number.isInteger(p.remaining)&&p.remaining>0&&p.remaining<=ITEMS[p.kind].uses);
const pack=p=>({kind:p.kind,remaining:p.remaining,started:0});
export function belongings(a){
  return {parkLocker:(Array.isArray(a?.parkLocker)?a.parkLocker:[]).slice(0,PARK_LOCKER_SIZE).filter(p=>validPacked(p)&&!rentalGear(p.kind)).map(pack),bag:(Array.isArray(a?.bag)?a.bag:[]).slice(0,BAG_SIZE).filter(validPacked).map(pack),
    plushHead:Object.hasOwn(plushItems,a?.plushHead)?a.plushHead:null,
    plushBack:a?.plushBack==="paraglider"||Object.hasOwn(plushItems,a?.plushBack)?a.plushBack:null};
}
export function inventoryAction(a,cmd,now,recipient){
  const bag=a.bag??=[],i=cmd.index,slot=cmd.slot,wear=cmd.wear;
  if(cmd.kind==="fishingRod"){
    const packed=bag.findIndex(p=>p.kind==="fishingRod");
    if(cmd.action==="rentRod"||cmd.action==="returnRod"){
      if(!inCoastSpace(a)||a.coast?.mode!=="walk"||a.bus||a.bikeRide||a.seat!=null||a.groundSit||!atRodRental(seaPoint(a)))
        return "영일대 낚싯대 대여소 카운터 앞에서 이용해 주세요.";
      if(cmd.action==="rentRod"){
        if(rodInHand(a)||packed>=0)return "이미 빌린 낚싯대가 있어요.";
        if(bag.length>=BAG_SIZE)return "가방을 한 칸 비워 주세요.";
        a.bag=[...bag,{kind:"fishingRod",remaining:1,started:0}];
      }else{
        if(!rodInHand(a)&&packed<0)return "반납할 낚싯대가 없어요.";
        if(rodInHand(a)){a.secondItem=null;a.fishing=null;}
        if(packed>=0)a.bag=bag.filter(p=>p.kind!=="fishingRod");
      }
      return;
    }
    if(cmd.action==="equipRod"){
      if(rodInHand(a))return;
      if(!Number.isInteger(i)||i!==packed||packed<0)return "가방에서 대여한 낚싯대를 선택해 주세요.";
      if(diningTray(a,now)||itemAnimating(a.secondItem,now))return "오른손을 비운 뒤 낚싯대를 장착해 주세요.";
      const next=bag.slice();
      if(a.secondItem?.remaining){
        if(!portable(a.secondItem.kind))return "오른손을 비운 뒤 장착해 주세요.";
        next[i]=pack(a.secondItem);
      }else next.splice(i,1);
      a.secondItem=pack(bag[i]);a.bag=next;return;
    }
    if(cmd.action==="stowRod"){
      if(rodInHand(a)){
        if(bag.length>=BAG_SIZE)return "낚싯대를 넣을 가방 한 칸이 필요해요.";
        a.bag=[...bag,pack(a.secondItem)];a.secondItem=null;a.fishing=null;
      }
      return;
    }
    return "가방에서 대여한 낚싯대를 선택해 주세요.";
  }
  if(cmd.action==="rentGlider"||cmd.action==="returnGlider"){
    if(cmd.kind!=="paraglider"||!inCoastSpace(a)||a.coast?.mode!=="walk"||a.seat!=null||a.groundSit)
      return "환호공원 대여소 앞에서 이용해 주세요.";
    const packed=bag.findIndex(p=>p.kind==="paraglider"),worn=a.plushBack==="paraglider";
    if(cmd.action==="rentGlider"){
      if(worn||packed>=0)return "이미 대여한 장비가 있어요.";
      if(a.plushBack&&bag.length>=BAG_SIZE)return "등에 멘 물건을 보관할 가방 한 칸이 필요해요.";
      if(a.plushBack)a.bag=[...bag,{kind:a.plushBack,remaining:1,started:0}];
      a.plushBack="paraglider";
    }else{
      if(!worn&&packed<0)return "반납할 패러글라이더가 없어요.";
      if(worn)a.plushBack=null;
      if(packed>=0)a.bag=bag.filter((_,n)=>n!==packed);
    }
    a.coast.paraglider=a.plushBack==="paraglider";
    return;
  }
  if(wear==="plushBack"&&a.coast?.mode==="glide"&&(cmd.action==="wear"||cmd.action==="remove"))
    return "착륙한 뒤 등 장비를 바꿀 수 있어요.";
  if(cmd.action==="deposit"||cmd.action==="withdraw"){
    const locker=a.parkLocker??[];
    if(cmd.action==="deposit"){
      const held=validItemSlot(slot)&&a[slot];
      if(!validPacked(held)||!portable(held.kind)||held.kind!==cmd.kind||held.remaining!==cmd.remaining||itemAnimating(held,now))return "손에 든 물건을 확인해 주세요.";
      if(locker.length>=PARK_LOCKER_SIZE)return "보관함이 가득 찼어요.";
      a.parkLocker=[...locker,pack(held)];a[slot]=null;
    }else{
      const held=locker[i],dest=freeItemSlot(a,now);
      if(!Number.isInteger(i)||!held||held.kind!==cmd.kind||held.remaining!==cmd.remaining)return "보관한 물건을 다시 골라 주세요.";
      if(!dest)return "물건을 받을 손을 비워 주세요.";
      a[dest]=pack(held);a.parkLocker=locker.filter((_,n)=>n!==i);
    }
    return;
  }
  if(cmd.kind==="surfboard"){
    if(!canPackBoard(a))return "포항에서 보드를 탄 상태를 끝낸 뒤 옮길 수 있어요.";
    if(cmd.action==="storeBoard"&&a.coast.board&&!bag.some(p=>p.kind==="surfboard")){
      if(bag.length>=BAG_SIZE)return "가방을 한 칸 비워 주세요.";
      a.bag=[...bag,{...packedBoard}];a.coast.board=false;return;
    }
    if(cmd.action==="unpackBoard"&&!a.coast.board&&Number.isInteger(i)&&bag[i]?.kind==="surfboard"){
      a.bag=bag.filter((_,index)=>index!==i);a.coast.board=true;return;
    }
    return "보드 위치를 다시 확인해 주세요.";
  }
  if(cmd.action==="prize"||cmd.action==="collect"){
    if(!portable(cmd.kind)||cmd.action==="prize"&&!Object.hasOwn(plushItems,cmd.kind)||bag.length>=BAG_SIZE)return "가방을 한 칸 비워 주세요.";
    a.bag=[...bag,{kind:cmd.kind,remaining:ITEMS[cmd.kind].uses,started:0}];return;
  }
  if(cmd.action==="remove"){
    if(!wearSlots.includes(wear)||!a[wear]||a[wear]!==cmd.kind)return "착용한 인형을 다시 선택해 주세요.";
    if(bag.length>=BAG_SIZE)return "가방을 한 칸 비워 주세요.";
    a.bag=[...bag,{kind:a[wear],remaining:1,started:0}];a[wear]=null;
    if(wear==="plushBack"&&a.coast)a.coast.paraglider=false;
    return;
  }
  if(cmd.action==="store"||cmd.action==="give"){
    const held=validItemSlot(slot)&&a[slot];
    if(!validPacked(held)||held.kind!==cmd.kind||held.remaining!==cmd.remaining||itemAnimating(held,now))return "손에 든 물건을 다시 확인해 주세요.";
    if(cmd.action==="give"){
      if(!recipient||Math.hypot(a.x-recipient.x,a.y-recipient.y)>3.6||!!a.up!==!!recipient.up||
        a.bus||recipient.bus||a.bikeRide||recipient.bikeRide||a.bike&&!a.bike.parked||recipient.bike&&!recipient.bike.parked)
        return "친구 곁에 서서 건네 주세요.";
      const dest=freeItemSlot(recipient,now);
      if(!dest)return "친구가 받을 손을 비워야 해요.";
      recipient[dest]=pack(held);
    }else{
      if(bag.length>=BAG_SIZE)return "가방이 가득 찼어요.";
      a.bag=[...bag,pack(held)];
    }
    a[slot]=null;return;
  }
  const selected=bag[i];
  if(!Number.isInteger(i)||!selected||selected.kind!==cmd.kind||selected.remaining!==cmd.remaining)return "가방에서 물건을 다시 선택해 주세요.";
  const next=bag.slice();
  if(cmd.action==="hold"){
    if(rentalGear(selected.kind))return "등에 메는 장비예요.";
    if(!validItemSlot(slot)||diningTray(a,now)||itemAnimating(a[slot],now))return "선택한 손을 비워 주세요.";
    const held=a[slot];
    if(held?.remaining){
      // Only exchange the exact portable item seen by the player. A gift or
      // concurrent change cannot get packed by an old quick-slot request.
      if(!validPacked(held)||!portable(held.kind)||cmd.replaceKind!==held.kind||
        cmd.replaceRemaining!==held.remaining)return "선택한 손을 비워 주세요.";
      next[i]=pack(held);
    }else next.splice(i,1);
    a[slot]=pack(selected);
  }else if(cmd.action==="wear"&&wearSlots.includes(wear)&&(ITEMS[selected.kind]?.plush||selected.kind==="paraglider"&&wear==="plushBack")){
    if(a[wear])next[i]={kind:a[wear],remaining:1,started:0};else next.splice(i,1);
    a[wear]=selected.kind;
    if(wear==="plushBack"&&a.coast)a.coast.paraglider=selected.kind==="paraglider";
  }else return "물건을 다시 선택해 주세요.";
  a.bag=next;
}
