import {ITEMS} from "./activities.js";
import {fishSpecies} from "./sea-fishing.js";
import {inCoastSpace,inGyeongjuSpace,inDaeguSpace} from "./region-coordinates.js";

export const cities={seoul:"서울",pohang:"포항",gyeongju:"경주",daegu:"대구"};
export const cityOf=p=>inDaeguSpace(p)?"daegu":inCoastSpace(p)?"pohang":inGyeongjuSpace(p)?"gyeongju":"seoul";
const currency=new Intl.NumberFormat("ko-KR");
export const won=value=>currency.format(value)+"원";
export const initialCash=30000;
const prices={
  flatMandu:2900,spicyRice:3400,coldNoodles:4800,
  coffee:1800,icedAmericano:2400,blueSlush:2200,greenLatte:3200,churros:2100,
  cheese:1700,friedChicken:4700,crepe:2700,parfait:2700,beer:3300,cannedBeer:2400,cupNoodles:1400,
  sparkler:1000,churu:900,yakgwa:1200,cake:3100,bingsu:3800,triangleRice:1200,
  fruitMochi:2100,stationBurger:4400,riceCake:1600,ssambap:2100,hwangnamBread:1500,
  sikhye:1800,beopju:4200,makgeolli:3200,wine:4300,fruitWine:3700,highball:3800,
  hotteok:1300,bungeoppang:1200,bungeoppangCustard:1400
};
export function shopPrice(kind){
  if(!Object.hasOwn(ITEMS,kind))return 0;
  return ITEMS[kind].plush?6500:prices[kind]??0;
}
export function fishPrice({name,size}){
  const species=fishSpecies.find(s=>s.name===name);
  if(!species||!Number.isInteger(size)||size<species.min||size>species.max)return 0;
  const sizeBonus=(size-species.min)/(species.max-species.min);
  return Math.round((450+size*22+size**2*(.3+sizeBonus*2.9))/50)*50;
}
export const fishCapacity=24;
