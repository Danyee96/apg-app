'use strict';
(() => {
 let input = null, panel = null, month = null;
 const iso = date => `${String(date.getFullYear()).padStart(4,'0')}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
 function close(focus=false) { const previous=input; panel?.remove(); panel=null; input=null; month=null; if(focus&&previous?.isConnected)previous.focus(); }
 function place() {
  if(!input?.isConnected || !panel){close();return;}
  const r=input.getBoundingClientRect(), width=Math.min(320,innerWidth-20);panel.style.width=width+'px';panel.style.left=Math.max(10,Math.min(r.left,innerWidth-width-10))+'px';
  const below=innerHeight-r.bottom;panel.style.top=(below>=panel.offsetHeight+8?r.bottom+6:Math.max(10,r.top-panel.offsetHeight-6))+'px';
 }
 function setDate(value){
  if(!input)return;const control=input, previous=control.value;control.value=value;
  if(value && (!control.validity.valid)){control.value=previous;return;}
  close(true);control.dispatchEvent(new Event('input',{bubbles:true}));control.dispatchEvent(new Event('change',{bubbles:true}));
 }
 function draw(){
  if(!input||!panel)return;
  const locale=document.documentElement.lang==='ur'?'ur-PK':'en-GB', year=month.getFullYear(), m=month.getMonth();
  panel.replaceChildren();
  if(input.type==='month'){
   const header=document.createElement('div');header.className='theme-calendar-header';
   const prev=document.createElement('button');prev.type='button';prev.className='theme-calendar-arrow';prev.textContent='‹';prev.setAttribute('aria-label','Previous year');prev.onclick=()=>{month=new Date(year-1,m,1,12);draw();};
   const heading=document.createElement('strong');heading.textContent=String(year);heading.setAttribute('aria-live','polite');
   const next=document.createElement('button');next.type='button';next.className='theme-calendar-arrow';next.textContent='›';next.setAttribute('aria-label','Next year');next.onclick=()=>{month=new Date(year+1,m,1,12);draw();};header.append(prev,heading,next);panel.append(header);
   const grid=document.createElement('div');grid.className='theme-calendar-month-grid';
   for(let i=0;i<12;i++){const value=`${String(year).padStart(4,'0')}-${String(i+1).padStart(2,'0')}`,button=document.createElement('button');button.type='button';button.className='theme-calendar-month';button.textContent=new Intl.DateTimeFormat(locale,{month:'short'}).format(new Date(year,i,1,12));button.setAttribute('aria-label',new Intl.DateTimeFormat(locale,{month:'long',year:'numeric'}).format(new Date(year,i,1,12)));if(value===input.value)button.classList.add('is-selected');button.disabled=(input.min&&value<input.min)||(input.max&&value>input.max);button.onclick=()=>setDate(value);grid.append(button);}panel.append(grid);
   const footer=document.createElement('div');footer.className='theme-calendar-footer';const current=document.createElement('button');current.type='button';current.textContent='This month';const value=iso(new Date()).slice(0,7);current.disabled=(input.min&&value<input.min)||(input.max&&value>input.max);current.onclick=()=>setDate(value);footer.append(current);panel.append(footer);place();return;
  }
  const header=document.createElement('div');header.className='theme-calendar-header';
  const prev=document.createElement('button');prev.type='button';prev.className='theme-calendar-arrow';prev.textContent='‹';prev.setAttribute('aria-label','Previous month');prev.onclick=()=>{month=new Date(year,m-1,1);draw();};
  const heading=document.createElement('strong');heading.textContent=new Intl.DateTimeFormat(locale,{month:'long',year:'numeric'}).format(month);heading.setAttribute('aria-live','polite');
  const next=document.createElement('button');next.type='button';next.className='theme-calendar-arrow';next.textContent='›';next.setAttribute('aria-label','Next month');next.onclick=()=>{month=new Date(year,m+1,1);draw();};header.append(prev,heading,next);panel.append(header);
  const weekdays=document.createElement('div');weekdays.className='theme-calendar-grid theme-calendar-weekdays';weekdays.dir='ltr';for(let i=0;i<7;i++){const item=document.createElement('span');item.textContent=new Intl.DateTimeFormat(locale,{weekday:'short'}).format(new Date(2024,0,1+i,12));weekdays.append(item);}panel.append(weekdays);
  const grid=document.createElement('div');grid.className='theme-calendar-grid';grid.dir='ltr';const offset=(new Date(year,m,1).getDay()+6)%7, days=new Date(year,m+1,0).getDate();
  for(let i=0;i<offset;i++)grid.append(document.createElement('span'));
  for(let day=1;day<=days;day++){const date=new Date(year,m,day,12),value=iso(date),button=document.createElement('button');button.type='button';button.className='theme-calendar-day';button.textContent=String(day);button.setAttribute('aria-label',new Intl.DateTimeFormat(locale,{dateStyle:'full'}).format(date));if(value===input.value)button.classList.add('is-selected');if(value===iso(new Date()))button.classList.add('is-today');button.disabled=(input.min&&value<input.min)||(input.max&&value>input.max);button.onclick=()=>setDate(value);grid.append(button);}panel.append(grid);
  const jump=document.createElement('label');jump.className='theme-calendar-year';jump.append('Year');const yearInput=document.createElement('input');yearInput.type='number';yearInput.min='100';yearInput.max='9999';yearInput.value=String(year);yearInput.setAttribute('aria-label','Calendar year');yearInput.onchange=()=>{const y=Number(yearInput.value);if(y>=100&&y<=9999){month=new Date(y,m,1,12);draw();}};jump.append(yearInput);panel.append(jump);
  const footer=document.createElement('div');footer.className='theme-calendar-footer';if(!input.required){const clear=document.createElement('button');clear.type='button';clear.textContent='Clear';clear.onclick=()=>setDate('');footer.append(clear);}const today=document.createElement('button');today.type='button';today.textContent='Today';const value=iso(new Date());today.disabled=(input.min&&value<input.min)||(input.max&&value>input.max);today.onclick=()=>setDate(value);footer.append(today);panel.append(footer);place();
 }
 function open(control){close();input=control;const value=control.value||iso(new Date()),parts=value.split('-').map(Number);month=new Date(parts[0],parts[1]-1,1,12);panel=document.createElement('div');panel.className='theme-calendar';panel.setAttribute('role','dialog');panel.setAttribute('aria-label',control.type==='month'?'Choose month':'Choose date');(control.closest('dialog[open]')||document.body).append(panel);draw();}
 document.addEventListener('pointerdown',event=>{const control=event.target.closest('input[type="date"], input[type="month"]');if(control&&!control.disabled&&!control.readOnly){event.preventDefault();if(input===control)close(true);else{control.focus();open(control);}return;}if(panel&&!panel.contains(event.target))close();},true);
 document.addEventListener('click',event=>{const control=event.target.closest('input[type="date"], input[type="month"]');if(control&&!control.disabled&&!control.readOnly)event.preventDefault();},true);
 document.addEventListener('keydown',event=>{if(event.key==='Escape'&&panel&&(panel.contains(event.target)||event.target===input)){event.preventDefault();event.stopImmediatePropagation();close(true);return;}if(event.target.matches?.('input[type="date"], input[type="month"]')&&(event.key===' '||event.key==='Enter'||(event.altKey&&event.key==='ArrowDown'))){event.preventDefault();event.stopImmediatePropagation();open(event.target);}},true);
 document.addEventListener('scroll',event=>{if(panel&&!panel.contains(event.target))place();},true);window.addEventListener('resize',place);
})();
