// 자동 품질 조절기가 느린 기기에서는 내려가 머물고, 빠른 기기에서는 손대지 않는지 확인한다.
import assert from "node:assert/strict";
import {autoQuality} from "../public/auto-quality.js";

// cost(mode, scale, now) 가 프레임 시간(ms)을 주는 가상의 기기를 minutes 분 동안 돌린다.
function run(cost,{minutes=10,start="high",hz=60}={}){
 const tuner=autoQuality({start}),vsync=1000/hz;
 let now=1000,frame=16.7,changes=0;
 let {mode,scale}=tuner.reset(now);
 const log=[];
 for(const end=now+minutes*60000;now<end;){
  // 실제 브라우저처럼 프레임 간격의 평균이 그리는 데 걸린 시간을 따른다(주사율보다 빠를 수는 없다).
  const elapsed=Math.max(vsync,cost(mode,scale,now));
  now+=elapsed;
  frame+=(Math.min(elapsed,160)-frame)*.06;
  const next=tuner.step(now,frame);
  if(!next)continue;
  changes++;
  if(next.mode!==mode)frame=16.7; // 품질 단계를 바꾸면 게임이 평균을 새로 잰다
  ({mode,scale}=next);
  log.push({at:Math.round((now-1000)/1000),mode,scale});
 }
 return {mode,scale,frame,changes,log,idle:tuner.idle};
}
// 화소 수에 비례하는 몫과 장면 복잡도에 비례하는 몫이 반반인 기기.
const weight={high:1,medium:.6,low:.38};
const device=base=>(mode,scale)=>base*weight[mode]*(.5+.5*scale**2);

// 여유 있는 기기: 고품질·원래 해상도에서 한 번도 바꾸지 않는다.
{
 const quick=run(device(11));
 assert.deepEqual([quick.mode,quick.scale,quick.changes],["high",1,0]);
}
// 조금 버거운 기기: 선명도만 조금 낮추고 고품질을 유지한다.
{
 const mild=run(device(27));
 assert.deepEqual([mild.mode,mild.scale],["high",.9]);
 assert.ok(mild.frame<=25,"부드러운 화면");
 assert.ok(mild.changes<=8,`10분 동안 바꾼 횟수 ${mild.changes}`);
}
// 많이 버거운 기기: 단계를 내려서 부드러운 화면을 찾고, 그 뒤로는 들썩이지 않는다.
{
 const heavy=run(device(48));
 assert.notEqual(heavy.mode,"high");
 assert.ok(heavy.frame<=25,`부드러운 화면 ${heavy.frame.toFixed(1)}ms`);
 assert.ok(heavy.changes<=12,`10분 동안 바꾼 횟수 ${heavy.changes}`);
 // 처음 몇 초(장면을 불러오는 동안)는 건드리지 않는다.
 assert.ok(heavy.log[0].at>=9,"불러오는 동안은 기다림");
 // 해상도를 가장 낮은 값까지 깎기 전에 효과부터 내린다.
 assert.ok(heavy.log.every(entry=>entry.mode!=="high"||entry.scale>=.9),"고품질에서 흐려지지 않음");
}
// 아주 느린 기기: 가장 가벼운 단에서 멈춘다.
{
 const weak=run(device(160));
 assert.deepEqual([weak.mode,weak.scale,weak.idle],["low",.72,false]);
}
// 주사율이 30 Hz 로 묶인 화면: 낮춰도 달라지지 않으니 처음 설정으로 돌아가 손을 뗀다.
{
 const capped=run(()=>12,{hz:30});
 assert.deepEqual([capped.mode,capped.scale,capped.idle],["high",1,true]);
 assert.ok(capped.changes<=8,`바꾼 횟수 ${capped.changes}`);
}
// 화질과 상관없이 무거운 장면(그리는 물체 수가 병목): 내려 봐도 소용없으니 원래 화질을 지킨다.
{
 const busy=run((mode,scale)=>30*(.97+.03*weight[mode]*scale));
 assert.deepEqual([busy.mode,busy.scale,busy.idle],["high",1,true]);
 assert.ok(busy.changes<=8,`바꾼 횟수 ${busy.changes}`);
 // 화질을 낮춘 채로 머무는 시간은 잠깐이다.
 assert.ok(busy.log.filter(entry=>entry.mode!=="high").length<=3);
}
// 한동안 붐비다가 한산해진 장면: 다시 원래 품질로 올라온다.
{
 const crowd=run((mode,scale,now)=>device(now<120000?44:11)(mode,scale),{minutes:12});
 assert.deepEqual([crowd.mode,crowd.scale],["high",1]);
}
// 손에 든 기기는 중간에서 시작하고 그 위로는 올리지 않는다.
{
 const phone=run(device(9),{start:"medium"});
 assert.deepEqual([phone.mode,phone.changes],["medium",0]);
 const slowPhone=run(device(70),{start:"medium"});
 assert.notEqual(slowPhone.mode,"high");
 assert.ok(slowPhone.log.every(entry=>entry.mode!=="high"));
}
console.log("Auto quality: 빠른 기기는 그대로, 버거운 기기는 선명도·효과를 차례로 낮춰 안정, 주사율 제한은 건드리지 않음 확인.");
