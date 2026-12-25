import assert from 'node:assert/strict';
import {readingState,temperatureSummary,placeTemperatureLabels} from '../frontend/house-control/src/temperature-display.js';
const row=(value,stale=false)=>({metrics:{temperature_f:value},stale});
assert.deepEqual(temperatureSummary([row(0),row(72),row(100,true),row(null)],true),{recent:2,stale:1,missing:1,min:0,max:72});
assert.equal(readingState(row(0),true).value,0);
assert.equal(readingState(row(72),false).status,'stale');
assert.equal(readingState(row(NaN),true).status,'missing');
for(const [temp,band] of [[69.9,'cold'],[70,'comfortable'],[75,'comfortable'],[75.1,'warm'],[78,'hot']])assert.equal(readingState(row(temp),true).band,band);
assert.equal(readingState(row(100,true),true).band,'unknown');
assert.equal(temperatureSummary([row(100,true)],true).max,null);
for(const [width,height] of [[640,400],[350,220]]){
 const labels=placeTemperatureLabels(Array.from({length:8},(_,i)=>({id:i,x:width/2,y:height/2,w:100,h:55,priority:i===7?3:1})),width,height);
 assert.equal(labels[0].id,7);
 for(const a of labels){
   assert(a.x>=0&&a.y>=0&&a.x+a.w<=width&&a.y+a.h<=height);
   for(const b of labels.filter(b=>b!==a))assert(!(a.x<b.x+b.w&&a.x+a.w>b.x&&a.y<b.y+b.h&&a.y+a.h>b.y));
 }
}
console.log('Temperature display: fresh/stale/missing, zero values, boundaries, range and bounded non-overlapping labels passed');

const house={left:150,right:490,top:45,bottom:355};
const outside=placeTemperatureLabels(Array.from({length:6},(_,i)=>({id:i,x:220+i*35,y:100+i*30,w:100,h:45})),640,400,house);
assert.equal(outside.length,6);
for(const a of outside){
 assert(a.x+a.w<=house.left-12 || a.x>=house.right+12 || a.y+a.h<=house.top-12 || a.y>=house.bottom+12);
 assert(a.x>=0 && a.x+a.w<=640 && a.y>=0 && a.y+a.h<=400);
 for(const b of outside.filter(b=>b!==a))assert(!(a.x<b.x+b.w&&a.x+a.w>b.x&&a.y<b.y+b.h&&a.y+a.h>b.y));
}
assert.equal(placeTemperatureLabels([{x:200,y:200,w:100,h:50}],400,400,{left:0,right:400,top:0,bottom:400}).length,0);
console.log('Outside-house callouts: six sensors stay off the home, separated, bounded, and overflow stays in the list');
const {temperatureSparkline}=await import('../frontend/house-control/src/temperature-display.js');
const times=['2026-10-18T00:00:00Z','2026-10-18T01:00:00Z','2026-10-18T02:00:00Z'];
const crossing=temperatureSparkline([60,80,82],times);
assert.deepEqual(new Set(crossing.paths.map(row=>row.band)),new Set(['cold','normal','hot']));
assert.equal(crossing.min,60);assert.equal(crossing.max,82);
const gaps=temperatureSparkline([60,null,80],times);
assert.equal(gaps.paths.length,0);assert.equal(gaps.dots.length,2);
assert.equal(temperatureSparkline([null,null,null],times).min,null);
assert.equal(temperatureSparkline([0,0,0],times).min,0);
console.log('24h sparklines split at 68/78 degrees, retain zeros, and never connect missing buckets');
const {gableProfile}=await import('../frontend/house-control/src/barn-roof.js');
for(const bounds of [{minX:0,maxX:10,minZ:0,maxZ:6},{minX:-5,maxX:2,minZ:3,maxZ:14}]){
 const points=gableProfile(bounds,2.6);
 assert(points[1][1]>points[0][1]);assert.equal(points[1][1],points[4][1]);
 for(const [x,y,z] of points)assert(x>=bounds.minX&&x<=bounds.maxX&&z>=bounds.minZ&&z<=bounds.maxZ&&y>=2.6);
}
console.log('Barn gables keep eaves and ridge within either footprint orientation');

const {fieldLevels,fieldAt,fieldColor,paintField,FIELD_REACH}=await import('../frontend/house-control/src/temperature-field.js');
const fieldPlan={levels:[{id:'first',name:'First',elevation:0},{id:'up',name:'Up',elevation:3}],
 rooms:[{id:'a',rect:[0,0,4,4]},{id:'b',rect:[4,0,4,4]},{id:'c',rect:[0,0,4,4],level:'up'}]};
const placed=(room_id,position,value,stale=false)=>({placement:{room_id,position},metrics:{temperature_f:value},stale});
assert.equal(fieldLevels(fieldPlan,[]).size,0);
assert.equal(fieldLevels(fieldPlan,[{metrics:{temperature_f:70}},placed('gone',[1,1],70)]).size,0);
assert.equal(fieldLevels(fieldPlan,[placed('a',[1,1],70),placed('b',[6,1],80,true),placed('b',[6,2],null)]).size,0);
const twoLevels=fieldLevels(fieldPlan,[placed('a',[1,2],0),placed('b',[7,2],80),placed('c',[1,1],99)]);
assert.deepEqual([...twoLevels.keys()],['first']);
const points=[{x:1,z:2,value:70},{x:7,z:2,value:80}];
assert(Math.abs(fieldAt(points,1,2)-70)<.05);assert(Math.abs(fieldAt(points,4,2)-75)<1e-9);
for(let x=0;x<=8;x+=.5){const value=fieldAt(points,x,1);assert(value>=70&&value<=80);}
assert(fieldAt(points,2,2)<fieldAt(points,5,2));
assert.equal(fieldAt(points,1-FIELD_REACH-.1,2),null);
const bands={cold:[0,0,200],comfortable:[200,200,0],warm:[200,100,0],hot:[200,0,0]};
assert.deepEqual(fieldColor(-10,bands),bands.cold);assert.deepEqual(fieldColor(72.5,bands),bands.comfortable);
assert.deepEqual(fieldColor(76.5,bands),bands.warm);assert.deepEqual(fieldColor(120,bands),bands.hot);
assert.deepEqual(fieldColor(74.5,bands),[200,150,0]);
const pixels=paintField(points,[-12,0,20,4],20,4,bands);
assert.equal(pixels.length,320);assert.equal(pixels[3],0);assert.equal(pixels[79],255);
console.log('Temperature field: needs two fresh placed sensors per level, stays within readings, and leaves far areas unknown');
