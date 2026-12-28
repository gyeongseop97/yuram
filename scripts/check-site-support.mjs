// 배포 판 식별 API와 브라우저 오류 수집 API 확인.
import assert from "node:assert/strict";
import {handleVersionRequest,handleClientErrorRequest,handleClientErrorListRequest,cleanErrorReport,ERROR_BODY_LIMIT,ERROR_KEEP_DAYS,ERROR_LIST_LIMIT} from "../server/site-support.mjs";
import {device,ago,groupErrors} from "../public/error-log.js";

// 판 식별자: 배포 환경 값만 그대로 돌려주고, 없거나 이상하면 null.
{
 const ask=async env=>(await handleVersionRequest(new Request("https://example.test/api/version"),env)).json();
 assert.deepEqual(await ask({VERCEL_GIT_COMMIT_SHA:"0123abcd4567"}),{id:"0123abcd4567"});
 assert.deepEqual(await ask({}),{id:null});
 assert.deepEqual(await ask({VERCEL_GIT_COMMIT_SHA:"<script>"}),{id:null});
 const response=handleVersionRequest(new Request("https://example.test/api/version"),{});
 assert.equal(response.headers.get("Cache-Control"),"no-store");
 assert.equal(handleVersionRequest(new Request("https://example.test/api/version",{method:"POST"}),{}).status,405);
}
// 오류 보고: 길이를 자르고, 주소의 질의 문자열(초대 코드 등)을 떼어 내고, 지역·품질은 아는 값만 받는다.
{
 const clean=cleanErrorReport({message:"x".repeat(900),stack:"at f (https://yuram.example/walk.js?room=ABCD12:10:5)\n at g",
  source:"https://yuram.example/world3d.js?invite=SECRET#frag:3:1",region:"pohang",quality:"auto",nickname:"아무개"},"Agent/1.0");
 assert.equal(clean.message.length,300);
 assert.ok(!clean.stack.includes("ABCD12")&&clean.stack.includes("https://yuram.example/walk.js"));
 assert.ok(!clean.source.includes("SECRET"));
 assert.equal(cleanErrorReport({message:"a\nb\tc",stack:"E: x\r\n\tat f (a.js:1:2)\n\u0000 at g"}).message,"a b c","문장은 한 줄로");
 assert.equal(cleanErrorReport({message:"m",stack:"E: x\r\n\tat f (a.js:1:2)\n\u0000 at g"}).stack,"E: x\n at f (a.js:1:2)\n  at g","호출 경로는 줄바꿈을 남김");
 assert.deepEqual([clean.region,clean.quality,clean.agent],["pohang","auto","Agent/1.0"]);
 assert.ok(!("nickname" in clean),"보고서에 없는 항목은 버림");
 assert.deepEqual([cleanErrorReport({message:"m",region:"mars",quality:"ultra"}).region,cleanErrorReport({message:"m",quality:"ultra"}).quality],["",""]);
}
{
 const statements=[];
 const db={prepare:sql=>({bind:(...args)=>({sql,args})}),async batch(list){statements.push(...list);return list.map(()=>({results:[]}));}};
 const post=(body,init={})=>handleClientErrorRequest(new Request("https://example.test/api/client-error",
  {method:"POST",headers:{"Content-Type":"text/plain","User-Agent":"Agent/1.0"},body,...init}),()=>db,{VERCEL_GIT_COMMIT_SHA:"0123abcd4567ffff"},1_000_000_000_000);
 const ok=await post(JSON.stringify({message:"TypeError: x is not a function",stack:"at walk.js:1:1",region:"daegu",quality:"high"}));
 assert.equal(ok.status,200);
 const insert=statements.find(s=>s.sql.startsWith("INSERT INTO client_errors")),purge=statements.find(s=>s.sql.startsWith("DELETE FROM client_errors"));
 assert.deepEqual(insert.args,[1_000_000_000_000,"0123abcd4567","TypeError: x is not a function","at walk.js:1:1","","daegu","high","Agent/1.0"]);
 assert.deepEqual(purge.args,[1_000_000_000_000-ERROR_KEEP_DAYS*86400000],"오래된 기록은 지움");
 assert.ok(statements.some(s=>s.sql.includes("CREATE TABLE IF NOT EXISTS client_errors")));
 assert.equal((await post("{}")).status,400,"빈 보고");
 assert.equal((await post("not json")).status,400);
 assert.equal((await post(JSON.stringify({message:"y".repeat(ERROR_BODY_LIMIT)}))).status,413,"너무 큰 본문");
 assert.equal((await handleClientErrorRequest(new Request("https://example.test/api/client-error"),()=>db)).status,405);
 // 저장소가 고장 나도 500 으로 터지지 않는다.
 const broken={prepare:db.prepare,async batch(){throw new Error("down");}};
 const failed=await handleClientErrorRequest(new Request("https://example.test/api/client-error",{method:"POST",body:JSON.stringify({message:"m"})}),()=>broken);
 assert.equal(failed.status,503);
}
// 오류 기록 읽기: 열쇠를 정해 두지 않으면 닫혀 있고, 맞는 열쇠를 머리말로 보내야 열린다.
{
 const asked=[];
 const rows=[{id:2,created:2000,release:"abc",message:"m2",stack:"s",source:"",region:"seoul",quality:"auto",agent:"A"},
  {id:1,created:1000,release:"abc",message:"m1",stack:"",source:"",region:"",quality:"",agent:"B"}];
 const db={prepare:sql=>({bind:(...args)=>({sql,args})}),async batch(list){asked.push(...list);
  return list.map(({sql})=>({results:sql.startsWith("SELECT COUNT")?[{total:7}]:sql.startsWith("SELECT id")?rows:[]}));}};
 const key="k".repeat(24);
 const ask=(headers={},query="",env={ERROR_VIEW_KEY:key},init={})=>handleClientErrorListRequest(
  new Request("https://example.test/api/client-errors"+query,{headers,...init}),()=>db,env,10*86400000);
 assert.equal((await ask({Authorization:"Bearer "+key},"",{})).status,503,"열쇠를 정해 두지 않으면 닫힘");
 assert.equal((await ask({Authorization:"Bearer short"},"",{ERROR_VIEW_KEY:"short"})).status,503,"너무 짧은 열쇠는 쓰지 않음");
 assert.equal((await ask()).status,401,"열쇠 없이는 못 읽음");
 assert.equal((await ask({Authorization:"Bearer "+"x".repeat(24)})).status,401,"틀린 열쇠");
 assert.equal((await ask({Authorization:"Bearer "+key.slice(0,-1)})).status,401,"한 글자 모자란 열쇠");
 assert.equal((await ask({},"?key="+key)).status,401,"주소에 실은 열쇠는 받지 않음");
 assert.equal(asked.length,0,"열쇠가 맞기 전에는 저장소를 건드리지 않음");
 assert.equal((await ask({Authorization:"Bearer "+key},"",undefined,{method:"POST"})).status,405);
 const ok=await ask({Authorization:"Bearer "+key},"?days=3&limit=99999");
 assert.equal(ok.status,200);
 assert.equal(ok.headers.get("Cache-Control"),"no-store");
 const body=await ok.json();
 assert.deepEqual([body.days,body.total,body.rows.length,body.rows[0].message],[3,7,2,"m2"]);
 const list=asked.find(s=>s.sql.startsWith("SELECT id"));
 assert.deepEqual(list.args,[7*86400000,ERROR_LIST_LIMIT],"기간과 건수는 정해진 범위 안으로");
 assert.equal((await (await ask({Authorization:"Bearer "+key},"?days=999")).json()).days,ERROR_KEEP_DAYS);
 assert.equal((await (await ask({Authorization:"Bearer "+key},"?days=abc")).json()).days,7);
}
// 화면 쪽: 같은 오류끼리 묶기, 기기 이름 줄이기, 지난 시간 표시.
{
 const chrome="Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Mobile Safari/537.36";
 const safari="Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";
 assert.deepEqual([device(chrome),device(safari),device("Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/130.0 Safari/537.36 Edg/130.0"),device("")],
  ["크롬 · 안드로이드","사파리 · iOS","엣지 · 윈도우","기타 · 기타"]);
 assert.deepEqual([ago(0,20000),ago(0,5*60000),ago(0,3*3600000),ago(0,2*86400000)],["방금","5분 전","3시간 전","2일 전"]);
 const groups=groupErrors([
  {created:30,message:"a",region:"seoul",quality:"auto",agent:chrome,release:"r2",stack:"new",source:""},
  {created:10,message:"b",region:"daegu",quality:"high",agent:safari,release:"r1",stack:"",source:""},
  {created:20,message:"a",region:"seoul",quality:"low",agent:safari,release:"r1",stack:"old",source:""},
  {created:40,message:"c",region:"",quality:"",agent:"",release:"",stack:"",source:""}]);
 assert.deepEqual(groups.map(g=>[g.message,g.count]),[["a",2],["c",1],["b",1]],"많이 난 순서, 같으면 최근 순서");
 assert.deepEqual([groups[0].first,groups[0].last,groups[0].sample.stack,groups[0].regions.get("seoul"),groups[0].devices.size],[20,30,"new",2,2]);
 assert.equal(groups[1].regions.size,0,"빈 값은 세지 않음");
}
console.log("Site support: 배포 판 식별자, 오류 보고의 길이 제한·주소 정리·저장·정리, 오류 기록 읽기의 열쇠 확인과 묶어 보기 확인.");
