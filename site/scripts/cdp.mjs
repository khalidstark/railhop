import {spawn} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
// Minimal Chrome DevTools Protocol driver for the screenshot scripts (headless Chrome, macOS path).
const CHROME=process.env.CHROME||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
export async function launch(w,h,mobile){
  const port=9300+Math.floor(Math.random()*500);
  const profile=fs.mkdtempSync(path.join(os.tmpdir(),'cdp-'));
  const p=spawn(CHROME,['--headless=new','--remote-debugging-port='+port,'--user-data-dir='+profile,`--window-size=${w},${h}`,'--hide-scrollbars','--no-first-run','about:blank'],{stdio:'ignore'});
  let tabs;for(let i=0;i<50;i++){try{tabs=await (await fetch(`http://127.0.0.1:${port}/json`)).json();if(tabs.length)break}catch(e){}await new Promise(r=>setTimeout(r,200))}
  const t=tabs.find(x=>x.type==='page');const ws=new WebSocket(t.webSocketDebuggerUrl);await new Promise(r=>ws.onopen=r);
  let id=0;const pend={};const logs=[];
  ws.onmessage=m=>{const d=JSON.parse(m.data);if(d.id&&pend[d.id]){pend[d.id](d);delete pend[d.id]}else if(d.method==='Runtime.consoleAPICalled'){logs.push(d.params.type+': '+d.params.args.map(a=>a.value??a.description).join(' '))}else if(d.method==='Runtime.exceptionThrown'){logs.push('EXC: '+(d.params.exceptionDetails.exception?.description||d.params.exceptionDetails.text))}else if(d.method==='Log.entryAdded'&&d.params.entry.level==='error'){logs.push('LOGERR: '+d.params.entry.text+' '+(d.params.entry.url||''))}};
  const send=(method,params={})=>new Promise(r=>{const i=++id;pend[i]=r;ws.send(JSON.stringify({id:i,method,params}))});
  await send('Runtime.enable');await send('Page.enable');await send('Log.enable');
  await send('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:mobile?2:1,mobile:!!mobile});
  if(mobile) await send('Emulation.setTouchEmulationEnabled',{enabled:true});
  const api={logs,send,
    goto:async u=>{await send('Page.navigate',{url:u})},
    ev:async e=>{const r=await send('Runtime.evaluate',{expression:e,awaitPromise:true,returnByValue:true});return r.result.exceptionDetails?('ERR '+JSON.stringify(r.result.exceptionDetails.exception?.description)):r.result.result.value},
    wait:ms=>new Promise(r=>setTimeout(r,ms)),
    waitFor:async(e,ms=60000)=>{const t0=Date.now();while(Date.now()-t0<ms){const v=await api.ev(e);if(v && !String(v).startsWith("ERR"))return true;await api.wait(300)}return false},
    shot:async f=>{const r=await send('Page.captureScreenshot',{format:'png'});fs.writeFileSync(f,Buffer.from(r.result.data,'base64'))},
    click:async(x,y)=>{for(const type of['mousePressed','mouseReleased'])await send('Input.dispatchMouseEvent',{type,x,y,button:'left',clickCount:1});},
    move:async(x,y)=>send('Input.dispatchMouseEvent',{type:'mouseMoved',x,y}),
    close:()=>{try{ws.close()}catch(e){}p.kill();setTimeout(()=>{try{fs.rmSync(profile,{recursive:true,force:true})}catch(e){}},500)}};
  return api;
}
