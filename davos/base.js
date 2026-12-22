(() => {
 'use strict';
 const icons=__ICONS__;
 const $=selector=>document.querySelector(selector);
 const svg=name=>'<svg class="ico" role="presentation" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+(icons[name]||'')+'</svg>';
 window.dvIcon=svg;
 document.querySelectorAll('[data-icon]').forEach(el=>el.outerHTML=svg(el.dataset.icon));
 document.addEventListener('click',e=>e.target.closest('[data-close]')?.closest('dialog')?.close());
 if ('serviceWorker' in navigator && isSecureContext) navigator.serviceWorker.register('/davos/sw.js',{scope:'/davos/'}).catch(()=>{});
 let prompt;
 window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();prompt=e});
 const install=$('#install');
 if (matchMedia('(display-mode: standalone)').matches||navigator.standalone) install.hidden=true;
 window.addEventListener('appinstalled',()=>install.hidden=true);
 install.onclick=async()=>{if(prompt){const pending=prompt;prompt=null;try{await pending.prompt();await pending.userChoice;return}catch{}}$('#howto').showModal()};
 const reveal=$('#reveal');
 if(reveal)reveal.onclick=()=>{const el=$('#password'),hidden=el.type==='password';el.type=hidden?'text':'password';reveal.innerHTML=svg(hidden?'EyeOff':'Eye');reveal.setAttribute('aria-label',hidden?'Passwort ausblenden':'Passwort anzeigen')};
 window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
})();
