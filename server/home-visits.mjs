import {cityOf,cities} from "../public/economy.js";
import {tableAction} from "../public/home-meal.js";
import {restPlaces,defaultLayout} from "../public/home-layout.js";

const json=(data,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"no-store"}});
const fail=(error,status=400)=>json({error},status);
const closed=()=>json({error:"집주인이 나갔거나 방문이 끝났어요.",closed:true},409);
const validId=value=>typeof value==="string"&&/^[a-f0-9]{32}$/.test(value);
const nonce=()=>crypto.randomUUID().replaceAll("-","");
const ttl=18000,inviteLifetime=60000,chatLifetime=6000;
const entrance=x=>JSON.stringify({x,z:2.85,heading:0,moving:false,seat:null});
const authenticated="SELECT 1 FROM walkers WHERE room=? AND id=? AND player_key=? AND updated>=?";

// A visit is scoped to a fresh host session, not just a city, home or nickname.
// Joining the current host prevents a stale invitation following a reopened house.
const sameVisit="h.room=v.room AND h.player=v.host AND h.host=h.player AND h.visit=v.visit";
const liveMember=`SELECT 1 FROM home_visits v JOIN home_visits h ON ${sameVisit}
  WHERE v.room=walkers.room AND v.player=walkers.id AND v.updated>=? AND h.updated>=?`;

// Include only the recipient's invitation in the authenticated room response.
// Keep this on the existing roster query, so outdoors players never poll another API.
export const homePresenceFields=`
  EXISTS (${liveMember}) AS insideHome,
  CASE WHEN walkers.id=? THEN (
    SELECT json_object('from',v.host,'name',w.nickname,'city',h.city,'token',v.token,'expires',v.expires)
    FROM home_invites v JOIN home_visits h ON ${sameVisit}
    JOIN walkers w ON w.room=h.room AND w.id=h.player
    WHERE v.room=walkers.room AND v.recipient=walkers.id AND v.expires>? AND h.updated>=? AND w.updated>=?
  ) END AS homeInvite`;
export const homePresenceArgs=(id,now)=>[now-ttl,now-ttl,id,now,now-ttl,now-ttl];

export function leaveHome(db,{room,id,key}){
  // The same transaction that removes the outdoor walker ends any open house.
  return ["home_invites","home_visits"].map((table,i)=>db.prepare(`
    DELETE FROM ${table} WHERE room=? AND (${i?"player":"recipient"}=? OR host=?)
    AND EXISTS (SELECT 1 FROM walkers WHERE room=? AND id=? AND player_key=?)
  `).bind(room,id,id,room,id,key));
}
export function pruneHomes(db,now){
  return [
    db.prepare("DELETE FROM home_invites WHERE expires<?").bind(now),
    db.prepare("DELETE FROM home_visits WHERE updated<?").bind(now-ttl*2)
  ];
}

function cleanPose(p){
  if(!p||!Number.isFinite(p.x)||Math.abs(p.x)>5||!Number.isFinite(p.z)||Math.abs(p.z)>4||
     !Number.isFinite(p.heading)||typeof p.moving!=="boolean"||
     (p.seat!=null&&!restPlaces.includes(p.seat)))return null;
  return {x:p.x,z:p.z,heading:(p.heading%360+360)%360,moving:p.seat?false:p.moving,seat:p.seat??null};
}
function cleanMessage(chat,at){
  if(!validId(chat?.id)||typeof chat.text!=="string")return null;
  const text=chat.text.normalize("NFC").trim().replace(/\s+/g," ");
  return text&&[...text].length<=80&&!/[\p{Cc}\p{Bidi_Control}]/u.test(text)?{id:chat.id,text,at}:null;
}

function snapshot(db,auth,active){
  // Only the appearance, indoor pose and that home's public furniture cross the wire.
  // Extract a single home for the host row rather than reading or sharing the wallet.
  return db.prepare(`
    SELECT p.player AS id,p.host,p.city,p.visit,p.pose,p.updated,p.chat,w.nickname,w.coat,
      json_extract(w.avatar,'$.character','$.look','$.plushHead','$.plushBack') AS appearance,
      CASE WHEN p.player=p.host THEN json_extract(a.snapshot,'$.homes.' || h.city) END AS home
    FROM home_visits v
    JOIN walkers me ON me.room=v.room AND me.id=v.player
    JOIN home_visits h ON ${sameVisit}
    JOIN travel_accounts a ON a.owner=h.owner
    JOIN home_visits p ON p.room=h.room AND p.visit=h.visit
    JOIN walkers w ON w.room=p.room AND w.id=p.player
    WHERE v.room=? AND v.player=? AND me.player_key=? AND me.updated>=?
      AND v.updated>=? AND h.updated>=? AND p.updated>=? AND w.updated>=?
  `).bind(...auth,active,active,active,active);
}

function payload(rows,id,now,seat){
  const owner=rows.find(r=>r.id===r.host),me=rows.find(r=>r.id===id);
  if(!owner?.home||!me)return closed();
  const {style,furniture,layout}=JSON.parse(owner.home);
  const walkers=rows.map(row=>{
    const [character,look,plushHead,plushBack]=JSON.parse(row.appearance);
    const chat=row.chat&&JSON.parse(row.chat),{meal,...pose}=JSON.parse(row.pose);
    return {id:row.id,nickname:row.nickname||"동행",coat:row.coat??0x397e70,
      avatar:{character,look,plushHead,plushBack},pose,updated:row.updated,
      chat:chat?.at>now-chatLifetime?chat:undefined};
  });
  const seatTaken=seat&&JSON.parse(me.pose).seat!==seat;
  const {lamp,partyAt=0,meal}=JSON.parse(owner.pose),lampOn=Boolean(lamp);
  return json({host:owner.id,city:owner.city,now,lampOn,partyAt,meal,home:{style,furniture,layout},walkers,seatTaken:seatTaken||undefined});
}

export async function homeRequest(db,{room,id,key,homeVisit:cmd},now){
  if(!validId(key)||!cmd)return fail("방문 정보를 확인해 주세요.");
  const active=now-ttl,auth=[room,id,key,active],ops=[];
  let seat;
  switch(cmd.type){
    case "exit":
      await db.batch(leaveHome(db,{room,id,key}));
      return json({ok:true});
    case "decline":
      if(!validId(cmd.token))return fail("초대장을 확인해 주세요.");
      await db.prepare(`DELETE FROM home_invites WHERE room=? AND recipient=? AND token=?
        AND EXISTS (${authenticated})`).bind(room,id,cmd.token,...auth).all();
      return json({ok:true});
    case "enter":{
      if(!validId(cmd.secret)||typeof cmd.city!=="string"||!Object.hasOwn(cities,cmd.city))return fail("집을 확인해 주세요.");
      const {accountId}=await import("./economy.mjs");
      const owner=await accountId(cmd.secret);
      const walker=(await db.prepare(`SELECT avatar FROM walkers WHERE room=? AND id=? AND player_key=? AND updated>=?`)
        .bind(...auth).all()).results[0];
      if(!walker||cityOf(JSON.parse(walker.avatar))!==cmd.city)return fail("집이 있는 도시에 도착하면 입장할 수 있어요.",403);
      ops.push(db.prepare(`
        INSERT OR REPLACE INTO home_visits(room,player,host,visit,owner,city,updated,pose)
        SELECT ?,?,?,?,owner,?,?,? FROM travel_accounts
        WHERE owner=? AND json_type(snapshot,'$.homes.' || ?)='object' AND EXISTS (${authenticated})
        RETURNING player
      `).bind(room,id,id,nonce(),cmd.city,now,entrance(0),owner,cmd.city,...auth));
      break;
    }
    case "invite":{
      if(!validId(cmd.target)||id===cmd.target)return fail("초대할 친구를 골라 주세요.");
      ops.push(db.prepare(`
        INSERT INTO home_invites(room,recipient,host,visit,token,expires)
        SELECT h.room,walkers.id,h.host,h.visit,?,?
        FROM home_visits h JOIN walkers ON walkers.room=h.room
        WHERE h.room=? AND h.player=? AND h.host=h.player AND h.updated>=?
          AND walkers.id=? AND walkers.updated>=? AND walkers.player_key IS NOT NULL
          AND EXISTS (${authenticated}) AND NOT EXISTS (${liveMember})
        ON CONFLICT(room,recipient) DO UPDATE SET host=excluded.host,visit=excluded.visit,
          token=excluded.token,expires=excluded.expires
        WHERE home_invites.expires<=? OR home_invites.host=excluded.host
        RETURNING recipient
      `).bind(nonce(),now+inviteLifetime,room,id,active,cmd.target,active,...auth,active,active,now));
      break;
    }
    case "accept":{
      if(!validId(cmd.token))return fail("초대장을 확인해 주세요.");
      ops.push(db.prepare(`
        INSERT OR REPLACE INTO home_visits(room,player,host,visit,city,updated,pose)
        SELECT v.room,v.recipient,v.host,v.visit,h.city,?,?
        FROM home_invites v JOIN home_visits h ON ${sameVisit}
        JOIN walkers w ON w.room=h.room AND w.id=h.player
        WHERE v.room=? AND v.recipient=? AND v.token=? AND v.expires>? AND h.updated>=? AND w.updated>=?
          AND EXISTS (${authenticated} AND NOT EXISTS (${liveMember}))
        RETURNING player
      `).bind(now,entrance(parseInt(id[0],16)%2?.8:-.8),room,id,cmd.token,now,active,active,...auth,active,active));
      ops.push(db.prepare("DELETE FROM home_invites WHERE room=? AND recipient=? AND token=? AND changes()=1")
        .bind(room,id,cmd.token));
      break;
    }
    case "sync":{
      const pose=cleanPose(cmd.pose),chat=cleanMessage(cmd.chat,now);
      if(!pose||cmd.party!=null&&typeof cmd.party!=="boolean"||cmd.chat!=null&&!chat||cmd.lampOn!=null&&typeof cmd.lampOn!=="boolean")return fail("위치와 채팅 내용을 확인해 주세요.");
      seat=pose.seat;
      const data=JSON.stringify(pose);
      // Stationary polls avoid rewriting identical poses until the next heartbeat.
      const seatCheck=seat?`AND NOT EXISTS (
        SELECT 1 FROM home_visits other
        WHERE other.room=home_visits.room AND other.visit=home_visits.visit
          AND other.player<>home_visits.player AND other.updated>=? AND json_extract(other.pose,'$.seat')=?
      )`:"";
      // The lamp belongs to this visit. Preserve the host's switch state
      // across movement heartbeats, without changing the saved house.
      const ownedChair=seat==="chair"?`AND EXISTS (
        SELECT 1 FROM home_visits h JOIN travel_accounts a ON a.owner=h.owner
        JOIN json_each(a.snapshot,'$.homes.'||h.city||'.furniture') chair
        WHERE h.room=home_visits.room AND h.visit=home_visits.visit AND h.player=h.host AND chair.value='chair'
      )`:"";
      ops.push(db.prepare(`
        UPDATE home_visits SET pose=json_patch(?,json_object('lamp',json_extract(pose,'$.lamp'),'partyAt',json_extract(pose,'$.partyAt'),'meal',json_extract(pose,'$.meal'))),updated=?${chat?",chat=?":""}
        WHERE room=? AND player=? AND updated BETWEEN ? AND ? AND EXISTS (${authenticated})
          ${chat?"":"AND (json_remove(pose,'$.lamp','$.partyAt','$.meal')<>? OR updated<=?)"} ${seatCheck} ${ownedChair}
      `).bind(data,now,...(chat?[JSON.stringify(chat)]:[]),room,id,active,now,...auth,
        ...(chat?[]:[data,now-4000]),...(seat?[active,seat]:[])));
      if(cmd.meal!=null){
        // Read furniture and recipe only on a button press. Ordinary polls
        // keep the existing single batch. A stale/repeated press is a no-op.
        const rows=(await snapshot(db,auth,active).all()).results;
        const owner=rows.find(r=>r.id===r.host);
        if(!owner?.home)return closed();
        const table=defaultLayout(JSON.parse(owner.home)).find(p=>p.kind==="table");
        const meal=JSON.parse(owner.pose).meal;
        const option=tableAction(pose,table,meal,now,id);
        if(option?.action&&option.action===cmd.meal.action&&option.began===cmd.meal.began){
          const scope=`room=? AND visit=? AND player=host AND updated>=? AND EXISTS (${authenticated})
            AND EXISTS (SELECT 1 FROM home_visits v WHERE v.room=home_visits.room AND v.visit=home_visits.visit AND v.player=? AND v.updated>=?)`;
          const scopeArgs=[room,owner.visit,active,...auth,id,active];
          if(option.action==="eat"){
            // Append by player id so simultaneous servings never overwrite one another.
            const slot='$.meal.served."'+id+'"';
            ops.push(db.prepare(`UPDATE home_visits SET pose=json_set(pose,?,?) WHERE ${scope}
              AND json_extract(pose,'$.meal.began')=? AND json_extract(pose,'$.meal.turned')<=?
              AND json_extract(pose,?) IS NULL AND (SELECT count(*) FROM json_each(pose,'$.meal.served'))<4`)
              .bind(slot,now,...scopeArgs,meal.began,now-3000,slot));
          }else{
            const next=option.action==="cook"?{began:now,served:{}}:{...meal,turned:now};
            ops.push(db.prepare(`UPDATE home_visits SET pose=json_set(pose,'$.meal',json(?)) WHERE ${scope}
              AND json_extract(pose,'$.meal') IS ?`).bind(JSON.stringify(next),...scopeArgs,meal?JSON.stringify(meal):null));
          }
        }
      }
      if(cmd.party!=null)ops.push(db.prepare(`
        UPDATE home_visits SET pose=json_set(pose,'$.partyAt',?)
        WHERE room=? AND host=? AND player=host AND updated>=? AND EXISTS (${authenticated})
      `).bind(cmd.party?now:0,room,id,active,...auth));
      if(cmd.lampOn!=null)ops.push(db.prepare(`
        UPDATE home_visits SET pose=json_set(pose,'$.lamp',?)
        WHERE room=? AND player=host AND updated>=? AND EXISTS (${authenticated})
          AND EXISTS (SELECT 1 FROM home_visits v WHERE v.room=home_visits.room AND v.visit=home_visits.visit
            AND v.host=home_visits.player AND v.player=? AND v.updated>=?)
      `).bind(Number(cmd.lampOn),room,active,...auth,id,active));
      break;
    }
    default:return fail("방문 요청을 확인해 주세요.");
  }
  const results=await db.batch([...ops,snapshot(db,auth,active)]);
  if(cmd.type!=="sync"&&!results[0].results.length){
    if(cmd.type==="enter")return fail("이 도시에 소유한 집이 없어요.",403);
    if(cmd.type==="invite")return fail("지금은 초대할 수 없어요. 친구의 접속 상태를 확인해 주세요.",409);
    return fail("초대가 만료됐거나 집주인이 나갔어요.",409);
  }
  return payload(results.at(-1).results,id,now,seat);
}
