const roster=[
 ['Nightwalker','The city sleeps. You’re still building.','Over 40% of prompts land between 10 PM and 5 AM.'],
 ['Weekender','A quiet weekend, a fresh idea.','Over 40% of prompts land on Saturday or Sunday.'],
 ['Pathfinder','One more day on the trail.','You prompted on ten or more consecutive days.'],
 ['Sunrise','First light, first commit.','Over 40% of prompts arrive from 5 AM to 9 AM.'],
 ['Conductor','A whole studio at your fingertips.','You used at least three agents.'],
 ['Voyager','You went the distance.','Your longest stretch lasted at least two hours.'],
 ['Tinkerer','Every problem has a tool.','At least ten prompts and eight tool calls per prompt.'],
 ['Explorer','Curiosity sets the course.','Your activity falls outside the other seven patterns.']]
let chosen=0,hover=-1,lastPaint=-200,timeout
function notifyUser(msg){
 clearTimeout(timeout);$('toast').hidden=false;$('toast').textContent=msg
 timeout=setTimeout(()=>$('toast').hidden=true,4600)
}
function playAt(i=0){
 $('landing').hidden=true;$('player').hidden=false;scrollTo(0,0)
 view(0);jump(i);playing=!reduced;$('begin').hidden=true;$('play').textContent=playing?'Pause':'Play';sync()
}
function preview(parent,label,fn,w=420){
 const b=document.createElement('button'),canvas=document.createElement('canvas')
 b.setAttribute('aria-label',label);b.onclick=fn;canvas.width=w;canvas.height=w*1.35
 b.append(canvas);$(parent).append(b);return canvas
}
function paint(canvas,i,t){
 const v=cards.at(-1),[name,phrase]=roster[i]
 const before=[v.tail,v.lines,v.foot]
 v.tail=name;v.lines=[phrase,'Series 01   /   Character 0'+(i+1)];v.foot='AGENT RECAP   ✦   COLLECTIBLE EDITION'
 draw(canvas,v,t);[v.tail,v.lines,v.foot]=before
}

const palette=['#ff9068','#ffc452','#72dfbd','#ffe66e','#f3a0ff','#98afff','#baff55','#b1a3ff']
const sky=$('sky'),skyCtx=sky.getContext('2d')
function orbit(t){
 const w=sky.clientWidth,h=sky.clientHeight
 if(!w||!h)return
 if(sky.width!==w||sky.height!==h){sky.width=w;sky.height=h}
 const c=skyCtx
 c.clearRect(0,0,w,h)
 c.save()
 c.translate(w*(w<850?.56:.75),h*(w<850?.7:.5))
 c.rotate(-.38+.045*Math.sin(t*.4))
 const color=palette[chosen],r=Math.min(w*.48,540)
 const glow=c.createRadialGradient(0,0,0,0,0,r)
 glow.addColorStop(0,color+'70');glow.addColorStop(.65,color+'21');glow.addColorStop(1,color+'00')
 c.fillStyle=glow;c.fillRect(-r,-r,r*2,r*2)
 for(let k=0;k<35;k++){
  const u=k/35
  c.strokeStyle=k%6===0?'#d9ff6b':color
  c.globalAlpha=.19+.58*(1-u)
  c.lineWidth=1.1+2.6*(1-u)
  c.beginPath()
  for(let j=0;j<=136;j++){
   const a=j*Math.PI/68
   const radius=r*(.37+u*.55)*(1+.12*Math.sin(4*a+t*.55+2*u)+.06*Math.cos(7*a-t*.46-u*3))
   c.lineTo(radius*Math.cos(a),radius*.72*Math.sin(a))
  }
  c.closePath();c.stroke()
 }
 c.restore()
}
function cycle(n){
 chosen=(n+roster.length)%roster.length;$('which').textContent='0'+(chosen+1)+'  /  08   ·   '+roster[chosen][0]
 paint($('front'),chosen,1)
 orbit(0)
 $('landing').style.setProperty('--accent',palette[chosen])
 if(!reduced&&lastPaint>0)$('front').animate([{transform:'perspective(900px) rotateY(-65deg) translateY(-30px)',opacity:.3},{transform:'none',opacity:1}],{duration:530,easing:'cubic-bezier(.16,1,.3,1)'})
}
function animateHome(now){
 if(reduced||now-lastPaint<60||document.hidden)return
 lastPaint=now
 if(scrollY<innerHeight){orbit(now/1000);paint($('front'),chosen,now/1000)}
 if(hover>=0)paint($('prints').children[hover].firstChild,hover,now/1000)
}
function home(){
 stopScene();mode=0;playing=false;sync()
 if(snapshot){location.reload();return}
 $('player').hidden=true;$('landing').hidden=false;music.pause();scrollTo(0,0)
 if(!demo||+$('period').value!==-1)sample()
 $('frames').replaceChildren();$('prints').replaceChildren();$('fan').replaceChildren()
 cards.forEach((v,i)=>draw(preview('frames','Play '+v.tag,()=>playAt(i),320),v,2))
 for(let i of [5,3])draw(preview('fan','Play '+cards[i].tag,()=>playAt(i),480),cards[i],2)
 preview('fan','Show next print',()=>cycle(chosen+1),680).id='front';cycle(0)
 roster.forEach(([name,phrase,rule],i)=>{
  let canvas=preview('prints','Flip '+name,()=>{b.classList.toggle('flipped');b.setAttribute('aria-pressed',b.classList.contains('flipped'))},520)
  const b=canvas.parentNode,span=document.createElement('span')
  span.textContent=name+' · '+rule;b.append(span)
  b.onpointerenter=()=>hover=i;b.onpointerleave=()=>hover=-1;paint(canvas,i,1)
 })
}
const hero=document.querySelector('.hero')
function parallax(x,y){
 if(reduced)return
 Array.from($('fan').children).forEach((b,i)=>{
  b.style.setProperty('--px',(x*(i===2?6:-8))+'px')
  b.style.setProperty('--py',(y*(i===2?4:5))+'px')
  b.style.setProperty('--pr',(x*[-1.2,1.2,.4][i])+'deg')
 })
}
hero.onpointermove=e=>{
 if(e.pointerType==='touch')return
 const r=hero.getBoundingClientRect()
 parallax((e.clientX-r.left)/r.width*2-1,(e.clientY-r.top)/r.height*2-1)
}
hero.onpointerleave=()=>parallax(0,0)
$('back').onclick=home;$('back').hidden=!!snapshot
$('left').onclick=()=>cycle(chosen-1);$('right').onclick=()=>cycle(chosen+1)
$('make').onclick=()=>$('import').click()
$('locate').onclick=()=>$('dirs').click();$('pick').onclick=()=>$('files').click()
function paths(){
 for(const id of ['paths','miniPaths']){
  $(id).replaceChildren()
  for(const [agent,suffix] of providers){
   const row=document.createElement('div'),code=document.createElement('code'),btn=document.createElement('button')
   code.textContent=$('os').selectedIndex===0?'%USERPROFILE%\\'+suffix.replaceAll('/','\\'):'~/'+suffix
   btn.textContent='Copy';btn.onclick=async()=>{try{await navigator.clipboard.writeText(code.textContent);btn.textContent='Copied'}catch{const r=document.createRange();r.selectNodeContents(code);getSelection().removeAllRanges();getSelection().addRange(r);btn.textContent='Press Ctrl/Cmd+C'}}
   row.className='place';row.append(agent,code,btn);$(id).append(row)
  }
 }
}
$('os').selectedIndex=/Win/.test(navigator.platform)?0:/Mac/.test(navigator.platform)?1:2
$('os').onchange=paths;paths()
window.ondragover=e=>e.preventDefault()
async function unpack(entry,files){
 if(entry.isFile){
  if(/[.]jsonl?$/i.test(entry.name))files.push(await new Promise((ok,fail)=>entry.file(ok,fail)))
 }else if(entry.isDirectory){
  const reader=entry.createReader()
  for(;;){
   const batch=await new Promise((ok,fail)=>reader.readEntries(ok,fail))
   if(!batch.length)break
   for(const child of batch)await unpack(child,files)
  }
 }
}
window.ondrop=async e=>{
 e.preventDefault()
 if(busy||recording)return
 if($('dialog').open)$('dialog').close()
 const entries=Array.from(e.dataTransfer.items,item=>item.webkitGetAsEntry?.()).filter(Boolean)
 if(!entries.length)return ingest(e.dataTransfer.files)
 const files=[]
 try{for(const entry of entries)await unpack(entry,files);await ingest(files)}
 catch{notifyUser('Folder unavailable. Try Choose folder.')}
}
$('allAgents').textContent=agents22.join('   ·   ')
$('scanGuide').onclick=()=>$('make').click()
function launchCommand(){
 const win=$('launchOS').selectedIndex===0
 const script='https://agentrecap.pages.dev/run.'+(win?'ps1':'sh')
 $('command').textContent=win?'irm '+script+' | iex':'curl -fsSL '+script+' | sh'
 $('manualCmd').textContent=(win?'py -3':'python3')+' agent-recap.pyz --open'
 $('terminal').textContent=win?'PowerShell':'Terminal'
 $('inspect').href=script
}
$('launchOS').selectedIndex=$('os').selectedIndex
$('launchOS').onchange=()=>{$('os').selectedIndex=$('launchOS').selectedIndex;paths();launchCommand()}
$('os').onchange=()=>{$('launchOS').selectedIndex=$('os').selectedIndex;paths();launchCommand()}
launchCommand()
$('copyCmd').onclick=()=>copyLocal($('copyCmd'),$('command').textContent)
$('copyPrompt').onclick=()=>copyLocal($('copyPrompt'),$('agentPrompt').textContent)

boot()
if(snapshot&&location.hash==='#duel'){sceneIndex=sceneNames.indexOf('Duel');view(2)}
if(!snapshot&&!reduced){
 const observer=new IntersectionObserver(items=>items.forEach(({target,isIntersecting})=>{
  if(!isIntersecting)return
  target.animate([{opacity:0,transform:'translateY(40px)'},{opacity:1,transform:'none'}],{duration:700,easing:'ease-out'})
  observer.unobserve(target)
 }))
 document.querySelectorAll('#landing section').forEach(el=>observer.observe(el))
}
if(!snapshot){home();document.fonts.ready.then(()=>{if(!$('landing').hidden)home()})}