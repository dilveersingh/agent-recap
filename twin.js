const agents22=['Claude Code','Codex','Antigravity','Cursor','Gemini CLI','OpenCode','Cline','Roo Code','Kilo Code','GitHub Copilot','Amp','Factory Droid','Aider','Pi','Crush','Goose','Qwen Code','Kimi CLI / Code','Windsurf','Zed','Grok Build','Kiro CLI']
function scannerNotes(){
 const panel=$('details'),v=scanner.totals
 const notes=$('method')
 while(notes.nextSibling)notes.nextSibling.remove()
 notes.innerHTML='<summary>How the scanner estimates time</summary><p>Each session groups events up to 20 minutes apart and adds two minutes at the end. Parallel sessions add up. The longest stretch connects bursts up to 30 minutes apart. Bursts count in the month they end. These are estimates of activity, including pauses.</p><p>Time together groups prompts up to 30 minutes apart with a five-minute tail, falling back to activity when prompts are absent. Peak sessions counts distinct sessions in the same ten-minute window. Fresh tokens are new input and output. Cached tokens are earlier context read again, where the agent reports it. Codex guardian reviews are left out because Codex starts them itself. Missing data can appear as zero. Local histories may include automated messages.</p>'
 if(+$('period').value===-1)panel.querySelector('.grid').insertAdjacentHTML('afterend','<h2>Working in parallel</h2><p>'+v.hours_together+' estimated hours together · '+v.agent_hours+' combined agent hours · '+v.peak_parallel_sessions+' sessions in your busiest ten minutes · '+v.projects+' detected projects</p>')
}
async function copyLocal(button,value){
 // A second click must not save the feedback text as the label.
 const label=button.dataset.label??=button.textContent
 clearTimeout(button.reset)
 try{await navigator.clipboard.writeText(value);button.textContent='Copied ✓'}
 catch{const el=document.createElement('textarea');el.readOnly=true;el.value=value;button.after(el);el.select();button.textContent='Select and copy';el.onblur=()=>el.remove()}
 button.reset=setTimeout(()=>{button.textContent=label;delete button.dataset.label},2200)
}
function twinProfile(stats){
 const bins=Array.from({length:6},(_,i)=>Math.round(100*stats.hours.slice(i*4,i*4+4).reduce((a,b)=>a+b,0)/stats.prompt))
 const mix=Object.entries(stats.agents).filter(([,v])=>v.prompt).sort((a,b)=>b[1].prompt-a[1].prompt)
 const index=a=>agents22.indexOf(a==='Copilot CLI'?'GitHub Copilot':a==='Kimi CLI'?'Kimi CLI / Code':a)+1
 return [...bins,Math.round(100*stats.weekend/stats.prompt),index(mix[0][0]),mix.length>1?index(mix.at(-1)[0]):0]
}
function twinScore(a,b){
 const distance=a.slice(0,6).reduce((n,v,i)=>n+Math.abs(v-b[i]),0)
 return Math.round(65*Math.max(0,1-distance/200)+20*(1-Math.abs(a[6]-b[6])/100)+(a[7]===b[7]?10:0)+(a[8]===b[8]?5:0))
}
function renderTwin(){
 if(!s.prompt)return
 const mine=twinProfile(s),code='AR1-'+mine.join('-')
 $('details').insertAdjacentHTML('beforeend',`<section class="twin"><div><small>CODING TWIN · ${demo?'SAMPLE':'PRIVATE'}</small><h2 id="match">In sync?</h2><p id="common">Compare your coding rhythm with a friend. Your code contains six four-hour prompt percentages, weekend share and the IDs of your most and least used agents by prompt count.</p><div class="row"><button id="tcopy">Copy my code</button><input id="friend" aria-label="Friend’s code" placeholder="Paste a friend’s code" maxlength="65"><button id="compare" class="light">Compare</button></div><p id="verdict" role="status"></p><details><summary>How matching works</summary><p>65 points for similar daily rhythms, 20 for weekend habits, 10 for the same main agent and 5 for the same least-used agent or both using only one. Compare similar periods. This playful score runs locally. A code can also match your own.</p></details></div><canvas id="pair" width="660" height="440" aria-label="Overlaid coding rhythms"></canvas></section>`)
 const drawPair=other=>{
  const c=$('pair').getContext('2d')
  c.clearRect(0,0,660,440)
  for(const [side,v] of [mine,other||mine].entries()){
   if(side&&!other)continue
   c.strokeStyle=side?'#ff9479':'#c9ff66'
   for(let i=1;i<21;i++){
    c.beginPath()
    for(let j=0;j<=180;j++){
     const a=j*Math.PI/90,q=j/30,k=Math.floor(q)%6,f=(1-Math.cos((q%1)*Math.PI))/2
     const r=i*(6.7+Math.sqrt(v[k]*(1-f)+v[(k+1)%6]*f)*.64)
     c.lineTo((other?212+side*235:330)+r*Math.cos(a),220+r*Math.sin(a))
    }
    c.closePath();c.stroke()
   }
  }
 }
 drawPair()
 $('tcopy').onclick=()=>copyLocal($('tcopy'),code)
 $('compare').onclick=()=>{
  const str=$('friend').value.trim(),v=str.split('-').slice(1).map(Number)
  if(!/^AR1(-\d{1,3}){9}$/.test(str)||v.some((x,i)=>x>(i<7?100:22))||!v[7]||Math.abs(v.slice(0,6).reduce((a,b)=>a+b,0)-100)>3){
   $('match').textContent='In sync?';$('verdict').textContent='Paste a complete AR1 code.';drawPair();return
  }
  $('match').textContent=twinScore(mine,v)+'% in sync'
  const overlap=mine.slice(0,6).map((x,i)=>Math.min(x,v[i])),h=4*overlap.indexOf(Math.max(...overlap))
  $('verdict').textContent=(mine[7]===v[7]?'You both lead with '+agents22[v[7]-1]+'. ':'Different main agents. ')+(Math.max(...overlap)?'Strongest overlap from '+hour(h)+' to '+hour((h+4)%24)+'.':'No shared four-hour block.')+(v[8]&&v[8]!==mine[7]&&v[8]!==mine[8]?' Try their occasional pick, '+agents22[v[8]-1]+'.':'')
  drawPair(v)
 }
}
