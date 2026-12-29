// Every scene runs against the selected year and optional month.
let sceneIndex=0,sceneFrame=0,voiceActive=false,sceneCleanup=()=>{}
const sceneNames=['Fingerprint','Characters','Agent evolution','Chaos replay','Universe','Duel','Trailer']
const tones=['#fd9271','#bb9eff','#8ff3da','#ddff74','#ff83bd','#72baff','#ffca69']
const dayKey=d=>Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/86400000
const shortDay=k=>new Date(k*86400000).toLocaleDateString('en-US',{month:'short',day:'numeric',timeZone:'UTC'})
function cancelVoice(){
 if(voiceActive)window.speechSynthesis?.cancel()
 voiceActive=false
}
function stopScene(){
 cancelAnimationFrame(sceneFrame);sceneCleanup();sceneCleanup=()=>{}
 cancelVoice()
 if(mode===2){music.pause();music.volume=1}
}
function loopScene(fn){
 cancelAnimationFrame(sceneFrame)
 let start=performance.now(),last=-100
 function tick(now){
  if(mode!==2)return
  sceneFrame=requestAnimationFrame(tick)
  if(now-last<32)return
  last=now;fn((now-start)/1000)
 }
 tick(start)
}
function openScene(i=sceneIndex){
 stopScene();sceneIndex=i
 $('choices').replaceChildren(...sceneNames.map((name,j)=>{
  const b=document.createElement('button');b.textContent=name;b.setAttribute('aria-pressed',String(i===j))
  b.onclick=()=>openScene(j);return b
 }))
 const y=+$('year').value,m=+$('period').value
 const rows=data.filter(e=>e.d.getFullYear()===y&&(m<0||e.d.getMonth()===m))
 $('scene').innerHTML='<small>'+(demo?'SAMPLE  /  ':'')+periodLabel+'   ✦   0'+(i+1)+' / 07</small>'
 if(!rows.length){$('scene').insertAdjacentHTML('beforeend','<p>No activity here. Choose a different period.</p>');return}
 ;[fingerprint,characters,evolution,chaos,universe,duel,trailer][i](rows,y)
}
function section(title,html){
 $('scene').insertAdjacentHTML('beforeend','<h1>'+title+'</h1>'+html)
}
function stage(title,info,w=1080,h=760){
 section(title,'<div class="stage"><canvas width="'+w+'" height="'+h+'" id="visual" aria-label="'+sceneNames[sceneIndex]+'"></canvas><div>'+info+'</div></div>')
 return $('visual').getContext('2d')
}
function writeLabel(c,str,x,y,size,color='#fff1da',align='left',max=980){
 c.fillStyle=color;c.textAlign=align;c.font='550 '+size+'px DM';c.fillText(str,x,y,max)
}
function disc(c,x,y,r,fill){
 c.fillStyle=fill;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill()
}
function portrait(el,name,t){
 const temp=document.createElement('canvas')
 temp.width=540;temp.height=729
 draw(temp,{k:7,tail:name,lines:[],foot:'',badge:'PRINT'},t)
 const ctx=el.getContext('2d')
 ctx.clearRect(0,0,el.width,el.height);ctx.save()
 ctx.beginPath();ctx.arc(el.width/2,el.width/2,el.width/2-2,0,Math.PI*2);ctx.clip()
 ctx.drawImage(temp,122,149,296,296,0,0,el.width,el.height);ctx.restore()
}
function duelValues(v){
 return [v.prompt,v.active,v.streak,v.tools,v.tokens,roster.findIndex(x=>x[0]===archetype(v))]
}
function duelCode(v){return 'ARD1-'+duelValues(v).join('-')}
function parseDuel(code){
 if(!/^ARD1(-[0-9]{1,15}){6}$/.test(code))return null
 const a=code.split('-').slice(1).map(Number)
 return a[0]>=a[1]&&a[1]>0&&a[1]<=366&&a[2]>0&&a[2]<=a[1]&&a[5]<roster.length?a:null
}
function duel(rows,y){
 if(!s.prompt){section('Developer <i>duel.</i>','<p>A duel needs at least one recorded prompt.</p>');return}
 const first=s.history[0][0],last=s.history.at(-1)[0],span=Math.floor((last-first+1)/2)
 const cuts=[first+span-1,last-span+1]
 const sides=[s,stats(rows.filter(e=>dayKey(e.d)<=cuts[0]),y),stats(rows.filter(e=>dayKey(e.d)>=cuts[1]),y)]
 const range=(a,b)=>shortDay(a)+(a===b?'':' – '+shortDay(b))
 const labels=['Selected period',range(first,cuts[0]),range(cuts[1],last)]
 section('Developer <i>duel.</i>','<p>Choose your side and exchange codes with a friend. Compare similar periods. Each leading total earns one point. Ties earn none.</p><div class="row"><select id="side" aria-label="Your side"></select><button id="sendCode">Copy duel code</button><input id="rival" aria-label="Friend’s duel code" placeholder="Paste an ARD1 code" maxlength="108"><button class="light" id="fight">Start duel ↗</button></div><div id="exported" class="fine"></div><p id="duelNote" role="status"></p><div id="arena"></div>')
 labels.slice(0,span?3:1).forEach((l,i)=>$('side').add(new Option(l,i)))
 const chosen=()=>sides[+$('side').value]
 const refresh=()=>{
  $('exported').textContent=duelCode(chosen())+'  ·  Shares prompts, prompt days, streak, calls, tokens and character only.'
  $('duelNote').textContent='Self-reported totals measure volume, not skill. Missing metrics can appear as zero.'
 }
 $('sendCode').onclick=()=>copyLocal($('sendCode'),duelCode(chosen()))
 function match(a,b,left,right,animate){
  const arena=$('arena')
  arena.className='duel'
  arena.innerHTML='<div class="sides"><div><canvas id="leftFace" width="320" height="320"></canvas>'+left+'</div><div><small>VS</small><b id="scoreline">0 · 0</b></div><div><canvas id="rightFace" width="320" height="320"></canvas>'+right+'</div></div>'
  portrait($('leftFace'),roster[a[5]][0],1);portrait($('rightFace'),roster[b[5]][0],1)
  const results=[[0,0]]
  ;['Prompts','Prompt days','Best streak','Tool calls','Tokens'].forEach((name,k)=>{
   const max=Math.max(1,a[k],b[k])
   const cell=(n,m)=>'<div class="'+(n>m?'win':'')+'" title="'+fmt(n)+'">'+(n>999999?compact(n):fmt(n))+'<em style="width:'+100*n/max+'%"></em></div>'
   arena.insertAdjacentHTML('beforeend','<div class="round">'+cell(a[k],b[k])+'<strong>'+name+'</strong>'+cell(b[k],a[k])+'</div>')
   results.push([results[k][0]+Number(a[k]>b[k]),results[k][1]+Number(b[k]>a[k])])
  })
  arena.insertAdjacentHTML('beforeend','<output id="winner"></output>')
  const rounds=[...arena.querySelectorAll('.round')]
  function reveal(t){
   const n=Math.min(5,Math.floor(t/.65))
   rounds.forEach((r,k)=>{
    const v=Math.min(1,Math.max(0,t/.65-k));r.style.opacity=.05+.95*v;r.style.transform='translateY('+12*(1-v)+'px)'
   })
   const [l,r]=results[n]
   $('scoreline').textContent=l+' · '+r
   if(n===5){$('winner').textContent=l===r?'Evenly matched.':(l>r?left:right)+' wins the duel.';cancelAnimationFrame(sceneFrame)}
  }
  if(animate&&!reduced)loopScene(reveal);else reveal(4)
 }
 $('side').onchange=()=>{cancelAnimationFrame(sceneFrame);refresh();$('arena').replaceChildren();$('arena').className=''}
 $('fight').onclick=()=>{
  const b=parseDuel($('rival').value.trim())
  if(!b){$('side').onchange();$('duelNote').textContent='Paste a complete ARD1 duel code. Coding Twin codes use a different format.';return}
  $('duelNote').textContent='Code comparison · no identity verification. A matching code may be your own.'
  match(duelValues(chosen()),b,'You','Challenger',true)
 }
 refresh()
 if(span){
  $('duelNote').insertAdjacentHTML('afterend','<button id="rematch">Replay my first vs last '+span+' day'+(span===1?'':'s')+'</button>')
  $('rematch').onclick=()=>{
   $('side').value=1;$('rival').value='';refresh()
   $('duelNote').textContent='Your own history · two equal windows of '+span+' calendar days.'+((last-first+1)%2?' The middle day is excluded.':'')
   match(duelValues(sides[1]),duelValues(sides[2]),labels[1],labels[2],true)
  }
  $('rematch').click()
 }
}

function fingerprint(){
 const c=stage('Your coding <i>fingerprint.</i>','<small>24 hours · 48 contours</small><h2>'+fmt(s.prompt)+' prompts</h2><p>Each direction represents a local hour, starting at midnight at the top. More prompts push that contour outward. Your streak sets the twist and the tool count changes the color sequence.</p><div class="row"><button id="still">Freeze</button><button class="light" id="printDNA">Save artwork ↓</button></div>',1200,1200)
 let hold=reduced
 const paint=t=>{
  c.fillStyle='#0c0b16';c.fillRect(0,0,1200,1200)
  const max=Math.max(1,...s.hours)
  for(let j=0;j<48;j++){
   const u=j/47
   c.beginPath()
   for(let i=0;i<=360;i++){
    const q=i/15,h=Math.floor(q)%24,f=(1-Math.cos((q%1)*Math.PI))/2
    const a=Math.PI*(i/180-.5)
    const amp=Math.sqrt((s.hours[h]*(1-f)+s.hours[(h+1)%24]*f)/max)
    const r=(.12+.88*u)*(295+amp*183+26*Math.sin(a*(3+s.streak%6)+t+u*5)+20*Math.cos(a*3-t+u*4))
    c.lineTo(600+r*Math.cos(a),600+r*Math.sin(a))
   }
   c.closePath();c.lineWidth=j%8===0?5:2
   c.strokeStyle='hsl('+((s.tools+245*u+20*Math.sin(t))%360)+' 92% 73%)';c.stroke()
  }
  disc(c,600,600,11,'#ffdd98')
  writeLabel(c,'AGENT RECAP     /     '+periodLabel,52,70,23)
  writeLabel(c,'CODING FINGERPRINT',1148,1140,22,'#f8cc9d','right')
 }
 function toggle(){cancelAnimationFrame(sceneFrame);$('still').textContent=hold?'Animate':'Freeze';if(!hold)loopScene(paint)}
 paint(0);toggle()
 $('still').onclick=()=>{hold=!hold;toggle()}
 $('printDNA').onclick=()=>{const a=document.createElement('a');a.download='Agent-Recap-Fingerprint.png';a.href=c.canvas.toDataURL();a.click()}
}
function periods(rows,y){
 const groups=new Map(),daily=new Set(rows.map(e=>e.d.getMonth())).size===1
 for(const e of rows){
  const key=daily?dayKey(e.d):e.d.getMonth()
  if(!groups.has(key))groups.set(key,[])
  groups.get(key).push(e)
 }
 return [...groups].sort((a,b)=>a[0]-b[0]).map(([k,list])=>({label:daily?shortDay(k):months[k],v:stats(list,y)}))
}
function scrub(count,paint,seconds=10){
 const bar=$('seek'),button=$('run')
 bar.max=count;bar.value=0
 let running=false
 function pause(){running=false;cancelAnimationFrame(sceneFrame);button.textContent='Play'}
 function set(n){bar.value=n;paint(n);if(n>=count)pause()}
 bar.oninput=()=>{pause();set(+bar.value)}
 button.onclick=()=>{
  if(running){pause();return}
  const start=+bar.value>=count?0:+bar.value
  running=true;button.textContent='Pause'
  loopScene(t=>set(Math.min(count,start+t*count/seconds)))
 }
 set(count)
 if(!reduced&&count>0)button.click()
}
const playback='<div class="row"><button id="run">Play</button><input type="range" aria-label="Replay position" id="seek" min="0" step="any"></div>'
function evolution(rows,y){
 const series=periods(rows,y),agents=Object.keys(s.agents)
 const c=stage('Agent <i>evolution.</i>','<small>Activity over time</small><h2 id="moment"></h2><select id="metric" aria-label="Metric"><option value="prompt">Prompts</option><option value="tools">Tool calls</option><option value="tokens">Tokens</option></select>'+playback+'<div id="legend"></div><p>Each bar shows a period with recorded activity. Short histories show days instead of months.</p>')
 function plot(value){
  const key=$('metric').value,k=Math.round(value),current=series[k]
  const max=Math.max(1,...series.map(r=>r.v[key]))
  c.fillStyle='#110e1d';c.fillRect(0,0,1080,760)
  writeLabel(c,$('metric').selectedOptions[0].text,55,85,42)
  writeLabel(c,compact(max)+' peak',1024,85,31,'#ecb8aa','right')
  const w=960/series.length
  series.forEach(({v,label},i)=>{
   c.globalAlpha=i<=k?1:.19
   let base=650
   agents.forEach((name,j)=>{
    const height=(v.agents[name]?.[key]||0)*480/max
    base-=height;c.fillStyle=tones[j%7];c.fillRect(60+i*w+w*.13,base,w*.74,height)
   })
   if(i===k||series.length<13)writeLabel(c,label.includes(' ')?label:label.slice(0,3),60+(i+.5)*w,703,26,i===k?'#deff74':'#eee','center',Math.max(60,w-3))
   c.globalAlpha=1
  })
  $('moment').textContent=current.label+' · '+fmt(current.v[key])
  $('legend').innerHTML=agents.map((name,j)=>'<p style="color:'+tones[j%7]+'">'+name+' · '+fmt(current.v.agents[name]?.[key]||0)+'</p>').join('')
 }
 $('metric').onchange=()=>plot(+$('seek').value)
 scrub(series.length-1,plot)
}
function characters(rows,y){
 const list=periods(rows,y).filter(x=>x.v.prompt)
 if(!list.length){section('Character <i>evolution.</i>','<p>No prompts were recorded in this period.</p>');return}
 const c=stage('Character <i>evolution.</i>','<small>Collectible history</small><h2 id="who"></h2><p id="why"></p><div id="eras" class="row"></div><output id="facts"></output><p>Each period earns its own character. A single month expands to show your active days.</p>',540,729)
 const pos=list.length-1
 function choose(i){
  const {label,v}=list[i],name=archetype(v)
  $('who').textContent=label+' · '+name
  $('why').textContent=roster.find(x=>x[0]===name)[2]
  $('facts').textContent=fmt(v.prompt)+' prompts · '+fmt(v.tools)+' tool calls'
  ;[...$('eras').children].forEach((b,j)=>b.classList.toggle('light',i===j))
  const paint=t=>draw(c.canvas,{k:7,tail:name,year:label,badge:'EVOLUTION',lines:[$('facts').textContent,roster.find(x=>x[0]===name)[1]],foot:'AGENT RECAP   /   '+periodLabel},t)
  if(reduced)paint(1);else loopScene(paint)
 }
 list.forEach(({label},i)=>{const b=document.createElement('button');b.textContent=label;b.onclick=()=>choose(i);$('eras').append(b)})
 choose(pos)
}

function chaos(rows){
 const days=new Map()
 for(const e of rows){
  if(e.kind!=='time')continue
  let start=+e.d-e.n,end=+e.d
  while(start<end){
   const d=new Date(start),key=dayKey(d),next=+new Date(d.getFullYear(),d.getMonth(),d.getDate()+1)
   const stop=Math.min(next,end)
   if(!days.has(key))days.set(key,new Map())
   const map=days.get(key)
   if(!map.has(e.sid))map.set(e.sid,{agent:e.agent,parts:[]})
   map.get(e.sid).parts.push([start,stop])
   start=stop
  }
 }
 if(!days.size){section('Chaos <i>replay.</i>','<p>No timed sessions for this selection. Use the Python scanner to estimate activity from event times.</p>');return}
 const list=[...days].map(([key,map])=>{
  const ticks=[]
  for(const lane of map.values()){
   const merged=[]
   for(const [a,b] of lane.parts.sort((x,y)=>x[0]-y[0])){
    if(!merged.length||merged.at(-1)[1]<a)merged.push([a,b])
    else merged.at(-1)[1]=Math.max(merged.at(-1)[1],b)
   }
   lane.parts=merged
   for(const [a,b] of merged)ticks.push([a,1],[b,-1])
  }
  ticks.sort((a,b)=>a[0]-b[0]||a[1]-b[1])
  let n=0,peak=0,at
  for(const [ts,change] of ticks){n+=change;if(n>peak){peak=n;at=ts}}
  return {key,lanes:[...map.values()].sort((a,b)=>a.parts[0][0]-b.parts[0][0]),peak,at,start:ticks[0][0],end:ticks.at(-1)[0]}
 }).sort((a,b)=>b.peak-a.peak||b.lanes.length-a.lanes.length)
 const c=stage('Chaos <i>replay.</i>','<small>Peak simultaneous sessions</small><h2 id="density"></h2><select id="day" aria-label="Replay day"></select>'+playback+'<button id="peakJump">Jump to peak</button><p>Each lane is a session. Ranked by peak overlap, then session count. '+(s.estimate?'Scanner bursts include estimated pauses.':'Recorded turn intervals include waits.')+'</p><output id="alive"></output>')
 list.forEach((d,i)=>$('day').add(new Option(shortDay(d.key)+' · '+d.lanes.length+' sessions',i)))
 const stamp=ts=>new Date(ts).toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit',second:'2-digit'})
 function select(){
  const {key,lanes,peak,at,start,end}=list[+$('day').value]
  $('density').textContent=peak+' at '+stamp(at)
  $('peakJump').onclick=()=>{$('seek').value=at-start;$('seek').oninput()}
  const x=ts=>175+850*(ts-start)/(end-start)
  scrub(end-start,t=>{
   const now=start+t,h=520/lanes.length
   let count=0
   c.fillStyle='#101020';c.fillRect(0,0,1080,760)
   writeLabel(c,shortDay(key),40,80,44);writeLabel(c,stamp(now),1025,80,42,'#dfff6d','right')
   lanes.forEach((lane,i)=>{
    const y=134+i*h,active=lane.parts.some(([a,b])=>now>=a&&now<b)
    if(active)count++
    if(h>14)writeLabel(c,lane.agent+' '+(i+1),155,y+h*.55,Math.min(24,h*.65),active?'#fff':'#afabc7','right',132)
    c.fillStyle='#ffffff0d';c.fillRect(175,y,850,h*.82)
    for(const [a,b] of lane.parts){
     c.globalAlpha=a<=now?1:.22;c.fillStyle=active?'#dfff6d':tones[i%7]
     c.fillRect(x(a),y,Math.max(3,x(b)-x(a)),h*.82)
     c.globalAlpha=1
    }
   })
   c.fillStyle='#fff';c.fillRect(x(now),117,3,553)
   writeLabel(c,stamp(start),175,708,24);writeLabel(c,stamp(end),1025,708,24,'#eee','right')
   $('alive').textContent=count+' active at the playhead'
  },14)
 }
 $('day').onchange=select;select()
}
function universe(rows){
 const groups=new Map()
 for(const e of rows){
  if(!e.project)continue
  if(!groups.has(e.project))groups.set(e.project,{id:e.project,prompt:0,tools:0,tokens:0,cached:0,time:0,sessions:new Set(),agents:new Set()})
  const v=groups.get(e.project);v[e.kind]+=e.n;v.sessions.add(e.sid);v.agents.add(e.agent)
 }
 if(!groups.size){section('Coding <i>universe.</i>','<p>Project grouping needs a fresh Python scan with project information. No project names are stored.</p>');return}
 const worlds=[...groups.values()].sort((a,b)=>b.time-a.time||b.prompt-a.prompt)
 const c=stage('Coding <i>universe.</i>','<small>'+worlds.length+' anonymous projects</small><h2 id="planetName"></h2><select id="planet" aria-label="Project"></select><p id="planetInfo"></p><output id="planetStat"></output><p>Choose a planet to inspect its sessions. Size reflects prompt volume. Each session belongs to its most frequently recorded project. Unattributed sessions are omitted.</p><button id="orbitPause"></button>')
 worlds.forEach((w,i)=>$('planet').add(new Option('Project '+String(w.id).padStart(2,'0'),i)))
 let points=[],time=0,frozen=reduced
 const max=Math.max(1,...worlds.map(v=>v.prompt))
 function paint(t){
  c.fillStyle='#0c0b1e';c.fillRect(0,0,1080,760)
  for(let j=1;j<300;j++)disc(c,(j*331.12)%1080,(j*j*13.54)%760,j%3*.55+.45,'#d7caff77')
  const sun=c.createRadialGradient(540,380,8,540,380,138)
  sun.addColorStop(0,'#fff6ce');sun.addColorStop(.24,'#ff9a70');sun.addColorStop(1,'#ff605000')
  disc(c,540,380,140,sun)
  points=[]
  worlds.forEach((w,i)=>{
   const a=i*2.4+t*.18/(1+i*.13),r=130+338*Math.sqrt((i+.5)/worlds.length)
   c.beginPath();c.ellipse(540,380,r,r*.675,-.23,0,Math.PI*2);c.strokeStyle='#d8baff25';c.stroke()
   const x=540+r*(Math.cos(a)*.974+Math.sin(a)*.154),y=380+r*(Math.sin(a)*.657-Math.cos(a)*.228)
   const radius=13+31*Math.sqrt(w.prompt/max)
   points.push({x,y,radius})
  })
  points.forEach(({x,y,radius:r},i)=>{
   const color=tones[i%7],g=c.createRadialGradient(x-r*.4,y-r*.5,1,x,y,r)
   g.addColorStop(0,'#fff4cd');g.addColorStop(.4,color);g.addColorStop(1,'#27203d')
   disc(c,x,y,r,g)
   if(i===+$('planet').value){
    c.strokeStyle='#dcff78';c.lineWidth=3;c.beginPath();c.arc(x,y,r+8,0,Math.PI*2);c.stroke();c.lineWidth=1
    writeLabel(c,'P'+worlds[i].id,x,Math.max(30,y-r-18),23,'#dcff78','center')
   }
  })
 }
 function inspect(){
  const w=worlds[+$('planet').value]
  $('planetName').textContent=fmt(w.prompt)+' prompts'
  $('planetInfo').textContent=[...w.agents].join(' · ')+' · '+w.sessions.size+' sessions · '+fmt(w.tools)+' tool calls'
  $('planetStat').textContent=compact(w.tokens)+' tokens'+(w.time?' · '+duration(w.time)+(s.estimate?' estimated':''):'')
  paint(time)
 }
 c.canvas.style.cursor='pointer'
 c.canvas.onclick=e=>{
  const b=c.canvas.getBoundingClientRect(),x=(e.clientX-b.left)*1080/b.width,y=(e.clientY-b.top)*760/b.height
  const i=points.findLastIndex(p=>Math.hypot(p.x-x,p.y-y)<p.radius+15)
  if(i>=0){$('planet').value=i;inspect()}
 }
 $('planet').onchange=inspect;inspect()
 function runOrbit(){
  cancelAnimationFrame(sceneFrame)
  $('orbitPause').textContent=frozen?'Resume orbit':'Pause orbit'
  const base=time
  if(!frozen)loopScene(t=>paint(time=base+t))
 }
 $('orbitPause').onclick=()=>{frozen=!frozen;runOrbit()};runOrbit()
}

function trailerScenes(){
 const who=archetype(s)
 const beats=[
  [0,'One year. '+s.sessions+' recorded sessions. This is your story.'],
  [1,s.prompt+' prompts across '+s.active+' days.'],
  [3,'Your busiest hour was '+(s.peak===0?'midnight':s.peak===12?'noon':hour(s.peak))+'.'],
  [4,fmt(s.tools)+' tool calls behind the scenes.'],
  [5,'Your longest streak lasted '+s.streak+(s.streak===1?' day.':' days.')],
  [7,'Your coding identity. The '+who+'.']
 ]
 return beats.filter(([k])=>cards.some(v=>v.k===k)).map(([k,text])=>({card:cards.find(v=>v.k===k),text}))
}
const privateNarration=null
function trailer(){
 const beats=trailerScenes(),length=beats.length*5
 section('Your <i>trailer.</i>','<div class="cinema"><canvas id="movie" width="1600" height="900" aria-label="Personal trailer"></canvas><div><output id="subtitle" aria-live="polite"></output><p id="voiceNote"></p></div><div class="row"><label><input id="narrate" type="checkbox" checked> Narration</label><button class="light" id="screen">▶ Play '+length+'s trailer</button></div></div>')
 const canvas=$('movie'),ctx=canvas.getContext('2d')
 const speech=window.speechSynthesis
 const spoken=privateNarration&&s.estimate&&+$('period').value===-1&&beats.map(v=>v.text).join('|')===privateNarration.script?new Audio(privateNarration.url):null
 const localVoice=()=>speech?.getVoices().find(v=>v.localService&&v.lang.toLowerCase().startsWith('en'))
 let active=false,previous=-1
 function status(){
  $('voiceNote').textContent=music.muted?'Muted · captions only':!$('narrate').checked?'Music and captions':spoken||localVoice()?'On-device narration · original score':'Captions and music · an offline English voice is unavailable'
 }
 function paint(t){
  const i=Math.min(beats.length-1,Math.floor(t/5)),v=beats[i],beat=t-i*5
  draw(canvas,v.card,beat,1-(1-Math.min(1,beat*1.45))**3)
  ctx.fillStyle='#deff73';ctx.fillRect(0,895,1600*t/length,5)
  if(previous!==i){
   $('subtitle').textContent=v.text
   previous=i;status()
   if(!spoken&&active&&$('narrate').checked&&!music.muted&&localVoice()){
    cancelVoice()
    const u=new SpeechSynthesisUtterance(v.text)
    u.voice=localVoice();u.rate=1.04
    voiceActive=true;speech.speak(u)
   }
  }
 }
 function finish(){
  active=false;cancelAnimationFrame(sceneFrame);spoken?.pause();music.pause();cancelVoice();music.volume=1
  $('screen').textContent='▶ Replay trailer'
 }
 $('screen').onclick=()=>{
  if(active){finish();return}
  previous=-1;active=true;status()
  $('screen').textContent='Stop'
  music.volume=$('narrate').checked&&(spoken||localVoice())?0.24:0.85
  if(spoken){spoken.currentTime=0;spoken.muted=music.muted||!$('narrate').checked;spoken.play().catch(()=>{})}
  music.currentTime=custom?0:Math.max(0,60-length);music.play().catch(()=>{})
  loopScene(t=>{
   if(t>=length){finish();return}
   paint(t)
   if(t>length-1)music.volume=Math.min(music.volume,length-t)
  })
 }
 $('narrate').onchange=()=>{if(!$('narrate').checked)cancelVoice();if(spoken)spoken.muted=music.muted||!$('narrate').checked;status()}
 function volume(){if(spoken)spoken.muted=music.muted||!$('narrate').checked;status()}
 music.addEventListener('volumechange',volume)
 speech?.addEventListener('voiceschanged',status)
 sceneCleanup=()=>{music.removeEventListener('volumechange',volume);speech?.removeEventListener('voiceschanged',status);finish()}
 paint(1)
}
