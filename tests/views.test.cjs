const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const html = fs.readFileSync('index.html', 'utf8');
const manifest = JSON.parse(fs.readFileSync('manifest.json', 'utf8'));
function section(start, end) { return html.slice(html.indexOf(start), html.indexOf(end, html.indexOf(start))); }
const gestureCode = section('      function updatePinchState', '      async function initHandTracking');
function element() {
  return {classList:{toggle(){},remove(){}},setAttribute(key,value){this[key]=value;},contains(){return false;},focus(){}};
}
function setup() {
  const context = vm.createContext({
    THREE:{MathUtils:{lerp:(a,b,t)=>a+(b-a)*t}},
    PINCH_ON_THRESHOLD:.045, PINCH_OFF_THRESHOLD:.07,
    isPinching:false, wasPinching:false, missingHandFrames:0, pinchOnFrames:0, pinchOffFrames:0, pinchDistanceSmoothed:.12,
    viewMode:'spatial', isOverlayOpen:false, projectPageOpen:false, dragging:false, scrollVel:0,
    keys:new Set(), codes:new Set(), cards:[], performance:{now:()=>0},
    setControlsOpen(){}, controlsHud:element(),
    document:{body:element()}, listPanel:element(), spatialButton:element(), listButton:element(),
    transitionStart:0, transitioning:false,
  });
  vm.runInContext(gestureCode + section('      function setView(mode)', '      spatialButton.addEventListener'), context);
  return context;
}
function frames(c, distance, count) {
  const landmarks = Array.from({length:21}, ()=>({x:0,y:0}));
  landmarks[8].x = distance;
  c.results = distance === null ? {} : {multiHandLandmarks:[landmarks]};
  for(let i=0;i<count;i++) vm.runInContext(`updatePinchState(results);
    if(isPinching && !wasPinching && !isOverlayOpen) setView(viewMode === 'spatial' ? 'list' : 'spatial');
    wasPinching = isPinching;`,c);
}
test('distinct pinches toggle shared state, held pinch and tracking loss do not',()=>{
 const c=setup(); frames(c,.01,30); assert.equal(c.viewMode,'list'); assert.equal(c.listButton['aria-pressed'],'true');
 frames(c,.01,100); assert.equal(c.viewMode,'list');
 frames(c,null,30); frames(c,.01,30); assert.equal(c.viewMode,'list');
 frames(c,.15,30); assert.equal(c.viewMode,'list');
 frames(c,.01,30); assert.equal(c.viewMode,'spatial'); assert.equal(c.spatialButton['aria-pressed'],'true');
});
test('icons work without camera, repeated selections are idempotent and pinch follows icon state',()=>{
 const c=setup(); vm.runInContext("setView('list');setView('list');",c); assert.equal(c.viewMode,'list');
 frames(c,.01,30); assert.equal(c.viewMode,'spatial');
 frames(c,.15,30); c.isOverlayOpen=true; frames(c,.01,30); assert.equal(c.viewMode,'spatial');
 c.isOverlayOpen=false; frames(c,.01,30); assert.equal(c.viewMode,'spatial');
});
test('actual sorting uses dates and manifest tie order, with explicit override',()=>{
 const works=manifest.items.map(w=>({...w,date:w.date || String(w.year || '')}));
 function sorted(listOrder) {
  const c=vm.createContext({manifest:{listOrder},works,alignCards:works.map(work=>({userData:{work}}))});
  vm.runInContext(section('      const manualOrder', '      for (const card of alignCards)'),c);
  return c.alignCards.map(c=>c.userData.work);
 }
 const result=sorted([]);
 assert.equal(result.length,manifest.items.length);
 assert.deepEqual(Array.from(result.slice(0,4), w=>w.year),[2026,2026,2026,2026]);
 const years=result.filter(w=>w.year).map(w=>w.year);
 assert.ok(years.every((y,i)=>i===0 || years[i-1]>=y));
 assert.equal(sorted(['graphic1'])[0].id,'graphic1');
 assert.equal(result.at(-1).year,undefined);
});

test('controls toggle supports outside dismissal and Escape without starting camera movement',()=>{
 const listeners={};
 const toggle=element(); toggle.getAttribute=name=>toggle[name]; toggle.addEventListener=(name,fn)=>listeners['toggle:'+name]=fn;
 const guide=element();
 const hud=element(); hud.contains=target=>target===toggle || target===guide; hud.addEventListener=(name,fn)=>listeners['hud:'+name]=fn;
 const c=vm.createContext({
  controlsToggle:toggle,controlsGuide:guide,controlsHud:hud,
  document:{addEventListener:(name,fn)=>listeners['document:'+name]=fn},
  window:{addEventListener:(name,fn)=>listeners['window:'+name]=fn},
  viewMode:'spatial',projectPageOpen:false,isOverlayOpen:false,dragging:true,scrollVel:1,
  keys:new Set(['w']),codes:new Set(['KeyW'])
 });
 vm.runInContext(section('    function setControlsOpen(open)', '    // ================= Loader helpers'),c);
 vm.runInContext(section('      controlsToggle.addEventListener', '      window.addEventListener("wheel"'),c);
 listeners['toggle:click']();
 assert.equal(toggle['aria-expanded'],'true'); assert.equal(guide.inert,false);
 assert.equal(c.dragging,false); assert.equal(c.scrollVel,0); assert.equal(c.keys.size,0);
 listeners['document:pointerdown']({target:guide}); assert.equal(toggle['aria-expanded'],'true');
 listeners['document:pointerdown']({target:{}}); assert.equal(toggle['aria-expanded'],'false');
 listeners['toggle:click']();
 let prevented=false,stopped=false;
 listeners['window:keydown']({key:'Escape',preventDefault(){prevented=true;},stopImmediatePropagation(){stopped=true;}});
 assert.equal(toggle['aria-expanded'],'false'); assert.equal(guide.inert,true); assert.ok(prevented&&stopped);
 listeners['toggle:click'](); listeners['toggle:click'](); assert.equal(toggle['aria-expanded'],'false');
 c.viewMode='list'; listeners['toggle:click'](); assert.equal(toggle['aria-expanded'],'false');
 c.viewMode='spatial'; c.projectPageOpen=true; listeners['toggle:click'](); assert.equal(toggle['aria-expanded'],'false');
});
