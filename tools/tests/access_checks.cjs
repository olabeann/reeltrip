const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const source=fs.readFileSync(__dirname+'/../../src/assets/access.js','utf8');
function setup(saved,admin=false){const handlers={},writes=[],events=[];const ctx={document:{documentElement:{lang:'ko'},body:{dataset:{surface:admin?'admin':''}},addEventListener(k,f){handlers[k]=f}},window:{dispatchEvent(e){events.push(e.type)}},Event:class{constructor(type){this.type=type}},location:{hash:''},localStorage:{getItem(){return JSON.stringify(saved)},setItem(k,v){writes.push(JSON.parse(v))}}};vm.createContext(ctx);vm.runInContext(source,ctx);return {api:ctx.window.ReelAccess,handlers,ctx,writes,events};}
for(const profile of ['customer','pending','suspended']){const {api}=setup({profile,mode:'guide'});assert.equal(api.mode(),'customer');assert(api.allowed('customer'));assert(!api.allowed('guide'));assert(!api.allowed('admin'));assert(!api.controls().includes('data-access-mode'));}
const x=setup({profile:'guide',mode:'customer'});assert(x.api.allowed('customer'));x.handlers.click({target:{closest(){return {dataset:{accessMode:'guide'}}}}});assert.equal(x.api.mode(),'guide');assert(x.api.allowed('guide'));assert(!x.api.allowed('customer'));assert.equal(x.ctx.location.hash,'guide-desk');assert.equal(x.writes.at(-1).profile,'guide');
x.handlers.change({target:{id:'demo-access-profile',value:'suspended'}});assert.equal(x.api.mode(),'customer');assert.equal(x.ctx.location.hash,'home');assert(!x.api.allowed('guide'));
const admin=setup(null,true).api;assert(admin.allowed('admin'));assert(!admin.allowed('customer'));assert(!admin.allowed('guide'));assert.equal(admin.home(),'admin');
assert.equal(setup({profile:'invalid',mode:'guide'}).api.mode(),'customer');
console.log('PASS: customer/pending/suspended permissions, approved-guide mode switch, revocation fallback, admin surface separation, invalid saved profile. Prototype only; server authorization not tested.');

const toggle=setup({profile:'guide',mode:'customer'});
assert(toggle.api.modeToggle().includes('aria-pressed="false"'));
for(const mode of ['guide','customer']){
 toggle.handlers.click({target:{closest(){return {dataset:{accessMode:mode,accessReturn:'account'}}}}});
 assert.equal(toggle.api.mode(),mode);assert.equal(toggle.ctx.location.hash,'account');
 assert(toggle.api.modeToggle().includes('aria-pressed="'+(mode==='guide')+'"'));
}
for(const profile of ['customer','pending','suspended']){
 const c=setup({profile,mode:'customer'});assert(c.api.modeToggle().includes('aria-pressed="false"'));
 c.handlers.click({target:{closest(){return {dataset:{accessMode:'guide',accessReturn:'account'}}}}});
 assert.equal(c.api.mode(),'customer');assert.equal(c.ctx.location.hash,'');assert.equal(c.events.at(-1),'reeltrip-mate-entry');
}
assert.equal(admin.modeToggle(),'');
console.log('PASS: My mode toggle switches both ways, stays on My and requests an entry check for unapproved members without granting access.');
