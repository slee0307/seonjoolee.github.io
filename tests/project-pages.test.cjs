const {test} = require('node:test');
const assert = require('node:assert/strict');
const {mediaFor, projectURL, create} = require('../project-pages.js');

test('project URLs are shareable, encoded, and retain unrelated parameters', () => {
  assert.equal(projectURL('a & b', 'https://example.com/?test=1'), '/?test=1&project=a+%26+b');
  assert.equal(projectURL(null, 'https://example.com/?project=cem&test=1'), '/?test=1');
});
test('media order matches the preview across YouTube, local video, images and PDFs', () => {
  const youtube = value => value === 'youtube';
  for (const type of ['image','pdf','video']) {
    const work = {type,src:'original',slides:['second','third']};
    assert.deepEqual(mediaFor(work,youtube), [{type,src:'original'},{type:'image',src:'second'},{type:'image',src:'third'}]);
  }
  assert.deepEqual(mediaFor({type:'video',src:'local',youtube:'youtube',slides:['image']},youtube), [{type:'youtube',src:'youtube'},{type:'image',src:'image'}]);
});

// Exercise the actual router using browser history and DOM stand-ins.
function environment(href = 'https://example.com/') {
  const elements = new Map();
  class Element {
    constructor(tag) { this.tag=tag; this.children=[]; this.events={}; this.scrollTop=0; this.hidden=false; this.value=''; }
    appendChild(el) { this.children.push(el); return el; }
    replaceChildren(...children) { this.children=children; }
    setAttribute(name,value) { this[name]=value; }
    removeAttribute(name) { delete this[name]; }
    addEventListener(event, handler) { this.events[event]=handler; }
    querySelectorAll(tag) { return this.children.flatMap(el => [...(el.tag===tag ? [el] : []), ...el.querySelectorAll(tag)]); }
    focus() {}
    pause() { this.paused=true; }
  }
  for (const id of ['projectPage','projectContent','backToWorks']) elements.set(id,new Element('div'));
  elements.get('projectPage').appendChild(elements.get('projectContent'));
  global.document={title:'Portfolio',getElementById:id=>elements.get(id),createElement:tag=>new Element(tag)};
  global.location={href};
  const entries=[{url:href,state:null}]; let cursor=0;
  const events={};
  global.window={addEventListener:(event,handler)=>events[event]=handler};
  global.history={
    get state(){return entries[cursor].state;},
    replaceState(state,unused,url){entries[cursor]={state:structuredClone(state),url:new URL(url,location.href).href};location.href=entries[cursor].url;},
    pushState(state,unused,url){entries.splice(cursor+1);entries.push({state:structuredClone(state),url:new URL(url,location.href).href});cursor++;location.href=entries[cursor].url;}
  };
  const move=delta=>{cursor+=delta;location.href=entries[cursor].url;events.popstate();};
  return {elements,move};
}
const works=[{id:'new',title:'New',year:2026,description:'Original description',type:'video',src:'video.mp4',slides:['image.jpg']},{id:'old',title:'Old',type:'pdf',src:'story.pdf'}];
function router(env, gallery) {
  const state={gallery,entered:false};
  state.router=create({works,getGallery:()=>state.gallery,restoreGallery:value=>state.gallery=value,enter:()=>state.entered=true,leave:()=>state.entered=false,media:work=>mediaFor(work,()=>false),embed:src=>src});
  return state;
}
test('project navigation, browser back/forward and Back to Works preserve gallery state', () => {
  for(const view of ['spatial','list']) {
    const env=environment();
    const gallery={view,yaw:1.3,pitch:-.2,position:[3,4,35],scroll:584};
    const state=router(env,gallery);
    state.router.open('new');
    assert.equal(state.entered,true);
    assert.equal(new URL(location.href).searchParams.get('project'),'new');
    assert.equal(env.elements.get('projectContent').querySelectorAll('video').length,1);
    assert.equal(env.elements.get('projectContent').querySelectorAll('img').length,1);
    state.router.open('old');
    env.move(-1);
    assert.equal(document.title,'New — Seonjoo Lee');
    env.move(-1);
    assert.equal(state.entered,false);
    assert.deepEqual(state.gallery,gallery);
    env.move(1);
    assert.equal(state.entered,true);
    state.router.open(null);
    assert.deepEqual(state.gallery,gallery);
    assert.equal(new URL(location.href).searchParams.has('project'),false);
  }
});
test('direct project links render; unknown IDs retain a working gallery exit', () => {
  let env=environment('https://example.com/?project=old');
  let state=router(env,{view:'spatial'});
  assert.equal(document.title,'Old — Seonjoo Lee');
  assert.equal(env.elements.get('projectContent').querySelectorAll('iframe').length,1);
  env=environment('https://example.com/?project=missing');
  state=router(env,{view:'spatial'});
  assert.equal(document.title,'Project not found — Seonjoo Lee');
  state.router.open(null);
  assert.equal(state.entered,false);
});

test('metadata hides missing, empty and unsupported fields, without duplicating year', () => {
  environment();
  const {metadataFor} = require('../project-pages.js');
  assert.equal(metadataFor({}), null);
  assert.equal(metadataFor({metadata:{medium:'  ',hardware:null,year:'2026'}}), null);
  const sidebar = metadataFor({metadata:{medium:' Interactive object ',softwareCode:'MediaPipe',materials:'',year:'2026'}});
  assert.equal(sidebar.tag,'aside');
  assert.deepEqual(sidebar.querySelectorAll('dt').map(el=>el.textContent),['Medium','Software']);
  assert.deepEqual(sidebar.querySelectorAll('dd').map(el=>el.textContent),['Interactive object','MediaPipe']);
});

test('metadata is confined to the description section; media and navigation stay outside', () => {
  const env=environment('https://example.com/?project=new');
  works[0].metadata={medium:'Video',hardware:'Camera'};
  try {
    router(env,{view:'spatial'});
    const article=env.elements.get('projectContent').children[0];
    const section=article.children.find(el=>el.className==='project-description-section has-metadata');
    assert.equal(section.children[0].tag,'aside');
    assert.equal(section.children[1].className,'project-prose');
    assert.equal(section.querySelectorAll('video').length,0);
    assert.equal(article.children.find(el=>el.className==='full-project-media').querySelectorAll('video').length,1);
    assert.ok(article.children.find(el=>el.className==='project-pagination'));
    assert.equal(article.querySelectorAll('h1').length,1);
  } finally { delete works[0].metadata; }
  const empty=environment('https://example.com/?project=old');
  router(empty,{view:'spatial'});
  assert.equal(empty.elements.get('projectContent').querySelectorAll('aside').length,0);
});

test('ongoing status is shared while completed project years remain unchanged', () => {
  const {projectDateLabel} = require('../project-pages.js');
  assert.equal(projectDateLabel({year:2026,status:'ongoing'}),'2026–Present · Ongoing Project');
  assert.equal(projectDateLabel({year:2024}),'2024');
  assert.equal(projectDateLabel({}), '');
});

test('research projects render provided media and hide empty credits', () => {
  const manifest = require('../manifest.json');
  const projects = manifest.items.filter(work=>['lunar_hud','sensing_altadena'].includes(work.id));
  assert.equal(projects.length,2);
  assert.deepEqual(manifest.listOrder.slice(0,2),['lunar_hud','sensing_altadena']);
  for(const project of projects) {
    assert.equal(project.year,2026);
    assert.equal(project.status,'ongoing');
    assert.equal(project.metadata.role,'Art Fellow');
    assert.equal(project.description,'');
    const normalized = {...project, src:project.file ? `assets/${project.type === 'image' ? 'images' : 'videos'}/${project.file}` : ''};
    const hasVideo = project.id === 'lunar_hud';
    assert.deepEqual(mediaFor(normalized,()=>false),hasVideo ? [{type:'video',src:'assets/videos/HUD.mp4'}] : [{type:'image',src:'assets/images/fire.png'}]);
    works.push(normalized);
    try {
      const env=environment(`https://example.com/?project=${project.id}`);
      router(env,{view:'spatial'});
      const article=env.elements.get('projectContent').children[0];
      assert.equal(article.children.find(el=>el.className==='full-project-year').textContent,'2026–Present · Ongoing Project');
      assert.ok(article.querySelectorAll('div').some(el=>el.className==='full-project-media'));
      assert.equal(article.querySelectorAll('img').length,hasVideo ? 0 : 1);
      assert.equal(article.querySelectorAll('video').length,hasVideo ? 1 : 0);
      assert.deepEqual(article.querySelectorAll('dt').map(el=>el.textContent),hasVideo ? ['Medium','Hardware','Software','Role'] : ['Role']);
      assert.deepEqual(article.querySelectorAll('dd').map(el=>el.textContent),hasVideo ? ['Virtual Reality, Multisensory Interface','ESP32, Pressure Sensors (FSR), Piezo Sensor, VR Headset','Unity, Arduino','Art Fellow'] : ['Art Fellow']);
      assert.ok(article.children.find(el=>el.className==='project-pagination'));
    } finally { works.pop(); }
  }
  environment();
  const {metadataFor}=require('../project-pages.js');
  const metadata=metadataFor({metadata:{organization:'Provided organization',collaborators:'Provided collaborator',role:'Art Fellow'}});
  assert.deepEqual(metadata.querySelectorAll('dt').map(el=>el.textContent),['Role','Organization','Collaborators']);
});

test('Sensing research sections show draft headings and keep the supplied image and metadata',()=>{
 const project=require('../manifest.json').items.find(work=>work.id==='sensing_altadena');
 assert.equal(project.researchSections.length,6);
 const env=environment('https://example.com/?project=sensing_altadena');
 works.push({...project,src:'assets/images/fire.png'});
 try {
  router(env,{view:'spatial'});
  const content=env.elements.get('projectContent');
  assert.equal(content.querySelectorAll('section').length,6);
  assert.equal(content.querySelectorAll('h2')[0].children[1].textContent,'Project Overview');
  assert.equal(content.querySelectorAll('img')[0].src,'assets/images/fire.png');
  assert.equal(content.querySelectorAll('aside').length,1);
  assert.equal(content.querySelectorAll('iframe').length,0);
  assert.equal(content.querySelectorAll('table').length,0);
 } finally {works.pop();}
});

test('CSV supports quoted commas, multiline values, escaped quotes and empty cells',()=>{
 const {parseCSV}=require('../project-research.js');
 assert.deepEqual(parseCSV('\uFEFFPlace,Observation,Note\r\nAltadena,"smoke, ash",\r\nOther,"line one\nline ""two""",ok\r\n'),{
  columns:['Place','Observation','Note'],rows:[['Altadena','smoke, ash',''],['Other','line one\nline "two"','ok']]
 });
 assert.throws(()=>parseCSV('A\n"unfinished'));
});

test('dataset search, sorting and pagination operate on supplied rows',()=>{
 environment();
 const {tableFor}=require('../project-research.js');
 const rows=Array.from({length:30},(_,i)=>[String(i+1),i===20?'Unique observation':'Observation']);
 const dataset=tableFor({columns:['ID','Observation'],rows,fullDatasetUrl:'assets/data/research.csv',source:'Provided source',methodology:'Provided method'},'Human Sensors');
 const body=dataset.querySelectorAll('tbody')[0];
 assert.equal(body.children.length,25);
 const buttons=dataset.querySelectorAll('button');
 buttons.find(button=>button.textContent==='Next rows').events.click();
 assert.equal(body.children.length,5); assert.equal(body.children[0].children[0].textContent,'26');
 const search=dataset.querySelectorAll('input')[0]; search.value='unique'; search.events.input();
 assert.equal(body.children.length,1); assert.equal(body.children[0].children[0].textContent,'21');
 search.value='';search.events.input(); buttons[0].events.click(); buttons[0].events.click();
 assert.equal(body.children[0].children[0].textContent,'30');
 assert.equal(dataset.querySelectorAll('a')[0].href,'assets/data/research.csv');
});

test('research renders captions and visualization fallback only when provided',()=>{
 environment();
 const research=require('../project-research.js');
 assert.equal(research.hasContent({text:' ',media:[],dataset:{csv:'',source:'',methodology:''},visualization:{src:''}}),false);
 const result=research.render({researchSections:[{id:'visualization',number:'06',title:'Interactive Visualization',visualization:{src:'assets/visualizations/research.html',caption:'Provided caption'}}]},null,()=>{},[]);
 assert.equal(result.querySelectorAll('iframe')[0].src,'assets/visualizations/research.html');
 assert.equal(result.querySelectorAll('a')[0].textContent,'Open visualization ↗');
 assert.equal(result.querySelectorAll('p')[0].textContent,'Provided caption');
});
