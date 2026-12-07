const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
for(const lang of ['ko','en']){
 const store=new Map(),email={name:'email',type:'email',value:'mate@example.com'},code={name:'emailCode',value:'',type:'text'},form={elements:[email,code]};
 const ctx={sessionStorage:{getItem:()=> 'yes'},URLSearchParams,Event:class{},location:{search:'',hash:'#mate-register'},document:{querySelector:s=>({'#mate-form':form}[s]),documentElement:{lang},body:{dataset:{},classList:{add(){}}},addEventListener(){}},window:{addEventListener(){},dispatchEvent(){},scrollTo(){}},localStorage:{getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,v)},setTimeout,clearTimeout};vm.createContext(ctx);
 for(const f of ['nickname-bases','signup-copy','access','catalog'+(lang==='en'?'.en':'')])vm.runInContext(fs.readFileSync(__dirname+'/../../src/assets/'+f+'.js','utf8'),ctx);
 const src=fs.readFileSync(__dirname+'/../../src/assets/app'+(lang==='en'?'.en':'')+'.js','utf8').split('window.ReelBookingTools.init(')[0];
 vm.runInContext(src+`render=()=>{};toast=()=>{};isGuest=()=>false;globalThis.m={interfaceMarkup,mateEmailUI,mateEmailAction,mateEmailVerified,mateApplication,saveMate,mateRegistration,submitMate,matePrivateDetails,state,age:ms=>mateEmailChallenge.sentAt=Date.now()-ms,challenge:()=>mateEmailChallenge};})();`,ctx);
 const m=ctx.m;m.saveMate({status:'draft',step:3,fields:{}});
 const html=m.interfaceMarkup(m.mateRegistration());assert(html.includes('name="email"'));assert(!html.includes('type="tel"'));assert(!html.includes('mate-phone'));assert(!html.includes('name="phoneCountry"'));
 m.submitMate(form);assert.equal(m.mateApplication().step,3);
 assert(m.mateEmailAction('send'));const sent=m.challenge().sentAt;assert(!m.mateEmailAction('send'));assert.equal(m.challenge().sentAt,sent);
 code.value='000000';assert(!m.mateEmailAction('verify'));assert(!m.mateEmailVerified(m.mateApplication()));
 code.value='482916';m.age(180001);assert(!m.mateEmailAction('verify'));
 assert(m.mateEmailAction('send'));code.value='000000';for(let i=0;i<5;i++)assert(!m.mateEmailAction('verify'));code.value='482916';assert(!m.mateEmailAction('verify'));
 m.age(31000);assert(m.mateEmailAction('send'));assert(m.mateEmailAction('verify'));assert(m.mateEmailVerified(m.mateApplication()));
 m.submitMate(form);assert.equal(m.mateApplication().step,4);assert(!m.mateApplication().fields.contact);
 if(lang==='en')assert(!/[가-힣]/.test(html),html);
 email.value='changed@example.com';m.submitMate(form);assert.equal(m.mateApplication().step,3);assert(!m.mateEmailVerified(m.mateApplication()));
 m.saveMate({status:'draft',step:4,fields:{email:'mate@example.com',emailVerified:'mate@example.com',name:'Fresh Email Mate',nameChecked:'freshemailmate',regions:[{city:0,district:0}],languages:['en'],bio:'A friendly local mate for walking tours.',photo:'data:image/png;base64,demo',policy:true,consent:true,adult:true}});
 m.submitMate({elements:[]});assert.equal(m.mateApplication().status,'pending');
 m.state.accountEmail={address:'account@example.com',verified:true};m.saveMate({status:'draft',step:3,fields:{}});assert(m.mateEmailVerified(m.mateApplication()));m.submitMate({elements:[]});assert.equal(m.mateApplication().step,4);
 const legacy=m.matePrivateDetails({contact:'010-1234-5678',email:'mate@example.com'});assert(!legacy.includes('010'));assert(legacy.includes('mate@example.com'));
}
console.log('PASS: KO/EN email-only mate registration, no phone collection, email gate/cooldown/expiry/attempt limit, changed-email rejection, legacy phone hidden.');
