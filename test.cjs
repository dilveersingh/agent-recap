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
