// Same coordinates as the surveyed storefront. The end posts stop short
// of the surveyed corners, and the approach stays below the door sill.
const cedar=0x713b21,oak=0xa36939,ink=0x263138,brass=0xdb9d4e;

function paperLamp(b,lit,x){
  b.box(cedar,x,2.974,.492,.119,.144,.876);
  b.cyl(ink,x,2.79,.813,.015,.015,.32,6);
  for(const s of [-1,1]){
    lit.cyl(0xffab48,x,2.485+s*.217,.813,s>0?.139:.206,s>0?.206:.139,.136,12);
    b.cyl(ink,x,2.485+s*.303,.813,.142,.142,.049,12);
  }
  lit.cyl(0xffcd75,x,2.485,.813,.206,.206,.303,12);
  for(const i of [-2,-1,0,1,2])b.cyl(0xaa5934,x,2.485+i*.074,.813,.209,.209,.009,12);
  b.cyl(brass,x,2.118,.813,.029,.03,.099,8);
  b.cyl(0xb22b18,x,1.99,.813,.029,.055,.172,8);
}

function hanok(b,lit,side,end){
  const length=end-3.23,mid=side*(3.23+length*.5);
  b.box(cedar,mid,1.82,.085,length,3.75,.148);
  b.box(0x918679,mid,.21,.182,length,.43,.276);
  b.box(0x463d3b,mid,3.606,.247,length,.118,.542);
  for(const y of [.505,.821,2.881,3.368])b.box(oak,mid,y,.197,length,.102,.191);
  const count=Math.max(1,Math.ceil(length/1.75)),pitch=length/count;
  for(let i=0;i<count;i++){
    const u=side*(3.23+(i+.5)*pitch),w=pitch-.157;
    b.box(0xcda171,u,3.137,.201,w,.331,.044);
    lit.box(i%2?0xf9b367:0xffd498,u,1.851,.214,w,1.941,.047);
    const slats=Math.max(4,Math.round(w/.137));
    for(let j=1;j<slats;j++)b.box(cedar,u+(j/slats-.5)*w,1.851,.261,.033,1.941,.05);
    for(const y of [1.015,1.143,2.553,2.683])b.box(cedar,u,y,.276,w,.034,.038);
    b.box(cedar,u,1.84,.282,.075,1.952,.073);
  }
  for(let i=0;i<=count;i++){
    const x=side*(3.23+i*pitch);
    b.box(cedar,x,1.971,.215,.155,3.28,.265);
    b.box(0x887e74,x,.321,.234,.209,.315,.318);
    b.box(oak,x,3.387,.316,.239,.138,.251);
  }
  paperLamp(b,lit,side*Math.min(end-.34,3.866));
}

function arcade(b,lit,side,end,coast){
  const length=end-3.23,mid=side*(3.23+length*.5);
  const stone=coast?0xeee1bf:0x8c9699;
  b.box(stone,mid,1.726,.171,length,3.477,.204);
  b.box(ink,mid,.203,.287,length,.428,.114);
  b.box(ink,mid,3.309,.36,length,.109,.46);
  lit.box(0xffce84,mid,3.227,.48,length,.038,.174);
  const count=Math.max(1,Math.ceil(length/1.63)),pitch=length/count;
  for(let i=0;i<count;i++){
    const x=side*(3.23+pitch*(i+.5)),w=pitch-.114;
    b.box(ink,x,1.776,.298,w,2.67,.075);
    lit.box(coast?0x93755e:0x695451,x,1.809,.346,w-.119,2.473,.023);
    for(const y of [1.085,2.575])b.box(ink,x,y,.37,w-.074,.066,.057);
    const bars=coast?4:7;
    for(let j=0;j<bars;j++)b.box(coast?oak:0x444c55,x+(j-(bars-1)*.5)*(w-.127)/bars,1.769,.39,.043,2.564,.122);
  }
}

function approach(T,b,city,end){
  if(city==="gyeongju"){
    // Flat, irregular granite slabs in a narrow bed of river stone.
    for(let i=0;i<5;i++){
      const x=Math.sin(i*3.65)*.136,z=1.58+.61*i;
      const shape=new T.CylinderGeometry(1,1.025,.085,8).scale(.804+(i%2)*.068,1,.326);
      b.add(shape,[0xb4a08a,0xa59883,0xc3b298][i%3],x,-.013,z,0,.07*Math.cos(i));
      for(const s of [-1,1]){
        const stone=new T.IcosahedronGeometry(1,0).scale(.081,.057,.124);
        b.add(stone,i%2?0x796e65:0xa2988b,x+s*.872,.009,z+.14*s,0,i*.84);
      }
    }
    const pitch=(end-.815)/5;
    for(const s of [-1,1])for(let i=0;i<5;i++){
      b.box(i%2?0x8d847a:0x978e81,s*(.815+(i+.5)*pitch),.001,.69,pitch-.015,.076,1.32);
    }
  }else if(city==="pohang"){
    for(let i=0;i<9;i++){
      const z=.285+i*.392;
      if(i<3){
        for(const s of [-1,1])b.box(i%2?0x927357:0x785d48,s*1.992,.001,z,2.384,.058,.379);
      }else{
        b.box(i%2?0x98795c:0x826047,0,.001,z,1.865,.059,.379);
        for(const s of [-1,1])b.cyl(0x4a4741,s*.844,.033,z,.023,.023,.007,6);
      }
    }
  }
}

export function dressShop(T,b,lit,city,shop,depth){
  const end=(shop.span??12)*.5-.178;
  for(const s of [-1,1]){
    if(city!=="daegu"&&end>3.84){
      if(city==="gyeongju")hanok(b,lit,s,end);
      else arcade(b,lit,s,end,city==="pohang");
    }
    // A tapered warm wash on the rear display wall, independent of
    // directional shadows. Retain the colour of the clothes in front.
    const pane=new T.PlaneGeometry(2.284,1.828,6,4);
    lit.add(pane,0xffdb9d,s*1.937,1.431,depth+.049,0,0,0,v=>
      (.64+.33*v.y)*(.96-.16*v.x*v.x+.14*Math.cos((Math.abs(v.x)-.48)*5.45)));
    lit.box(0xffcc6b,s*1.937,2.37,.689,2.247,.036,.076);
    lit.box(0xffd783,s*.679,1.27,.861,.019,2.281,.033);
  }
  lit.cyl(0xffdb83,.34,1.979,.57,.114,.097,.041,12);
  approach(T,b,city,end);
}
