// Extra fabric in the front panel only, eased into the side seams. The
// same continuous curve is used for the jersey, outerwear and its trims.
export function frontDrape(y,forward){
  if(forward<=0)return 0;
  const t=(y-.292)/.186;
  return Math.max(0,1-t*t)**2*forward*forward;
}

// One uninterrupted surface per limb. The intermediate joint preserves the
// round outer contour of a bent knee/elbow, even during a deep squat.
export function makeLimbSkin(T) {
  const cache = new Map();
  const identity = new T.Matrix4();
  const sides = 14;
  // A shirt is cut from one continuous surface. Leave two armholes in the
  // bodice and use those exact boundary vertices as the first sleeve loops.
  function summerTop(woman){
    const p=[],uv=[],bones=[],weights=[],color=[],indices=[],rows=[];
    const stitch=(a,b,c,d,reverse=false)=>reverse?
      indices.push(a,c,b,a,d,c):indices.push(a,b,c,a,c,d);
    function point(x,y,z,arm,w,u,v,shade=1){
      const i=p.length/3;
      p.push(x,y,z);uv.push(u,v);bones.push(12,arm,0,0);
      weights.push(1-w,w,0,0);color.push(shade,shade,shade);return i;
    }
    // Two cuts with the same armhole loops and neck binding. The bottom
    // rings sit over the waistband instead of flaring away from the leg.
    const body=[...(woman?[
      [-.089,.237,.164],[-.08,.239,.169],[-.061,.237,.167],[-.046,.233,.163],
      [-.021,.222,.158],[.021,.197,.144],[.062,.172,.128],[.107,.162,.117],
      [.149,.165,.119],[.214,.181,.132],[.268,.195,.145],[.319,.198,.149],
      [.373,.190,.138],[.419,.176,.128],[.461,.156,.111]
    ]:[
      [-.102,.224,.164],[-.093,.228,.168],[-.078,.229,.17],[-.059,.227,.165],
      [-.031,.222,.161],[.02,.215,.15],[.062,.204,.14],[.106,.198,.136],
      [.149,.2,.138],[.214,.217,.149],[.268,.231,.158],[.319,.243,.161],
      [.377,.24,.155],[.43,.228,.141],[.466,.192,.12]
    ]),[.468,.125,.100],
      [.484,.108,.102],[.491,.098,.095],[.495,.085,.084],[.487,.065,.064]
    ];
    for(const [j,[y,rx,rz]] of body.entries()){
      const row=[];
      for(let i=-16;i<16;i++){
        const a=i*Math.PI/16,c=Math.cos(a),s=Math.sin(a);
        const fold=.005*Math.cos(7*a+9*y)*Math.exp(-((y+.022)**2)/.009)
          +.003*Math.cos(a*11-y*6);
        const front=woman?frontDrape(y,c):0;
        const drape=.009*Math.sin(3*a+.3)*Math.max(0,.4-y)-.012*Math.max(0,-c)*Math.max(0,.2-y)*3
          -.006*front+.003*front*Math.cos(5*a+11*y);
        const neck=j>=15?Math.max(0,c)**2*(j===15?.019:.023):0;
        const dye=j<2||j===16?.79:j===17?1.15:1;
        row.push(point(s*(rx+fold),y+drape-neck,c*(rz+fold)+.043*front,s<0?13:14,
          Math.max(0,Math.abs(s)-.63)*(j>=10&&j<=14?.56:0),.5+i/32,(y+.146)/.634,dye));
      }
      if(j)for(let i=0;i<32;i++){
        if(j>10&&j<=14&&(i>=4&&i<12||i>=20&&i<28))continue;
        const n=(i+1)%32;
        stitch(rows[j-1][i],rows[j-1][n],row[n],row[i]);
      }
      rows.push(row);
    }
    for(const side of [-1,1]){
      const at=(y,a)=>rows[y][16+side*a];
      let loop=[];
      for(let y=10;y<14;y++)loop.push(at(y,4));
      for(let i=4;i<12;i++)loop.push(at(14,i));
      for(let y=14;y>10;y--)loop.push(at(y,12));
      for(let i=12;i>4;i--)loop.push(at(10,i));
      for(const [j,[y,width,bank,bend]] of [[.343,.073,.095,.38],[.315,.082,.066,.66],
        [.277,.084,.032,.89],[.235,.086,.011,1],[.227,.088,.010,1],[.212,.089,.01,1],
        [.211,.076,.010,1],[.218,.061,.010,1]].entries()){
        const next=loop.map((start,k)=>{
          const a=(k-6)*Math.PI/12,rad=width*(1+.021*Math.cos(a*5+j*.43));
          const x=side*(.193+rad*Math.cos(a)),z=-rad*1.09*Math.sin(a);
          const py=y+bank*Math.cos(a);
          const u=side<0?.195:.805;
          return point(x,py,z,side<0?13:14,bend,u+.036*Math.sin(a),(py+.146)/.634,j===4?.66:j===5?1.12:j>5?.63:1);
        });
        loop.forEach((a,k)=>{
          const l=(k+1)%loop.length;
          stitch(a,loop[l],next[l],next[k],side>0);
        });
        loop=next;
      }
    }
    // Relax the joined armholes along the surface. Work from the control
    // cage once, never on a posed arm. Keep hems and neck binding crisp.
    const neighbourhood=Array.from({length:p.length/3},()=>new Set());
    for(let i=0;i<indices.length;i+=3)for(let k=0;k<3;k++){
      const a=indices[i+k],b=indices[i+(k+1)%3];
      neighbourhood[a].add(b);neighbourhood[b].add(a);
    }
    for(let pass=0;pass<4;pass++){
      const src=p.slice();
      neighbourhood.forEach((links,i)=>{
        const x=Math.abs(src[3*i]),y=src[3*i+1];
        if(x<.094||y<.265||!links.size)return;
        const factor=Math.min(.59,(y-.265)*10,(x-.094)*9);
        for(let k=0;k<3;k++){
          let total=0;
          for(const j of links)total+=src[j*3+k];
          p[i*3+k]+=factor*(total/links.size-src[i*3+k]);
        }
      });
    }
    const g=new T.BufferGeometry();
    for(const [attr,buffer,size] of [["position",p,3],["uv",uv,2],["color",color,3],["skinWeight",weights,4]])
      g.setAttribute(attr,new T.Float32BufferAttribute(buffer,size));
    g.setAttribute("skinIndex",new T.Uint16BufferAttribute(bones,4));
    g.setIndex(indices);g.computeVertexNormals();return g;
  }
  const jersey=summerTop(false),fittedJersey=summerTop(true);
  function tailor(top,woman,legs,rig){
    top.geometry=woman?fittedJersey:jersey;
    for(let i=0;i<legs.length;i++){
      const hip=legs[i].upper;
      hip.position.x=(i?1:-1)*(woman?.104:.089);
      // The inside seams are anchored to the pelvis, not the rotating femur.
      rig.boneInverses[15+i].makeTranslation(hip.position.x,hip.position.y,0);
    }
  }
  function shirt(chest,rig,material){
    const top=new T.SkinnedMesh(jersey,material);
    top.name="Sewn jersey";chest.add(top);top.bind(rig,identity);
    top.boundingSphere=new T.Sphere(new T.Vector3(0,.2,0),.66);
    top.visible=false;return top;
  }
  class Fold extends T.Bone {
    updateMatrixWorld(force) {
      this.quaternion.identity().slerp(this.driver.quaternion,.5);
      super.updateMatrixWorld(force);
    }
  }

  function chain(parent,x,y,lengths,index) {
    const upper=new T.Bone(), lower=new T.Bone(), fold=new Fold(), end=new T.Group();
    parent.add(upper);upper.add(lower,fold);lower.add(end);
    upper.position.set(x,y,0);lower.position.y=fold.position.y=-lengths[0];
    end.position.y=-lengths[1]; fold.driver=lower;
    return {upper,lower,fold,end,lengths,index,target:new T.Vector3()};
  }

  function surface({lengths:[a,b],index,upper},r1,r2,style,shinOnly) {
    const key=[index,upper.position.x,r1,r2,style,shinOnly].join("/");
    if(cache.has(key))return cache.get(key);
    const tucked=style.endsWith("-boot");
    if(tucked)style=style.slice(0,-5);
    const sleeve=index>=2, padded=style==="padded", short=style==="short",shorts=style==="shorts",skin=short||shorts||style==="skin"||style==="forearm";
    const cuffs=style==="jogger",wide=style==="wide",straight=style==="straight";
    const fabric=cuffs||wide||straight,trousers=style==="trousers"||fabric,joined=shorts||trousers;
    const knee=r1*.41+r2*.59;
    // Normalised distance from shoulder/hip, then radius. The centre row
    // belongs to both halves and has a single set of smooth normals.
    const rings=[
      [-.32,.012*r1],[-.27,.46*r1],[-.16,.78*r1],[0,r1*.96],
      [.22,r1*(skin&&sleeve?.94:1.04)],[.40,r1*(padded?.89:1)],[.59,r1*(padded?1.05:.96)],
      [.76,knee*(padded?.92:1.018)],[.89,knee*(sleeve?.96:.92)],[1,knee*(sleeve?.99:.91)],
      [1.11,knee*(sleeve?.96:.92)],[1.24,r2*(padded?1.11:1.025)],[1.39,r2*(padded?.94:1.045)],
      [1.58,r2*(padded?1.08:1)],[1.78,r2*(skin?.81:sleeve?.93:.85)],
      [1.91,r2*(skin?.72:sleeve?.92:.76)],[1.99,r2*(skin?.71:sleeve?.86:.67)],
      [2.02,r2*.71],[2.032,r2*.01]
    ];
    // An actual turned hem is sewn into the sleeve at the split.
    if(short)rings.splice(5,2,[.426,r1*1.04],[.465,r1*1.09],[.50,r1*1.08],
      [.51,r1*.77],[.525,r1*.761],[.59,r1*.741]);
    if(trousers)rings.splice(0,6,[-.19,.105],[-.155,.115],[.04,.122],[.17,.121],[.26,.118],
      [.315,.117],[.395,r1*1.056],[.52,r1*1.018]);
    // Keep the joined waist and the shared knee loop. The outside seam
    // carries the extra ease, while the inside seam clears the other leg.
    if(fabric){
      rings.length=8;
      if(wide||cuffs)rings.splice(6,2,[.395,.116],[.52,.116]);
      if(cuffs)rings.push([.61,.115],[.78,.112],[.95,.105],[1,.104],[1.1,.103],[1.23,.105],
        [1.36,.106],[1.59,.099],[1.69,.093],[1.73,.091],[1.78,.09],[1.8,.076],
        [1.81,.073],[1.865,.071],[1.88,.065],[2,.02]);
      else{
        const hem=wide?.122:.096;
        rings.push([.61,wide?.117:.101],[.78,wide?.115:.098],[.94,wide?.115:.094],
          [1,wide?.114:.096],[1.08,wide?.114:.094],[1.24,wide?.116:.096],
          [1.47,hem],[1.71,hem],[1.81,hem*1.009],[1.85,hem*.986],[1.89,hem],
          [1.91,hem*1.012],[1.96,hem*1.012],[1.965,hem*.86],[1.958,.056]);
        if(straight)rings.splice(-7,7,[1.72,.098],[1.746,.096],[1.754,.098],[1.762,.096],[1.773,.067],[2,.042]);
      }
    }
    // High boots receive a tucked cuff. Stop the lower leg inside
    // the shaft, leaving room for the shoe to rotate as the foot rolls.
    if(tucked){
      const start=rings.findIndex(row=>row[0]>1.47);
      rings.splice(start,rings.length-start,[1.515,cuffs?.102:.091],[1.555,.09],
        [1.573,.078],[1.625,.058],[1.80,.052],[2,.045]);
    }
    if(shorts)rings.splice(0,8,[-.19,.102],[-.155,.103],[.04,.111],[.17,.113],[.26,.114],
      [.315,.113],[.395,.112],[.52,r1*.99],[.618,r1*1.05],
      [.635,r1*1.028],[.685,r1*1.038],[.694,r1*.76],[.712,r1*.70],[.79,r1*.70]);
    if(skin&&sleeve)rings.splice(-4,4,[1.88,.039],[1.965,.036],[2.012,.034],[2.066,.026],[2.09,.002]);
    const p=[],joints=[],weights=[],triangles=[],uv=[];
    let split=0;
    for(const [t,r] of rings) {
      const start=p.length/3, base=index*3;
      if(t===(short?.51:shorts?.694:1))split=triangles.length;
      const f=Math.min(1,Math.abs(t-1)/.32), ease=f*f*(3-2*f);
      const y=t<=1?-t*a:-a-(t-1)*b;
      const offset=sleeve ? Math.max(0,.17-t)*r1*.59*(index===2?1:-1) : shorts?(index===0?-1:1)*.011*Math.max(0,1-t):0;
      for(let i=0;i<sides;i++){
        const theta=i*Math.PI*2/sides;
        let x=Math.sin(theta)*r+offset,z=Math.cos(theta)*r*(sleeve?1:1.04),py=y,seat=0;
        // Carry the patella forward and place the calf volume behind the
        // shin. The elbow and wrist have the opposite line of action.
        if(t>.55&&t<1.98){
          const joint=Math.exp(-((t-1)**2)/.042),muscle=Math.exp(-((t-1.38)**2)/.094);
          z+=(sleeve?-1:1)*r*(joint*.06-muscle*.095);
          x*=1-joint*.048+muscle*.024;
          if(!sleeve)x+=(index===0?-1:1)*.005*muscle;
        }
        // Cut both trouser panels from the same waist contour. Both
        // centre seams and the saddle share the pelvis transform, so the
        // two leg openings can move independently without opening a gap.
        const side=index===0?-1:1,k=(sides+2+side*i)%sides;
        if(fabric&&t>.395){
          const ease=Math.min(1,(t-.395)*4),fold=.0035*Math.sin(5*theta+1.1*t)*ease;
          const cuff=cuffs&&t>=1.8;
          const ankle=Math.exp(-((t-1.83)**2)/.012);
          const crease=fold*(cuff?.16:1)+ankle*.004*Math.sin(theta*3+t*34);
          x+=Math.sin(theta)*crease;
          z+=Math.cos(theta)*crease;
          py+=.006*Math.cos(theta*2+.51*t)*ankle;
          if(wide||cuffs)x+=side*Math.max(0,r-.097)*ease*.63;
          if(t>=1.89&&wide)py+=.014*Math.max(0,Math.cos(theta));
        }
        if(joined&&t<.52){
          const seam=k===0||k>=11,inside=k>11,angle=k*Math.PI/11;
          const fullness=Math.min(1,.82+(t+.19)*.62);
          const blend=Math.min(1,Math.max(0,(t-.17)/.35));
          const free=seam?Math.max(0,(t-.315)/.205):blend;
          const front=inside?(k===12?-.34:.34):Math.cos(angle);
          const taper=seam?Math.max(0,(t-.17)/.145):0;
          const cross=seam?0:(.115+Math.abs(upper.position.x))*fullness*Math.sin(angle);
          x+=(side*cross-upper.position.x-x)*(1-free);
          z+=(front*r*(1.15-.52*taper)-z)*(1-free);
          if(inside)py-=.021*(1-free);
          seat=seam?1-free:Math.min(1,Math.max(0,1-(t+.06)/.46));
        }
        p.push(x,py,z);
        uv.push(i/sides,1-t*.5);
        joints.push(base+(t>1?2:0),base+1,seat?15+index:0,0);weights.push(ease-seat,1-ease,seat,0);
        if(start&&!(joined&&t<=.315&&(index===0?k===0||k>11:k>=11))) {
          const m=start+i,n=start+(i+1)%sides;
          triangles.push(m-sides,m,n,n,n-sides,m-sides);
        }
      }
    }
    const g=new T.BufferGeometry();
    g.setAttribute("position",new T.Float32BufferAttribute(p,3));
    g.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
    g.setAttribute("skinIndex",new T.Uint16BufferAttribute(joints,4));
    g.setAttribute("skinWeight",new T.Float32BufferAttribute(weights,4));
    g.setIndex(triangles);g.computeVertexNormals();
    g.addGroup(0,split,0);g.addGroup(split,triangles.length-split,1);
    if(style==="forearm")g.setDrawRange(5*sides*6,triangles.length-5*sides*6);
    if(shinOnly)g.setDrawRange(split,triangles.length-split);
    cache.set(key,g);return g;
  }

  function bind(limbs,material) {
    const bones=[],inverse=[];
    for(const {upper,fold,lower,lengths:[a]} of limbs){
      bones.push(upper,fold,lower);
      inverse.push(identity,new T.Matrix4().makeTranslation(0,a,0),new T.Matrix4().makeTranslation(0,a,0));
    }
    // All four meshes use the same palette and therefore one GPU upload.
    bones.push(limbs[2].upper.parent,limbs[2].upper,limbs[3].upper);
    inverse.push(identity,new T.Matrix4().makeTranslation(.189,-.397,0),
      new T.Matrix4().makeTranslation(-.189,-.397,0));
    for(const {upper} of limbs.slice(0,2)){
      bones.push(upper.parent);
      inverse.push(new T.Matrix4().makeTranslation(upper.position.x,upper.position.y,0));
    }
    const rig=new T.Skeleton(bones,inverse);
    for(const limb of limbs){
      const mesh=new T.SkinnedMesh(surface(limb,.09,.08,"plain",false),material);
      mesh.name=limb.index<2?"Trousers":"Sleeve";
      limb.upper.add(mesh);mesh.bind(rig,identity);
      // Avoid recalculating a skinned bounding sphere from all vertices.
      mesh.boundingSphere=new T.Sphere(new T.Vector3(),.75);
      limb.bottom=mesh;
    }
    return rig;
  }
  function fit(limb,r1,r2,material,lower=material,style="plain",shinOnly=false) {
    const mesh=limb.bottom;
    mesh.geometry=surface(limb,r1,r2,style,shinOnly);
    mesh.material=material===lower?material:[material,lower];
    mesh.visible=!shinOnly;
  }
  return {chain,bind,fit,shirt,tailor};
}
