const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=__dirname+'/../../src/';
function setup(lang,mode='customer',admin=false,stored=null){
 const ctx={sessionStorage:{getItem:()=>"yes"},URLSearchParams,Event:class{},location:{search:'?tools=1',hash:'#home'},document:{documentElement:{lang},body:{dataset:{surface:admin?'admin':''},classList:{add(){}}},addEventListener(){}},window:{ReelGoogleMap:{valid:p=>Number.isFinite(p.lat)&&Number.isFinite(p.lng)},addEventListener(){},dispatchEvent(){}},localStorage:{getItem(k){if(k.startsWith("reeltrip-demo-"))return stored;return k==='reeltrip-prototype-access-v1'?JSON.stringify({profile:'guide',mode}):null},setItem(k,value){if(k.startsWith("reeltrip-demo-"))ctx.persisted=value;}},setTimeout,clearTimeout};
 vm.createContext(ctx);
 for(const file of ['assets/nickname-bases.js','assets/signup-copy.js','assets/access.js',`assets/catalog${lang==='en'?'.en':''}.js`])vm.runInContext(fs.readFileSync(root+file,'utf8'),ctx);
 const code=fs.readFileSync(root+`assets/app${lang==='en'?'.en':''}.js`,'utf8').split('window.ReelBookingTools.init(')[0];
 vm.runInContext(code+'globalThis.nav={tripMenu,tripListCard,updateTripInfo,deleteTrip,createTrip,selectTrip,save,editTripInfo,deleteTripDialog,admin,adminBookings,current,travelLeg,discoveryNext,discoveryPlaces,guideDiscovery,booking,results,board,planner,request,quote,checkout,messages,chat,layout,account,settingsPage,normalizeNickname,nicknameProblem,home,trips,guideDesk,state,libraryIds,proposals,makeQuote,quoteValid,requestBooking,confirmMateFee,guides,setGuidesTab(value){guidesTab=value},notificationItems,notificationBell,notifications,markNotificationsRead};})();',ctx);return ctx;
}

for(const lang of ['ko','en']){
 const menuContext=setup(lang),m=menuContext.nav;
 menuContext.location.hash='#trips';m.trips();const firstId=m.state.activeTripId;
 m.createTrip({title:'Menu target',date:'2027-04-01',dayCount:1});const target=m.state.activeTripId;
 m.selectTrip(firstId);
 const menuMarkup=m.tripMenu(target);
 assert(menuMarkup.includes('Menu target'));
 assert(menuMarkup.includes(`data-action="edit-trip" data-id="${target}"`));
 assert(menuMarkup.includes(`data-action="delete-trip" data-id="${target}"`));
 assert(menuMarkup.includes('rt-action-menu-item--danger'));
 assert.equal(m.state.activeTripId,firstId,'Opening a menu must not select another trip');
 assert.equal(menuContext.location.hash,'#trips');
 const card=m.tripListCard(m.state.trips.find(t=>t.id===target));
 assert(card.includes('my-trip-card')&&card.includes('data-action="open-trip"'));
 assert(!card.includes('rt-context-menu'),'Trip list cards only open details');
 assert(!/<button[^>]*>(?:(?!<\/button>)[\s\S])*<button/.test(card),'Controls must not be nested');
 assert(!m.tripListCard(m.state.trips[0],true).includes('rt-context-menu'),'Request selection stays focused on choosing a trip');
 m.selectTrip(target);assert(m.updateTripInfo({title:'Edited from list',date:'2027-05-01'}));
 assert.equal(m.state.trips.find(t=>t.id===target).title,'Edited from list');
 assert.notEqual(m.state.trips.find(t=>t.id===firstId).title,'Edited from list');
 assert.equal(menuContext.location.hash,'#trips');
 const c=setup(lang),n=c.nav;
 n.trips();const original=n.state.activeTripId;
 n.createTrip({title:'Second trip',date:'2027-01-01',dayCount:2});const second=n.state.activeTripId;
 n.state.request={id:'request',tripId:second,requestType:'itinerary',status:'requested',tripTitle:'Second trip'};
 const records=JSON.stringify({request:n.state.request,library:n.state.library,places:n.state.places});
 assert.equal(n.deleteTrip('missing'),false);
 assert.equal(n.deleteTrip(second),true);
 assert.equal(n.state.activeTripId,original);
 assert.equal(JSON.stringify({request:n.state.request,library:n.state.library,places:n.state.places}),records);
 assert.equal(n.deleteTrip(second),false);
 assert.equal(n.deleteTrip(original),true);
 n.trips();n.save();assert.equal(n.state.trips.length,0);assert.equal(n.state.activeTripId,null);
 const reload=setup(lang,'customer',false,c.persisted);reload.nav.trips();reload.nav.save();
 assert.equal(reload.nav.state.trips.length,0,'Deleted trips must not reappear after reload');
 reload.location.hash='#trips?view=detail&id='+original;
 assert(reload.nav.trips().includes('trip-unavailable'));
 assert(reload.nav.createTrip({title:'New after deletion',date:'2027-02-01',dayCount:1}));
 assert.equal(reload.nav.state.trips.length,1);
 reload.nav.createTrip({title:'Another',date:'2027-03-01',dayCount:1});
 const active=reload.nav.state.activeTripId;
 assert(reload.nav.deleteTrip(reload.nav.state.trips[0].id));assert.equal(reload.nav.state.activeTripId,active);
 const source=fs.readFileSync(root+`assets/app${lang==='en'?'.en':''}.js`,'utf8');
 const dialog=source.slice(source.indexOf('function deleteTripDialog'),source.indexOf('const tripToday'));
 assert(dialog.indexOf("'close'")<dialog.indexOf("'confirm-delete-trip'"));
}
console.log('PASS: KO/EN trip deletion, record preservation, last-trip reload, stale links and recreation.');
