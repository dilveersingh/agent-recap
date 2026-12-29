const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs')
fs.mkdirSync('dist',{recursive:true})
const real=!!process.argv[2],file=process.argv[2]||'index.html'
const url=require('node:url').pathToFileURL(require('node:path').resolve(file)).href
;(async()=>{
 const browser=await chromium.launch({channel:'chrome'})
 const errors=[]
 const open=async width=>{
  const p=await browser.newPage({viewport:{width,height:980}})
  p.setDefaultTimeout(5500)
  p.on('pageerror',e=>{console.log(e.message);errors.push(e.message)})
  p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
  await p.goto(url);await p.evaluate(()=>document.fonts.ready)
  if(!real)await p.locator('#frames button').first().click()
  await p.click('#exploreTab')
  await p.locator('#choices button',{hasText:'Duel'}).click()
  return p
 }
 try{
  const a=await open(1360),b=await open(390)
  const code=async (p,n)=>{
   await p.selectOption('#side',String(n))
   return (await p.innerText('#exported')).split(' ')[0]
  }
  const left=await code(a,1),right=await code(b,2)
  const expected=await a.evaluate(()=>{
   const days=data.filter(e=>e.kind==='prompt').map(e=>dayKey(e.d)).sort((x,y)=>x-y)
   const half=Math.floor((days.at(-1)-days[0]+1)/2)
   return [days.filter(d=>d<days[0]+half).length,days.filter(d=>d>days.at(-1)-half).length]
  })
  const side1=left.split('-').slice(1).map(Number),side2=right.split('-').slice(1).map(Number)
  assert.deepEqual([side1[0],side2[0]],expected)
  const wins=(l,r)=>l.slice(0,5).filter((v,i)=>v>r[i]).length
  console.log('Duel windows',side1,side2)
  const challenge=async(p,opponent)=>{
   await p.fill('#rival',opponent);await p.click('#fight')
   await p.waitForFunction(()=>document.querySelector('#winner')?.textContent)
   return p.innerText('#scoreline')
  }
  const scores=await Promise.all([challenge(a,right),challenge(b,left)])
  const x=wins(side1,side2),y=wins(side2,side1)
  assert.deepEqual(scores,[x+' · '+y,y+' · '+x])
  console.log('Round trip scores',scores)
  const snap=async (p,name,selector='#scene')=>p.locator(selector).screenshot({path:(real?'My-':'dist/')+name+'.png'})
  await snap(a,'Duel','#arena')
  await b.fill('#rival','ARD1-1-20-31-1-2-9');await b.click('#fight')
  assert.match(await b.innerText('#duelNote'),/complete/)
  await a.click('#rematch')
  await a.waitForFunction(()=>document.querySelector('#winner')?.textContent)
  await snap(a,'Duel-windows','#arena')
  const choose=async (p,i)=>{await p.locator('#choices button').nth(i).click();assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'overflow on scene '+i)}
  for(let i=0;i<7;i++){
   await choose(a,i);await choose(b,i)
   if(i===0){
    await a.click('#still')
    const [d]=await Promise.all([a.waitForEvent('download'),a.click('#printDNA')])
    await d.saveAs(real?'My-Fingerprint.png':'dist/fingerprint.png')
   }
   if(i===2){
    await a.selectOption('#metric','tools')
    await a.locator('#seek').press('End')
    await snap(a,'Evolution')
   }
   if(i===3){
    await a.click('#peakJump')
    console.log('Chaos',await a.innerText('#density'),await a.innerText('#alive'))
    assert.equal(parseInt(await a.innerText('#density')),parseInt(await a.innerText('#alive')))
    await snap(a,'Chaos')
   }
   if(i===4){
    await a.click('#orbitPause')
    await a.selectOption('#planet','1')
    console.log('Planets',await a.locator('#planet option').count())
    assert.equal(await a.inputValue('#planet'),'1')
    await snap(a,'Universe')
   }
   if(i===1){
    await a.locator('#eras button').first().click()
    await snap(a,'Character-history')
    await a.locator('#eras button').last().click()
   }
   if(i===6){
    await a.click('#screen');await a.waitForTimeout(850)
    assert(await a.evaluate(()=>!music.paused&&music.currentTime>0))
    await a.click('#sound');await a.click('#screen')
    assert(await a.evaluate(()=>music.paused))
   }
  }
  if(real){
   await a.selectOption('#period','0')
   assert.match(await a.innerText('#scene'),/No activity/)
   await a.selectOption('#period','-1')
  }
  assert.deepEqual(errors,[])
  console.log('All seven scenes passed with no page errors or HTTP requests.')
 }finally{await browser.close()}
})()
