let tilt=0,drift=0
const noise=document.createElement('canvas')
noise.width=noise.height=480
{
 const c=noise.getContext('2d'),im=c.createImageData(480,480)
 for(let i=0;i<im.data.length;i+=4){im.data[i]=im.data[i+1]=im.data[i+2]=Math.random()*255;im.data[i+3]=23}
 c.putImageData(im,0,0)
}
function draw(el,v,t,e=1,bare=false){
 const c=el.getContext('2d'),W=el.width,H=el.height,P=H>W,k=v.k,paper=[1,5,7,9,11].includes(k),ink=paper?'#211926':'#fff4df',bg=paper?'#f5e8cd':'#100e19',hot=paper?'#d43326':'#ff8c99'
 const {sin,cos,PI}=Math,T=2*PI
 const colors=['#f9414c','#ff8d41','#ffc459','#70c6a2','#4677db','#a282ec','#f0599c']
 const box=(x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(x,y,w,h)}
 const dot=(x,y,r,col)=>{c.fillStyle=col;c.beginPath();c.arc(x,y,r,0,T);c.fill()}
 const path=(str,col)=>{c.fillStyle=col;c.fill(new Path2D(str))}
 const stroke=(p,col,w=1)=>{c.strokeStyle=col;c.lineWidth=w;c.stroke(p)}
 const line=(x,y,X,Y,col,w)=>{let p=new Path2D();p.moveTo(x,y);p.lineTo(X,Y);stroke(p,col,w)}
 function gradient(x,y,X,Y,...arr){let g=c.createLinearGradient(x,y,X,Y);arr.forEach((a,i)=>g.addColorStop(i/(arr.length-1),a));return g}
 function glow(x,y,r,col){let g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,col);g.addColorStop(1,col.slice(0,7)+'00');dot(x,y,r,g)}
 function text(txt,x,y,z,max,col=ink,font='DM',weight=400,align='left'){
  c.fillStyle=col;c.font=weight+' '+z+'px '+font;c.textAlign=align;c.letterSpacing=(font==='DM'?(z<80?-.026:-.055)*z:font==='Ink'?-.025*z:z*.07)+'px'
  c.fillText(txt,x,y,max)
 }
 function star(x,y,r,col){c.save();c.translate(x,y);c.scale(r,r);path('M0 -1 Q.07 -.05 .8 0 Q.07 .06 0 1 Q-.07 .06 -.8 0 Q-.07 -.05 0 -1',col);c.restore()}
 let seed=719+s.prompt
 const rand=()=>((seed=seed*16807%2147483647)/2147483647)
 c.save();box(0,0,W,H,bg)
 const landscape=k===0||k===7
 if(el.id==='film')drift+=(tilt-drift)*.08
 const S=bare?Math.min(W,H):P?W*(H/W>1.5?1:.66):Math.min(H,W*.56)
 const cx=P||bare?W*.5:W*.726,cy=bare?H*.5:P?H*(k===7?.408:H/W>1.5?.506:.54):H*.5
 c.save();c.translate(cx,cy);c.scale(S/1000,S/1000)
 const pan=el.id==='film'?drift*65:0
 c.translate(pan,0)
 c.scale(.9+.1*e,.9+.1*e)
 if(landscape){
  if(k===7){c.beginPath();c.arc(0,0,415,0,T);c.clip()}
  if(k===7&&v.tail!=='Nightwalker'){
   const sea=v.tail==='Weekender',trail=v.tail==='Pathfinder',dark='#12182b',milk='#fff5d1'
   box(-480,-480,960,960,gradient(0,-420,0,420,...(sea?['#ff685a','#ffcf78','#20c6c0','#096e88']:trail?['#193749','#61c2a3','#c3ea9f','#102f40']:['#201345','#7457dc','#ff96bf','#301955'])))
   const variant=['Sunrise','Conductor','Voyager','Tinkerer'].indexOf(v.tail)
   if(variant>=0){
    const [sky,base,accent]=[
     ['#ff4235','#ffb45a','#fff585'],['#39205a','#ec529e','#8affdc'],
     ['#101e4c','#3066bf','#88edff'],['#061f22','#198469','#defe54']][variant]
    box(-450,-450,900,900,gradient(0,-400,0,420,sky,base))
    for(let j=0;j<17;j++){
     const r=100+j*20
     const p=new Path2D()
     for(let m=0;m<=96;m++){
      const a=T*m/96,d=r*(1+.07*sin((variant+3)*a+t+j*.12))
      p.lineTo(d*cos(a),d*sin(a))
     }
     stroke(p,accent+'92',4)
    }
    if(variant===0){
     dot(0,-86,228,accent)
     for(let i=0;i<4;i++)dot(-420+i*260,475-50*sin(i),330,i%2?'#a82452':'#ce3944')
     c.translate(0,32+9*sin(t*3))
     for(const x of [-1,1]){
      c.save();c.scale(x,1);c.rotate(.16*sin(4*t))
      path('M55 5 Q160 -112 276 -54 Q206 79 72 86Z','#192035')
      path('M0 -80 L120 -194 106 -42Z',dark)
      c.restore()
     }
     dot(0,44,138,dark);dot(0,94,78,'#ef7752')
     for(const x of [-52,52]){dot(x,-32,52,milk);dot(x+7*sin(t*2),-32,24,dark)}
     path('M-20 5 L0 41 20 5Z',accent)
    }else if(variant===1){
     c.translate(0,14*sin(t*3))
     for(let i=0;i<8;i++){
      const x=(i-3.5)*65,y=150+95*sin(i+t*3)
      let p=new Path2D();p.moveTo(0,0);p.bezierCurveTo(x,54,x*.7,285,x,y)
      stroke(p,dark,34);dot(x,y,11,accent)
      star(x*1.25,-192+70*cos(i+t*2),16,milk)
     }
     dot(0,-40,150,dark)
     for(const x of [-144,144])dot(x,-36,38,accent)
     for(const x of [-48,48])star(x,-35,29,milk)
     line(186,115,270,-108,accent,9);star(270,-108,32+9*sin(t*4),milk)
    }else if(variant===2){
     for(let j=0;j<40;j++)star(rand()*820-410,rand()*810-400,4+rand()*10,milk)
     dot(0,670,480,'#132d57');c.rotate(.12*sin(t))
     c.translate(0,18*sin(t*2))
     path('M-135 48 Q-113 194 0 285 Q115 177 136 48Z',accent)
     dot(0,0,149,milk);dot(0,-24,119,dark)
     for(const side of [-1,1]){
      c.save();c.scale(side,1)
      path('M102 -65 Q238 -15 243 131 L100 94Z','#ff844c')
      dot(41,-26,14,milk);c.restore()
     }
     path('M-30 0 L0 -20 30 0 0 18Z','#ff9d37')
     star(0,194,44+20*sin(t*6),milk)
    }else{
     c.translate(0,24+8*sin(t*3))
     for(const x of [-1,1]){
      c.save();c.scale(x,1)
      line(98,65,208,45+50*sin(t*3+x),dark,44)
      c.translate(208,45+50*sin(t*3+x));c.rotate(t*x)
      for(let j=0;j<9;j++){c.rotate(T/9);box(-10,32,20,27,accent)}
      dot(0,0,44,accent);dot(0,0,21,dark);c.restore()
     }
     line(0,-76,30,-236,dark,12);dot(30,-236,21,accent)
     box(-92,20,184,138,dark);box(-140,-148,280,164,milk)
     box(-117,-120,234,112,dark)
     for(const x of [-55,55])box(x-14,-88,28,47+14*sin(5*t),accent)
     for(let j=0;j<5;j++)box(-66+28*j,69,17,35,sin(j+t*4)>0?accent:base)
    }
   }else if(sea){
    dot(0,-125,184,milk)
    for(let i=0;i<7;i++){
     const x=rand()*600-300,y=-200+rand()*170+12*sin(t+i)
     stroke(new Path2D('M'+x+' '+y+' q12 -13 25 0 q12 -13 25 0'),dark,4)
    }
    for(let j=0;j<11;j++){
     let p=new Path2D()
     for(let x=-440;x<450;x+=5)p.lineTo(x,45+j*38+16*sin(x*.023+t*2+j))
     p.lineTo(450,460);p.lineTo(-440,460);c.fillStyle=['#259ea4','#177e94','#165572'][j%3];c.fill(p);stroke(p,'#e7ffdf',3)
    }
    c.translate(0,76+14*sin(t*2));c.rotate(.09*sin(2*t))
    path('M-245 60 Q-40 108 244 47 Q170 159 -140 116Z','#ff703b')
    path('M-97 70 Q-142 -90 -80 -160 Q-22 -243 60 -171 Q152 -105 98 70Z',dark)
    dot(-76,-154,34,dark);dot(76,-154,34,dark);dot(0,-82,85,'#f5c48d')
    for(let x of [-46,46])dot(x,-100,37,dark)
    line(-44,-105,46,-105,dark,11);dot(0,-54,15,dark);line(-66,-104,-48,-123,milk,6);line(26,-104,44,-123,milk,6)
    path('M-110 5 Q0 45 110 5 L105 68 H-105Z','#ffae34')
   }else if(trail){
    dot(-66,-114,205,'#ffdf8a')
    for(let i=0;i<24;i++){
     let x=i*42-480,y=rand()*180+20
     path('M'+x+' '+(y-210)+'l-96 280h192Z',i%2?'#25645b':'#19464b')
    }
    dot(0,550,510,'#12333a')
    for(let i=0;i<62;i++)dot(rand()*800-400,rand()*720-330+35*sin(i+t),2+rand()*5,'#ffec86')
    c.translate(0,64+6*sin(t*2))
    path('M35 115 Q223 103 219 -98 Q361 126 89 172Z','#ef672b')
    path('M219 -98 Q267 -14 239 64 L210 40 190 48Z',milk)
    path('M-94 161 Q-100 -55 0 -41 Q106 -40 92 161Z','#dc451d')
    path('M-147 -80 L-150 -240 -45 -159 Q0 -172 45 -159 L150 -240 147 -80 0 40Z','#ff782c')
    path('M-147 -80 Q-39 -94 0 -13 Q40 -94 147 -80 L0 40Z',milk)
    dot(0,3,17,dark);for(let x of [-55,55])dot(x,-85,10,dark)
    star(138,-155,38+9*sin(4*t),milk)
    path('M-90 3 Q0 45 90 3 L85 38 0 98 -85 38Z','#13948e')
   }else{
    for(let i=0;i<110;i++)star(rand()*840-420,rand()*840-420,rand()*12+3*sin(t*3+i),milk)
    c.rotate(-.43);dot(135,-134,137,'#ffac76')
    let ring=new Path2D();ring.ellipse(135,-134,265,41,0,0,T);stroke(ring,'#ffdfa4',13)
    c.translate(-70,65+32*sin(t*1.7))
    for(let x of [-45,45]){
     let p=new Path2D();p.ellipse(x,-139,39,109,x/200,0,T);c.fillStyle=milk;c.fill(p)
    }
    dot(0,121,83,milk);dot(0,0,132,milk);dot(0,7,111,dark)
    for(let x of [-37,37])star(x,6,25+6*sin(t*3),'#94ffed')
    for(let side of [-1,1]){dot(75*side,115+24*sin(t*3+side),34,'#ff936e');dot(52*side,193,37,milk)}
    dot(0,147,23,'#947aff')
   }
  }else{
  box(-2500,-1800,5000,3600,gradient(0,-490,0,280,'#100e21','#30183d','#a12c60','#ff674e','#ffbf66','#440d39'))
  glow(0,-35,650,'#ff532ba8')
  for(let i=0;i<440;i++){
   const x=rand()*2500-1700,y=rand()*690-570
   dot(x,y,rand()*1.8,'#ffead6aa')
   if(i%22===0)star(x,y,5+4*sin(t*3+i),'#fff6cb')
  }
  for(let j=0;j<5;j++){
   let x=400-((t*140+j*307)%1500),y=-380+j*63
   line(x,y,x+125,y-43,gradient(x,y,x+125,y-43,'#fff9cd','#fff9cd00'),1.6)
  }
  let R=224+8*sin(t*.65)
  glow(0,-55,370,'#fff072');dot(0,-55,R,gradient(0,-300,0,170,'#fffce3','#ffcf73','#ff7c46'))
  dot(0,-55,R-3,gradient(0,-295,0,165,'#311331','#ac2951','#ff7744'))
  c.save();c.rotate(-.29)
  for(let i=0;i<16;i++){
   const p=new Path2D();p.ellipse(20,-9,401+i*8,58+i*2,0,-.42,PI+.25)
   stroke(p,i%4?'#ffecad55':'#fff2bc',i%4?1:2)
   const a=(t*.32+i*1.72)%PI
   dot(20+(401+i*8)*cos(a),-9+(58+i*2)*sin(a),i%5?2:5,'#fff9de')
  }c.restore()
  for(let j=0;j<7;j++){
   let p=new Path2D();p.moveTo(-1750,1300)
   for(let x=-1750;x<1050;x+=3){
    let f=x+pan*j*.23+t*(3+j*2),y=150+j*42-Math.min(1,Math.abs(x)/340)*(138+57*sin(f*.008+j*3)+30*sin(f*.021+j)+12*sin(f*.054+j)+4*sin(f*.18)+rand()*6)
    p.lineTo(x,y)
   }
   p.lineTo(1060,1300);c.fillStyle=['#b5374e','#8d234e','#661b47','#42163f','#32102f','#200f28','#100c1b'][j];c.fill(p)
  }
  for(let i=0;i<8;i++){
   let x=i*6-24
   stroke(new Path2D('M0 153 C-170 185 180 195 10 246 S-280 280 '+x+' 385 S400 560 -280 970'),i%2?'#ff5362':'#ffbd74',2)
  }
  path('M-1000 800 L-650 480 -240 327 -122 311 -52 272 44 269 83 297 134 314 159 358 560 527 950 800 900 1500 -1000 1500 Z','#100c1b')
  c.save();c.translate(0,275);let z=k===7?2.05:1.08;c.scale(z,z)
  path('M-23 0 L-17 -35 Q-42 -55 -18 -95 L22 -96 Q45 -53 18 -35 L23 0 H6 L0 -26 -5 0 Z','#100c1b')
  path('M-35 -106 L-33 -157 -12 -138 Q0 -142 12 -138 L35 -157 35 -105 Q30 -80 0 -80 Q-35 -80 -35 -106','#100c1b')
  for(let x of [-12,12]){c.beginPath();c.ellipse(x,-111,3,Math.max(.6,7-7*Math.pow(Math.max(0,sin(t*2)),45)),0,0,T);c.fillStyle='#ffdf80';c.fill()}
  stroke(new Path2D('M20 -39 Q68 -12 58 -55 T88 -83'),'#100c1b',10)
  const wave=14*sin(t*4)
  path('M25 -92 Q-5 -80 -26 -97 C-70 -116 -96 '+(-60+wave)+' -155 '+(-105-wave)+' L-135 -77 -153 -68 Q-103 '+(-51+wave)+' -46 -76 Q-5 -65 25 -79 Z','#ff392c')
  line(-22,-84,18,-82,'#ff9164',3)
  if(s.late<=s.prompt*.4)star(0,-136,9,'#fff0ac')
  c.restore()
  }
 }else{
  if(!paper){
   glow(0,0,660,k===6?'#4249bc99':'#93206288')
   for(let i=0;i<250;i++)dot(rand()*1600-840,rand()*1300-640,rand()*1.6,'#ffecd480')
  }
  if(k===8){
   const position=f=>[-370+740*f,145*sin(7*f+1)+52*sin(17*f+t*.7)]
   for(let i=0;i<42;i++){
    let p=new Path2D()
    for(let j=0;j<=180;j++){
     let [x,y]=position(j/180);p.lineTo(x,y+(i-21)*(5+4*sin(j/31+t)))
    }
    stroke(p,colors[Math.floor(i/6)]+'85',2)
   }
   for(const [a,b] of s.marathon.parts){
    const [x,y]=position(a)
    dot(x,y,11,ink);dot(x,y,6,bg)
   }
   const [x,y]=position(t/5%1)
   glow(x,y,120,'#ffb463');star(x,y,53,ink)
  }else if(k===5){
   const n=Math.min(s.streak,18),w=690/n
   for(let j=0;j<n;j++){
    let h=(j+1)*505/n*e,x=-345+w*j,y=265-h
    box(x,y,w-3,h,colors[j%7])
    c.save();c.translate(x,y);c.transform(1,0,.66,-1,0,0);box(0,0,w-3,38,ink);c.restore()
    if(j===Math.floor(t*n/5)%n)star(x+w/2,y-92,46+5*sin(6*t),hot)
   }
  }else if(k===6){
   c.rotate(-.38)
   for(let i=0;i<700;i++){
    const a=rand()*T,f=(rand()+t*.22)%1,r=46+f*f*397,x=r*cos(a),y=r*sin(a)
    line(x,y,x*(1+.18*f),y*(1+.18*f),colors[i%7],1+f*2)
   }
   dot(0,0,103,'#080611');glow(0,0,180,'#ee535666');dot(0,0,90,'#080611')
   star(0,0,47,ink)
  }else if(k===1||k===4||k===11){
   c.rotate(t*.09+s.peak/24*T)
   const petals=3+s.active%9
   for(let j=0;j<154;j++){
    const a=j/154*T,phase=t*.54+a*2
    c.save();c.rotate(a)
    let p=new Path2D()
    const r=k===11?302+91*cos(a*petals+t*.25):k===1?292+88*sin(phase*1.5):k===6?306+84*sin(phase*3):362+42*cos(a*7+t)
    p.ellipse(r*.59,0,r*.55,52+32*cos(phase),.45*sin(phase),0,T)
    const color=colors[Math.floor(j*7/154)]
    if(k===4){box(95,0,r-87,7,color);dot(r+20,0,4,ink)}
    else{c.fillStyle=color+'20';c.fill(p);stroke(p,color,k===6?2.5:1.8)}
    c.restore()
   }
   dot(0,0,62,ink);star(0,0,42+6*sin(3*t),bg)
  }else if(k===3||k===2){
   for(let i=0;i<120;i++){
    c.save();c.rotate(T*i/120)
    line(0,-352,0,i%5?-363:-382,ink,i%5?1:3)
    if(k===3&&i%5===0){
     let n=s.hours[i/5],r=n/Math.max(...s.hours)
     for(let j=0;j<Math.round(r*12*e);j++)box(-13,-336+j*18,26,14,colors[Math.floor(j/2)])
    }
    c.restore()
   }
   if(k===2)for(let i=0;i<17;i++){
    let p=new Path2D(),a=.25*i+t*(.35+i*.035);p.arc(0,0,91+i*14,a,a+PI*(.45+i/14))
    stroke(p,colors[i%7],9)
   }
   const a=k===3?s.peak*T/24:t
   line(0,0,330*sin(a),-330*cos(a),ink,3);dot(0,0,15,ink)
   star(330*sin(a),-330*cos(a),23,ink)
   if(k===3)for(let i=0;i<4;i++)text(['00','06','12','18'][i],420*sin(i*PI/2),-420*cos(i*PI/2)+10,28,100,ink,'monospace',400,'center')
  }else if(k===9){
   for(let i=12;i>=0;i--){
    c.save();c.translate((i-6)*18,(i-6)*-20);c.rotate(-.22+.039*i+.07*sin(t+i*.24))
    box(-197,-239,394,478,ink);box(-193,-235,386,470,i?colors[i%7]:'#fff7e1')
    if(!i){star(0,-125,74,hot);for(let j=0;j<9;j++)box(-145,j*21,Math.min(299,140+rand()*130+35*sin(t*3+j)),8,ink)}
    c.restore()
   }
  }else{
   let arr=s.history.slice(-365),n=arr.length,step=740/n,peak=Math.max(...arr.map(x=>x[1]))
   for(let i=0;i<n;i++){
    const h=arr[i][1]/peak*505*e,x=-370+step*(i+.5)
    box(x-step*.37,240-h,step*.74,h,gradient(0,-265,0,240,'#ffb44d','#ff4d67','#8c50ed'))
    if(n<=12)text(String(arr[i][1]),x,214-h,34,step*.86,ink,'DM',600,'center')
    if(i===Math.floor(t*1.4)%n)star(x,281,19,hot)
   }
   line(-390,250,390,250,ink,2)
  }
 }
 c.restore()

 if(landscape&&k!==7&&!bare){
  if(P)box(0,0,W,H,gradient(0,0,0,H,'#100c1b','#100c1b99','#100c1b00','#100c1b00','#100c1b','#100c1b'))
  else box(0,0,W*.68,H,gradient(0,0,W*.68,0,'#100c1b','#100c1bf5','#100c1b99','#100c1b00'))
 }
 if(!bare){
  const u=P?W:H,x=P?W*.066:W*.055,y=P?H*.066:H*.095,m=P?W-x*2:W*(k===7?.385:.46)
  const micro=(txt,X,Y,max,al='left')=>text(txt,X,Y,u*(P?.023:.019),max,ink,'monospace',500,al)
  micro('✦  AGENT RECAP    /    '+(v.year||periodLabel),x,y,W*.55)
  micro(v.badge||(demo?'DEMO   ':'')+String(cards.indexOf(v)+1).padStart(2,'0')+'   —   '+String(cards.length).padStart(2,'0'),W-x,y,W*.29,'right')
  line(x,y+u*.028,W-x,y+u*.028,ink+'60',1)
  c.save();c.translate(0,(1-e)*u*.065);c.globalAlpha=.25+e*.75
  if(P){
   if(k===7){
    text('The '+v.tail,W/2,H*.758,W*.149,m,ink,'Ink',400,'center')
   }else{
    const scale=H/W>1.5?1:.82
    text(v.head,x,y+u*.175*scale,u*.165*scale,m,ink,'DM',550)
    text(v.tail,x,y+u*.294*scale,u*.147*scale,m,ink,'Ink')
   }
  }else{
   text(v.tag,x,H*.249,H*.022,m,hot,'monospace',500)
   text(v.head,x,H*.463,H*.213,m,ink,'DM',550)
   text(v.tail,x,H*.633,H*.201,m,ink,'Ink')
  }
  c.restore()
  let by=H*(P?.824:.755)
  v.lines.forEach((l,i)=>text(l,x,by+u*i*(P?.05:.049),u*(P?.041:.036),m,ink,'DM',400))
  if(k===8){const Y=H*.905
   box(x,Y,m,9,'#ffffff35');for(const [a,b] of s.marathon.parts)box(x+a*m,Y,Math.max(2,(b-a)*m),9,hot)
  }else line(x,H*.905,x+m,H*.905,ink+'55',1)
  micro(v.foot,x,H*.951,m)
 }
 if(!reduced&&(el.id==='film'||(el.id==='poster'&&recording&&$('reel').checked))&&cards.indexOf(v)<cards.length-1&&t>4.5){
  const amount=Math.min(1,(t-4.5)*2)**3
  c.save();c.translate(W*.5,H*.5);c.rotate(amount*.38)
  for(let i=0;i<12;i++){
   c.rotate(Math.PI/6)
   const reach=Math.hypot(W,H)*.51
   box(-reach*.29,reach*(1-amount),reach*.58,reach,colors[i%7])
  }
  c.restore()
 }
 if(e<1&&(!reduced||el.id==="poster")&&!bare){
  c.save();c.translate(-W*1.5*e,0);c.transform(1,0,-.22,1,0,0)
  for(let i=0;i<7;i++)box(.22*H+W*i*.166-W*.21,0,W*.167,H,colors[i])
  c.restore()
 }
 c.fillStyle=c.createPattern(noise,'repeat');c.fillRect(0,0,W,H)
 c.restore()
}