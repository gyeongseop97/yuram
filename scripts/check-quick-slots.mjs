import assert from "node:assert/strict";
import {slotItems,slotAction,arrangeSlots,slotKey} from "../public/quick-slots.js";
import {inventoryAction} from "../public/walk-inventory.js";

const now=Date.now(),bag=["coffee","fishingRod","riceCake","cake","surfboard","sparkler","paraglider","highball","churu","triangleRice","wine","coffee"]
  .map(kind=>({kind,remaining:1,started:0}));
const player={bag},items=slotItems(player);
assert.equal(items.get("coffee").count,2);
const layout=arrangeSlots([],items);
assert.equal(layout.length,10);
assert.equal(layout[9],"triangleRice");
const use=i=>inventoryAction(player,slotAction(player,slotItems(player).get(layout[i]),now),now);
assert.equal(use(0),undefined);
assert.equal(player.item.kind,"coffee");
assert.deepEqual(arrangeSlots(layout,slotItems(player)),layout);
assert.equal(use(1),undefined);
assert.equal(player.secondItem.kind,"fishingRod");
assert.equal(slotAction(player,slotItems(player).get("fishingRod"),now).use,"secondItem");
const swap=slotAction(player,slotItems(player).get("cake"),now);
const before=JSON.stringify(player);
assert(inventoryAction(player,{...swap,replaceKind:"wine"},now));
assert.equal(JSON.stringify(player),before);
assert.equal(inventoryAction(player,swap,now),undefined);
assert.equal(player.item.kind,"cake");
assert.equal(player.secondItem.kind,"fishingRod");
assert.equal(player.bag.filter(p=>p.kind==="coffee").length,2);
assert(slotAction(player,items.get("surfboard"),now).error);
assert.equal(use(6),undefined);
assert.equal(player.plushBack,"paraglider");
assert.equal(use(6),undefined);
assert.equal(player.plushBack,null);
player.item=null;
assert.equal(use(9),undefined);
assert.equal(player.item.kind,"triangleRice");
const target={closest:()=>null};
for(const prefix of ["Digit","Numpad"])for(let i=0;i<10;i++){
  const event={code:prefix+i,target};
  assert.equal(slotKey(event),(i+9)%10);
  for(const modifier of ["isComposing","repeat","altKey","metaKey","ctrlKey","shiftKey","defaultPrevented"])
    assert.equal(slotKey({...event,[modifier]:true}),-1);
  assert.equal(slotKey({...event,target:{closest:()=>true}}),-1);
}
console.log("Quick slots retain assignments across bag changes and respect equipment, actions and input focus.");
