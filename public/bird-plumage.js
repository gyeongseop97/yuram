import {profile} from "./model-profiles.js";

// The breast, haunches and rising neck share contour rings. Beak and
// crown form a second skin on the pecking joint, down to the bill tip.
export function plumage(T,kind,c){
  const mag=kind==="magpie";
  const trunk=profile(T,[[.061,.018,.031,0,.015],[.076,.072,.106,0,.003],
    [.109,.109,.171,0,-.018],[.164,.129,.207,0,-.012],[.208,.128,.214,0,-.018],
    [.247,.111,.173,0,.019],[.273,.099,.116,0,.078],[.304,.079,.082,0,.117],[.333,.052,.053,0,.13]],
    {key:kind+"-trunk",sides:14,shape:(x,z,y)=>[x*(mag?.84:1),z,y],
     paint:(j,i,x,z,y)=>y<.153||y<.202&&z>.02?c.belly:y<.246?c.body:z>.148?c.throat:c.neck});
  const head=profile(T,[[-.057,.018,.021,0,-.022],[-.035,.065,.057,0,-.025],
    [.016,.081,.079,0,-.036],[.06,.078,.08,0,-.038],[.099,.060,.062,0,-.034],
    [.117,.041,.038,0,-.024],[.124,.025,.02,0,-.021],[.14,.02,.016,0,-.021],
    [mag?.189:.165,.013,.009,0,-.016],[mag?.217:.182,.001,.002,0,-.010]],
    {key:kind+"-head",sides:12,axis:"z",paint:j=>j<6?c.head:j===6&&!mag?0xebdfc9:c.bill});
  const tail=profile(T,[[-.24,.021,.01],[-.21,.062,.016],[-.145,.09,.02],[-.013,.061,.026],[.044,.042,.026]],
    {key:kind+"-fan",sides:10,power:.72,axis:"z",shape:(u,v,z,a)=>[u,v+z*.15,z*(mag?1.49:.88)],
     paint:(j,i)=>j===0?0x303447:i%3===0?0x273946:c.tail});
  return {trunk,head,tail,left:wingSurface(T,-1,false,false,c,mag),right:wingSurface(T,1,false,false,c,mag)};
}

// Arched leading edge and overlapping primary feather tips. Both sides
// are mirror images of the same loft, including the folded back edge.
export function wingSurface(T,side,gull=false,tip=false,coat,magpie=false){
  const sections=gull?tip?[[.513,.027,.091,-.103,-.067],[.614,.024,.106,-.087,-.098],
      [.753,.021,.092,-.046,-.172],[.897,.017,.06,.013,-.249],[1.015,.006,.008,.056,-.353]]:
    [[.01,.033,.119,0,-.012],[.14,.051,.153,-.038,-.011],[.28,.049,.159,-.091,-.017],
      [.46,.036,.131,-.123,-.043],[.56,.026,.109,-.097,-.075],[.617,.023,.104,-.087,-.097]]:
    [[-.022,.028,.07,0,0],[.061,.047,.14,.021,-.023],[.087,.05,.154,.029,-.032],
      [.114,.052,.16,.035,-.04],[.127,.054,.16,.037,-.043],[.153,.055,.157,.04,-.045],
      [.166,.055,.155,.042,-.047],[.187,.054,.153,.045,-.054],[.212,.052,.15,.049,-.061],
      [.23,.05,.145,.05,-.067],[.249,.048,.14,.051,-.072],[.268,.044,.132,.051,-.077],[.35,.03,.113,.034,-.14],[.44,.017,.081,.01,-.18],[.523,.004,.015,-.007,-.221]];
  const rows=side<0?sections.slice().reverse().map(([x,...a])=>[-x,...a]):sections;
  const g=profile(T,rows,{axis:"x",sides:10,key:"wing-"+[side,gull,tip,coat?.wing].join("-"),
    shape:(u,v,h,a,j)=>[u,v-(j%2&&(gull||Math.abs(h)>.25)?.014:0)*Math.max(0,-Math.cos(a)),h],
    paint:(j,i,u,v,h)=>{
      const x=Math.abs(h);
      if(!coat)return x>.79?0xafb9cd:(i>=4&&i<=6?0xb5c3cf:0xffffff);
      const band=magpie?x>.065&&x<.183&&v>-.122:(x>.12&&x<.16)||(x>.205&&x<.235);
      return band?coat.bar:x>.3?coat.tail:coat.wing;
    }});
  return g;
}
