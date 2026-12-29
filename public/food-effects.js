import {ITEMS} from "./activities.js";

export const foodStats={move:"이동 속도",swim:"수영 속도",cycle:"자전거 속도",bite:"물고기 접근 속도",reel:"릴 감는 속도"};
const recipe=(name,seconds,bonus)=>({name,duration:seconds*1000,bonus});
const recipes={
  flatMandu:recipe("바삭한 한입",190,{cycle:11}),
  spicyRice:recipe("매콤한 활력",175,{move:11}),
  coldNoodles:recipe("시원한 육수",225,{move:8,cycle:8}),
  coffee:recipe("각성",180,{move:15}),
  icedAmericano:recipe("급속 각성",150,{move:18}),
  greenLatte:recipe("차분한 집중",240,{bite:20,reel:10}),
  blueSlush:recipe("파도 타기",180,{swim:20}),
  sikhye:recipe("갈증 해소",240,{cycle:12,swim:10}),

  churros:recipe("바삭한 발걸음",120,{move:10}),
  crepe:recipe("달콤한 질주",180,{cycle:14}),
  cupNoodles:recipe("뜨끈한 한 끼",240,{reel:18}),
  cheese:recipe("고소한 유혹",150,{bite:20}),
  friedChicken:recipe("강바람 한입",240,{move:8,cycle:12}),
  sashimi:recipe("바다의 감각",240,{bite:35}),
  grilledClam:recipe("힘찬 손맛",240,{reel:25}),
  yakgwa:recipe("꿀 같은 여유",240,{bite:18}),
  cake:recipe("당 충전",120,{move:14}),
  bingsu:recipe("더위 탈출",240,{swim:18}),
  bungeoppang:recipe("붕어의 친구",180,{bite:30}),
  bungeoppangCustard:recipe("부드러운 손맛",180,{reel:20}),
  bungeoppangBurnt:recipe("구수한 향",60,{bite:10}),
  bungeoppangTorn:recipe("흩어진 팥소",90,{bite:15}),
  hotteok:recipe("꿀기운",180,{move:12}),
  hotteokBurnt:recipe("따뜻한 한입",60,{move:5}),
  hotteokTorn:recipe("남은 꿀기운",90,{move:8}),
  triangleRice:recipe("든든한 페달",210,{cycle:10}),
  fruitMochi:recipe("상큼한 물장구",150,{swim:15}),
  stationBurger:recipe("여행 준비",240,{cycle:15}),
  riceCake:recipe("찰진 손맛",150,{reel:15}),
  ssambap:recipe("산뜻한 걸음",240,{move:9}),
  hwangnamBread:recipe("경주 한 바퀴",240,{cycle:18}),

  ssambapSet:recipe("경주 나들이",360,{move:12,cycle:12}),
  bibimbap:recipe("균형 잡힌 한 끼",360,{move:10,swim:12}),
  mushroomSoup:recipe("숲의 향기",360,{bite:25}),
  buckwheatNoodles:recipe("시원한 물살",300,{swim:20}),
  jangGukbap:recipe("든든한 국밥",420,{move:10}),
  sujebi:recipe("쫄깃한 손맛",360,{reel:20}),
  mushroomPasta:recipe("향긋한 한 접시",300,{bite:25,reel:15}),
  beefCurry:recipe("힘찬 질주",360,{cycle:18}),
  chickenSandwich:recipe("피크닉",300,{cycle:15,move:10}),
  udon:recipe("따끈한 기운",300,{swim:12,reel:12}),
  fishcakeUdon:recipe("바다의 향기",300,{bite:30,swim:10}),
  spicyPorkRice:recipe("매운맛 질주",300,{move:16}),
  jjajangmyeon:recipe("면발의 힘",300,{cycle:14,reel:15}),
  friedRice:recipe("활력 충전",360,{swim:15,cycle:10})
};
// Earlier saves use parfait for the same crepe.
const canonical=kind=>kind==="parfait"?"crepe":kind;
export function foodHint(kind){
  if(ITEMS[kind]?.alcohol)return "마시면 취기가 올라요";
  const key=canonical(kind);
  if(!Object.hasOwn(recipes,key))return "";
  const {name,duration,bonus}=recipes[key],s=duration/1000;
  const span=[s>=60?Math.floor(s/60)+"분":"",s%60?s%60+"초":""].filter(Boolean).join(" ");
  return [name,...Object.entries(bonus).map(([stat,n])=>foodStats[stat]+" +"+n+"%"),span].join(" · ");
}

// All times use the same clock as the bite animations. Only the kind and
// timestamps survive a map change. Strength always comes from the catalog.
export function createFoodEffects(){
  let meals=[],storageKey;
  function add(kind,since){
    const recipe=recipes[kind];
    meals.push({...recipe,kind,since,until:since+recipe.duration});
  }
  function load(nickname,now){
    meals=[];
    storageKey=nickname?"palace-food-effects/"+nickname:null;
    if(!storageKey)return;
    try{
      const rows=JSON.parse(localStorage.getItem(storageKey));
      if(!Array.isArray(rows))return;
      for(const row of rows){
        if(!Array.isArray(row)||row.length!==2)continue;
        const [kind,since]=row;
        if(typeof kind!=="string"||!Object.hasOwn(recipes,kind)||!Number.isFinite(since)||
          since+recipes[kind].duration<=now||since>now+ITEMS[kind].duration)continue;
        add(kind,since);
      }
      if(!meals.length)localStorage.removeItem(storageKey);
    }catch{} // The current visit still works with storage blocked.
  }
  function consume(item,at){
    const kind=canonical(item);
    if(!Object.hasOwn(recipes,kind)||!Number.isFinite(at))return;
    const start=at+ITEMS[item].duration;
    const last=meals.findLast(m=>m.kind===kind);
    if(last?.since>=start)return;
    // Keep the previous serving until the new bite actually finishes.
    meals=meals.filter(m=>m.until>at&&(m.kind!==kind||m===last));
    add(kind,start);
    if(storageKey)try{
      localStorage.setItem(storageKey,JSON.stringify(meals.map(m=>[m.kind,m.since])));
    }catch{}
  }
  // A weaker, longer meal resumes when the stronger one expires.
  function best(stat,at){
    let top;
    for(const m of meals){
      if(at<m.since||at>=m.until||!m.bonus[stat])continue;
      if(!top||m.bonus[stat]>top.bonus[stat]||m.bonus[stat]===top.bonus[stat]&&m.until>top.until)top=m;
    }
    return top;
  }
  function factor(stat,at){
    return 1+(best(stat,at)?.bonus[stat]??0)/100;
  }
  function active(at){
    if(!meals.length)return [];
    if(meals.some(m=>at>=m.until))meals=meals.filter(m=>at<m.until);
    const rows=[];
    for(const stat of Object.keys(foodStats)){
      const m=best(stat,at);
      if(m)rows.push({...m,stat,percent:m.bonus[stat]});
    }
    return rows.sort((a,b)=>b.since-a.since);
  }
  return {consume,load,factor,active};
}
