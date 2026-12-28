const roster=[
 ['Nightwalker','The city sleeps. You’re still building.','Over 40% of prompts land between 10 PM and 5 AM.'],
 ['Weekender','A quiet weekend, a fresh idea.','Over 40% of prompts land on Saturday or Sunday.'],
 ['Pathfinder','One more day on the trail.','You prompted on ten or more consecutive days.'],
 ['Explorer','Curiosity sets the course.','Your activity falls outside the other three patterns.']]
let chosen=0,hover=-1,lastPaint=-200,timeout
function notifyUser(msg){
 clearTimeout(timeout);$('toast').hidden=false;$('toast').textContent=msg
 timeout=setTimeout(()=>$('toast').hidden=true,4600)
}
function playAt(i=0){
 $('landing').hidden=true;$('player').hidden=false;scrollTo(0,0)
 view(0);jump(i);playing=!reduced;$('play').textContent=playing?'Pause':'Play';sync()
}
function preview(parent,label,fn,w=420){
 const b=document.createElement('button'),canvas=document.createElement('canvas')
 b.setAttribute('aria-label',label);b.onclick=fn;canvas.width=w;canvas.height=w*1.35
 b.append(canvas);$(parent).append(b);return canvas
}
function paint(canvas,i,t){
 const v=cards.at(-1),[name,phrase]=roster[i]
 const before=[v.tail,v.lines,v.foot]
 v.tail=name;v.lines=[phrase,'Series 01   /   Character 0'+(i+1)];v.foot='AFTERGLOW   ✦   COLLECTIBLE EDITION'
 draw(canvas,v,t);[v.tail,v.lines,v.foot]=before
}
function cycle(n){
 chosen=(n+4)%4;$('which').textContent='0'+(chosen+1)+'  /  04   ·   '+roster[chosen][0]
 paint($('front'),chosen,1)
}
function animateHome(now){
 if(reduced||now-lastPaint<60||document.hidden)return
 lastPaint=now
 if(scrollY<innerHeight)paint($('front'),chosen,now/1000)
 if(hover>=0)paint($('prints').children[hover].firstChild,hover,now/1000)
}
function home(){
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
$('fan').onpointermove=e=>{if(!reduced)$('fan').style.setProperty('--lean',(e.clientX-e.currentTarget.getBoundingClientRect().left)/e.currentTarget.clientWidth*22-11+'deg')}
$('fan').onpointerleave=()=>$('fan').style.removeProperty('--lean')
$('back').onclick=home;$('back').hidden=!!snapshot
$('left').onclick=()=>cycle(chosen-1);$('right').onclick=()=>cycle(chosen+1)
$('watch').onclick=()=>playAt();$('make').onclick=()=>$('import').click()
$('locate').onclick=()=>$('dirs').click();$('pick').onclick=()=>$('files').click()
function paths(){
 for(const id of ['paths','miniPaths']){
  $(id).replaceChildren()
  for(const [agent,suffix] of [['Codex','.codex/sessions'],['Claude Code','.claude/projects']]){
   const row=document.createElement('div'),code=document.createElement('code'),btn=document.createElement('button')
   code.textContent=$('os').selectedIndex===0?'%USERPROFILE%\\'+suffix.replace('/','\\'):'~/'+suffix
   btn.textContent='Copy';btn.onclick=async()=>{try{await navigator.clipboard.writeText(code.textContent);btn.textContent='Copied'}catch{const r=document.createRange();r.selectNodeContents(code);getSelection().removeAllRanges();getSelection().addRange(r);btn.textContent='Press Ctrl/Cmd+C'}}
   row.className='place';row.append(agent,code,btn);$(id).append(row)
  }
 }
}
$('os').selectedIndex=/Win/.test(navigator.platform)?0:/Mac/.test(navigator.platform)?1:2
$('os').onchange=paths;paths()
window.ondragover=e=>e.preventDefault()
window.ondrop=e=>{e.preventDefault();if($('dialog').open)$('dialog').close();ingest(e.dataTransfer.files)}
boot()
if(!snapshot){home();document.fonts.ready.then(()=>{if(!$('landing').hidden)home()})}