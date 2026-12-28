async function ingest(files){
 if(busy||recording)return
 let list=Array.from(files).filter(f=>/\.jsonl?$/i.test(f.name))
 if(!list.length){notifyUser('Choose JSON or JSONL files or a folder containing them.');$('status').textContent='Choose JSON or JSONL logs. Preview unchanged.';return}
 busy=true;controls();$('save').disabled=true
 try{
  const db=ledger()
  // Read OpenCode parts before their message metadata, regardless of picker order.
  const part=f=>Number(/(^|\/)part\//.test(f.webkitRelativePath||'')||f.name.startsWith('prt_'))
  list.sort((a,b)=>part(b)-part(a))
  for(let i=0;i<list.length;i++){
   $('status').textContent='Reading locally · '+(i+1)+' / '+list.length
   if(!$('landing').hidden)notifyUser($('status').textContent)
   const parse=db.source('file'+i,list[i].lastModified)
   if(/\.json$/i.test(list[i].name)){
    if(list[i].size<=64000000)parse(await list[i].text())
    else throw Error()
    continue
   }
   const reader=list[i].stream().pipeThrough(new TextDecoderStream()).getReader()
   let rest=''
   while(true){
    const {value,done}=await reader.read()
    if(done)break
    const lines=(rest+value).split('\n');rest=lines.pop()
    for(const line of lines)parse(line)
    if(rest.length>32000000)throw Error()
   }
   if(rest)parse(rest)
   if(i%10===0)await new Promise(r=>setTimeout(r,0))
  }
  const result=db.summary()
  if(!result.events.length){notifyUser('No supported records found. Choose a sessions or projects folder.');return}
  show(result,false);playAt()
 }catch{notifyUser('Could not read these files. Try a smaller folder.'); $('status').textContent='Import stopped. Try fewer files in modern Chrome. Preview unchanged.'}
 finally{busy=false;controls()}
}
for(const [b,f] of [['load','files'],['folder','dirs']]){
 $(b).onclick=()=>$(f).click()
 $(f).onchange=()=>{const files=Array.from($(f).files);$(f).value='';ingest(files)}
}