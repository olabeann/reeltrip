// Run real entry scripts for logout and mode switching.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const root=path.resolve(__dirname,'../../src');
for(const lang of ['ko','en'])for(const mode of ['customer','guide']){
 const values=new Map(),sessions=new Map([['reeltrip-signup-preview-member','yes']]),handlers={},windowHandlers={};
 const keys=['ko','en'].flatMap(l=>['','-comparison'].map(s=>`reeltrip-demo-${l}-map-v2-option-2${s}`));
 for(const k of keys)values.set(k,JSON.stringify({places:[],board:[],profile:{nickname:'Tester'}}));
 values.set('reeltrip-mate-application-v1',JSON.stringify({status:'approved',fields:{name:'Mate Tester'}}));
 values.set('reeltrip-prototype-access-v1',JSON.stringify({profile:'guide',mode}));
 for(const k of ['reeltrip-signup-consent-v1','reeltrip-push-preferences-v1'])values.set(k,JSON.stringify({enabled:true}));
 values.set('unrelated','preserve');
 const app={innerHTML:''},error={textContent:''},toast={textContent:'',classList:{add(){},remove(){}}};
 const dialog={open:false,dataset:{},innerHTML:'',setAttribute(){},removeAttribute(){},showModal(){this.open=true},close(){this.open=false}};
 class HTMLFormElement{constructor(agree){this.id='withdraw-account-form';this.elements={agree:{checked:agree}};}}
 let fail=false;
 const ctx={URL,URLSearchParams,Event:class{},HTMLFormElement,FormData:class{},location:{hash:'#settings',search:'?lang='+lang},setTimeout:()=>0,clearTimeout(){},sessionStorage:{getItem:k=>sessions.get(k),setItem:(k,v)=>sessions.set(k,v),removeItem:k=>sessions.delete(k)},localStorage:{getItem:k=>values.get(k)||null,setItem:(k,v)=>{if(fail)throw Error('storage unavailable');values.set(k,v)},removeItem:k=>values.delete(k)},document:{documentElement:{lang},body:{dataset:{},classList:{add(){}}},querySelector:s=>({'#app':app,'#dialog':dialog,'#withdraw-account-error':error,'#toast':toast}[s]||null),querySelectorAll:()=>[],addEventListener:(name,fn)=>handlers[name]=fn},window:{addEventListener:(name,fn)=>windowHandlers[name]=fn,dispatchEvent(){},scrollTo(){}}};
 vm.createContext(ctx);
 const html=fs.readFileSync(path.join(root,lang==='en'?'app/english.html':'app/index.html'),'utf8');
 for(const m of html.matchAll(/<script src="([^"?]+)[^"]*"/g)){const file=path.resolve(root,'app',m[1]);vm.runInContext(fs.readFileSync(file,'utf8'),ctx,{filename:file});}
 const click=action=>handlers.click({target:{closest:s=>s==='[data-action]'?{dataset:{action}}:null},preventDefault(){}});
 const submit=agree=>handlers.submit({target:new HTMLFormElement(agree),preventDefault(){}});
 assert(app.innerHTML.includes('data-action="logout"'));
 // Both directions use the same access API and retain the approved registration.
 assert(ctx.window.ReelAccess.switchMode('guide'));
 assert(ctx.window.ReelAccess.settings().includes('data-access-mode="customer"'));
 assert(ctx.window.ReelAccess.switchMode('customer'));
 assert.equal(ctx.window.ReelAccess.home(),'home');
 assert(ctx.window.ReelAccess.settings().includes('data-access-mode="guide"'));
 assert(ctx.window.ReelAccess.switchMode(mode));
 const before=new Map(values);
 click('logout');assert(dialog.open);
 assert(dialog.innerHTML.indexOf('data-action="close"')<dialog.innerHTML.indexOf('data-action="confirm-logout"'));
 click('close');assert(!dialog.open);assert.deepEqual(values,before);assert(sessions.has('reeltrip-signup-preview-member'));
 click('logout');click('confirm-logout');
 assert(!sessions.has('reeltrip-signup-preview-member'));assert.equal(ctx.location.hash,'home');assert.equal(ctx.window.ReelAccess.mode(),'customer');assert(!dialog.open);
 for(const [k,v] of before)if(k!=='reeltrip-prototype-access-v1')assert.equal(values.get(k),v,k);
 assert.equal(JSON.parse(values.get('reeltrip-prototype-access-v1')).mode,'customer');
 ctx.location.hash='#settings';windowHandlers.hashchange();assert(!app.innerHTML.includes('data-action="logout"'));
 ctx.location.hash='#guide-desk';windowHandlers.hashchange();assert(!app.innerHTML.includes('data-action="availability"'));
 // Logout preserves mate eligibility.
 assert(ctx.window.ReelAccess.switchMode('guide'));assert.equal(ctx.window.ReelAccess.home(),'guide-desk');
}
console.log('PASS: KO/EN traveler/mate logout, cancellation, data retention, guest route guards, and bidirectional mode switching.');
