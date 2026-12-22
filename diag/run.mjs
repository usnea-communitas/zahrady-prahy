import { firefox } from '@playwright/test';
import { AxeBuilder } from '@axe-core/playwright';
import axe from 'axe-core';
const base='http://127.0.0.1:4173';
let b=await firefox.launch();console.log(b.version());
let T={screenshots:true,snapshots:true,sources:true};
async function once(css,rules,sel,gl){
  if(!b.isConnected())b=await firefox.launch();
  const c=await b.newContext({viewport:{width:1440,height:900}});const p=await c.newPage();
  try{
    if(T)await c.tracing.start(T);
    if(!gl)await p.addInitScript(()=>{const o=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(...a){return a[0]==='webgl2'?null:o.apply(this,a)}});
    await p.goto(base+'/?zahrada=kotlaska');await p.waitForSelector('.picture-stage[data-placed]');
    if(css)await p.addStyleTag({content:css});
    if(sel)await p.evaluate(s=>document.querySelectorAll(s).forEach(e=>e.remove()),sel);
    const a=new AxeBuilder({page:p});if(rules)a.withRules(rules);await a.analyze();if(T)await c.tracing.stop();return 'ok';
  }catch(e){return /crash/i.test(e.message)?'CRASH':'err '+e.message.slice(0,120)}finally{await c.close().catch(()=>{})}
}
async function many(name,...a){let r=[];for(let i=0;i<6;i++)r.push(await once(...a));console.log(name,r.filter(x=>x==='CRASH').length+'/6',[...new Set(r)].join('|'))}
await many('all');
await many('again');T={screenshots:true};await many('screenshots only');T={snapshots:true};await many('snapshots only');T={screenshots:true,snapshots:true,sources:true};
await many('no picture','picture{display:none!important}');await many('no images','img{display:none!important}');await many('no svg','svg{display:none!important}');
await many('no stage',null,null,'.atlas-stage');
await many('no panel',null,null,'.atlas-panel');
await many('no still',null,null,'.picture-still, .atlas-stage picture');
await many('no canvas',null,null,'canvas');
await many('no names',null,null,'.stage-names');
await many('no markers',null,null,'.garden-marker');
await many('no container','*{container-type:normal!important}');
await many('no wrap','*{text-wrap:wrap!important;hyphens:none!important}');
await many('no fonts','*{font-family:serif!important}');
await many('no translate','*{translate:none!important;transform:none!important}');
await many('no will-change','*{will-change:auto!important;contain:none!important;filter:none!important;mask:none!important;clip-path:none!important}');
await many('no transition','*{transition:none!important;animation:none!important}');
await b.close();
