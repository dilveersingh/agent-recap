const fs=require('fs'),os=require('os'),path=require('path'),assert=require('assert/strict')
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'afterglow-'))
try{
 for(const [folder,entry] of [['.codex/sessions',{type:'event_msg',payload:{type:'user_message',message:'SECRET_FIXTURE'}}],['.claude/projects',{type:'user',message:{content:'SECRET_FIXTURE'}}]]){
  fs.mkdirSync(path.join(dir,folder),{recursive:true})
  fs.writeFileSync(path.join(dir,folder,'sample.jsonl'),JSON.stringify({...entry,timestamp:'2026-03-06T12:00:00'}))
 }
 require('child_process').execFileSync(process.execPath,['personal.cjs'],{env:{...process.env,USERPROFILE:dir,HOME:dir}})
 const html=fs.readFileSync(path.join(dir,fs.readdirSync(dir).find(x=>x.endsWith('.html'))),'utf8')
 assert(!html.includes('SECRET_FIXTURE'))
 const stats=JSON.parse(html.split('const snapshot=')[1].split('\n')[0])
 assert.equal(stats[2026][0].prompt,2)
 console.log('Private two-agent snapshot verified')
}finally{fs.rmSync(dir,{recursive:true,force:true})}