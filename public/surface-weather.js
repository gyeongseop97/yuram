// One integrator for the world and controller. Advance in game time, so a
// background tab and a high refresh display leave the same road behind them.
const saturate=x=>Math.min(1,Math.max(0,Number.isFinite(x)?x:0));
export function makeSurfaceWeather(){
  let last=null;
  const surface={roadWetness:0,roadSnow:0};
  return (weather,clock)=>{
    const rain=saturate(weather?.rain),snow=saturate(weather?.snow);
    const frost=weather?.season==="winter";
    const sun=saturate(weather?.sun?.y)*(1-saturate(weather?.cloud));
    const wind=Math.min(2,Math.hypot(weather?.windX||0,weather?.windZ||0));
    const dt=(clock-last)/1000;
    if(last===null||dt<0){
      surface.roadWetness=rain;
      surface.roadSnow=saturate(snow*1.12);
    }else if(dt>0){
      // In winter the snow lasts several minutes. Rain washes it into the film.
      const old=surface.roadSnow;
      const accumulation=snow*.027,thaw=(frost?.002:.012)+sun*.008+rain*.09;
      const steady=accumulation/(accumulation+thaw);
      surface.roadSnow=steady+(old-steady)*Math.exp(-dt*(accumulation+thaw));
      const melt=Math.max(0,old-surface.roadSnow);
      const rate=rain>.01?.6:.006+sun*.019+wind*.004;
      const target=rain>.01?rain:0;
      surface.roadWetness=saturate(target+(surface.roadWetness-target)*Math.exp(-dt*rate)+.43*melt*Math.exp(-dt*.008));
      if(surface.roadWetness<.002)surface.roadWetness=0;
      if(surface.roadSnow<.001&&!snow)surface.roadSnow=0;
    }
    last=clock;return surface;
  };
}
