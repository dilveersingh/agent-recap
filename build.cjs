const fs=require('node:fs'),read=n=>fs.readFileSync(n,'utf8').replace(/\r\n/g,'\n')
const marks=['claudecode-color','codex-color','antigravity-color','cursor','geminicli-color','opencode']
const names=['Claude Code','Codex','Antigravity','Cursor','Gemini CLI','OpenCode']
const bar=marks.map((file,i)=>'<span><img alt="" width="32" height="32" src="data:image/svg+xml;base64,'+Buffer.from(read('logos/'+file+'.svg')).toString('base64')+'">'+names[i]+'</span>').join('')
const licenses=['LICENSE-agent-wrapped.txt','LICENSE-icons.txt','OFL-DMSans.txt','OFL-InstrumentSerif.txt'].map(read).join('\n').replaceAll('<','&lt;')
const html=read('template.html').replace('BRAND_MARKS',()=>bar)
 .replace('SCORE_DATA',fs.readFileSync('score.ogg').toString('base64'))
 .replace('/*LAND*/',()=>read('landing.css')+'\n'+read('explore.css'))
 .replace('SANSFONT',fs.readFileSync('sans.ttf').toString('base64'))
 .replace('INKFONT',fs.readFileSync('italic.ttf').toString('base64'))
 .replace('</html>',()=>'<footer><details><summary>Credits and licenses</summary><pre style="white-space:pre-wrap">'+licenses+'</pre></details></footer></html>')
 .replace('/*USAGE*/',()=>read('usage.js'))
 .replace('/*APP*/',()=>['art.js','twin.js','app.js','explore.js','import.js','landing.js'].map(read).join('\n'))
fs.writeFileSync('index.html',html)
