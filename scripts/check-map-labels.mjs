import assert from "node:assert/strict";
import {bindMapLabels} from "../public/map-labels.js";

let queued=null;
globalThis.requestAnimationFrame=fn=>{queued=fn;return 1;};
globalThis.getComputedStyle=()=>({fontFamily:"sans-serif"});
function flush(){const draw=queued;queued=null;draw?.();}
function mockMap(mini=false){
  const nodes=[],filter={value:"all"};
  const ownerDocument={
    getElementById:()=>filter,
    createElement:()=>({getContext:()=>({measureText:text=>({width:text.length*12})})}),
    createElementNS:(_,type)=>{
      const attrs=new Map();
      return {type,attrs,setAttribute:(key,value)=>attrs.set(key,value),
        toggleAttribute:(key,on)=>on?attrs.set(key,""):attrs.delete(key)};
    }
  };
  const map=bindMapLabels({ownerDocument,style:{setProperty(){}},clientWidth:124},{append:node=>nodes.push(node)},{mini});
  function add(x,y,name,category,priority,options={}){
    const mark={hidden:false,hasAttribute:key=>key==="data-map-place",getAttribute:()=>name,closest(){return this.hidden;}};
    map.add(mark,{x,y,name,priority},category,options);
    return mark;
  }
  const shown=type=>nodes.filter(n=>n.type===type&&!n.attrs.has("hidden"));
  const names=()=>shown("text").map(n=>n.textContent);
  const view=(span)=>{map.setView({}, {x:0,y:0,w:span,h:span},false,400,400);flush();};
  return {map,filter,add,shown,names,view};
}
{
  const {map,filter,add,shown,names,view}=mockMap();
  add(100,100,"골목 상점","shop");
  add(250,250,"산책로","activity",2);
  const main=add(165,205,"두류공원","park",4);
  add(165,205,"두류공원","stamp");
  map.setPlayer({x:165,y:205});
  view(12000);
  assert.deepEqual(names(),["두류공원"]);
  assert.equal(shown("rect").length,1);
  view(1600);
  assert.deepEqual(names(),["산책로","두류공원"]);
  view(400);
  assert.deepEqual(names(),["골목 상점","산책로","두류공원"]);
  for(const node of shown("text"))assert.equal(node.attrs.get("data-map-place"),node.textContent);
  main.hidden=true;
  filter.value="shop";
  view(1200);
  assert.equal(shown("rect").length,0);
  assert.ok(names().includes("골목 상점"));
}
{
  // A congested plaza must drop low priority labels before losing the landmark.
  const {add,view,shown,names,map}=mockMap();
  for(let i=0;i<70;i++)add(175+i%18,179+i%24,"안내 "+i,"shop");
  add(185,185,"두류공원","park",4);
  map.setPlayer({x:185,y:185});
  view(400);
  assert.ok(names().includes("두류공원"));
  assert.ok(names().length>1&&names().length<20);
  const boxes=[{left:172,right:198,top:156,bottom:198}];
  for(const node of shown("text")){
    const x=node.attrs.get("x"),y=node.attrs.get("y");
    const box={left:x-1,right:x+node.textContent.length*12+1,top:y-11,bottom:y+3};
    for(const b of boxes)assert.ok(box.left>b.right||box.right<b.left||box.top>b.bottom||box.bottom<b.top);
    boxes.push(box);
  }
}
{
  const {add,view,names}=mockMap();
  add(1000,1000,"포항역 광장","railway");
  add(1000,3000,"서울역","railway");
  add(1000,5000,"월정교","heritage");
  add(1000,7000,"수성못","park");
  view(12000);
  assert.deepEqual(names(),["포항역","서울역","월정교","수성못"]);
}
{
  const {add,names,map}=mockMap(true);
  for(let i=0;i<30;i++)add(-38+i*3,38,"상점"+i,"shop");
  add(0,0,"수성못","park");
  add(0,-32,"부두","activity");
  map.setPlayer({x:0,y:0},126);flush();
  assert.ok(names().includes("수성못"));
  assert.ok(names().length>1&&names().length<=3);
  map.setPlayer({x:.08,y:.1},126);
  assert.equal(queued,null);
  map.setPlayer({x:500,y:500},126);flush();
  assert.equal(names().length,0);
}
console.log("Map labels passed: priorities, navigation links, filters, dense collisions, 4 cities and mini follow.");
