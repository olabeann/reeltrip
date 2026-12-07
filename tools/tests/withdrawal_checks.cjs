// Run the real entry scripts and exercise withdrawal through UI events.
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
 assert(app.innerHTML.includes('data-action="withdraw-account"'));
 const before=new Map(values);click('withdraw-account');assert(dialog.open);assert(dialog.innerHTML.includes('name="agree" required'));
 assert(dialog.innerHTML.indexOf('data-action="close"')<dialog.innerHTML.indexOf('class="btn danger"'));
 click('close');assert.deepEqual(values,before);assert(!dialog.open);
 click('withdraw-account');submit(false);assert.deepEqual(values,before);
 // Pending transactions block deletion without creating approval requests.
 const other='reeltrip-demo-ko-map-v2-option-2';
 const setTransactions=record=>values.set(other,JSON.stringify({...JSON.parse(values.get(other)||'{}'),globalDataVersion:1,...record}));
 for(const record of [{booking:{status:'awaiting_mate_fee'}},{booking:{status:'confirmed'}},{booking:null,bookingHistory:[{status:'confirmed'}]},{booking:{status:'completed',disputeStatus:'open'},bookingHistory:[]},...['review','needs_info','approved','processing','failed'].map(refundStatus=>({booking:{status:'cancelled',guideId:'mina',refundStatus},bookingHistory:[]})),{booking:null,bookingHistory:[],matchingContexts:[{booking:{status:'confirmed'}}]}]){
  setTransactions({matchingContexts:[],...record});const snapshot=new Map(values);click('withdraw-account');
  assert(!dialog.innerHTML.includes('withdraw-account-form'));
  assert(dialog.innerHTML.includes(lang==='ko'?'모두 해결한 후':'Resolve them all'));
  submit(true);assert.deepEqual(values,snapshot);assert(sessions.has('reeltrip-signup-preview-member'));
  assert(!values.has('reeltrip-account-deletion-request-v1'));
 }
 // Legacy requests do not create a banner or approval step and are cleared on deletion.
 values.set('reeltrip-account-deletion-request-v1',JSON.stringify({status:'held',at:1}));
 setTransactions({booking:{status:'completed'},bookingHistory:[{status:'cancelled'}],matchingContexts:[]});click('withdraw-account');
 assert(dialog.innerHTML.includes('withdraw-account-form'));
 fail=true;submit(true);assert(sessions.has('reeltrip-signup-preview-member'));assert(error.textContent);fail=false;
 values.set('reeltrip-prototype-nicknames-v1',JSON.stringify({tester:'traveler-demo',mate:'mate-demo',other:'another-member'}));
 submit(true);
 for(const k of [...keys,'reeltrip-account-deletion-request-v1','reeltrip-signup-consent-v1','reeltrip-push-preferences-v1','reeltrip-preview-nickname-v1','reeltrip-mate-application-v1','reeltrip-prototype-access-v1'])assert(!values.has(k),k);
 assert(!sessions.has('reeltrip-signup-preview-member'));assert.equal(ctx.location.hash,'home');assert.equal(ctx.window.ReelAccess.mode(),'customer');assert(!dialog.open);
 assert.equal(values.get('unrelated'),'preserve');assert.equal(values.get('reeltrip-interface-language'),lang);
 const directory=JSON.parse(values.get('reeltrip-prototype-nicknames-v1'));assert.equal(directory.other,'another-member');assert(!Object.values(directory).includes('traveler-demo'));assert(!Object.values(directory).includes('mate-demo'));
 windowHandlers.storage({key:'reeltrip-prototype-access-v1',newValue:null});assert(!sessions.has('reeltrip-signup-preview-member'));
 // Old controls cannot delete data again after membership ends.
 values.set(keys[0],'sentinel');click('withdraw-account');assert(!dialog.open);assert.equal(values.get(keys[0]),'sentinel');
}
console.log('PASS: KO/EN traveler/mate withdrawal, cancellation, consent, active bookings/history, storage failure, deletion scope and guest transition.');
