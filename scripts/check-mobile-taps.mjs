import assert from "node:assert/strict";
import {bindSceneTouch} from "../public/scene-touch.js";
import {bindMapGestures} from "../public/map-gestures.js";

// Small event harness so the compatibility click can model both PointerEvent
// and the MouseEvent delivered by older touch browsers, including retargeting.
class Node {
  events={}; captured=new Set(); dataset={}; isConnected=true;
  addEventListener(type,fn){(this.events[type]??=[]).push(fn);}
  fire(type,data){
    const e={type,preventDefault(){this.prevented=true;},stopImmediatePropagation(){this.stopped=true;},...data};
    for(const fn of this.events[type]??[]){fn(e);if(e.stopped)break;}
    return e;
  }
  setPointerCapture(id){this.captured.add(id);}
  hasPointerCapture(id){return this.captured.has(id);}
  releasePointerCapture(id){this.captured.delete(id);}
  closest(selector){
    if(selector==="[data-scroll-actions]")return this.scroll;
    if(selector.includes("[data-native-touch]"))return this.native?this:null;
    return this.button&&selector.includes("button")?this:null;
  }
  contains(other){return this===other;}
  getBoundingClientRect(){return {left:10,top:10,width:60,height:40,right:70,bottom:50};}
}
const doc=new Node(),scene=new Node(),shell=new Node(),button=new Node(),other=new Node();
scene.ownerDocument=shell.ownerDocument=doc;
button.button=other.button=true;
let taps=0,walks=0,drags=0,zoom=0;
button.click=()=>taps++;
doc.elementFromPoint=x=>x<10?scene:x<=70?button:other;
const clear=bindSceneTouch(scene,shell,{canTap:()=>true,onBegin(){},onTap:()=>walks++,onDrag:()=>drags++,onPinch:()=>zoom++});
const touch=(pointerId,x=25,at=10)=>({target:button,button:0,pointerType:"touch",pointerId,isPrimary:pointerId===1,
  clientX:x,clientY:22,timeStamp:at});
function down(e){
  doc.fire("pointerdown",e);
  if(e.target===scene)scene.fire("pointerdown",e);
  shell.fire("pointerdown",e);
}
function release(e){doc.fire("pointerup",{...e,timeStamp:e.timeStamp+45});}
function click(e){return doc.fire("click",{isTrusted:true,detail:1,...e});}

down(touch(1));release(touch(1));
assert.equal(taps,1);
assert.ok(click(touch(1)).stopped);
assert.ok(click({...touch(1),pointerType:"mouse",pointerId:0,target:other}).stopped);
assert.ok(!click({...touch(1),isTrusted:false}).stopped);
assert.ok(!click({...touch(1),pointerType:"",detail:0}).stopped);
assert.ok(!click({...touch(3,130),target:other}).stopped);
const mouse={...touch(5),pointerType:"mouse"};
down(mouse);release(mouse);assert.ok(!click(mouse).stopped);
for(let i=0;i<4;i++){down(touch(1));release(touch(1));}
assert.equal(taps,5,"four rapid presses are four taps");
down(touch(2,13));release(touch(2,8));
assert.equal(taps,6,"non-primary finger can drift across the edge");
down(touch(2,69));release(touch(2,72));
assert.equal(taps,6,"do not switch to the neighbouring button");
down(touch(2));doc.fire("pointermove",touch(2,60));release(touch(2));
assert.ok(click(touch(2)).stopped);
button.scroll={scrollTop:0,scrollLeft:0};
down(touch(2));button.scroll.scrollLeft=12;release(touch(2));
button.scroll=null;
down(touch(2));button.dataset.actionTarget="new item";release(touch(2));
button.native=true;down(touch(2));release(touch(2));button.native=false;
down(touch(2));doc.fire("pointercancel",touch(2));release(touch(2));
down(touch(2));clear();release(touch(2));
down(touch(2));button.isConnected=false;release({...touch(2),target:doc});button.isConnected=true;
assert.equal(taps,6,"no action on swipe, item change, hold control, cancel or removal");
const game=(id,x)=>({...touch(id,x),target:scene});
down(game(2,20));release(game(2,22));assert.equal(walks,1,"lost button cannot block the scene");
down(game(1,20));down(game(2,65));doc.fire("pointermove",game(2,90));
release(game(2,90));release(game(1,20));assert.equal(zoom,1);assert.equal(walks,1);
down(game(1,20));doc.fire("pointermove",game(1,51));release(game(1,51));
assert.equal(drags,1);assert.equal(walks,1);
down(game(1,20));down(touch(2));release(touch(2));release(game(1,20));
assert.equal(taps,7);assert.equal(walks,1,"button tap must not send the walker to a new destination");

let selected=0;
const map=new Node();map.ownerDocument=new Node();
bindMapGestures(map,{getView:()=>null,setView(){},onTap(){selected++;}});
map.fire("pointerdown",touch(1,25));map.ownerDocument.fire("pointerup",touch(1,34,520));
map.fire("pointerdown",touch(1,25));map.ownerDocument.fire("pointerup",touch(1,50,110));
map.fire("pointerdown",touch(1));map.fire("pointerdown",touch(2,43));
map.ownerDocument.fire("pointerup",touch(2,43,100));map.ownerDocument.fire("pointerup",touch(1,25,130));
assert.equal(selected,1,"map accepts a slightly slow tap, not a swipe or pinch");
