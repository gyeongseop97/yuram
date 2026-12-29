import {doors,signNames} from "./daegu-shop-index.js";

// Use the sign itself as the menu key, so each branch has the same speciality.
const coffee=["coffee","icedAmericano","greenLatte","cake"],bread=["cake","coffee","churros","crepe"];
const snacks=["spicyRice","flatMandu","triangleRice","sikhye"];
export const menus={
  "하루마트":["triangleRice","cupNoodles","icedAmericano"],
  "ONDO²":coffee,"앞산커피":coffee,"이곡커피":coffee,"초록커피":coffee,
  "파도제과점":bread,"오월제과":bread,"아침카페":["icedAmericano","stationBurger","coffee","cake"],
  "달다방":["sikhye","bingsu","yakgwa","greenLatte"],"쌍화커피":["coffee","yakgwa","riceCake"],
  "오후 네시":["greenLatte","blueSlush","parfait","fruitMochi"],"은행나무":["greenLatte","sikhye","yakgwa"],
  "노을떡볶이":snacks,"청춘분식":snacks,"정성김밥":["triangleRice","flatMandu","spicyRice","cupNoodles"],
  "바삭만두":["flatMandu","spicyRice","sikhye"],"새벽냉면":["coldNoodles","flatMandu","sikhye"],
  "동네반찬":["ssambap","triangleRice","riceCake"],"도원갈비":["ssambap","coldNoodles","beer"],
  "골목식당":["ssambap","flatMandu","coldNoodles","makgeolli"],
  "달빛포차":["friedChicken","flatMandu","beer","highball"],"따끈국수":["cupNoodles","flatMandu","triangleRice"]
};
const cells=new Map(),cell=n=>Math.floor(n/10),id=(x,y)=>x*8192+y;
let count=0;
for(const [u,v,i,yaw] of doors){
  const name=signNames[i],stock=menus[name];if(!stock)continue;
  const x=50000+u*.1,y=40000+v*.1,key=id(cell(x),cell(y));
  if(!cells.has(key))cells.set(key,[]);
  cells.get(key).push({x,y,name,kind:stock[0],stock,actionLabel:name+" 메뉴",heading:(yaw+540)%360});
  count++;
}
export function visitCounters(fn){for(const list of cells.values())for(const p of list)fn(p);}
export const shopCount=count;
export function localCounters(p,visit){
  const x=cell(p.x),y=cell(p.y);
  for(let i=x-1;i<=x+1;i++)for(let j=y-1;j<=y+1;j++){
    const list=cells.get(id(i,j));
    if(list)for(const s of list)if(visit(s))return true;
  }
  return false;
}
export function closestMenu(p,visible){
  let best=null,gap=2.55**2;
  localCounters(p,s=>{
    const d=(s.x-p.x)**2+(s.y-p.y)**2;
    if(d<gap&&visible(p,s)){best=s;gap=d;}
  });
  return best;
}
export function nearbyStock(p,kind){
  return localCounters(p,s=>s.stock.includes(kind)&&(s.x-p.x)**2+(s.y-p.y)**2<3.15**2);
}