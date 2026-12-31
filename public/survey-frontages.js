// OSM categories shared with the Dongseong storefront catalogue. Keep the
// business activity but not real franchise names, logos or private contact data.
const names={0:"온결 패션",1:"바른안경",5:"빛 사진관",6:"하루제과",7:"오후 커피",8:"우리약국",9:"젤라토",
 10:"옷장",14:"뷰티룸",17:"오락실",18:"골목책방",21:"소품상점",22:"봄 화장품",23:"휴대폰",
 27:"한결 스포츠",32:"은빛공방",38:"초록커피",39:"가방가게",41:"헤어살롱",42:"신발가게",44:"달빛호프",
 45:"동네식당",46:"한끼버거",47:"하루마트"};
export const tradeName=k=>names[k];
// Share the same dimmer with hanok windows. A variable instead of a
// material registry lets streamed districts release their own meshes.
export let tradeLights=0;
export function updateTradeLights(night,hour){
 tradeLights=night*(hour>=7&&hour<22?.69:.25);
}
function tradeIllumination(){this.emissiveIntensity=tradeLights;}
export function ringId([a,b]){
 return b&&[...a,...b].map(v=>Math.round(v*10)).join(":");
}

// Choose a real wall nearest the tenant point. Do not extend a sign around
// a corner or over the roof. Batch the entire district into one draw.
export function wallFor(ring,px,pz,open){
   const area=ring.reduce((sum,[x,z],i)=>{const [u,v]=ring[(i+1)%ring.length];return sum+x*v-u*z;},0);
   if(!area)return;
   const dir=Math.sign(area);
   let best=Infinity,edge;
   for(let i=0;i<ring.length;i++){
     const [x,z]=ring[i],[u,v]=ring[(i+1)%ring.length],dx=u-x,dz=v-z;
     const len=Math.hypot(dx,dz);
     if(len<3.25)continue;
     const w=Math.min(4.9,len*.87),margin=(w*.5+.1)/len;
     const t=Math.max(margin,Math.min(1-margin,((px-x)*dx+(pz-z)*dz)/(len*len)));
     const X=x+dx*t,Z=z+dz*t,score=Math.hypot(X-px,Z-pz);
     const nx=dz*dir/len,nz=-dx*dir/len;
     const access=[1.35,1.8,2.25,.95].find(d=>open(X+nx*d,Z+nz*d));
     const cost=score+(access?0:80);
     if(cost<best){best=cost;edge=[X,Z,dx/len,dz/len,w,dir,access];}
   }
   return edge;
}
export function storefronts(T,root,wx,wz,ground,open){
 const vertices=[],uv=[],indices=[],keys=[];
 function add(ring,tenant,height){
   if(!tenant||height<2.5)return;
   const [k,px,pz]=tenant;
   const edge=wallFor(ring,px,pz,open);
   if(!edge||!names[k])return;
   const [x,z,dx,dz,w,dir]=edge;
   if(!keys.includes(k))keys.push(k);
   const cell=keys.indexOf(k),col=cell%4,row=Math.floor(cell/4);
   const H=Math.min(height-.1,3.22);
   const y0=ground({x:x+dz*dir*.23,y:z-dx*dir*.23});
   // Separate recessed glass, projecting lightbox, returns, sill and
   // sloping awning. Narrow UV slices use the border colours of the atlas.
   function quad(a,b,c,d,left,top,right,bottom){
     const i=vertices.length/3;
     for(const [u,v,depth] of [a,b,c,d]){
       const along=(.5-u)*w*dir;
       vertices.push(wx(x+dx*along+dz*dir*depth),y0+H*v,wz(z+dz*along-dx*dir*depth));
     }
     for(const [s,t] of [[left,bottom],[right,bottom],[right,top],[left,top]])
       uv.push((col+s/256)/4,row+t/128);
     indices.push(i,i+1,i+2,i,i+2,i+3);
   }
   function panel(l,r,lo,hi,front,back,left,top,right,bottom){
     const a=[l,lo,front],b=[r,lo,front],c=[r,hi,front],d=[l,hi,front];
     quad(a,b,c,d,left,top,right,bottom);
     if(front===back)return;
     const A=[l,lo,back],B=[r,lo,back],C=[r,hi,back],D=[l,hi,back];
     quad(A,a,d,D,2,3,5,28);quad(b,B,C,c,2,3,5,28);
     quad(d,c,C,D,2,3,5,28);quad(A,B,b,a,2,4,5,28);
   }
   panel(0,1,-.065,.712,.23,-.04,1,39,255,127);
   panel(-.008,1.008,.71,1,.395,-.04,1,1,255,39);
   for(const u of [0,.37,.61,.98])panel(u,u+.02,-.045,.71,.278,.227,2,47,4,76);
   // Project the counters, aprons, door pull and header toward the street.
   // All UVs reuse the same atlas so the district is still one draw.
   panel(.556,.566,.245,.398,.357,.229,140,76,142,99);
   for(const [l,r] of [[.023,.365],[.632,.977]]){
     panel(l,r,.023,.204,.355,.227,9,103,93,122);
     panel(l-.003,r+.003,.204,.244,.419,.227,7,95,93,102);
     panel(l,r,.588,.616,.341,.227,17,48,80,50);
   }
   if([6,7,9,38,44,45,46].includes(k)){
     for(const start of [.047,.652])for(let i=0;i<3;i++){
       const u=start+i*.093;
       panel(u,u+.048,.244,.308+.014*(i%2),.337,.236,15+i*12,86,23+i*12,95);
     }
     quad([0,.651,.73],[1,.651,.73],[1,.718,.26],[0,.718,.26],2,3,7,26);
     panel(0,1,.624,.651,.735,.69,3,33,6,39);
   }
 }
 function finish(){
   if(!indices.length||typeof document==="undefined")return;
   const canvas=document.createElement("canvas");
   const rows=Math.ceil(keys.length/4);
   canvas.width=1536;canvas.height=192*rows;
   for(let i=1;i<uv.length;i+=2)uv[i]=1-uv[i]/rows;
   const g=canvas.getContext("2d");
   keys.forEach((k,i)=>{
     g.setTransform(1.5,0,0,1.5,i%4*384,Math.floor(i/4)*192);
     const fill=(c,x,y,w,h)=>{g.fillStyle=c;g.fillRect(x,y,w,h);};
     const color=({38:"#235244",8:"#147958",7:"#733e26",6:"#ac5629",45:"#962f25",44:"#4a3240"})[k]??["#354856","#595047","#543c39"][k%3];
     fill("#332f2b",0,0,256,128);
     const glass=g.createLinearGradient(0,46,0,128);
     glass.addColorStop(0,"#46555a");glass.addColorStop(.55,"#8e8e80");glass.addColorStop(1,"#403b36");
     const word=(s,x,y,size,c)=>{g.fillStyle=c;g.font="700 "+size+"px 'Malgun Gothic',sans-serif";g.textAlign="center";g.fillText(s,x,y);};
     for(const [x,w] of [[6,88],[98,57],[159,91]]){
       fill(glass,x,43,w,81);fill("#fbe0ab",x+9,48,w-18,2);
       if(x===98){
         fill("#d1a66e",x+42,76,2,23);fill("#fff1cb",x+8,69,26,11);
         word("OPEN",x+21,77,7,color);fill("#adac9f",x,120,w,4);continue;
       }
       fill("#60462f",x,95,w,8);fill("#ad7b4f",x,103,w,19);
       for(let j=1;j<w;j+=5)fill("#765639",x+j,103,1,19);
       if([38,7,6,9,44,45,46].includes(k)){
         const menu=({38:"커피",7:"커피",6:"오늘의 빵",9:"빙수",44:"안주",45:"차림표",46:"버거"})[k];
         fill("#312d27",x+20,57,48,26);word(menu,x+44,66,7,"#ffdda5");
         for(const j of [0,1,2])for(const u of [25,49])fill("#e0c8a3",x+u,69+j*4,12+j,1.5);
         for(const u of [10,77]){
           fill("#211810",x+u,44,1,15);
           g.fillStyle="#ffdf99";g.beginPath();g.arc(x+u,60,4,0,Math.PI*2);g.fill();
           fill("#482d1e",x+u-5,56,10,3);
         }
         for(let j=0;j<6;j++){
           fill(j%2?"#dfbe7b":"#faf0cd",x+9+12*j,87,8,8);
           fill(color,x+8+12*j,86,10,2);
         }
       }else if([0,10,27,42].includes(k)){
         for(let j=0;j<3;j++){
           const u=x+17+27*j;
           fill("#292625",u,45,1,22);fill(["#ece7db","#b77856","#24344b"][j],u-8,66,16,26);
           fill(["#ece7db","#b77856","#24344b"][j],u-12,67,24,8);
         }
       }else for(const y of [65,80,95]){
         fill("#3c332a",x,y,w,2);
         for(let j=0;j<8;j++)fill(["#e9ba76","#b27467","#c7d1cd","#93886c"][j%4],x+5+j*10,y-9,7,9);
       }
       g.fillStyle="rgba(200,230,240,.1)";g.beginPath();g.moveTo(x,45);g.lineTo(x+30,45);g.lineTo(x+71,122);g.lineTo(x+34,122);g.fill();
     }
     fill(color,0,0,256,39);fill("#edc991",2,37,252,2);
     g.textAlign="center";g.font="700 22px 'Yuram Sign','Malgun Gothic',sans-serif";g.fillStyle="#fff5e2";g.fillText(names[k],128,27,203);
     for(const x of [10,227])fill("#edc991",x,19,19,1.25);
   });
   const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
   const geo=new T.BufferGeometry();
   geo.setAttribute("position",new T.Float32BufferAttribute(vertices,3));
   geo.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
   geo.setIndex(indices);geo.computeVertexNormals();
   const mat=new T.MeshStandardMaterial({map,roughness:.71,emissive:0xffdbac,emissiveMap:map,emissiveIntensity:0});
   mat.onBeforeRender=tradeIllumination;
   root.add(new T.Mesh(geo,mat));
 }
 return {add,finish};
}
