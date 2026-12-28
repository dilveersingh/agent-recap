const fs=require('node:fs'),path=require('node:path'),home=require('node:os').homedir()
const {ledger,stats}=require('./usage')
const db=ledger()
async function run(){
 for(const dir of ['.codex/sessions','.claude/projects']){
  const root=path.join(home,dir)
  if(!fs.existsSync(root))continue
  for(const file of fs.readdirSync(root,{recursive:true,withFileTypes:true})){
   if(!file.isFile()||!file.name.endsWith('.jsonl'))continue
   const name=path.join(file.parentPath,file.name)
   const parse=db.source(name)
   const input=fs.createReadStream(name,{encoding:'utf8'})
   for await(const line of require('node:readline').createInterface({input,crlfDelay:Infinity}))parse(line)
  }
 }
 const {events,invalid}=db.summary(),snapshots={}
 if(!events.length)throw Error('No supported events. Try Choose files in index.html.')
 for(const y of new Set(events.map(e=>e.d.getFullYear()))){
  snapshots[y]=Array.from({length:13},(_,i)=>{const {quote,...safe}=stats(events,y,i-1);return safe})
 }
 const output=path.join(home,'Afterglow-'+Date.now()+'.html')
 const html=fs.readFileSync(path.join(__dirname,'index.html'),'utf8')
 if(!html.includes('const snapshot=null'))throw Error('Build index.html first.')
 fs.writeFileSync(output,html.replace('const snapshot=null',()=> 'const snapshot='+JSON.stringify(snapshots).replaceAll('<','\\u003c')),{flag:'wx',mode:0o600})
 console.log('Private report saved to',output,'· Skipped lines',invalid)
}
run().catch(e=>{console.error(e.message);process.exitCode=1})