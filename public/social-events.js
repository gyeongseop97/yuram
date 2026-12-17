import {ITEMS,JUMP_MS} from "./activities.js";
import {isCycling} from "./sejong-bike.js";
import {ITEM_SLOTS,itemAnimating} from "./held-items.js";

export const HAND_SPACING=.69;
// Both posed face meshes project just under .60 m along the contact axis.
export const KISS_SPACING=.61;
export const isKiss=id=>typeof id==="string"&&id.startsWith("kiss-");
export const canKiss=(avatar,time)=>Boolean(avatar?.kissReady&&!avatar.groundSit&&avatar.seat==null&&
  !isCycling(avatar)&&!avatar.bus&&!avatar.arcade&&time-(avatar.jump??0)>=JUMP_MS);
export const CLINK_REACH=1.35;
export const TAVERN_CLINK_REACH=2.25;
export function clinkReach(a,b){
  if(a?.coast?.mode!=="table"&&b?.coast?.mode!=="table")return CLINK_REACH;
  const diner=p=>p?.coast?.mode==="table"&&p.coast.tableGlass===true&&Number.isInteger(p.coast.seat);
  return diner(a)&&diner(b)&&a.coast.seat!==b.coast.seat&&Math.floor(a.coast.seat/4)===Math.floor(b.coast.seat/4)?TAVERN_CLINK_REACH:0;
}
export const CLINK_INVITE_MS=15_000;
export const CLINK_LEAD_MS=500;
export const CLINK_DURATION_MS=2_200;

// Namespaced IDs let short, consent-based interactions use the same invitation
// transaction and server clock as a toast. A carry uses the persistent walking link.
export const BUDDY_ACTIONS=Object.freeze({five:"하이파이브",shoulder:"어깨동무",hug:"안아주기",duet:"함께 춤추기"});
export const buddyKind=id=>typeof id==="string"?/^(five|shoulder|hug|duet)-/.exec(id)?.[1]??null:null;
export const isCarry=link=>Boolean(link?.id?.startsWith("carry-"));
export const pairDuration=id=>({duet:3600,shoulder:4400,hug:2900})[buddyKind(id)]??CLINK_DURATION_MS;
export const canBuddy=(avatar,time)=>canKiss(avatar,time)&&avatar.buddyReady===true&&!avatar.umbrella&&!avatar.item&&!avatar.secondItem&&
  !avatar.parkStair&&!avatar.sport&&(!avatar.coast||avatar.coast.mode==="walk"&&!avatar.coast.board&&!avatar.coast.paraglider);

export const CLINK_DRINKS=Object.fromEntries(Object.entries(ITEMS)
  .filter(([,item])=>item.verb==="마시기").map(([kind,item])=>[kind,item.duration]));

export function clinkItemSlot(avatar,time){
  if(!avatar||avatar.groundSit||avatar.seat!=null||time-(avatar.jump??0)<JUMP_MS||avatar.bus||isCycling(avatar)||
    ITEM_SLOTS.some(slot=>itemAnimating(avatar[slot],time)))return null;
  if(avatar.coast?.mode==="table")return avatar.coast.tableGlass===true&&
    (!avatar.coast.tasting||time-avatar.coast.tasting.at>=1500)?"item":null;
  return ITEM_SLOTS.find(slot=>avatar[slot]?.remaining>0&&Object.hasOwn(CLINK_DRINKS,avatar[slot].kind))??null;
}
export const canClink=(avatar,time)=>Boolean(clinkItemSlot(avatar,time));
