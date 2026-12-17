// Each design is unlocked once per travel wallet. Dyes are always free.
import {shops} from "./shopping-street.js";
export const apparel={
  outfit:{label:"상의",color:"topColor",items:[
    ["tee","반팔 티셔츠"],["shirt","셔츠"],["knit","니트"],["hoodie","후드티"],
    ["sailor","마린 세일러",4800],["anorak","하프집업 아노락",5700],["baseball","야구 저지",5400],
    ["suit","정장"],["school","교복"],
    ["shorts","반바지 세트"],["overalls","멜빵바지"],["dress","원피스"],["hanbok","한복"]]},
  pants:{label:"하의",color:"pantsColor",items:[
    ["straight","일자 바지"],["slim","스키니"],["wide","와이드 팬츠",3800],["jogger","조거 팬츠",3500]]},
  outer:{label:"외투",color:"outerColor",items:[
    ["none","벗기"],["coat","롱 코트"],["jacket","재킷"],["puffer","패딩"],["varsity","야구점퍼"],["cardigan","가디건",5100],["bomber","봄버 재킷",6900]]},
  headwear:{label:"모자",items:[["none","벗기"],["cap","볼캡",2100],["bucket","버킷햇",2700]]},
  back:{label:"등",items:[["none","내려놓기"],["daypack","트래블 백팩",4700],["satchel","메신저백",3500]]},
  shoes:{label:"신발",color:"shoesColor",items:[["auto","기본 신발"],["trainer","러닝화",3900],["boot","워커 부츠",4400]]},
  hair:{label:"헤어",color:"hairColor",items:[
    ["curtain","커튼 가르마",3000],["layered","레이어드 컷",3900],["doublebun","로우 땋은 번",4300],
    ["short","짧은 머리"],["crop","스포츠 머리"],["parted","가르마 머리"],["curly","곱슬머리"],
    ["bob","단발"],["long","긴 머리"],["wavy","긴 웨이브"],["ponytail","포니테일"],
    ["twintails","양갈래"],["braids","땋은 머리"],["bun","양쪽 올림머리"],["topknot","똥머리"]]}
};
export const catalog=Object.entries(apparel).flatMap(([slot,{items}])=>items.map(([id,name,price=0])=>({
  slot,id,sku:slot+"/"+id,name,price,store:slot==="hair"?"hair":"fashion"
})));
export const owned=(state,item)=>!item.price||!!state.wardrobe?.includes(item.sku);
export function checkout(state,cmd,{city,position,debit}){
  const {skus}=cmd;
  if(!Array.isArray(skus)||!skus.length||skus.length>6)throw Error("구매할 디자인을 확인해 주세요.");
  const items=skus.map(sku=>catalog.find(p=>p.sku===sku));
  if(items.some(p=>!p||owned(state,p))||new Set(items.map(i=>i.slot)).size!==items.length)
    throw Error("이미 보유했거나 구입할 수 없는 디자인이에요.");
  const shop=shops[city]?.find(s=>s.kind===items[0].store&&Math.hypot(position.x-s.x,position.y-s.y)<=3.4);
  if(!shop||items.some(i=>i.store!==shop.kind)||position.bus||position.bikeRide||position.daeguRide)throw Error("해당 매장 앞에서 구매해 주세요.");
  const total=items.reduce((n,i)=>n+i.price,0);
  debit(total,shop.name+" · "+items[0].name+(items.length>1?" 외 "+(items.length-1)+"종":""));
  (state.wardrobe??=[]).push(...skus);
  return shop.name+" · "+items.length+"종 구매 완료";
}
