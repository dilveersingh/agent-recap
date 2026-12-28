const $=x=>document.getElementById(x),fmt=n=>n.toLocaleString('en-US'),compact=n=>new Intl.NumberFormat('en',{notation:'compact',maximumFractionDigits:1}).format(n)
const months='January February March April May June July August September October November December'.split(' ')
const date=n=>new Date(n*86400000).toLocaleDateString('en-US',{timeZone:'UTC',month:'long',day:'numeric'})
const duration=n=>n>=3600000?(n/3600000).toFixed(1)+' hours':n>=60000?(n/60000).toFixed(1)+' min':Math.max(1,Math.round(n/1000))+' sec'
const hour=h=>((h+11)%12+1)+(h<12?' AM':' PM')
const tabs=[...document.querySelectorAll('nav button')]
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
const snapshot=null
function start(){
 if(!snapshot)return sample()
 data=null;demo=false
 $('year').replaceChildren(...Object.keys(snapshot).reverse().map(y=>new Option(y,y)))
 $('period').value=-1;$('status').textContent='Private snapshot   ·   Codex   /   Local time at import'
 rebuild()
}
let s,periodLabel,cards=[],data,demo,page=0,mode=0,playing=!reduced,busy=false,recording=false,elapsed=0,stamp=0,progress=[]
const music=new Audio()
music.loop=true
$('addTrack').onclick=()=>$('sound').click()
music.addEventListener('loadedmetadata',()=>{$('trackState').textContent='Local track · '+Math.round(music.duration)+' sec · loops with playback';$('addTrack').textContent='Remove soundtrack'})
music.onerror=()=>{if(music.src){$('sound').click();notifyUser('Choose an audio file supported by your browser.')}}
function sync(){
 if(!music.src)return
 music.pause()
 if($("landing").hidden&&!mode&&playing){music.currentTime=(page*5+elapsed/1000)/(music.duration||60)%1*(music.duration||60);music.play().catch(()=>{})}
}
$('audio').onchange=()=>{const f=$('audio').files[0];if(f){music.src=URL.createObjectURL(f);music.onloadedmetadata=sync;$('sound').textContent='Remove music'}}
$('sound').onclick=()=>{if(!music.src)return $('audio').click();music.pause();URL.revokeObjectURL(music.src);music.removeAttribute('src');$('trackState').textContent='Silent · select a local track.';$('addTrack').textContent='♫ Choose soundtrack';$('audio').value='';$('sound').textContent='＋ Music'}
months.forEach((m,i)=>$('period').add(new Option(m,i)))
function sample(){
 let seed=71,events=[]
 const rand=()=>((seed=seed*16807%2147483647)/2147483647)
 for(let i=0;i<361;i++){
  if(rand()<.23)continue
  const count=Math.round(6+rand()*32)
  for(let j=0;j<count;j++){
   const h=Math.floor((rand()*7+rand()*7+14)%24)
   const agent=rand()<.62?'Codex':'Claude Code'
   const e={d:new Date(2026,0,i+1,h,Math.floor(rand()*60)),agent,sid:agent+i+'-'+Math.floor(j/45)}
   for(const [kind,n] of Object.entries({prompt:1,time:Math.floor(9000+rand()*123000),tools:Math.floor(1+rand()*6),tokens:Math.floor(500+rand()*16300)}))events.push({...e,kind,n,words:kind==="prompt"?1+j*3:0})
  }
 }
 show({events,invalid:0,duplicate:0},true)
}
function show(result,isDemo){
 if(!result.events.length){$('status').textContent='No supported records. Previous preview unchanged.';return}
 data=result.events;demo=isDemo
 const max=new Map()
 for(const event of data){
  if(!event.text)continue
  const key=event.d.getFullYear()*12+event.d.getMonth(),prev=max.get(key)
  if(!prev||prev.words<event.words){if(prev)delete prev.text;max.set(key,event)}else delete event.text
 }
 const years=[...new Set(data.map(e=>e.d.getFullYear()))].sort((a,b)=>b-a)
 $('year').replaceChildren(...years.map(y=>new Option(y,y)))
 $('period').value=-1
 $('status').innerHTML=demo?'<strong>Sample story</strong> · Add local logs for your own recap.':fmt(data.length)+' events · '+result.duplicate+' repeats · '+result.invalid+' invalid lines · Local only'
 rebuild()
}
function rebuild(){
 const y=+$('year').value,m=+$('period').value
 s=data?stats(data,y,m):snapshot[y][m+1]
 periodLabel=(m<0?'':months[m].toUpperCase()+' ')+y
 cards=[]
 const add=(k,tag,head,tail,lines,foot)=>cards.push({k,tag,head,tail,lines,foot})
 const count=fmt(s.prompt),avg=+s.average.toFixed(1)
 const p=s.ranked[0],top=Object.entries(s.agents).sort((a,b)=>b[1].prompt-a[1].prompt)[0]
 const H=s.history,night=s.late>s.prompt*.4,ratio=Math.round(100*s.late/(s.prompt||1))
 const range=H.length?date(H[0][0])+' — '+date(H.at(-1)[0]):'No prompt dates'
 const who=archetype(s)
 const runtime=n=>n>=3600000?Math.floor(n/3600000)+'h '+Math.floor(n/60000%60)+'m':duration(n)
 add(0,'PROLOGUE',night?'Past':'Into',night?'midnight.':'orbit.',s.days?[count+' prompts. '+s.active+' prompt days.',range+'.']:['No activity here.','Try another period.'],s.days?'YOUR AGENT DIARY':'EMPTY PERIOD')
 if(p)add(1,'YOUR TEMPO',String(avg),'a day.',['Your average on days you prompted.',date(p[0])+' led with '+p[1].prompt+' prompts.'],count+' PROMPTS  /  '+s.active+' DAYS')
 if(s.time)add(2,'TURN TIME',runtime(s.time),'in motion.',[fmt(s.turns)+' timed turns across your agents.',Math.round(s.time/s.turns/1000)+' seconds each on average.'],'PARALLEL TURNS COUNT SEPARATELY')
 if(p)add(3,'BODY CLOCK',hour(s.peak),'peak hour.',[s.hours[s.peak]+' prompts in that hour of the day.',ratio+'% arrived between 10 PM and 5 AM.'],'LOCAL TIME  /  24 HOURS')
 const r=s.marathon
 if(r)add(8,'THE MARATHON',runtime(r.span),'one stretch.',[r.start+' – '+r.end+'.',r.count+' timed turns, with breaks up to 30 min.'],'ELAPSED TIME  /  MAIN THREADS')
 if(s.longest)add(9,'THE BIG ASK',fmt(s.longest),'words.',['Your longest prompt would take about',Math.max(1,Math.round(s.longest/3.3))+' seconds to read at 200 words a minute.'],'ONE PROMPT  /  TEXT STAYS PRIVATE')
 if(s.tools)add(4,'BACKSTAGE',fmt(s.tools),'tool calls.',[p?(s.tools/s.prompt).toFixed(1)+' calls per prompt across your logs.':'All recorded tool requests.',s.children?s.children+' child sessions recorded activity.':s.sessions+' sessions recorded activity.'],'TOTAL REQUESTS  /  ALL AGENTS')
 if(p)add(5,'YOUR STREAK',String(s.streak),s.streak===1?'day.':'days running.',['Your longest unbroken prompt streak.',s.weekend+' prompts fell on weekends.'],range.toUpperCase())
 if(H.length>1)add(10,'EVOLUTION',H[0][1]+' → '+H.at(-1)[1],'prompts.',[date(H[0][0])+' to '+date(H.at(-1)[0])+'.','Your first and last prompt days.'],'EACH BAR IS A PROMPT DAY')
 if(s.tokens)add(6,'SCALE',compact(s.tokens),'tokens.',[fmt(s.tokens)+' recorded across '+s.sessions+' sessions.','Includes cached context and repeated input.'],'REPORTED VOLUME  /  ALL AGENTS')
 if(p)add(11,'SIGNATURE','Your','orbit.',[s.active+' prompt days. '+(3+s.active%9)+' petals.','Your peak hour sets its angle.'],'GENERATED FROM YOUR ACTIVITY')
 if(s.days)add(7,'COLLECTIBLE','The',who,[count+' prompts   /   '+s.active+' prompt days', (s.time?runtime(s.time)+' in turns   /   ':'')+fmt(s.tools)+' tool calls'],compact(s.tokens)+' TOKENS  /  '+periodLabel)
 $('chapter').replaceChildren(...cards.map((v,i)=>new Option(v.tag,i)))
 $('track').replaceChildren()
 progress=cards.map((v,i)=>{const b=document.createElement('button');b.setAttribute('aria-label',v.tag);b.innerHTML='<i><b></b></i>';b.onclick=()=>jump(i);$('track').append(b);return b.querySelector('b')})
 details();jump(0);$('chapter').value=cards.length-1;controls()
}
function details(){
 const metrics=[[fmt(s.prompt),'Prompts'],[s.average.toFixed(1),'Per prompt day'],[s.time?duration(s.time):'—','Timed turns'],[compact(s.tokens),'Tokens'],[fmt(s.sessions),'Sessions'],[fmt(s.tools),'Tool calls'],[s.streak,'Longest streak'],[s.days,'Active days']]
 const table=(labels,rows)=>'<div class="scroll"><table><tr>'+labels.map(l=>'<th>'+l+'</th>').join('')+'</tr>'+rows.map(row=>'<tr>'+row.map(v=>'<td>'+v+'</td>').join('')+'</tr>').join('')+'</table></div>'
 const values=v=>[fmt(v.prompt),fmt(v.tokens),fmt(v.tools),v.time?duration(v.time):'—']
 const cols=['Prompts','Tokens','Calls','Turn time']
 $('details').innerHTML='<small>PRIVATE VIEW  /  '+periodLabel+'</small><h1>Behind the story.</h1><div class="grid">'+metrics.map(([n,l])=>'<div class="metric"><small>'+l+'</small><b>'+n+'</b></div>').join('')+'</div><h2>When you prompted</h2><div class="graph">'+s.hours.map((v,i)=>'<div title="'+hour(i)+' · '+v+' prompts" style="height:'+Math.max(1,v/Math.max(1,...s.hours)*100)+'%"></div>').join('')+'</div><div class="row" style="justify-content:space-between"><small>12 AM</small><small>6 AM</small><small>Noon</small><small>6 PM</small><small>11 PM</small></div><h2>Agent mix</h2>'+table(['Agent',...cols],Object.entries(s.agents).map(([a,v])=>[a,...values(v)]))+'<h2>Prompt days by volume</h2>'+table(['Date',...cols],s.ranked.map(([d,v])=>[date(d),...values(v)]))+'<h2>Monthly totals</h2>'+table(['Month',...cols],s.months.map((v,i)=>[months[i],...values(v)]).filter(r=>r.slice(1).some(x=>x!=='0'&&x!=='—')))+'<details><summary>How these numbers work</summary><p>Prompts are Codex user_message events, falling back to main-session user input records when absent, or Claude user text records excluding recognized tool results and metadata. Automated messages can look like prompts. Average and streak use only local calendar days with prompts. Other active days include any counted event.</p><p>Time sums Codex completed turn duration_ms or matched start to completion, and Claude turn_duration durationMs. Parallel turns overlap. Missing durations are excluded. This is recorded wall time, including waits, not CPU time or time at the keyboard. Turns are assigned to their completion day.</p><p>Codex counts increases in session token totals. Claude counts input, output and cache creation and reads by message and request. Use complete logs in chronological order. Forks, missing files and schema differences can skew all figures. An empty count means none observed. Artwork is illustrative.</p></details>'
 $('details').insertAdjacentHTML('beforeend','<h2>Inside the sessions</h2><p>'+s.children+' active child sessions · '+(s.childTime?duration(s.childTime):'0 min')+' in delegated turns. Tool, token and time totals include child sessions. Prompt counts exclude their instructions.</p><p>'+(s.marathon?'Longest stretch in main threads including pauses up to 30 minutes — '+s.marathon.start+' to '+s.marathon.end+' ('+duration(s.marathon.span)+').':'')+'</p><p>Longest prompt by word count · '+(s.longest||'unavailable')+'</p>')
 if(s.quote){const d=document.createElement('details');d.innerHTML='<summary>Reveal private prompt on this screen</summary><p style="white-space:pre-wrap;overflow-wrap:anywhere"></p>';d.lastChild.textContent=s.quote;$('details').append(d)}
 else if(!demo)$('details').insertAdjacentHTML('beforeend','<p>Prompt text is omitted from snapshots. Import the source logs to reveal it here.</p>')
}
function controls(){
 for(const e of document.querySelectorAll('button,select,input'))e.disabled=recording||busy
 $('save').disabled=$('video').disabled=busy||recording||!s.days
}
function jump(n){
 page=(n+cards.length)%cards.length;elapsed=0;sync()
 $('caption').textContent=(page+1)+' / '+cards.length+' · '+cards[page].tag
 $('film').setAttribute('aria-label',[cards[page].head,cards[page].tail,...cards[page].lines].join(' '))
}
$('film').onpointermove=e=>{const b=e.target.getBoundingClientRect();tilt=reduced?0:(e.clientX-b.left)/b.width-.5}
$('film').onpointerleave=()=>tilt=0
let touchX
$('film').ontouchstart=e=>touchX=e.touches[0].clientX
$('film').ontouchend=e=>{const dx=e.changedTouches[0].clientX-touchX;if(Math.abs(dx)>44){e.preventDefault();jump(page+(dx<0?1:-1))}}
function resize(){
 const c=$('film');c.width=innerWidth<=760?1080:1600;c.height=innerWidth<=760?1350:Math.max(842,Math.min(1000,Math.round((innerHeight-220)*1600/Math.max(c.clientWidth,1))))
 if(cards.length)draw(c,cards[page],clock/1000,1)
}
function view(i){
 mode=i;sync();tabs.forEach((t,j)=>{t.classList.toggle('on',i===j);$(['story','details','studio'][j]).hidden=i!==j})
 if(i!==1)document.querySelectorAll('#details details').forEach(x=>x.open=false)
 if(i===0)resize()
 if(i===2){$('chapter').value=page===0?cards.length-1:page;$('note').textContent=''}
}
tabs.forEach((t,i)=>t.onclick=()=>view(i))
function pause(){if(elapsed>=5000&&!playing)jump(0);playing=!playing;sync();$('play').textContent=playing?'Pause':'Play'}
$('play').onclick=pause
$('prev').onclick=()=>jump(page-1)
$('next').onclick=$('film').onclick=()=>jump(page+1)
$('import').onclick=()=>{$('dialog').showModal();if(playing)pause()}
$('close').onclick=()=>$('dialog').close()
for(const id of ['load','folder'])$(id).addEventListener('click',()=>$('dialog').close())
$('year').onchange=$('period').onchange=rebuild
$('clear').onclick=start
window.onresize=resize
window.onkeydown=e=>{if(!$('landing').hidden||mode||$('dialog').open||e.target.tagName==='SELECT'||busy)return
 if(e.key==='ArrowLeft')jump(page-1)
 if(e.key==='ArrowRight')jump(page+1)
 if(e.code==='Space'&&e.target.tagName!=='BUTTON'){e.preventDefault();pause()}}
let clock=0
function frame(now){
 requestAnimationFrame(frame)
 if(now-stamp<32)return
 const dt=Math.min(300,now-stamp);stamp=now
 if(!$("landing").hidden){animateHome(now);return}
 if(mode===0){
  if(playing){elapsed+=dt;clock+=dt}
  if(elapsed>=5000){if(page===cards.length-1)pause();else jump(page+1)}
  progress.forEach((b,i)=>b.style.width=(i<page?100:i===page?100*elapsed/5000:0)+'%')
  draw($('film'),cards[page],elapsed/1000,playing?1-Math.pow(1-Math.min(1,elapsed/880),3):1)
 }else if(mode===2&&!recording){
  if(!reduced)clock+=dt
  poster(clock/1000)
 }
}
function poster(t){
 const el=$('poster')
 if(el.height!==+$('size').value)el.height=+$('size').value
 draw(el,cards[+$('chapter').value],t,1,$('private').checked)
}
function save(url,ext){
 const a=document.createElement('a');a.href=url;a.download='Afterglow-'+periodLabel+'-'+(+$('chapter').value+1)+(demo?'-demo':'')+'.'+ext;a.click()
}
$('save').onclick=()=>{poster(clock/1000);save($('poster').toDataURL(),'png')}
$('video').onclick=async()=>{
 const note=$('note');let stream
 try{
  const type=['video/mp4','video/webm;codecs=vp9','video/webm'].find(t=>MediaRecorder.isTypeSupported(t))
  if(!type)throw Error()
  recording=true;controls();poster(0);stream=$('poster').captureStream(30)
  if(music.src){music.currentTime=$('reel').checked?0:(+$('chapter').value*5)%music.duration;await music.play();const track=music.captureStream().getAudioTracks()[0];if(!track)throw Error();stream.addTrack(track.clone())}
  const rec=new MediaRecorder(stream,{mimeType:type,videoBitsPerSecond:6000000}),chunks=[]
  const finished=new Promise((resolve,reject)=>{rec.ondataavailable=e=>chunks.push(e.data);rec.onstop=resolve;rec.onerror=reject})
  rec.start();const start=performance.now(),all=$('reel').checked,length=all?cards.length*5:6
  await new Promise(done=>{function step(now){let t=Math.max(0,now-start)/1000;if(all&&t>=length){done();return}if(all)draw($('poster'),cards[Math.min(cards.length-1,Math.floor(t/5))],t%5,1-(1-Math.min(1,(t%5)*1.4))**3,$('private').checked);else poster(t);note.textContent='Rendering locally · keep this tab open · '+Math.min(100,Math.round(t/length*100))+'%';if(t>=length)done();else requestAnimationFrame(step)}requestAnimationFrame(step)})
  rec.stop();await finished
  const blob=new Blob(chunks,{type});if(!blob.size)throw Error()
  const url=URL.createObjectURL(blob);save(url,type.includes('mp4')?'mp4':'webm');setTimeout(()=>URL.revokeObjectURL(url),30000)
  note.textContent='Video saved'
 }catch{note.textContent='Video export unavailable here. Try Chrome or save PNG.'}
 finally{music.pause();stream?.getTracks().forEach(t=>t.stop());recording=false;controls()}
}
function boot(){start();resize();$('play').textContent=playing?'Pause':'Play';requestAnimationFrame(frame)}