import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {skiDay,weatherName} from '../davos/ski-weather.js';

const date='2026-12-26',previous='2026-12-25';
const dates=[previous,date];
const hourly={
 time:dates.flatMap(d=>Array.from({length:24},(_,i)=>d+'T'+String(i).padStart(2,'0')+':00')),
 ...Object.fromEntries(Object.entries({
  weather_code:0,precipitation:0,precipitation_probability:15,temperature_2m:-5,
  wind_speed_10m:12,wind_gusts_10m:28,snowfall:0,sunshine_duration:3600
 }).map(([key,value])=>[key,Array(48).fill(value)]))
};
const daily={time:dates,weather_code:[3,61],sunshine_duration:[1800,27000],
 temperature_2m_min:[-12,-6],temperature_2m_max:[-8,-2],snowfall_sum:[2,1]};
const calculate=(modify=()=>{})=>{
 const data=structuredClone({hourly,daily});
 modify(data.hourly,data.daily);
 return skiDay(data,date);
};
const hour=t=>24+t;

// The 24-hour code, overnight rain and a windy evening must not dominate the ski day.
const day=calculate(h=>{
 h.weather_code[hour(0)]=61;
 h.weather_code[hour(8)]=71;
 h.weather_code[hour(17)]=95;
 h.wind_speed_10m[hour(17)]=70;
 h.wind_gusts_10m[hour(9)]=110;
 h.precipitation[hour(9)]=5;
 h.precipitation_probability[hour(9)]=100;
 h.sunshine_duration[hour(9)]=0;
 h.snowfall[18]=10;
 h.snowfall[19]=1;
 h.snowfall[hour(0)]=.75;
 h.snowfall[hour(8)]=1;
 h.snowfall[hour(9)]=12;
});
assert.deepEqual(day.points.map(p=>p.hour),[9,10,11,12,13,14,15,16]);
assert.deepEqual(day.points.filter(p=>p.hour%2).map(p=>p.hour),[9,11,13,15]);
assert.equal(day.outlook[0],'Sun');
assert.equal(day.night,2.75);
assert.equal(day.snow,1);
assert.equal(day.precipitation,0);
assert.equal(day.probability,15);
assert.equal(day.sun,7);
assert.equal(day.dailySun,7.5);
assert.deepEqual([day.low,day.high],[-6,-2]);
assert.equal(day.rating[1],'Sehr gut');
const fog=calculate(h=>h.weather_code.fill(45,hour(9),hour(11)));
assert.deepEqual(fog.outlook,['Sun','Sonnig','Morgens Nebel, ab 11 Uhr sonnig.']);
assert.equal(fog.rating[1],'Gut');
const midday=calculate(h=>h.weather_code.splice(hour(9),8,3,3,48,48,48,3,3,3));
assert.equal(midday.outlook[0],'Cloudy');
assert.match(midday.outlook[2],/11 bis 13 Uhr Nebel/);
assert.equal(midday.rating[1],'Wechselhaft');
assert.equal(calculate(h=>h.weather_code.fill(71)).outlook[0],'CloudSnow');
assert.equal(calculate(h=>h.weather_code.fill(45)).rating[0],'poor');
assert.equal(calculate(h=>h.sunshine_duration.fill(0)).rating[0],'mixed');
assert.equal(calculate(h=>h.weather_code[hour(16)]=95).rating[0],'poor');
assert.equal(calculate(h=>h.weather_code[hour(10)]=67).rating[0],'poor');
assert.equal(calculate(h=>h.wind_speed_10m[hour(9)]=40).rating[0],'poor');
assert.equal(calculate(h=>h.wind_gusts_10m[hour(16)]=70).rating[0],'poor');
assert.equal(calculate(h=>h.wind_gusts_10m[hour(16)]=50).rating[0],'mixed');
assert.equal(calculate(h=>h.precipitation[hour(16)]=4).rating[0],'poor');
assert.equal(calculate(h=>h.precipitation[hour(10)]=1).rating[0],'mixed');
assert.equal(calculate(h=>h.precipitation_probability[hour(11)]=60).rating[0],'good');
assert.equal(calculate(h=>h.snowfall[hour(2)]=null).night,null);
assert.equal(calculate(h=>h.time[hour(2)]='').night,null);
assert.equal(calculate(h=>h.time[hour(14)]='').rating[0],'unknown');
assert.equal(calculate(h=>h.sunshine_duration[hour(12)]=null).sun,null);
assert.equal(calculate(h=>h.temperature_2m[hour(9)]=null).points[0].temp,null);
assert.equal(calculate(h=>h.weather_code[hour(12)]=null).outlook[0],'CircleHelp');
assert.equal(calculate((h,d)=>d.sunshine_duration[1]=null).dailySun,null);
assert.equal(weatherName(0,false)[0],'Moon');
assert.equal(weatherName(null)[1],'Keine Angabe');
console.log('PASS day/night boundaries, local hours, fog, wind, gusts, sunshine, precipitation and unavailable data');

// An optional real response is a local check, never part of a published build.
if(process.argv[2]){
 const data=JSON.parse(readFileSync(process.argv[2],'utf8'));
 for(const d of [date,'2026-12-27','2026-12-28']){
  for(const [i,loc] of data.entries()){
   const s=skiDay(loc,d);
   console.log(d,i?'Berg':'Tal',s.outlook[2],s.rating[1],s.dailySun?.toFixed(1),s.night?.toFixed(1));
   assert.notEqual(s.rating[0],'unknown');
   assert.ok(s.sun>=0&&s.sun<=7.001);
   assert.ok(s.dailySun>=s.sun-.001);
   assert.ok(s.night>=0);
   for(const pt of s.points)assert.equal(pt.temp,loc.hourly.temperature_2m[loc.hourly.time.indexOf(d+'T'+String(pt.hour).padStart(2,'0')+':00')]);
  }
 }
}
