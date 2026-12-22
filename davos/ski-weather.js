// Open-Meteo returns local ISO times for Europe/Zurich. Summarise each
// location independently, even when one of the series is incomplete.
export function weatherName(code, daylight=true){
 if(code===0)return daylight?['Sun','Sonnig']:['Moon','Klar'];
 if(code===1)return daylight?['Sun','Meist sonnig']:['Moon','Meist klar'];
 if(code===2)return daylight?['CloudSun','Teils sonnig']:['Cloud','Leicht bewölkt'];
 if(code===3)return ['Cloudy','Bedeckt'];
 if(code===45||code===48)return ['CloudFog','Nebel'];
 if([56,57,66,67].includes(code))return ['CloudRain','Eisregen'];
 if([51,53,55].includes(code))return ['CloudDrizzle','Nieselregen'];
 if([61,63,65].includes(code))return ['CloudRain','Regen'];
 if([71,73,75,77,85,86].includes(code))return ['CloudSnow','Schneefall'];
 if([80,81,82].includes(code))return ['CloudRain','Regenschauer'];
 if([95,96,99].includes(code))return ['CloudLightning','Gewitter'];
 return ['CircleHelp','Keine Angabe'];
}

function skiRating({points,wind,gust,precipitation,probability,sun}){
 if(![wind,gust,precipitation,probability,sun].every(Number.isFinite)||points.some(p=>p.symbol==='CircleHelp'))
  return ['unknown','Offen'];
 const fog=points.filter(p=>p.symbol==='CloudFog').length;
 const wet=points.some(p=>p.code>=50)||precipitation>0;
 if(points.some(p=>p.symbol==='CloudLightning'||p.text==='Eisregen')||wind>=40||gust>=70||fog>=5||precipitation>=4)
  return ['poor','Ungünstig'];
 if(wind>=25||gust>=50||fog>=3||precipitation>=1||sun<2)
  return ['mixed','Wechselhaft'];
 if(sun>=5&&!wet&&!fog&&probability<60)return ['great','Sehr gut'];
 return ['good','Gut'];
}

function skiOutlook(points){
 if(points.some(p=>p.symbol==='CircleHelp'))return ['CircleHelp','Keine Angabe','Einzelne Stundenwerte fehlen.'];
 // Count clear and mostly clear together. In a tie prefer the wetter or
 // foggier condition. A brief shower should never mask seven dry hours.
 const groups=new Map();
 for(const p of points){
  const group=p.symbol==='Sun'?'Sun':p.text;
  if(!groups.has(group))groups.set(group,[]);
  groups.get(group).push(p);
 }
 const ordered=[...groups.values()].sort((a,b)=>b.length-a.length||b[0].code-a[0].code);
 const main=ordered[0],symbol=main[0].symbol;
 const text=symbol==='Sun'?(main.filter(p=>p.code===0).length>=main.length/2?'Sonnig':'Meist sonnig'):main[0].text;
 const change=ordered.slice(1).find(g=>g[0].symbol==='CloudLightning'||g[0].text==='Eisregen')||
  ordered.slice(1).find(g=>g[0].code>=45)||ordered[1];
 const phrase=s=>['Sonnig','Meist sonnig','Teils sonnig','Bedeckt'].includes(s)?s.toLowerCase():s;
 if(!change)return [symbol,text,'Von 9 bis 16 Uhr '+phrase(text)+'.'];
 const start=change[0].hour,end=change.at(-1).hour,other=change[0].text;
 const rest=ordered.length>2?'überwiegend ':'';
 if(end-start+1!==change.length)return [symbol,text,'Zeitweise '+phrase(other)+', sonst '+rest+phrase(text)+'.'];
 if(start===9&&ordered.length===2)return [symbol,text,'Morgens '+phrase(other)+', ab '+(end+1)+' Uhr '+phrase(text)+'.'];
 if(end===16&&ordered.length===2)return [symbol,text,text+', ab '+start+' Uhr '+phrase(other)+'.'];
 const when=start===end?'Um '+start:'Von '+start+' bis '+end;
 return [symbol,text,when+' Uhr '+phrase(other)+', sonst '+rest+phrase(text)+'.'];
}

export function skiDay(location,date){
 const {hourly:h,daily:d}=location,day=d.time.indexOf(date);
 const at=hour=>date+'T'+String(hour).padStart(2,'0')+':00';
 const index=new Map(h.time.map((t,i)=>[t,i]));
 const hours=Array.from({length:8},(_,i)=>9+i);
 const read=(k,i)=>Number.isFinite(h[k]?.[i])?h[k][i]:null;
 const points=hours.map(hour=>{
  const i=index.get(at(hour)),code=read('weather_code',i);
  const [symbol,text]=weatherName(code);
  return {hour,code,symbol,text,temp:read('temperature_2m',i)};
 });
 // Instantaneous forecasts include both endpoints. Sums, probabilities
 // and gusts at e.g. 10:00 refer to the interval from 09:00 to 10:00.
 const combine=(key,op,previousHour=true)=>{
  const data=hours.slice(previousHour?1:0).map(hour=>read(key,index.get(at(hour))));
  return data.every(Number.isFinite)?op(...data):null;
 };
 const sum=(...a)=>a.reduce((s,n)=>s+n,0);
 const toHours=s=>Number.isFinite(s)?s/3600:null;
 const previous=new Date(Date.parse(date+'T00:00:00Z')-86400000).toISOString().slice(0,10);
 const start=index.get(previous+'T18:00'),end=index.get(at(8));
 // Count the actual intervals, including the short/long night at the DST change.
 let night=null;
 if(end-start>=13&&end-start<=15){
  const values=h.time.slice(start+1,end+1).map((_,i)=>read('snowfall',start+1+i));
  const expected=Array.from({length:14},(_,i)=>i<5?previous+'T'+(19+i)+':00':at(i-5));
  const springForward=date.slice(5,7)==='03'&&Number(date.slice(-2))>=25&&new Date(date).getUTCDay()===0;
  const complete=expected.every(t=>index.has(t)||(springForward&&t===at(2)));
  if(complete&&values.every(Number.isFinite))night=sum(...values);
 }
 const result={
  points,night,outlook:skiOutlook(points),wind:combine('wind_speed_10m',Math.max,false),
  gust:combine('wind_gusts_10m',Math.max),probability:combine('precipitation_probability',Math.max),
  precipitation:combine('precipitation',sum),sun:toHours(combine('sunshine_duration',sum)),
  dailySun:toHours(d.sunshine_duration?.[day]),low:d.temperature_2m_min?.[day],
  high:d.temperature_2m_max?.[day],snow:d.snowfall_sum?.[day]
 };
 result.rating=skiRating(result);
 return result;
}
