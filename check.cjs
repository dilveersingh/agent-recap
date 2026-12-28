const {chromium}=require('playwright'),assert=require('node:assert/strict')
;(async()=>{
 const b=await chromium.launch({channel:'chrome'})
 try{
 const p=await b.newPage({viewport:{width:1320,height:860}})
 p.setDefaultTimeout(4500)
 const errors=[]
 p.on('pageerror',e=>{errors.push(e);console.error(e.message)})
 p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
 await p.goto(require('url').pathToFileURL(require('path').resolve('index.html')).href)
 await p.evaluate(()=>document.fonts.ready)
 await p.waitForTimeout(850)
 await p.screenshot({path:'preview.png'})
 await p.locator('#prints').screenshot({path:'characters.png'})
 assert.equal(await p.locator('#frames button').count(),12)
 for(let i=0;i<4;i++){await p.click('#right');await p.locator('#prints button').nth(i).click()}
 await p.click('#watch');await p.click('#next');await p.click('#back')
 await p.setViewportSize({width:390,height:844})
 assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
 await p.click('#make')
 const [chooser]=await Promise.all([p.waitForEvent('filechooser'),p.click('#load')]);await chooser.setFiles({name:'test.jsonl',mimeType:'text/plain',buffer:Buffer.from(JSON.stringify({type:'event_msg',timestamp:'2026-12-21T01:02:00',payload:{type:'user_message',message:'PRIVATE_TEST'}}))})
 await p.waitForSelector('#film')
 await p.locator('nav button').nth(1).click()
 assert(!(await p.innerText('body')).includes('PRIVATE_TEST'))
 await p.locator('nav button').nth(2).click()
 await Promise.all([p.waitForEvent('download'),p.click('#save')])
 if(process.env.TEST_WAV){
 await p.setInputFiles('#audio',process.env.TEST_WAV)
 await p.waitForTimeout(350)
 const [video]=await Promise.all([p.waitForEvent('download',{timeout:15000}),p.click('#video')])
 await video.saveAs(process.env.TEST_WAV+'.mp4')
 }
 assert.equal(errors.length,0)
 console.log('Verified cards, navigation, mobile, import, privacy and PNG')
 }finally{await b.close()}
})()