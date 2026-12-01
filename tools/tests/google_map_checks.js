// Unit checks of adapter boundaries; does not assert live Google rendering.
const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict');
const code=fs.readFileSync(__dirname+'/../../src/assets/google-map.js','utf8');
const element=()=>({children:[],isConnected:true,append(x){this.children.push(x)},prepend(x){this.children.unshift(x)},replaceChildren(){this.children=[]},setAttribute(){},addEventListener(){}});
(async()=>{
 let created=[],loads=0;
 const document={createElement:element,head:{append(){loads++}},querySelectorAll:()=>[]};
 const context={window:{REEL_MAPS_CONFIG:{apiKey:''}},document,location:{protocol:'http:'},URLSearchParams,setTimeout,clearTimeout};
 vm.createContext(context);vm.runInContext(code,context);
 const host=element();await context.window.ReelGoogleMap.mount(host,[],null,()=>{});
 assert.equal(loads,0);assert.match(host.children[0].textContent,/아래 장소 목록/);
 context.window.REEL_MAPS_CONFIG.apiKey='unit-test-placeholder';
 const google={maps:{importLibrary:async type=>type==='maps'?{Map:class{fitBounds(){}}}:{AdvancedMarkerElement:class{constructor(options){created.push(options)}}},LatLngBounds:class{extend(){}},event:{clearInstanceListeners(){}}}};
 context.google=google;context.window.google=google;
 await context.window.ReelGoogleMap.mount(host,[{id:'missing',name:'Unknown',lat:null,lng:null},{id:'known',name:'Known',lat:37.54,lng:127.04,photo:'park'}],'known',()=>{});
 assert.equal(created.length,1);assert.equal(created[0].position.lat,37.54);assert.equal(created[0].content.children[1].textContent,'2');
 context.window.ReelPlaceAPI={safeURL:u=>u?.startsWith('https:')?u:'',search:async()=>[
   {lat:1,lng:1,photoURL:'https://example.com/wrong.jpg'},
   {lat:37.54,lng:127.04,source:'google',photoURL:'https://example.com/place.jpg',photoAuthors:[{name:'Photographer',url:'https://example.com/author'}]}
 ]};
 await context.window.ReelGoogleMap.mount(host,[{id:'preview',name:'Palace',address:'Seoul',previewDestination:'seoul',lat:37.54,lng:127.04}],'preview',()=>{});
 await new Promise(resolve=>setImmediate(resolve));
 const pin=created.at(-1).content;
 assert.equal(pin.children[0].src,'https://example.com/place.jpg','Photo must match the nearby place');
 assert.equal(pin.className,'google-photo-pin active','Photo pin must not retain the numbered-only layout');
 assert.equal(host.children[0].children[0].children[0].textContent,' · Photographer');
 await context.window.ReelGoogleMap.mount(host,[{id:'missing',lat:null,lng:null},{id:'stop',name:'Stop',lat:37.54,lng:127.04,photo:'park',photoURL:'https://example.com/place.jpg'}],'stop',()=>{},undefined,true);
 const numbered=created.at(-1).content;
 assert(numbered.className.includes('rt-map-number-pin'));
 assert.equal(numbered.children.length,1,'Itinerary pins show only their number, without photos');
 assert.equal(numbered.children[0].textContent,'2','Pin numbering preserves itinerary order');
 assert.equal(context.window.ReelGoogleMap.valid({lat:200,lng:0}),false);
 assert.equal(context.window.ReelGoogleMap.valid({lat:null,lng:null}),false);
 console.log('PASS: missing-key status, no unauthorized API load, coordinate validation, marker location and original order. Live Google rendering NOT tested (no API key).');
})();
