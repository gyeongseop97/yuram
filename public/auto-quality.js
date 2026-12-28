// 자동 품질 조절기. 그리기와 무관하게 숫자만 다루므로 따로 검증할 수 있다.
//   reset(now)       처음 단으로 돌아가 그 단 {mode, scale} 을 돌려준다.
//   step(now, frame) 바꿀 것이 있을 때만 새 단 {mode, scale} 을 돌려준다.
//     frame: 부드럽게 평균한 프레임 시간(ms), scale: 그 품질의 최대 픽셀 비율에 곱할 값.
// 화면이 버거우면 선명도를 조금 낮추고, 그래도 모자라면 효과를 한 단계 내린다.
// 내려 본 뒤에는 효과를 잰다. 나아지지 않았다면(장면 자체가 무겁거나 주사율이 묶인 경우)
// 화질만 잃는 셈이므로 곧바로 되돌리고 한동안 다시 시도하지 않는다.
const ladder=[["high",1],["high",.9],["medium",1],["medium",.88],["low",1],["low",.85],["low",.72]];
export function autoQuality({start="high",slow=25,fast=18.2}={}){
  const top=ladder.findIndex(([mode])=>mode===start);
  let level,settle,changed,slowAt,fastAt,barred,until,strikes,trial,sharp,fails,hold,off;
  const rung=()=>({mode:ladder[level][0],scale:ladder[level][1]});
  // sharp: 해상도를 낮춰도 소용없는 기기. 선명도 단은 건너뛴다.
  const skip=index=>sharp&&ladder[index]?.[1]<1;
  function reset(now){
    level=top;settle=now+9000; // 장면을 불러오는 동안의 끊김은 세지 않는다
    changed=slowAt=fastAt=until=strikes=fails=hold=0;barred=-1;trial=null;sharp=off=false;
    return rung();
  }
  reset(0);
  return {
    get idle(){return off;},
    get level(){return level;},
    reset,
    step(now,frame){
      if(off||now<settle||now-changed<1300)return null;
      if(trial){
        if(now-changed<3500)return null;
        const {from,before}=trial;
        trial=null;
        if(frame>before*.94){
          const sameMode=ladder[level][0]===ladder[from][0];
          level=from;changed=now;slowAt=fastAt=0;
          if(sameMode)sharp=true;
          else{
            fails++;hold=now+120000*2**(fails-1);
            if(fails>=3)off=true;
            settle=now+2500;
          }
          return rung();
        }
      }
      if(frame>slow){
        fastAt=0;slowAt||=now;
        let next=level+1;
        while(skip(next))next++;
        if(next>=ladder.length||now<hold)return null;
        const heavier=ladder[next][0]!==ladder[level][0];
        if(now-slowAt<(heavier?3500:2000))return null;
        // 방금 버거웠던 단으로는 한동안 돌아가지 않는다. 되풀이될수록 더 오래(30초, 1분 … 16분).
        strikes=Math.min(6,strikes+1);barred=level;until=now+30000*2**(strikes-1);
        trial={from:level,before:frame};
        level=next;changed=now;slowAt=0;if(heavier)settle=now+2500;
        return rung();
      }
      slowAt=0;
      if(frame>=fast){fastAt=0;return null;}
      fastAt||=now;
      let prev=level-1;
      while(prev>top&&skip(prev))prev--;
      if(prev<top)return null;
      const lighter=ladder[prev][0]!==ladder[level][0];
      if(now-fastAt<(lighter?15000:6000)||prev<=barred&&now<until)return null;
      level=prev;changed=now;fastAt=0;if(lighter)settle=now+2500;
      return rung();
    }
  };
}
