import {residentProfile,payTip,STALL_SITES} from "./economy-residents.js";

// Walk-space coordinates, not street-map latitudes. The route tests exercise
// the real pathfinders without bundling three cities' geometry into the worker.
const seoul={
  cafe:["돌담 커피",414.18,335.24],store:["돌담 편의점",373.43,333.72],
  crepe:["단풍 크레페",328.13,335.75],ticket:["대한문 매표소",467.43,297.17],
  gate:["돌담길 입구",450.14,317.46],west:["정동길 쉼터",267.44,333],
  fountain:["정동 분수 앞",178.29,299.7]
};
const pohang={
  fish:["야시장 붕어빵",10022.69,5796.8],piano:["영일대 바다 피아노",10018.15,5810.8],
  surf:["서핑보드 대여소",10007.18,5869.6],rod:["낚싯대 대여소",10005.1,5858],
  cafe:["영일 눈꽃다방",10002.91,5747.45],tavern:["바다야장",10054.04,5630.02],
  mart:["해안로 편의점",9975.25,5828.44],stand:["야시장 호떡",10020.75,5802.8]
};
import {places} from "./daegu-sites.js";
import {daeguPoint} from "./region-coordinates.js";
function stopAt(p){const {x,y}=daeguPoint(p);return [p.name,x,y];}
const daegu={
  gate:stopAt(places.seomun),alley:stopAt(places.gyesan),stage:["동성로 무대",49957,39982],
  counter:stopAt(places.venue),park:stopAt(places.park),gyodong:stopAt(places.gyodong),
  kim:stopAt(places.kim),samdeok:stopAt(places.samdeok)
};
const gyeongju={
  cafe:["달잎 한옥카페",29768.99,21690.69],table:["소담뜰 쌈밥",29798.75,21711],
  bikes:["포석로 타실라",29807.48,21625.78],gate:["대릉원 후문",29897.65,21603.55],
  bus:["황남 한옥골목 정류장",29808.21,21696],store:["반딧불 편의점",29805.2,21652.6],
  pond:["황남대총 연못 전망길",29892.2,21674.6],tomb:["천마총 전시관 입구",29860.68,21741.99]
};
const stop=([name,x,y],action)=>({name,x,y,action});
const delivery=(id,title,pay,from,to,role,seconds,tip)=>({
  id,title,pay,role,seconds,tip,stops:[stop(from,"포장 받기"),stop(to,"전달하기")]
});
const shift=(id,title,pay,...tasks)=>({id,title,pay,stops:tasks.map(([place,action])=>stop(place,action))});

export const localJobs={
  seoul:[
    delivery("latte","커피 두 잔",3200,seoul.cafe,seoul.ticket,"궁궐 해설사",40,700),
    delivery("crepe","딸기 크레페",4800,seoul.crepe,seoul.fountain,"사진가",55,1100),
    shift("cleanup","돌담길 환경 정비",5700,[seoul.store,"집게 받기"],[seoul.gate,"빈 병 줍기"],[seoul.cafe,"종이컵 줍기"],[seoul.store,"분리배출"]),
    shift("leaf","정동길 낙엽 청소",7300,[seoul.crepe,"빗자루 받기"],[seoul.west,"낙엽 쓸기"],[seoul.fountain,"낙엽 담기"],[seoul.west,"도구 반납"])
  ],
  pohang:[
    delivery("fishbun","팥 붕어빵 한 봉지",3500,pohang.fish,pohang.surf,"서핑 강사",40,800),
    delivery("ice","팥빙수 두 그릇",5100,pohang.cafe,pohang.tavern,"야장 직원",55,1200),
    shift("market","야시장 재료 채우기",5400,[pohang.mart,"재료 싣기"],[pohang.fish,"팥소 채우기"],[pohang.stand,"반죽 채우기"],[pohang.mart,"상자 반납"]),
    shift("shore","영일대 해변 정리",6600,[pohang.surf,"수거망 받기"],[pohang.rod,"폐낚싯줄 줍기"],[pohang.piano,"빈 캔 줍기"],[pohang.surf,"수거망 반납"])
  ],
  daegu:[
    delivery("dagSnack","서문시장 꿀떡 배달",4100,daegu.gate,daegu.alley,"공연 기획자",186,900),
    delivery("dagCafe","사진관에 아이스 커피 배달",3600,daegu.gyodong,daegu.counter,"사진가",178,850),
    shift("concert","동성로 거리공연 준비",5400,[daegu.stage,"포스터 받기"],[daegu.park,"공연 안내"],[daegu.counter,"포스터 붙이기"],[daegu.stage,"무대 점검"]),
    shift("busk","김광석길 야간 순찰",6900,[daegu.samdeok,"지도 받기"],[daegu.kim,"벽화 점검"],[daegu.samdeok,"순찰 보고"])
  ],
  gyeongju:[
    delivery("bread","월성 팥빵 한 상자",3600,gyeongju.cafe,gyeongju.bikes,"자전거 정비사",40,800),
    delivery("lunch","쌈밥 도시락",5200,gyeongju.table,gyeongju.gate,"문화유산 해설사",60,1200),
    shift("leaflet","황리단길 관광 안내",5400,[gyeongju.store,"지도 받기"],[gyeongju.bus,"노선도 붙이기"],[gyeongju.cafe,"지도 비치"],[gyeongju.store,"잔량 반납"]),
    shift("heritage","대릉원 순찰",7700,[gyeongju.gate,"순찰표 받기"],[gyeongju.pond,"난간 점검"],[gyeongju.tomb,"표지판 점검"],[gyeongju.gate,"점검 보고"])
  ]
};
const radius=3.5;
const jobFor=job=>job&&localJobs[job.city]?.find(o=>o.id===job.id);
const valid=(job,now)=>job&&now<job.until;
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
function recipient(city,role,now){
  const count=STALL_SITES[city].count;
  const first=Math.floor(now/60000)%count;
  for(let i=0;i<count;i++){
    const resident=residentProfile(city,(first+i)%count);
    if(resident.job===role)return resident;
  }
  throw Error("이 주문을 받을 손님이 없어요.");
}
export function jobTarget(state,city,now){
  const job=state.job;
  if(!valid(job,now)||job.city!==city)return null;
  const offer=jobFor(job),point=offer?.stops[job.step];
  if(!point)return null;
  const owner=offer.role&&job.step===1?residentProfile(city,job.serial):null;
  const wait=Math.ceil((job.ready-now)/1000);
  const hint=owner?offer.title+" · "+owner.name+"에게 전달":offer.role?offer.title+" · 포장 받기":point.action+" · "+(job.step+1)+"/"+offer.stops.length;
  return {...point,radius,until:job.until,npc:owner?.name,residentId:owner?.id,
    hint:wait>0?hint+" · "+wait+"초":hint,action:wait>0?null:point.action,
    command:wait>0?null:{type:"jobStep",accepted:job.accepted,step:job.step,id:job.id}};
}

export function applyJob(state,cmd,{city,now,position,credit}){
  const job=state.job;
  if(cmd.type==="jobAccept"){
    if(valid(job,now))throw Error("진행 중인 일부터 마쳐 주세요.");
    const offer=localJobs[city]?.find(o=>o.id===cmd.id);
    if(!offer)throw Error("이 지역에서 맡을 수 없는 일이에요.");
    const customer=offer.role?recipient(city,offer.role,now):null;
    state.job={id:offer.id,city,accepted:now,step:0,serial:customer?.serial??null,ready:now,until:now+10*60000};
    return "일을 맡았어요. 첫 목적지는 "+offer.stops[0].name+"입니다.";
  }
  if(!job||cmd.id!==job.id||cmd.accepted!==job.accepted||cmd.step!==job.step)throw Error("일거리 진행 상황이 바뀌었어요.");
  if(cmd.type==="jobCancel"){
    state.job=null;
    return "일을 취소했어요.";
  }
  if(cmd.type!=="jobStep")throw Error("지원하지 않는 작업이에요.");
  if(!valid(job,now))throw Error("제한 시간이 지났어요. 새 일을 골라 주세요.");
  if(job.city!==city)throw Error("일을 맡은 도시로 돌아가 주세요.");
  const offer=jobFor(job),point=offer.stops[job.step];
  if(!position||!Number.isFinite(position.x)||!Number.isFinite(position.y)||distance(point,position)>radius)
    throw Error(point.name+"에 더 가까이 가 주세요.");
  if(now<job.ready)throw Error("잠시 후 다시 시도해 주세요.");
  const next=offer.stops[job.step+1];
  if(next){
    // Budget for a fast bike plus both interaction radii. The server clock
    // prevents a map teleport from immediately cashing out an entire route.
    job.ready=now+Math.max(900,Math.floor((distance(point,next)-2*radius)*1000/13));
    if(job.step===0){
      job.started=now;
      job.until=now+(city==="daegu"?9:offer.role?3:5)*60000;
    }
    job.step++;
    if(offer.role)return next.name+"에서 "+residentProfile(city,job.serial).name+" 님이 기다려요.";
    return next.name+" · "+next.action;
  }
  let tip=0;
  if(offer.role&&now-job.started<=offer.seconds*1000&&payTip(state,city,job.serial,offer.tip,now))tip=offer.tip;
  credit(offer.pay+tip,offer.title+(offer.role?" 배달":"")+(tip?" · 팁 "+tip.toLocaleString("ko-KR")+"원 포함":""));
  if(offer.role)state.delivered={city,accepted:job.accepted,at:now};
  state.job=null;
  return offer.title+" 완료 · "+(offer.pay+tip).toLocaleString("ko-KR")+"원"+(tip?" (팁 "+tip.toLocaleString("ko-KR")+"원 포함)":"");
}
