const {chromium}=require('playwright')
;(async()=>{
 const b=await chromium.launch({channel:'chrome'})
 try{
 const p=await b.newPage({reducedMotion:'reduce'})
 p.on('pageerror',e=>console.log('error',e.message))
 p.setDefaultTimeout(4000)
 await p.goto(require('url').pathToFileURL(require('path').resolve('index.html')).href)
 await p.evaluate(()=>document.fonts.ready)
 const check=async id=>{const r=await p.evaluate(()=>[innerWidth,document.documentElement.scrollWidth]);if(r[0]<r[1])console.log(id,r)}
 for(const width of [320,375,430,768,851,1024,1440]){
  await p.setViewportSize({width,height:810});await check('home')
  await p.click('#make');await check('dialog');await p.click('#close')
  await p.locator('#frames button').first().click();await check('story')
  if(await p.evaluate(()=>playing))throw Error('reduced motion')
  await p.locator('nav button').nth(1).click();await check('details')
  await p.click('#exploreTab');await check('explore')
  await p.locator('nav button').last().click();await check('studio')
  await p.click('#back')
 }
 console.log('widths complete')
 }finally{await b.close()}
})()
