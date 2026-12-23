// Individual turn pockets at the ends of Gangchang Bridge. Counts on the
// longer network links do not include all auxiliary lanes here. Last checked
// against the 2025-12 northbound and 2025-05 southbound road panoramas.
export function applyJunctions(roads,profile){
  function section(i,width,count,fields={},at){
    const r=roads[i],old=profile(i);
    if(!r||old?.oneway!==1)throw Error("Expected one-way road at "+i);
    const part={...r,width,lanes:{...old,count,forward:count,...fields}};
    if(!at)return roads[i]=part;
    // Split on a shared node. Keep indices and incidence of other roads stable.
    const split=r.points.findIndex(p=>p.x===at[0]&&p.z===at[1]);
    if(split<=0||split>=r.points.length-1)throw Error("Missing ramp at "+i);
    roads[i]={...r,points:r.points.slice(0,split+1)};
    part.points=r.points.slice(split);
    roads.push(part);
    return part;
  }
  const turn="left|through;left|right";
  const approach=section(14567,9.6,3,{turn},[-11354.9,1831.2]);
  approach.dasaApproach=true;
  approach.lanes.junctions=[{...approach.points.at(-1),turn,crosswalk:false,stop:false}];
  section(14568,9.6,3,{turn,junctions:[
    {x:-11336.9,z:1652.7,turn,crosswalk:true},
    {x:-11335.1,z:1630,crosswalk:false,stop:false,turn:""}
  ]}).dasaApproach=true;
  section(13826,15,5,{turn:"through|through|through|through;right|right"});
  section(14697,15,5,{junctions:[{x:-11336.9,z:1652.7,crosswalk:false,stop:true}]});
  // The inner lane on the north approach from Paho is marked for left
  // turns and U-turns. A blank token leaves the unsigned lane undecided.
  const paho=roads[13580];
  paho.lanes={...profile(13580),backTurn:"left;reverse||right"};
  section(14620,6.6,2,{},[-11377.8,1663.6]);
  section(14570,6.6,2);
  // Southbound Dasa fork: the two through lanes continue onto 14632.
  // The access road bends away to the right and feeds a one-lane link.
  // A second lane on that spur would terminate in the middle of the fork.
  const spur=section(14570,roads[13686].width,1,{},[-11393.3,1783]);
  spur.dasaSpur=true;
  section(14632,6.6,2).dasaSouth=true;
  // Narrow two-way streets. The arrows belong at the photographed
  // junction only, not at every crossing on these long polylines.
  for(const [id,x,z,clearance] of [[244,-202.7,2892.2,0],[376,315.7,-1103.6,3.3]]){
    const road=roads[id];
    if(!road.points.some(p=>p.x===x&&p.z===z))throw Error("Changed intersection "+id);
    road.lanes={...profile(id),yellowEdge:true,junctions:[
      {x,z,turn:"through;left",crosswalk:true,clearance}
    ]};
  }
  // The two-lane bend immediately south of the university gate has
  // broken yellow edge and centre lines (June 2026).
  roads[6169].lanes={...profile(6169),brokenSouthOfGate:true};
}
