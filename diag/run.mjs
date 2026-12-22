import { firefox, devices } from '@playwright/test';
import { AxeBuilder } from '@axe-core/playwright';
import axe from 'axe-core';
const base='http://127.0.0.1:4173';
let b=await firefox.launch();console.log(b.version());

const base2=base;const D=devices['Desktop Firefox'];
async function once(o){
  if(!b.isConnected())b=await firefox.launch();
  const c=await b.newContext(o.plain?{viewport:{width:1440,height:900}}:{...D});const p=await c.newPage();
  try{
    await p.addInitScript(()=>{localStorage.setItem('zahrady.view','drawing');localStorage.setItem('zahrady.lang','en')});
    if(!o.plain&&!o.noresize)await p.setViewportSize({width:1440,height:900});
    if(!o.gl)await p.addInitScript(()=>{const x=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(...a){return a[0]==='webgl2'?null:x.apply(this,a)}});
    if(o.css)await p.addInitScript(css=>{document.addEventListener('DOMContentLoaded',()=>{const st=new CSSStyleSheet();st.replaceSync(css);document.adoptedStyleSheets=[st]})},o.css);
    await p.goto(base+'/?zahrada=kotlaska');await p.waitForSelector('.picture-stage[data-placed]');
    if(o.sel)await p.evaluate(s=>document.querySelectorAll(s).forEach(e=>e.remove()),o.sel);
    if(o.wait)await p.waitForTimeout(o.wait);
    if(o.axe!==false){const a=new AxeBuilder({page:p});if(o.rules)a.withRules(o.rules);if(o.off)a.disableRules(o.off);await a.analyze()}else{await p.waitForTimeout(1500);await p.evaluate(()=>1)}
    return 'ok';
  }catch(e){return /crash/i.test(e.message)?'CRASH':'err '+e.message.slice(0,120)}finally{await c.close().catch(()=>{})}
}
async function many(name,o={}){let r=[];for(let i=0;i<8;i++)r.push(await once(o));console.log(name,r.filter(x=>x==='CRASH').length+'/8',[...new Set(r)].join('|'))}
await many('runner-like');await many('plain',{plain:1});await many('noresize',{noresize:1});await many('no axe',{axe:false});await many('wait 1500',{wait:1500});await many('gl',{gl:1});
await many('no contrast rule',{off:['color-contrast']});await many('only contrast',{rules:['color-contrast']});await many('only target-size',{rules:['target-size']});await many('only button-name',{rules:['button-name']});
for(const [n,css] of Object.entries({container:'*{container-type:normal!important}',wrap:'*{text-wrap:wrap!important;hyphens:none!important}',balance:'h1,h2,h3{text-wrap:wrap!important}',fonts:'*{font-family:serif!important}',translate:'*{translate:none!important;transform:none!important}',transition:'*{transition:none!important;animation:none!important}',sticky:'*{position:static!important}',clip:'*{clip-path:none!important;mask:none!important;filter:none!important;contain:none!important;will-change:auto!important;content-visibility:visible!important}',grid:'*{display:block!important}',vt:'*{view-transition-name:none!important}',scroll:'*{overflow:visible!important}',picture:'picture{display:none!important}'}))await many('css '+n,{css});
for(const sel of ['.atlas-stage','.atlas-panel','.atlas-header','.stage-names','.garden-marker','canvas','picture','dialog','svg'])await many('without '+sel,{sel});
await b.close();
