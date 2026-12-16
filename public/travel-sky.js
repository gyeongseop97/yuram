import * as T from "three";

// Paint the lit edges and shaded bases once. All cities use the same seamless
// panorama, including the coast's storm sky. No cloud geometry or noise loop per pixel.
let panorama;
export function cloudMap(){
  if(panorama)return panorama;
  const canvas=document.createElement("canvas");
  const w=canvas.width=2048,h=canvas.height=256,ctx=canvas.getContext("2d");
  let seed=91537;
  function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
  function puff(x,y,a,b,alpha,light){
    ctx.save();ctx.translate(x,y);ctx.scale(a,b);
    const fill=ctx.createLinearGradient(0,-1,0,1);
    fill.addColorStop(0,"#fffef5");fill.addColorStop(.16,"#f8fdff");
    fill.addColorStop(.65,light?"#e9f7ff":"#c5e2fa");fill.addColorStop(1,"#b3d2ef");
    ctx.fillStyle=fill;ctx.globalAlpha=alpha;
    ctx.beginPath();ctx.arc(0,0,1,0,Math.PI*2);ctx.fill();ctx.restore();
  }
  function bank(x,y,width,height,opacity){
    const peak=.32+random()*.36;
    const parts=[];
    for(let i=0;i<21;i++){
      const f=(i+random())/21,k=Math.max(0,1-Math.abs(f-peak)/(f<peak?peak:1-peak));
      const b=(.55+random()*.45)*(.09+k*k)*height*.52;
      parts.push([x+width*(f-.5),y-b*.79,width*(.045+random()*.06)+b*.48,b,opacity,random()>.52]);
    }
    for(let i=0;i<9;i++){
      parts.push([x+width*(random()-.5),y+height*(random()-.55)*.12,
        width*(.07+random()*.17),height*(.02+random()*.064),opacity*.65,false]);
    }
    for(const [px,py,...shape] of parts){
      puff(px,py,...shape);
      if(px<width)puff(px+w,py,...shape);
      if(px>w-width)puff(px-w,py,...shape);
    }
  }
  for(let i=0;i<20;i++)bank(i*w/20+53*random(),h-18-36*random(),80+105*random(),11+21*random(),.52);
  for(let i=0;i<11;i++)bank(i*w/11+112*random(),h-61-55*random(),66+106*random(),19+57*random(),.83);
  for(let i=0;i<17;i++)bank(random()*w,h-105-99*random(),29+72*random(),4+14*random(),.38);
  panorama=new T.CanvasTexture(canvas);
  panorama.wrapS=T.RepeatWrapping;panorama.colorSpace=T.SRGBColorSpace;
  return panorama;
}

export const cloudShader=`
  uniform sampler2D cloudMap;
  vec3 cloudscape(vec3 sky,vec3 d,float drift,float light,float sunset){
    if(d.y<=0. || d.y>=.57 || light<=.01)return sky;
    vec2 uv=vec2(atan(d.z,d.x)*.15915494+drift,d.y/.57);
    // Explicit derivatives keep the longitude seam out of the mip selection.
    vec4 p=textureGrad(cloudMap,uv,vec2(length(dFdx(d.xz))*.16,dFdx(uv.y)),
      vec2(length(dFdy(d.xz))*.16,dFdy(uv.y)));
    vec3 lit=p.rgb*mix(vec3(1.),vec3(1.,.64,.44),sunset);
    return mix(sky,lit,p.a*light*smoothstep(.01,.14,d.y));
  }
`;
