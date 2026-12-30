const providers=[
 ['Claude Code','.claude/projects'],
 ['Codex','.codex/sessions'],
 ['Antigravity','.gemini/antigravity/brain'],
 ['Cursor','.cursor/projects'],
 ['Gemini CLI','.gemini/tmp'],
 ['OpenCode','.local/share/opencode/storage'],
 ['Copilot CLI','.copilot/session-state'],
 ['Pi','.pi/agent/sessions']
]
// Desktop clients such as T3 Code drive Claude through the SDK, so an "sdk"
// source only means automation when no interactive client is named.
function automated(r){
 const entry=String(r.entrypoint||''),from=[r.promptSource,r.turnOrigin]
 return !!(r.isSidechain||r.isMeta)||entry.startsWith('sdk')||from.includes('system')||r.turnOrigin==='task_notification'||!entry&&from.includes('sdk')
}
// Codex lists attachments and editor context above what the person typed.
function typed(text){
 const at=/^\s*# /.test(text)?/^## My request[^\n]*?:/m.exec(text):null
 return at?text.slice(at.index+at[0].length).trim():text
}
// Same rules as clean_prompt_text in scripts/adapters/common.py.
const harness=['Caveat:','[Request interrupted','[T3 Code:','[Image:','This session is being continued','Please continue the conversation','[Artifact comment','Base directory for this skill:','You are running','# AGENTS.md']
function human(text){
 if(typeof text!=='string')return ''
 for(const tag of ['USER_REQUEST','user_request','user_query'])text=RegExp('<'+tag+'>([\\s\\S]*?)</'+tag+'>').exec(text)?.[1]??text
 const [head,...rest]=text.split('</user_request>'),cut=/<truncated \d+ bytes>/
 if(rest.length&&cut.test(head))text=head.split(cut).pop()
 else text=text.replace(/<(t3_code_instructions|runtime_info|SYSTEM_MESSAGE|ADDITIONAL_METADATA)>[\s\S]*?<\/\1>/g,'')
 text=text.trim()
 if(harness.some(v=>text.startsWith(v)))return ''
 if(text.startsWith('<'))text=text.replace(/<[a-z_][\w-]*(\s[^>]*)?>[\s\S]*?<\/[a-z_][\w-]*>/gi,'').trim()
 return /^(you are an ai|# system|\[message\] timestamp=|the following is a <system)/i.test(text)?'':text
}
function ledger(){
 const events=new Map(),explicit=new Set()
 let invalid=0,duplicate=0
 const parts=new Map(),delegated=new Set()
 function source(file,modified){
  let provider,session=file,child=false,guardian=false,last=0,lastCached=0,seq=0,row=0
  const starts=new Map()
  function parse(line){
   if(guardian||!line.trim())return
   try{
    const r=JSON.parse(line),p=r.payload||{}
    row++
    // OpenCode subagent sessions. Their opening request was written by another agent.
    if(r.parentID&&r.id&&!r.sessionID&&!r.role){if(!r.fork)delegated.add('OpenCode:'+r.id);return}
    if(r.messageID&&r.sessionID&&['text','tool'].includes(r.type)){
     const key=r.sessionID+':'+r.messageID
     if(!parts.has(key))parts.set(key,new Map())
     parts.get(key).set(r.id||file,r)
     return
    }
    if(r.sessionID&&r.time?.created&&r.role){
     provider='OpenCode';session=r.sessionID;r.timestamp=r.time.created
    }else if(['USER_INPUT','PLANNER_RESPONSE'].includes(r.type)){
     provider='Antigravity';r.timestamp=r.created_at
    }else if(!r.type&&['user','assistant'].includes(r.role||r.message?.role)){
     provider='Cursor';r.timestamp??=r.created_at??r.createdAt??modified
    }
    const d=new Date(r.timestamp)
    if(r.sessionId&&Array.isArray(r.messages)){
     session=r.sessionId;provider='Gemini CLI'
     for(const msg of r.messages)parse(JSON.stringify(msg))
     return
    }
    if(r.sessionId&&(r.projectHash||r.startTime)){provider='Gemini CLI';session=r.sessionId;return}
    if(r.type==='session'&&r.id&&r.version){provider='Pi';session=r.id;return}
    if(r.type==='session.start'&&r.data){provider='Copilot CLI';session=r.data.sessionId||file;return}
    if(['user.message','assistant.message'].includes(r.type)&&r.data)provider='Copilot CLI'
    if(r.type==='gemini'||(r.type==='user'&&r.content&&!r.message&&r.id))provider='Gemini CLI'
    if(r.type==='message'&&r.message?.role&&r.id)provider='Pi'
    const codex=['event_msg','session_meta','response_item'].includes(r.type)
    if(r.type==='session_meta'){guardian=p.source?.subagent?.other==='guardian';child=!!(p.parent_thread_id||p.source?.subagent);session=p.id||file;return}
    const agent=provider||(codex?'Codex':'Claude Code'),sid=agent+':'+(r.sessionId||session)
    const add=(kind,n,id,text="",fallback=false)=>{
     if(!r.timestamp||!isFinite(+d)||!Number.isSafeInteger(n)||n<0)throw Error()
     if(!n)return
     const key=agent+':'+kind+':'+(id||r.forkedFrom?.messageUuid||r.uuid||sid+':'+r.timestamp+':'+seq++)
     if(events.has(key)){
      if(kind!=='cached')duplicate++
      if(events.get(key).n>=n)return
     }
     events.set(key,{d,agent,sid,kind,n,child,fallback,words:text.trim().match(/\S+/g)?.length||0,text})
    }
    if(provider){
     const id=r.id&&sid+':'+r.id
     const prompt=value=>{
      const text=Array.isArray(value)?value.map(v=>typeof v==='string'?v:v?.text||'').join(' '):value
      const typed=human(text)
      if(typed)add('prompt',1,id,typed)
     }
     const calls=list=>{for(const [i,t] of (list||[]).entries())add('tools',1,sid+':'+(t.id||t.toolCallId||(id||'row'+row)+':'+i))}
     if(provider==='OpenCode'){
      const list=[...(parts.get(session+':'+r.id)?.values()||[])]
      if(r.role==='user')prompt(r.text||list.filter(v=>v.type==='text'&&!v.synthetic&&!v.ignored).map(v=>v.text).join(' '))
      if(r.role==='assistant'){
       const u=r.tokens||{}
       add('tokens',(u.input||0)+(u.output||0)+(u.reasoning||0)+(u.cache?.read||0)+(u.cache?.write||0),id)
       add('cached',u.cache?.read||0,id)
       calls(list.filter(v=>v.type==='tool'))
      }
     }else if(provider==='Antigravity'){
      if(r.type==='USER_INPUT'&&!/system|subagent/i.test(r.source))prompt(r.content)
      if(r.type==='PLANNER_RESPONSE'){
       const input=+r.input_tokens||0,cache=+r.cache_read_tokens||0
       add('tokens',input+(input<cache?cache:0)+(+r.output_tokens||0),id)
       add('cached',cache,id)
       calls(r.tool_calls)
      }
     }else if(provider==='Cursor'){
      const m=r.message||r,role=r.role||m.role,u=m.usage||r.usage||{}
      if(role==='user')prompt(m.content)
      if(role==='assistant'){
       calls(m.tool_calls||(Array.isArray(m.content)?m.content.filter(t=>['tool_use','tool_call'].includes(t.type)):[]))
       add('tokens',(u.input_tokens??u.prompt_tokens??0)+(u.output_tokens??u.completion_tokens??0)+(u.cache_read_input_tokens||0)+(u.cache_creation_input_tokens||0),id)
       add('cached',u.cache_read_input_tokens||0,id)
      }
     }else if(provider==='Gemini CLI'){
      if(r.type==='user')prompt(r.content)
      if(r.type==='gemini'){calls(r.toolCalls);if(r.tokens?.total!=null){add('tokens',r.tokens.total,id);add('cached',r.tokens.cached||0,id)}}
     }else if(provider==='Pi'&&r.type==='message'){
      const m=r.message
      if(m.role==='user')prompt(m.content)
      if(m.role==='assistant'){calls(m.content?.filter(t=>t.type==='toolCall'));if(m.usage?.totalTokens!=null){add('tokens',m.usage.totalTokens,id);add('cached',m.usage.cacheRead||0,id)}}
     }else if(provider==='Copilot CLI'){
      if(r.type==='user.message'&&!r.data.parentToolCallId)prompt(r.data.content)
      if(r.type==='assistant.message')calls(r.data.toolRequests)
     }
     return
    }
    if(r.type==='event_msg'){
     if(p.type==='user_message'&&!child){explicit.add(sid);add('prompt',1,null,typed(p.message||''))}
     if(p.type==='task_started')starts.set(p.turn_id,+d)
     if(p.type==='task_complete'){
      const t=starts.get(p.turn_id)
      starts.delete(p.turn_id)
      const ms=p.duration_ms??(t!=null?+d-t:null)
      if(ms!=null)add('time',ms,p.turn_id)
     }
     if(p.type==='token_count'&&p.info){
      const n=p.info.total_token_usage?.total_tokens
      if(!Number.isSafeInteger(n)||n<0)throw Error()
      if(n<=last){duplicate++;return}
      const cached=p.info.total_token_usage.cached_input_tokens||0
      add('tokens',n-last,sid+':'+n);last=n
      add('cached',Math.max(0,cached-lastCached),sid+':'+n);lastCached=cached
     }
     }else if(!child&&r.type==='response_item'&&p.type==='message'&&p.role==='user'){
      const text=p.content.filter(x=>x.type==='input_text').map(x=>x.text).join(' ').trim()
      if(text&&!/^(<([\w_-]+)(\s|>)|# AGENTS\.md)/i.test(text))add('prompt',1,null,typed(text),true)
    }else if(r.type==='response_item'&&['function_call','custom_tool_call'].includes(p.type)){
     add('tools',1,p.call_id)
    }else if(r.type==='user'&&!automated(r)&&!r.isCompactSummary&&!r.toolUseResult){
     const content=r.message?.content
     if((typeof content==='string'&&content.trim())||(Array.isArray(content)&&content.some(x=>x.type==='text')&&!content.some(x=>x.type==='tool_result'))){
      const text=human(typeof content==='string'?content:content.map(x=>x.text||'').join(' '))
      if(text)add('prompt',1,null,text)
     }
    }else if(r.type==='assistant'){
     const msg=r.message||{},u=msg.usage
     if(Array.isArray(msg.content))for(const item of msg.content)if(item.type==='tool_use')add('tools',1,item.id)
     if(!u)return
     const nums=[u.input_tokens,u.output_tokens,u.cache_read_input_tokens??0,u.cache_creation_input_tokens??0]
     if(!msg.id||!nums.every(v=>Number.isSafeInteger(v)&&v>=0))throw Error()
     add('tokens',nums.reduce((a,b)=>a+b),msg.id+':'+(r.requestId||''))
     add('cached',nums[2],msg.id+':'+(r.requestId||''))
    }else if(r.type==='system'&&r.subtype==='turn_duration')add('time',r.durationMs)
   }catch{invalid++}
  }
  return parse
 }
 return {source,summary:()=>({events:[...events.values()].filter(e=>(!e.fallback||!explicit.has(e.sid))&&!(e.kind==='prompt'&&delegated.has(e.sid))),invalid,duplicate})}
}
const empty=()=>({time:0,tokens:0,cached:0,prompt:0,tools:0,turns:0})
function stats(events,year,month=-1){
 const days=new Map(),sessions=new Set(),hours=Array(24).fill(0),months=Array.from({length:12},empty),agents={},s=empty()
 let weekend=0,late=0,longest=0,childTime=0,quote="",intervals=[],children=new Set()
 for(const {d,agent,sid,kind,n,child,words,text} of events){
  if(d.getFullYear()!==year||(month>=0&&d.getMonth()!==month))continue
  const day=Date.UTC(year,d.getMonth(),d.getDate())/86400000
  agents[agent]??=empty();sessions.add(sid)
  if(child)children.add(sid)
  if(kind==='time'){if(child)childTime+=n;else intervals.push([+d-n,+d])}
  if(kind==='prompt'&&words>longest){longest=words;quote=text}
  if(!days.has(day))days.set(day,empty())
  for(const o of [days.get(day),s,months[d.getMonth()],agents[agent]]){
   o[kind]+=n;if(kind==='time')o.turns++
  }
  if(kind==='prompt'){
   hours[d.getHours()]+=n
   if(d.getDay()%6===0)weekend+=n
   if(d.getHours()>=22||d.getHours()<5)late+=n
  }
 }
 let streak=0,run=0,last=-2
 const ranked=[...days].filter(x=>x[1].prompt).sort((a,b)=>a[0]-b[0])
 for(const [day] of ranked){run=day===last+1?run+1:1;last=day;streak=Math.max(streak,run)}
 const runs=[]
 for(const [a,b] of intervals.sort((x,y)=>x[0]-y[0])){
  let r=runs.at(-1)
  if(!r||a-r.end>1800000){r={start:a,end:b,parts:[]};runs.push(r)}
  r.end=Math.max(b,r.end);r.parts.push([a,b]);r.span=r.end-r.start
 }
 const best=runs.sort((a,b)=>b.span-a.span)[0]
 const marathon=best&&{span:best.span,count:best.parts.length,start:new Date(best.start).toLocaleString('en-US',{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}),end:new Date(best.end).toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'}),parts:best.parts.map(pair=>pair.map(x=>+((x-best.start)/best.span).toFixed(5)))}
 const history=ranked.map(([d,v])=>[d,v.prompt])
 ranked.sort((a,b)=>b[1].prompt-a[1].prompt)
 return {...s,history,marathon,childTime,children:children.size,longest,quote,total:s.tokens,days:days.size,active:ranked.length,sessions:sessions.size,streak,peak:hours.indexOf(Math.max(...hours)),months,hours,agents,ranked,weekend,late,average:ranked.length?s.prompt/ranked.length:0}
}
function archetype(s){return s.late>s.prompt*.4?'Nightwalker':s.weekend>s.prompt*.4?'Weekender':s.streak>=10?'Pathfinder':
 s.prompt&&s.hours?.slice(5,9).reduce((a,b)=>a+b,0)>s.prompt*.4?'Sunrise':
 Object.keys(s.agents||{}).length>=3?'Conductor':
 s.marathon?.span>=7200000?'Voyager':
 s.prompt>=10&&s.tools/s.prompt>=8?'Tinkerer':'Explorer'}
if(typeof module!=='undefined')module.exports={providers,ledger,stats,archetype}