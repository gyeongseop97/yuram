// Keep each shared route's entry and exit times. Walkers pause to open an
// umbrella, then hurry to the next corner. The eased distance is monotonic,
// its endpoints have unit slope and the displacement never exceeds 1.6 m.
export function hurryInRain(p,s,weather,serial){
 if(!(weather?.rain>.12)||!p.stepping||p.running||p.alcoholGlasses||serial%5===0||
    p.coast?.board||s.a[3]==="stairs"||s.b[3]==="stairs")return;
 const {a,b,leg,age}=s;
 const duration=leg.end-leg.start;
 if(!(duration>=1.5))return;
 const dx=b[0]-a[0],dy=b[1]-a[1],length=Math.hypot(dx,dy);
 if(length<2)return;
 const beats=Math.ceil(length/12);
 const t=age/duration*beats*Math.PI*2;
 const gain=Math.min(.92,weather.rain*1.85);
 const delta=-Math.sin(t)*(1-Math.cos(t))*gain/(4*Math.PI*beats);
 p.x+=dx*delta;p.y+=dy*delta;
 // d/dt (sin(t)*(1-cos(t))) = cos(t) - cos(2t).
 const speed=length/duration*(1+gain*(Math.cos(2*t)-Math.cos(t))*.5);
 if(speed>1.87)p.running=true;
}
