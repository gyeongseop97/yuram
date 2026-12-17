// WebGL can advertise a sample count for the canvas that isn't available on
// an offscreen colour or depth format. Query both once, never on each frame.
const supported=new WeakMap();
function levels(renderer,hdr){
  const gl=renderer.getContext?.();
  if(!gl?.getInternalformatParameter)return [];
  if(!supported.has(gl))supported.set(gl,{});
  const cache=supported.get(gl),key=hdr?"hdr":"preview";
  if(!cache[key]){
    const samples=format=>gl.getInternalformatParameter(gl.RENDERBUFFER,format,gl.SAMPLES)??[];
    const color=samples(hdr?gl.RGBA16F:gl.SRGB8_ALPHA8),depth=samples(gl.DEPTH_COMPONENT24);
    cache[key]=[4,2].filter(n=>color.includes(n)&&depth.includes(n));
  }
  return cache[key];
}
export function previewSamples(renderer){return levels(renderer,false)[0]??0;}

export function lightingSamples(renderer,handheld){
  const choices=levels(renderer,true);
  // Count physical pixels, including device scale. A 1080p desktop fits four
  // taps. Wide and high-density screens use the in-pass edge filter instead.
  const budget=handheld?4000000:9600000;
  return (width,height)=>choices.find(n=>width*height*n<=budget)??0;
}
