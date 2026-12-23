// Coordinates in WGS84 from the Swiss federal address and public transport
// stop registers (geo.admin.ch). The selected destination stays in this tab.
(() => {
 const $=s=>document.querySelector(s),icon=window.dvIcon;
 const places=[
   ['Hotel Strela','Obere Strasse 39, Davos Platz','Hotel',46.795887,9.819175,'left'],
   ['Bahnhof Davos Platz','Rhätische Bahn · Davos Platz','TrainFront',46.791775,9.821014,'left'],
   ['Jakobshornbahn','Talstation · Brämabüelstrasse 11, Davos Platz','CableCar',46.791672,9.822188,'right'],
   ['Schatzalpbahn','Talstation · Promenade 63, Davos Platz','TramFront',46.797268,9.821270,'right'],
   ['Eisstadion Davos','Spengler Cup · Eisbahnstrasse 5, Davos Platz','Trophy',46.798397,9.825463,'right'],
   ['Parsennbahn','Talstation · Promenade 157, Davos Dorf','CableCar',46.808403,9.838383,'left'],
   ['Bahnhof Davos Dorf','Rhätische Bahn · Davos Dorf','TrainFront',46.809555,9.841829,'right']
 ].map(([name,address,symbol,lat,lng,side])=>({name,address,symbol,position:[lat,lng],side}));
 const list=$('#town-list'),choice=$('#town-choice'),canvas=$('#town-map'),error=$('#town-error');
 let map,tiles,loading=false,selected=0,overview=true,people=false;
 const markers=[],buttons=[];
 function directions(place,walk){
   const url=new URL('https://www.google.com/maps/dir/');
   url.searchParams.set('api','1');
   url.searchParams.set('destination',place.position.join(','));
   if(walk){
     url.searchParams.set('origin',places[0].position.join(','));
     url.searchParams.set('travelmode','walking');
   }
   return url.href;
 }
 function select(i,focus=true){
   selected=i;
   const place=places[i];
   choice.value=String(i);
   buttons.forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));
   $('#town-place').textContent=place.name;
   $('#town-address').textContent=place.address;
   $('#town-route').href=i===0?$('#hotelRoute').href:directions(place,false);
   $('#town-walk').hidden=i===0;
   if(i!==0)$('#town-walk').href=directions(place,true);
   if(focus)overview=false;
   if(!map)return;
   markers.forEach((m,j)=>{
     const pin=m.getElement();
     pin.classList.toggle('chosen',i===j);
     pin.setAttribute('aria-pressed',String(i===j));
     m.setZIndexOffset(i===j?1000:0);
   });
   if(focus){
     map.setView(place.position,Math.max(16,map.getZoom()||0),{animate:false});
     markers[i].openTooltip();
   }
 }
 function showAll(){
   if(!map)return;
   markers.forEach(m=>m.closeTooltip());
   map.fitBounds(places.map(p=>p.position),{paddingTopLeft:[40,45],paddingBottomRight:[40,23],maxZoom:15,animate:false});
   overview=true;
 }
 function redraw(){
   if(!map||!canvas.clientWidth)return;
   map.invalidateSize({pan:false,animate:false});
   if(overview&&!people)showAll();
 }
 places.forEach((place,i)=>{
   choice.add(new Option(place.name,String(i)));
   const b=document.createElement('button');
   b.type='button';b.innerHTML=icon(place.symbol);
   b.append(place.name);
   b.onclick=()=>select(i);
   buttons.push(b);list.append(b);
 });
 choice.onchange=()=>select(Number(choice.value));
 $('#town-reset').onclick=()=>{if(!people)showAll();else window.dispatchEvent(new Event('dv-fit'))};
 select(0,false);
 function mount(){
   loading=false;
   if(!canvas.clientWidth||map)return;
   const L=window.L,showOverview=overview;
   if(!L){error.hidden=false;return}
   map=L.map(canvas,{zoomControl:false,attributionControl:false,scrollWheelZoom:false,
     minZoom:4,maxZoom:18,zoomSnap:.25,zoomAnimation:false,fadeAnimation:false,markerZoomAnimation:false,
     worldCopyJump:true});
   L.control.zoom({zoomInTitle:'Vergrössern',zoomOutTitle:'Verkleinern'}).addTo(map);
   showAll();
   tiles=L.tileLayer('https://wmts.geo.admin.ch/1.0.0/ch.swisstopo.pixelkarte-farbe/default/current/3857/{z}/{x}/{y}.jpeg',
     {maxZoom:18,noWrap:true,referrerPolicy:'no-referrer',updateWhenIdle:true,keepBuffer:1});
   tiles.on('loading',()=>{error.hidden=true});
   tiles.on('tileerror',()=>{error.hidden=false});
   tiles.addTo(map);
   places.forEach((place,i)=>{
     // Opposite pin corners point at nearby stations without obscuring each other.
     const pin=L.divIcon({className:'town-pin '+place.side+(i===0?' hotel-pin':''),html:icon(place.symbol),
       iconSize:[34,34],iconAnchor:[place.side==='left'?34:0,34],tooltipAnchor:[place.side==='left'?-17:17,-37]});
     const marker=L.marker(place.position,{icon:pin,title:place.name,keyboard:true,autoPanOnFocus:false})
       .addTo(map).bindTooltip(place.name,{direction:'top',opacity:1});
     marker.getElement().setAttribute('aria-label',place.name);
     marker.on('click',()=>select(i));
     marker.on('keydown',e=>{
       if(e.originalEvent.key===' '){L.DomEvent.stop(e.originalEvent);select(i)}
     });
     markers.push(marker);
   });
   select(selected,!showOverview);
   map.on('dragstart zoomstart',()=>{overview=false});
   if(window.ResizeObserver)new ResizeObserver(redraw).observe(canvas);
   function mode(active){
     people=active;
     markers.forEach(m=>active?m.remove():m.addTo(map));
     overview=false;redraw();
     if(!active){showAll();select(selected,false)}
   }
   window.dispatchEvent(new CustomEvent('dv-map-ready',{detail:{map,L,mode,showAll}}));
 }
 function open(){
   if(location.hash!=='#ort')return;
   if(map){redraw();return}
   if(loading)return;
   if(window.L){mount();return}
   loading=true;
   const script=document.createElement('script');
   script.src='/davos/leaflet.js';
   script.onload=mount;
   script.onerror=()=>{loading=false;error.hidden=false;script.remove()};
   document.head.append(script);
 }
 $('#town-retry').onclick=()=>{error.hidden=true;if(tiles)tiles.redraw();else open()};
 window.addEventListener('hashchange',open);
 open();
})();
