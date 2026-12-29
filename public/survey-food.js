import {counters} from "./survey-doors.js";
import {tradeName} from "./survey-frontages.js";

const cafe=["coffee","icedAmericano","greenLatte","cake"];
const menus={
 6:["cake","churros","crepe","coffee"],7:cafe,38:cafe,9:["parfait","bingsu","fruitMochi"],
 44:["friedChicken","beer","highball"],45:["ssambap","coldNoodles","sikhye"],
 46:["stationBurger","friedChicken","icedAmericano"],47:["triangleRice","cupNoodles","icedAmericano"]
};
// Keep stable objects while a menu is open. Client and server use the
// same positions and stock, independent of model LOD or district streaming.
const bins=new Map(),cell=x=>Math.floor(x/12),key=(x,y)=>x*4096+y;
for(const [id,x,y] of counters){
 const stock=menus[id],name=tradeName(id),k=key(cell(x),cell(y));
 if(!bins.has(k))bins.set(k,[]);
 bins.get(k).push({x,y,name,kind:stock[0],stock,actionLabel:name+" 메뉴"});
}
export function surveyMenu(p,visible,kind){
 let best=null,gap=kind?3.15**2:2.55**2;
 const u=cell(p.x),v=cell(p.y);
 for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
   const list=bins.get(key(u+i,v+j));
   if(!list)continue;
   for(const shop of list){
     const d=(shop.x-p.x)**2+(shop.y-p.y)**2;
     if(d>=gap||kind&&!shop.stock.includes(kind)||visible&&!visible(p,shop))continue;
     best=shop;gap=d;
   }
 }
 return best;
}
