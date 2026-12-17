import assert from "node:assert/strict";
import {ITEMS} from "../public/activities.js";
import {createFoodEffects,foodHint,foodStats} from "../public/food-effects.js";

const at=1700000000000;
let edible=0,alcohol=0;
for(const [kind,item] of Object.entries(ITEMS)){
  const effects=createFoodEffects();
  effects.consume(kind,at);
  const start=at+item.duration;
  if(item.alcohol||!["먹기","마시기"].includes(item.verb)){
    assert.deepEqual(effects.active(start),[],kind);
    assert.equal(Boolean(foodHint(kind)),Boolean(item.alcohol),kind);
    if(item.alcohol)alcohol++;
    continue;
  }
  edible++;
  assert.deepEqual(effects.active(start-1),[],kind);
  const rows=effects.active(start);
  assert.ok(rows.length>0,kind);
  for(const {stat,percent,until} of rows){
    assert.ok(foodStats[stat]&&percent>0,kind);
    assert.ok(foodHint(kind).includes(foodStats[stat]+" +"+percent+"%"),kind);
    assert.equal(effects.factor(stat,start),1+percent/100);
    if(stat==="move")assert.ok(effects.factor(stat,start)*6.675<8);
    if(stat==="cycle")assert.ok(effects.factor(stat,start)*9.4<12);
    assert.ok(until>start&&effects.factor(stat,until-1)>1);
    assert.equal(effects.factor(stat,until),1);
  }
  assert.deepEqual(effects.active(rows[0].until),[]);
}
assert.equal(foodHint("coffee"),"각성 · 이동 속도 +15% · 3분");
assert.equal(foodHint("parfait"),foodHint("crepe"));
assert.equal(foodHint("toString"),"");

const saved=new Map();
Object.defineProperty(globalThis,"localStorage",{configurable:true,value:{
  getItem:key=>saved.get(key)??null,setItem:(key,value)=>saved.set(key,value),removeItem:key=>saved.delete(key)
}});
const f=createFoodEffects(),start=at+ITEMS.coffee.duration;
f.load("여울",at);
f.consume("coffee",at);
assert.equal(f.factor("move",start-1),1);
assert.equal(f.factor("move",start),1.15);
assert.equal(f.factor("cycle",start),1);
assert.equal(f.factor("move",start+180000),1);
f.consume("coffee",at+20000);
f.consume("coffee",at+20000); // repeated response
f.consume("coffee",at+10000); // stale response
assert.equal(f.active(start+19999)[0].until,start+180000);
assert.equal(f.active(start+20000)[0].until,start+200000);
assert.equal(f.factor("move",start+20000),1.15);
assert.equal(f.factor("move",start+199999),1.15);
assert.equal(f.factor("move",start+200000),1);
f.consume("icedAmericano",at+30000);
f.consume("sashimi",at+31000);
f.consume("grilledClam",at+32000);
assert.equal(f.factor("move",start+31000),1.18);
assert.equal(f.factor("move",start+181000),1.15);
assert.equal(f.factor("bite",start+33000),1.35);
assert.equal(f.factor("reel",start+33000),1.25);
const trip=createFoodEffects();
trip.load("여울",at+40000);
assert.deepEqual(trip.active(at+40000),f.active(at+40000));
trip.load("다른 여행자",at+40000);
assert.deepEqual(trip.active(at+40000),[]);
trip.load("여울",at+300000);
assert.deepEqual(trip.active(at+300000),[]);
assert.equal(saved.size,0);
trip.consume("beefCurry",at+300000);
const key=[...saved.keys()][0];
saved.set(key,"broken");
trip.load("여울",at);
assert.deepEqual(trip.active(at),[]);
saved.set(key,JSON.stringify([[null],["coffee",at+9999999],["fake",at+50000]]));
trip.load("여울",at);
assert.deepEqual(trip.active(at),[]);
Object.defineProperty(globalThis,"localStorage",{get(){throw Error("blocked");}});
trip.load("여울",at);
trip.consume("bibimbap",at);
assert.equal(trip.active(at+2000).length,2);
console.log("Food effects passed for",edible,"foods and drinks,",alcohol,"alcohol types, refresh, stacking, travel and expiry.");
