// Six-pocket practice table. Integrate at 120 Hz, independent of frame rate.
const holes=[[14,14],[300,10],[586,14],[14,306],[300,310],[586,306]];
export function poolTable(panel,title,button,read,save){
  const canvas=document.createElement("canvas"),g=canvas.getContext("2d");
  canvas.width=1200;canvas.height=640;
  canvas.style.cssText="width:100%;display:block;touch-action:none;border-radius:12px";
  canvas.setAttribute("aria-label","포켓볼 연습대");
  title("포켓볼","흰 공에서 원하는 방향의 반대로 당겼다가 놓으세요.");
  panel.append(canvas);
  const score=document.createElement("p");panel.append(score);
  const colors=["#fff","#ffcf42","#0088ff","#fa5041","#cc73ed","#ff8422","#62e7b3"];
  let balls,cue,aim,shots,moving,last,acc,dirty,done;
  function rack(){
    cue={x:154,y:160,vx:0,vy:0,c:0};
    balls=[cue];
    for(let j=0;j<3;j++)for(let i=0;i<=j;i++)balls.push({x:407+j*19,y:160+(i-j/2)*21,vx:0,vy:0,c:balls.length});
    aim=null;moving=done=false;dirty=true;shots=acc=0;
  }
  function draw(){
    g.setTransform(2,0,0,2,0,0);
    g.fillStyle="#a96f3b";g.fillRect(0,0,600,320);g.fillStyle="#075b5a";g.fillRect(11,11,578,298);
    g.fillStyle="#138d79";g.fillRect(18,18,564,284);
    function dot(x,y,r,color){g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fillStyle=color;g.fill()}
    for(const [x,y] of holes)dot(x,y,18,"#041b23");
    if(aim){
      g.beginPath();g.moveTo(cue.x-aim.x,cue.y-aim.y);g.lineTo(cue.x+aim.x*2,cue.y+aim.y*2);
      g.setLineDash([7,6]);g.strokeStyle="white";g.lineWidth=2;g.stroke();g.setLineDash([]);
    }
    for(const b of balls)if(!b.pocket){
      dot(b.x+1,b.y+3,10,"#014444");dot(b.x,b.y,10,colors[b.c]);dot(b.x-3,b.y-4,3,"#ffffffaa");
    }
    const left=balls.filter(b=>b.c&&!b.pocket).length,best=Number(read("pool"));
    score.textContent=(done?"성공! ":"남은 공 "+left+"개 · ")+shots+"타"+(best?" · 최고 "+best+"타":"");
    dirty=false;
  }
  function tick(dt){
    moving=false;
    for(const b of balls)if(!b.pocket){
      b.x+=b.vx*dt;b.y+=b.vy*dt;
      if(holes.some(([x,y])=>Math.hypot(x-b.x,y-b.y)<21)){b.pocket=true;if(!b.c)shots++;continue}
      if(b.x<28||b.x>572){b.x=Math.min(572,Math.max(28,b.x));b.vx*=-.83}
      if(b.y<28||b.y>292){b.y=Math.min(292,Math.max(28,b.y));b.vy*=-.83}
      const speed=Math.hypot(b.vx,b.vy),loss=speed?Math.max(0,1-dt*(.46+67/speed)):0;
      b.vx*=loss;b.vy*=loss;moving||=loss>0;
    }
    for(const a of balls)for(const b of balls)if(a.c<b.c&&!a.pocket&&!b.pocket){
      const dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy);
      if(!d||d>=20)continue;
      const x=dx/d,y=dy/d,p=(20-d)/2;
      a.x-=x*p;a.y-=y*p;b.x+=x*p;b.y+=y*p;
      const impulse=Math.max(0,((a.vx-b.vx)*x+(a.vy-b.vy)*y)*.96);
      a.vx-=impulse*x;a.vy-=impulse*y;b.vx+=impulse*x;b.vy+=impulse*y;
    }
    if(!moving){
      if(cue.pocket){
        cue.pocket=false;cue.vx=cue.vy=0;cue.x=154;cue.y=30;
        while(balls.some(b=>b.c&&!b.pocket&&Math.hypot(cue.x-b.x,cue.y-b.y)<21))cue.y+=22;
      }
      if(balls.every(b=>!b.c||b.pocket)){
        done=true;
        if(!Number(read("pool"))||shots<Number(read("pool")))save("pool",shots);
      }
    }
  }
  function point(e){
    const r=canvas.getBoundingClientRect();
    return {x:cue.x-(e.clientX-r.left)*600/r.width,y:cue.y-(e.clientY-r.top)*320/r.height,id:e.pointerId};
  }
  canvas.onpointerdown=e=>{
    if(moving||done||aim)return;
    const p=point(e);if(Math.hypot(p.x,p.y)>50)return;
    canvas.setPointerCapture(e.pointerId);aim=p;dirty=true;
  };
  canvas.onpointermove=e=>{if(aim?.id===e.pointerId){aim=point(e);dirty=true}};
  canvas.onpointercancel=()=>{aim=null;dirty=true};
  canvas.onpointerup=e=>{
    if(aim?.id!==e.pointerId)return;
    const {x,y}=point(e),d=Math.hypot(x,y);aim=null;dirty=true;
    if(d<5)return;
    const strength=Math.min(7,1250/d);
    cue.vx=x*strength;cue.vy=y*strength;shots++;moving=true;
  };
  button("다시 놓기",rack);button("마치기",()=>panel.close());rack();
  return now=>{
    if(moving){
      acc+=Math.min(.08,Math.max(0,(now-last)/1000));
      while(acc>=1/120&&moving){tick(1/120);acc-=1/120}
      dirty=true;
    }
    last=now;if(dirty)draw();
  };
}