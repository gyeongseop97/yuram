// 오류 기록 화면(errors.html). 서버가 모아 둔 브라우저 오류를 같은 내용끼리 묶어 보여 준다.
// 기록 내용은 누구나 보낼 수 있는 글자이므로, 화면에는 언제나 글자로만(textContent) 넣는다.
import {isGitHubPages} from "./hosting.js";

const $=id=>document.getElementById(id);
const regionNames={seoul:"서울",daegu:"대구",gyeongju:"경주",pohang:"포항"};
const qualityNames={auto:"자동",high:"고품질",medium:"중간",low:"저품질"};

// 브라우저 이름표(User-Agent)를 "크롬 · 안드로이드" 같은 짧은 말로 줄인다.
export function device(agent){
  const browser=/Edg\//.test(agent)?"엣지":/OPR\//.test(agent)?"오페라":/SamsungBrowser/.test(agent)?"삼성 인터넷":
    /Whale\//.test(agent)?"웨일":/KAKAOTALK/i.test(agent)?"카카오톡":/Firefox\//.test(agent)?"파이어폭스":
    /Chrome\//.test(agent)?"크롬":/Safari\//.test(agent)?"사파리":"기타";
  const system=/Android/.test(agent)?"안드로이드":/iPhone|iPad|iPod/.test(agent)?"iOS":/Windows/.test(agent)?"윈도우":
    /Mac OS X/.test(agent)?"맥":/Linux/.test(agent)?"리눅스":"기타";
  return browser+" · "+system;
}
export function ago(then,now){
  const minutes=Math.max(0,Math.round((now-then)/60000));
  if(minutes<1)return "방금";
  if(minutes<60)return minutes+"분 전";
  if(minutes<60*24)return Math.round(minutes/60)+"시간 전";
  return Math.round(minutes/1440)+"일 전";
}
// 같은 오류 문장끼리 묶고, 많이 난 순서(같으면 최근 순서)로 늘어놓는다.
export function groupErrors(rows){
  const groups=new Map();
  for(const row of rows){
    let group=groups.get(row.message);
    if(!group)groups.set(row.message,group={message:row.message,count:0,first:row.created,last:row.created,
      regions:new Map(),qualities:new Map(),devices:new Map(),releases:new Map(),sample:row});
    group.count++;
    group.first=Math.min(group.first,row.created);
    if(row.created>group.last){group.last=row.created;group.sample=row;}
    const tally=(map,key)=>{if(key)map.set(key,(map.get(key)??0)+1);};
    tally(group.regions,row.region);tally(group.qualities,row.quality);tally(group.devices,device(row.agent));tally(group.releases,row.release);
  }
  return [...groups.values()].sort((a,b)=>b.count-a.count||b.last-a.last);
}

const make=(tag,className,text)=>{
  const element=document.createElement(tag);
  if(className)element.className=className;
  if(text!=null)element.textContent=text;
  return element;
};
const ranked=map=>[...map].sort((a,b)=>b[1]-a[1]);
function render(data){
  const groups=groupErrors(data.rows),summary=$("summary"),list=$("groups");
  summary.replaceChildren();list.replaceChildren();
  const tile=(value,label)=>{const box=make("div","tile");box.append(make("b","",String(value)),make("span","",label));summary.append(box);};
  tile(data.total,`최근 ${data.days}일 동안 난 오류`);
  tile(groups.length,"서로 다른 오류");
  tile(new Set(data.rows.map(row=>device(row.agent))).size,"오류가 난 기기 종류");
  summary.hidden=false;
  $("empty").hidden=data.rows.length>0;
  for(const group of groups){
    const item=make("details"),head=make("summary");
    head.append(make("span","count",group.count+"건"),make("span","message",group.message),make("span","when",ago(group.last,data.now)));
    const chips=make("span","chips");
    for(const [key,count] of ranked(group.regions))chips.append(make("span","chip",(regionNames[key]??key)+" "+count));
    for(const [key,count] of ranked(group.qualities))chips.append(make("span","chip",(qualityNames[key]??key)+" "+count));
    for(const [key,count] of ranked(group.devices).slice(0,4))chips.append(make("span","chip",key+" "+count));
    head.append(chips);
    const body=make("div","body");
    const block=(title,node)=>{const wrap=make("div");wrap.append(make("h2","",title),node);body.append(wrap);};
    block("가장 최근에 난 곳",make("pre","",[group.sample.source,group.sample.stack].filter(Boolean).join("\n")||"(기록 없음)"));
    const facts=make("div","rows");
    facts.append(make("span","",`처음 ${new Date(group.first).toLocaleString("ko-KR")} · 마지막 ${new Date(group.last).toLocaleString("ko-KR")}`));
    const releases=ranked(group.releases).map(([key,count])=>key+" ("+count+"건)").join(", ");
    if(releases)facts.append(make("span","","배포 판: "+releases));
    facts.append(make("span","","브라우저: "+group.sample.agent));
    block("자세히",facts);
    item.append(head,body);list.append(item);
  }
  if(data.total>data.rows.length)list.append(make("p","when",`가장 최근 ${data.rows.length}건만 불러왔습니다.`));
}

const form=globalThis.document?$("form"):null;
if(form){
  const status=$("status"),say=(text,bad=false)=>{status.textContent=text;status.classList.toggle("bad",bad);};
  if(isGitHubPages())say("이 화면은 게임 서버 주소(yuram.vercel.app)에서 열어야 합니다.",true);
  form.addEventListener("submit",async event=>{
    event.preventDefault();
    const button=$("load");
    button.disabled=true;say("불러오는 중…");
    try{
      // 열쇠는 주소에 싣지 않고 머리말로만 보낸다.
      const response=await fetch("./api/client-errors?days="+encodeURIComponent($("days").value),
        {headers:{Authorization:"Bearer "+$("key").value},cache:"no-store"});
      const data=await response.json().catch(()=>({}));
      if(!response.ok){
        $("summary").hidden=true;$("groups").replaceChildren();$("empty").hidden=true;
        say(data.error??"불러오지 못했습니다. ("+response.status+")",true);
        return;
      }
      render(data);
      say(new Date(data.now).toLocaleString("ko-KR")+" 기준");
    }catch{
      say("서버에 닿지 못했습니다. 잠시 뒤 다시 시도해 주세요.",true);
    }finally{button.disabled=false;}
  });
}
