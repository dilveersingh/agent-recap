const {ledger,stats}=require('./usage'),assert=require('node:assert/strict')
const db=ledger()
for(let k=0;k<2;k++){
 const feed=r=>parse(JSON.stringify(r)),parse=db.source('file'+k)
 feed({type:'session_meta',payload:{id:'test'}}); feed({type:'event_msg',timestamp:'2026-01-01T12:00:00',payload:{type:'user_message'}});feed({type:'user',sessionId:'claude',uuid:'u',timestamp:'2026-01-02T12:00:00',message:{content:'ok'}});feed({type:'system',sessionId:'claude',uuid:'turn',timestamp:'2026-01-03T12:00:00',subtype:'turn_duration',durationMs:71000})
 for(let n of [50,50,80])feed({timestamp:'2026-01-01T12:00:00',type:'event_msg',payload:{type:'token_count',info:{total_token_usage:{total_tokens:n}}}})
 feed({type:'assistant',timestamp:'2026-01-02T15:00:00',sessionId:'claude',message:{id:'x',usage:{input_tokens:2,output_tokens:3,cache_read_input_tokens:4,cache_creation_input_tokens:1}}})
 parse('bad')
}
const {events,invalid}=db.summary(),s=stats(events,2026)
assert.equal(s.prompt,2);assert.equal(s.time,71000);assert.equal(s.total,90);assert.equal(s.streak,2);assert.equal(s.sessions,2);assert.equal(s.peak,12);assert.equal(invalid,2)
assert.equal(stats(events,2026,2).total,0)
console.log('Deduplication, token accounting, date filtering, streak and invalid line checks passed.')
const desktop=ledger()
function addSession(id,child,explicit){
 const parse=desktop.source(id)
 function emit(type,payload,timestamp='2026-12-21T01:05:00'){
  parse(JSON.stringify({type,payload,timestamp}))
 }
 emit('session_meta',{id,parent_thread_id:child?'x':null})
 for(const text of ['<environment_context>','<send_user_message_question_reply>','one two three'])emit('response_item',{role:'user',type:'message',content:[{type:'input_text',text}]})
 if(explicit)emit('event_msg',{type:'user_message',message:'one'})
 emit('event_msg',{type:'task_complete',duration_ms:300000,turn_id:id})
}
addSession('x',false,false);addSession('y',true,false);addSession('z',false,true)
const summary=stats(desktop.summary().events,2026)
assert.equal(summary.prompt,2)
assert.equal(summary.longest,3)
assert.equal(summary.children,1)
assert.equal(summary.time,900000)
assert.equal(summary.marathon.span,300000)
assert.equal(summary.marathon.count,2)
assert.equal(summary.late,2)
console.log('Desktop fallback, private word count, child filtering and overlapping turns passed.')
const {archetype}=require('./usage')
for(const [late,weekend,streak,name] of [[5,7,10,'Nightwalker'],[4,5,10,'Weekender'],[0,4,10,'Pathfinder'],[0,0,9,'Explorer']]){
 assert.equal(archetype({prompt:10,late,weekend,streak}),name)
}
const multi=ledger(),timestamp='2026-02-01T12:00:00'
for(const file of ['a','b']){
 const parse=multi.source(file)
 const feed=r=>parse(JSON.stringify({timestamp,...r}))
 feed({type:'session.start',data:{sessionId:'gh'}})
 feed({type:'user.message',id:'1',data:{content:'hello'}})
 feed({type:'assistant.message',id:'2',data:{toolRequests:[{toolCallId:'x'}]}})
 feed({type:'session',id:'pi',version:3})
 feed({type:'message',id:'1',message:{role:'user',content:[{type:'text',text:'hi pi'}]}})
 feed({type:'message',id:'2',message:{role:'assistant',content:[{type:'toolCall',id:'x'}],usage:{totalTokens:502}}})
 feed({sessionId:'gm',messages:[{timestamp,type:'user',id:'1',content:[{text:'hi gemini'}]},{timestamp,type:'gemini',id:'2',tokens:{total:30},toolCalls:[{id:'x'}]}]})
}
const combined=stats(multi.summary().events,2026)
assert.deepEqual([combined.prompt,combined.tools,combined.tokens,combined.sessions],[3,3,532,3])
assert.equal(combined.agents['Copilot CLI'].tokens,0)
console.log('Copilot, Pi and Gemini session totals verified')

{
 const history=ledger(),ts='2026-05-12T12:00:00Z'
 const send=(file,...data)=>{const parse=history.source(file,Date.parse(ts));for(const r of data)parse(JSON.stringify(r))}
 send('ant',{type:'USER_INPUT',content:'Hello',created_at:ts},{type:'USER_INPUT',source:'system',content:'Ignore',created_at:ts},{type:'PLANNER_RESPONSE',created_at:ts,input_tokens:15,cache_read_tokens:10,output_tokens:5})
 send('cursor',{role:'user',message:{content:[{text:'Test'}]}},{role:'assistant',usage:{prompt_tokens:10,completion_tokens:3}})
 send('part',{type:'text',messageID:'msg',sessionID:'session',text:'Two words'})
 send('msg',{role:'user',id:'msg',sessionID:'session',time:{created:Date.parse(ts)}})
 send('reply',{role:'assistant',id:'reply',sessionID:'session',time:{created:Date.parse(ts)},tokens:{input:5,output:3,cache:{read:2}}})
 const {events,invalid}=history.summary()
 assert.equal(invalid,0)
 assert.equal(stats(events,2026).prompt,3)
 assert.equal(stats(events,2026).total,43)
 assert.equal(events.find(e=>e.agent==='OpenCode'&&e.kind==='prompt').words,2)
}

for(const {name,files,expect} of require('./tests/shared-history.json')){
 const shared=ledger()
 files.forEach((rows,i)=>{const parse=shared.source('shared'+i);for(const r of rows)parse(JSON.stringify(r))})
 const {events,invalid}=shared.summary(),v=stats(events,2026)
 assert.equal(invalid,0,name)
 assert.deepEqual({prompts:v.prompt,words:events.reduce((n,e)=>n+(e.kind==='prompt'?e.words:0),0),tools:v.tools,tokens:v.tokens,cached:v.cached,sessions:v.sessions},expect,name)
}
console.log('Importer matches the scanner on shared histories')

{
 // Antigravity and Cursor rows often have no ids. Wrappers and subagent requests are not typed text.
 const db=ledger(),ts='2026-05-12T12:00:00Z',when=Date.parse(ts)
 const send=(file,...rows)=>{const parse=db.source(file,when);for(const r of rows)parse(JSON.stringify(r))}
 const plan={type:'PLANNER_RESPONSE',created_at:ts,tool_calls:[{name:'read'},{name:'run'}]}
 send('ant',{type:'USER_INPUT',created_at:ts,content:'<USER_REQUEST><t3_code_instructions>a b</t3_code_instructions>\n<user_request>\nFix it\n</user_request><runtime_info>c d</runtime_info></USER_REQUEST>'},plan,plan)
 const call={role:'assistant',message:{content:[{type:'tool_use',name:'Read'}]}}
 send('cur',{role:'user',message:{content:[{type:'text',text:'<timestamp>Mon</timestamp><user_query>\nGo on now\n</user_query>'}]}},call,call)
 for(const id of ['main','child','fork'])send('m'+id,{role:'user',id:'m'+id,sessionID:id,time:{created:when},text:'hello'})
 send('s1',{id:'main',directory:'/a'});send('s2',{id:'child',parentID:'main'});send('s3',{id:'fork',parentID:'main',fork:{sessionID:'main'}})
 const {events,invalid}=db.summary(),v=stats(events,2026)
 assert.equal(invalid,0)
 assert.deepEqual(['Antigravity','Cursor','OpenCode'].map(a=>[v.agents[a].prompt,v.agents[a].tools]),[[1,4],[1,2],[2,0]])
 assert.deepEqual(events.filter(e=>e.kind==='prompt').map(e=>e.words),[2,3,1,1])
 console.log('Missing ids, prompt wrappers and subagent sessions passed.')
}

{
 // Clicking a copy button twice must bring its own label back.
 const vm=require('node:vm'),timers=[]
 const copy=vm.runInNewContext(require('node:fs').readFileSync('twin.js','utf8')+';copyLocal',{navigator:{clipboard:{writeText:async()=>{}}},setTimeout:f=>timers.push(f),clearTimeout:id=>{if(id)timers[id-1]=null}})
 const button={textContent:'Copy',dataset:{}}
 copy(button,'x').then(()=>copy(button,'x')).then(()=>{timers.forEach(f=>f?.());assert.equal(button.textContent,'Copy');console.log('Copy button label passed.')})
}
