// Render both social cards with the same artwork and fonts as the offline story.
const {chromium}=require('playwright')
const fs=require('node:fs')
const {pathToFileURL}=require('node:url')

async function render(){
 const browser=await chromium.launch({channel:'chrome'})
 try{
  const page=await browser.newPage()
  await page.addInitScript(()=>{
   let state=1327
   Math.random=()=> (state=state*16807%2147483647)/2147483647
  })
  await page.goto(pathToFileURL('index.html').href)
  for(const [name,width,height] of [['social',1200,630],['github',1280,640]]){
   const data=await page.evaluate(async ([width,height])=>{
    await Promise.all(['800 160px DM','400 200px Ink','600 30px DM'].map(f=>document.fonts.load(f)))
    const canvas=document.createElement('canvas'),c=canvas.getContext('2d')
    canvas.width=width*2;canvas.height=height*2
    c.scale(2,2);c.translate((width-1200)/2,(height-630)/2)
    const cream='#fff1d8',peach='#ff9967'
    const sky=c.createRadialGradient(860,370,30,860,370,810)
    ;['#a53154','#441633','#1b1027','#0e0b18'].forEach((color,i)=>sky.addColorStop(i/3,color))
    c.fillStyle=sky;c.fillRect(-50,-20,1300,670)
    const star=(x,y,r,col)=>{
     c.save();c.translate(x,y);c.scale(r,r);c.fillStyle=col
     c.fill(new Path2D('M0 -1 Q.1 -.08 .84 0 Q.1 .08 0 1 Q-.1 .08 -.84 0 Q-.1 -.08 0 -1'));c.restore()
    }
    let seed=467
    const rand=()=> (seed=seed*16807%2147483647)/2147483647
    for(let i=0;i<540;i++){
     const x=rand()*1300-50,y=rand()*670-20
     if(x<540&&rand()<.8)continue
     c.fillStyle=i%2?'#ffb09b88':'#fff6dd99';c.beginPath();c.arc(x,y,rand()*1.5,0,7);c.fill()
    }
    for(const [w,h,a] of [[408,221,-.63],[425,234,-.63],[360,305,.39],[361,313,.39]]){
     c.strokeStyle='#ffbba66b';c.lineWidth=1.2;c.beginPath();c.ellipse(884,315,w,h,a,0,7);c.stroke()
    }
    c.save();c.globalAlpha=.43;c.fillStyle=c.createPattern(noise,'repeat');c.fillRect(-50,-20,1300,670);c.restore()
    const planet=(i,x,y,r,rot)=>{
     const el=document.createElement('canvas');el.width=el.height=1200
     draw(el,{...cards.at(-1),k:7,tail:roster[i][0]},1.25,1,true)
     c.save();c.translate(x,y);c.rotate(rot)
     c.beginPath();c.arc(0,0,r,0,7);c.fillStyle=cream
     c.shadowColor='#0c071cd9';c.shadowBlur=50;c.shadowOffsetY=20;c.fill();c.shadowColor='transparent'
     c.lineWidth=r>200?7:5;c.strokeStyle=cream;c.stroke();c.clip()
     c.drawImage(el,-r/.826,-r/.826,2*r/.826,2*r/.826);c.restore()
    }
    planet(0,866,315,224,0)
    planet(4,659,131,84,-.22)
    planet(3,1080,151,69,.22)
    planet(1,1050,478,106,.16)
    planet(5,646,489,76,-.22)
    for(const [x,y,r] of [[530,94,26],[520,455,19],[775,560,23],[1155,330,28],[950,63,13],[578,325,14],[753,72,10],[1114,61,9]])star(x,y,r,cream)
    function label(text,x,y,font,color,spacing){
     c.font=font;c.fillStyle=color;c.letterSpacing=spacing+'px';c.fillText(text,x,y)
    }
    c.save();c.translate(92,85);c.strokeStyle=peach;c.lineWidth=6
    for(let i=0;i<12;i++){c.rotate(Math.PI/6);c.beginPath();c.moveTo(0,4);c.lineTo(0,22);c.stroke()}c.restore()
    label('2026  /  YEAR IN REVIEW',132,92,'600 20px DM',peach,3)
    label('Agent',61,255,'800 160px DM',cream,-4)
    const tint=c.createLinearGradient(65,330,490,440);tint.addColorStop(0,'#ffce83');tint.addColorStop(1,'#ff628d')
    label('Recap',77,460,'400 210px Ink',tint,-5)
    label('Your year with AI coding agents.',70,560,'600 30px DM',cream,-.9)
    const final=document.createElement('canvas');final.width=width;final.height=height
    const ctx=final.getContext('2d');ctx.imageSmoothingQuality='high';ctx.drawImage(canvas,0,0,width,height)
    return final.toDataURL('image/jpeg',.94).split(',')[1]
   },[width,height])
   fs.writeFileSync('docs/'+name+'.jpg',Buffer.from(data,'base64'))
  }
 }finally{await browser.close()}
}
render()
