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
    scrollIntoView() { this.scrolledIntoView=true; }
    pause() { this.paused=true; }
    showModal() { this.open=true; }
    close() { this.open=false; }
  }
  for (const id of ['projectPage','projectContent','backToWorks']) elements.set(id,new Element('div'));
  elements.get('projectPage').appendChild(elements.get('projectContent'));
  global.document={title:'Portfolio',getElementById:id=>elements.get(id),createElement:tag=>new Element(tag),createElementNS:(namespace,tag)=>new Element(tag)};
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
    assert.equal(project.metadata.role,project.id === 'lunar_hud' ? 'Art Fellow — Research, Interaction Design, Sonification, Data Visualization' : 'Art Fellow — Research, Data Collection & Interactive Visualization');
    const normalized = {...project, src:project.file ? `assets/${project.type === 'image' ? 'images' : 'videos'}/${project.file}` : ''};
    const hasVideo = project.id === 'lunar_hud';
    assert.deepEqual(mediaFor(normalized,()=>false),hasVideo ? [{type:'video',src:'assets/videos/HUD.mp4'},{type:'image',src:'Sensor1.png'},{type:'image',src:'Sensor2.png'}] : [{type:'image',src:'assets/images/fire.png'}]);
    works.push(normalized);
    try {
      const env=environment(`https://example.com/?project=${project.id}`);
      router(env,{view:'spatial'});
      const article=env.elements.get('projectContent').children[0];
      if (hasVideo) {
        assert.equal(article.children[0].textContent,'Sensing the Lunar Ground');
        assert.equal(article.querySelectorAll('p').find(el=>el.className==='research-text').textContent,project.description);
      }
      assert.equal(article.children.find(el=>el.className==='full-project-year').textContent,'2026–Present · Ongoing Project');
      assert.ok(article.querySelectorAll('div').some(el=>el.className==='full-project-media'));
      assert.equal(article.querySelectorAll('img').length,hasVideo ? 8 : 2);
      assert.equal(article.querySelectorAll('video').length,1);
      assert.deepEqual(article.querySelectorAll('aside')[0].querySelectorAll('dt').map(el=>el.textContent),hasVideo ? ['Program','Collaborating Institutions','Medium','Hardware','Software','Role'] : ['Program','Collaborating Institutions','Medium','Software','Technologies','Role']);
      assert.deepEqual(article.querySelectorAll('aside')[0].querySelectorAll('dd').map(el=>el.textContent),hasVideo ? ['Data to Discovery (D2D)','ArtCenter College of Design · Caltech · NASA','Virtual Reality, Multisensory Interface','ESP32, Pressure Sensors (FSR), Piezo Sensor, VR Headset','Unity, Arduino','Art Fellow — Research, Interaction Design, Sonification, Data Visualization'] : ['Data to Discovery (D2D)','ArtCenter College of Design · Caltech · NASA','Interactive Data Visualization','HTML · CSS · JavaScript','3D Scanning, Particle Simulation, Interactive Data Visualization','Art Fellow — Research, Data Collection & Interactive Visualization']);
      assert.ok(article.children.find(el=>el.className==='project-pagination'));
    } finally { works.pop(); }
  }
  environment();
  const {metadataFor}=require('../project-pages.js');
  const metadata=metadataFor({metadata:{organization:'Provided organization',collaborators:'Provided collaborator',role:'Art Fellow'}});
  assert.deepEqual(metadata.querySelectorAll('dt').map(el=>el.textContent),['Role','Organization','Collaborators']);
});

test('Sensing Altadena shows populated research sections and preserves media and metadata',()=>{
 const project=require('../manifest.json').items.find(work=>work.id==='sensing_altadena');
 assert.equal(project.researchSections.length,7);
 const env=environment('https://example.com/?project=sensing_altadena');
 works.push({...project,src:'assets/images/fire.png'});
 try {
  router(env,{view:'spatial'});
  const content=env.elements.get('projectContent');
  assert.equal(content.querySelectorAll('section').length,6);
  assert.equal(content.querySelectorAll('h2').length,4);
  assert.ok(content.querySelectorAll('h2').every(heading=>heading.children[1].textContent!=='Project Overview'));
  assert.equal(content.querySelectorAll('p').find(node=>node.className==='research-text').textContent,project.researchSections[0].text);
  assert.equal(content.querySelectorAll('img')[0].src,'assets/images/scientist.jpg');
  assert.equal(content.querySelectorAll('aside').length,1);
  assert.equal(content.querySelectorAll('iframe').length,1);
  assert.equal(content.querySelectorAll('iframe')[0].src,'https://sensing-altadena.netlify.app/');
  const sections=content.querySelectorAll('section');
  assert.deepEqual(content.querySelectorAll('p').filter(p=>p.className==='research-phase').map(p=>p.textContent),['Current Research','Early Research & Development']);
  assert.deepEqual(content.querySelectorAll('h2').map(h=>h.children[0].textContent),['01','02','03','04']);
  assert.equal(sections[2].querySelectorAll('a').find(a=>a.textContent==='View Full Dataset').href,'altadena-dataset.html');
  const field=sections[3];
  const concept=field.querySelectorAll('svg')[0];
  assert.equal(concept.querySelectorAll('rect').length,3);
  assert.equal(concept.querySelectorAll('path').length,2);
  assert.deepEqual(concept.querySelectorAll('text').filter(t=>t.class==='concept-main').map(t=>t.textContent),['Resident','Proposed Application','Interactive Inspection']);
  assert.ok(field.querySelectorAll('figcaption').some(c=>c.textContent==='Proposed application concept — early research stage.'));
  assert.deepEqual(field.querySelectorAll('img').map(img=>img.src),['assets/images/scientist.jpg','assets/images/fire_field.png']);
  assert.equal(sections[4].querySelectorAll('video')[0].src,'assets/videos/Fire_scanning.mp4');
  assert.ok(sections[4].querySelectorAll('a').some(a=>a.textContent==='Read Paper'));
  assert.ok(sections[4].querySelectorAll('a').some(a=>a.textContent==='Read Preprint'));
  const featured=sections[1];
  const frame=featured.querySelectorAll('iframe')[0];
  assert.equal(sections[0].querySelectorAll('aside').length,1);
  assert.equal(sections[3].querySelectorAll('iframe').length,0);
  assert.equal(featured.querySelectorAll('p').find(p=>p.className==='research-category').textContent,'Current Prototype');
  assert.ok(featured.querySelectorAll('p').some(p=>p.textContent==='Current interactive visualization, 2026.'));
  const toggle=featured.querySelectorAll('button').find(b=>b.textContent==='Interact with visualization');
  assert.equal(frame.inert,true);assert.equal(frame.tabIndex,-1);
  toggle.events.click();assert.equal(frame.inert,false);assert.equal(frame.tabIndex,0);
  toggle.events.click();assert.equal(frame.inert,true);assert.equal(toggle['aria-pressed'],'false');
  assert.equal(content.querySelectorAll('a').filter(a=>a.textContent==='Launch Interactive Visualization ↗').length,1);
  assert.equal(project.researchSections[0].text.split('\n\n').length,3);

  assert.deepEqual(content.querySelectorAll('h2').map(h=>h.children[1].textContent),['Human Sensors','Observing the Aftermath','Scanning the Invisible','From Physical Traces to Human Observations']);
  assert.equal(content.querySelectorAll('a').find(a=>a.textContent==='Launch Interactive Visualization ↗').href,'https://sensing-altadena.netlify.app/');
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


test('lunar research preserves overview, media order, mappings and enlarged presentations',()=>{
 const project=require('../manifest.json').items.find(work=>work.id==='lunar_hud');
 const env=environment('https://example.com/?project=lunar_hud');
 works.push({...project,src:'assets/videos/HUD.mp4'});
 try {
  router(env,{view:'spatial'});
  const content=env.elements.get('projectContent');
  const sections=content.querySelectorAll('section');
  assert.equal(sections.length,6);
  assert.deepEqual(content.querySelectorAll('h2').map(h=>h.children[1].textContent),[
   'Ground Sensation & Balance','Sensing Through the Feet','From Physical Data to Sensory Experience','Virtual Environment & Interaction','Ongoing Research'
  ]);
  assert.equal(sections[0].querySelectorAll('aside').length,1);
  assert.equal(sections[0].querySelectorAll('video')[0].src,'assets/videos/HUD.mp4');
  assert.equal(sections[0].querySelectorAll('video')[0].controls,true);
  assert.equal(content.querySelectorAll('video').length,1);
  const prototype=sections[2].querySelectorAll('div').find(n=>n['data-layout']==='prototype-pair');
  assert.deepEqual(prototype.querySelectorAll('img').map(n=>n.src),['assets/images/Sensor1.png','assets/images/Sensor2.png']);
  assert.equal(sections[2].querySelectorAll('dt').length,3);
  assert.equal(sections[3].querySelectorAll('dt').length,2);
  const diagram=sections[3].querySelectorAll('svg')[0];
  assert.equal(diagram.viewBox,'0 0 600 480');
  assert.equal(diagram.querySelectorAll('rect').length,5);
  assert.equal(diagram.querySelectorAll('rect').filter(n=>n.class.includes('flow-exploration')).length,1);
  assert.equal(diagram.querySelectorAll('path').filter(n=>n.class.includes('flow-exploration')).length,1);
  assert.ok(diagram.querySelectorAll('text').some(n=>n.textContent==='Under Exploration'));
  assert.deepEqual(sections[2].querySelectorAll('dd').map(n=>n.children[1].textContent),['Footstep Timing','Weight Transfer','Impact Intensity & Sound Texture']);
  assert.deepEqual(sections[3].querySelectorAll('dd').map(n=>n.children[1].textContent),['Sound Volume','Sound Pitch']);
  assert.equal(sections[2].querySelectorAll('h3')[0].textContent,'SENSOR FUNCTIONS');
  assert.equal(sections[3].querySelectorAll('h3')[0].textContent,'SENSORY MAPPING');
  assert.ok(sections[3].querySelectorAll('dd').every(n=>n.children[0].textContent==='→'));
  for(const section of [sections[1],sections[4]]) {
   const trigger=section.querySelectorAll('button').find(n=>n.className==='research-enlarge');
   const dialog=section.querySelectorAll('dialog')[0];
   trigger.events.click(); assert.equal(dialog.open,true);
   dialog.querySelectorAll('button')[0].events.click(); assert.equal(dialog.open,false);
  }
  assert.equal(sections[1].querySelectorAll('figcaption')[0].textContent,'Initial research presentation, 2026.');
 } finally {works.pop();}
});


test('full dataset viewer filters by actual values and controls column visibility',()=>{
 environment();
 const {tableFor}=require('../project-research.js');
 const dataset=tableFor({columns:['Sense','Observation'],rows:[['Sight','Smoke'],['Smell','Ash'],['Sight','Embers']],fullViewer:true,pageSize:10},'Test observations');
 const selects=dataset.querySelectorAll('select');
 selects[0].value='0';selects[0].events.change();
 assert.deepEqual(selects[1].children.map(option=>option.textContent),['All values','Sight','Smell']);
 selects[1].value=JSON.stringify('Sight');selects[1].events.change();
 assert.equal(dataset.querySelectorAll('tbody')[0].children.length,2);
 const checkboxes=dataset.querySelectorAll('input').filter(input=>input.type==='checkbox');
 checkboxes[1].checked=false;checkboxes[1].events.change();
 assert.equal(dataset.querySelectorAll('th')[1].hidden,true);
 assert.ok(dataset.querySelectorAll('tbody')[0].children.every(row=>row.children[1].hidden));
 const search=dataset.querySelectorAll('input').find(input=>input.type==='search');
 search.value='Embers';search.events.input();
 assert.equal(dataset.querySelectorAll('tbody')[0].children.length,1);
 assert.ok(dataset.querySelectorAll('p').some(p=>p.textContent.includes('3 records in dataset')));
});


test('CEM detail moves earlier prototype prose below the final image without changing card copy',()=>{
 const project=require('../manifest.json').items.find(work=>work.id==='cem');
 assert.ok(project.description.includes('Slide 4 — Earlier Prototype, 2025'));
 const env=environment('https://example.com/?project=cem');
 works.push({...project,src:'assets/videos/CEM.mp4'});
 try {
  router(env,{view:'spatial'});
  const content=env.elements.get('projectContent');
  const description=content.querySelectorAll('p').find(p=>p.className==='full-project-description');
  assert.equal(description.textContent,project.detailDescription);
  assert.ok(!description.textContent.includes('Slide 4'));
  const gallery=content.querySelectorAll('div').find(n=>n['data-layout']==='cem-process');
  const figures=gallery.querySelectorAll('figure');
  assert.equal(figures.length,4);
  assert.equal(figures[0].querySelectorAll('video').length,1);
  assert.equal(figures[3].querySelectorAll('figcaption')[0].textContent,project.detailMediaCaptions['3']);
  assert.ok(!project.detailMediaCaptions['3'].includes('Slide 4'));
 } finally {works.pop();}
});

test('Rorschach keeps the complete overview before the video and all original images in order',()=>{
 const project=require('../manifest.json').items.find(work=>work.id==='stzS77HykKA');
 const env=environment('https://example.com/?project=stzS77HykKA');
 works.push(project);
 try {
  router(env,{view:'spatial'});
  const content=env.elements.get('projectContent');
  const sections=content.querySelectorAll('section');
  assert.equal(sections.length,4);
  const overview=sections[0];
  assert.equal(overview.querySelectorAll('p').find(p=>p.className==='research-text').textContent,project.description);
  assert.equal(project.description.split('\n\n').length,8);
  assert.equal(overview.querySelectorAll('aside').length,1);
  assert.equal(overview.children[0].className,'project-description-section has-metadata');
  assert.equal(overview.children[1].className,'full-project-media');
  assert.equal(overview.querySelectorAll('iframe')[0].src,project.youtube);
  assert.equal(content.querySelectorAll('iframe').length,1);
  assert.deepEqual(content.querySelectorAll('h2').map(h=>[h.children[0].textContent,h.children[1].textContent]),[
   ['01','Perception Beyond the Human'],['02','Deconstructing the Image'],['03','Reconstructing the Image']
  ]);
  assert.deepEqual(content.querySelectorAll('p').filter(p=>p.className==='research-category').map(p=>p.textContent),['Installation','Visual Research','Material Exploration']);
  assert.deepEqual(content.querySelectorAll('img').map(img=>img.src),project.slides.map(src=>'assets/images/'+src));
  assert.equal(sections[2].querySelectorAll('img').length,2);
  assert.equal(content.querySelectorAll('p').filter(p=>p.className==='research-text').length,4);
  assert.equal(sections[1].querySelectorAll('p').find(p=>p.className==='research-text').textContent,project.researchSections[1].text);
 } finally {works.pop();}
});

test('Second Loop unifies the studies and redirects the former Machine Drawing URL',()=>{
 const manifest=require('../manifest.json');
 const project=manifest.items.find(work=>work.id==='second_loop');
 assert.equal(manifest.items.filter(work=>work.id==='second_loop').length,1);
 assert.ok(!manifest.items.some(work=>work.id==='machine_drawing'));
 assert.ok(!manifest.priority.includes('machine_drawing'));
 assert.ok(!manifest.listOrder.includes('machine_drawing'));
 assert.deepEqual(project.aliases,['machine_drawing']);
 for(const requested of ['second_loop','machine_drawing']) {
  const env=environment(`https://example.com/?project=${requested}&keep=1`);
  works.push({...project,src:'assets/images/Second_Loop.jpg'});
  try {
   router(env,{view:'spatial'});
   assert.equal(new URL(location.href).searchParams.get('project'),'second_loop');
   assert.equal(new URL(location.href).searchParams.get('keep'),'1');
   const content=env.elements.get('projectContent');
   const sections=content.querySelectorAll('section');
   assert.equal(sections.length,4);
   assert.equal(content.querySelectorAll('h1')[0].textContent,'Second Loop');
   assert.equal(content.querySelectorAll('p').find(n=>n.className==='full-project-year').textContent,'2026–Present · Ongoing Research');
   assert.equal(sections[0].querySelectorAll('p').find(n=>n.className==='research-text').textContent,project.description);
   assert.ok(project.description.startsWith('If human self-reflection is the first loop'));
   assert.equal(sections[0].querySelectorAll('aside').length,1);
   assert.deepEqual(content.querySelectorAll('h2').map(h=>h.children[1].textContent),['The Second Loop of Perception','Machine Drawing','A Map of Partial Views']);
   assert.deepEqual(content.querySelectorAll('img').map(img=>img.src),['assets/images/Second_Loop.jpg','assets/images/Map.jpg']);
   assert.equal(sections[2].querySelectorAll('video')[0].src,'assets/videos/Machine_Drawing.mp4');
   assert.equal(sections[2].querySelectorAll('video')[0].controls,true);
   assert.equal(sections[3].children.at(-1).textContent,project.researchSections[3].closingText);
   assert.equal(content.querySelectorAll('video').length,1);
  } finally {works.pop();}
 }
});


test('Digital Drift merges three videos and redirects legacy URLs to the corresponding studies',()=>{
 const manifest=require('../manifest.json');
 const project=manifest.items.find(w=>w.id==='partical');
 assert.equal(manifest.items.filter(w=>w.id==='partical').length,1);
 for(const id of ['looking_glass','machine_signal']) {
  assert.ok(!manifest.items.some(w=>w.id===id));
  assert.ok(!manifest.priority.includes(id));
  assert.ok(!manifest.listOrder.includes(id));
 }
 for(const id of ['partical','looking_glass','machine_signal']) {
  const env=environment(`https://example.com/?project=${id}&keep=1`);
  works.push(project);
  try {
   router(env,{view:'spatial'});
   const url=new URL(location.href);
   assert.equal(url.searchParams.get('project'),'partical');
   assert.equal(url.searchParams.get('keep'),'1');
   const content=env.elements.get('projectContent');
   const sections=content.querySelectorAll('section');
   assert.equal(sections.length,4);
   assert.equal(content.querySelectorAll('h1')[0].textContent,'Digital Drift');
   assert.equal(sections[0].querySelectorAll('p').find(n=>n.className==='research-text').textContent,project.description);
   assert.equal(project.description.split('\n\n').length,4);
   assert.equal(sections[0].querySelectorAll('aside').length,1);
   assert.deepEqual(content.querySelectorAll('h2').map(h=>h.children[1].textContent),['Digital Drift','Looking Glass','Machine Signal']);
   assert.deepEqual(content.querySelectorAll('iframe').map(f=>f.src),['53B7VW4O13E','w7qZciGLXOA','siabP6Wx0C0']);
   for(const section of sections.slice(1)) assert.equal(section.querySelectorAll('iframe').length,1);
   if(id!=='partical') {
    assert.equal(url.hash,`#research-${project.aliasSections[id]}`);
    const heading=content.querySelectorAll('h2').find(h=>h.id===url.hash.slice(1));
    assert.equal(heading.scrolledIntoView,true);
   }
  } finally {works.pop();}
 }
});

test('Mood Conductor preserves both studies and redirects the initial prototype URL',()=>{
 const manifest=require('../manifest.json');
 const project=manifest.items.find(w=>w.id==='mood_conductor');
 assert.ok(!manifest.items.some(w=>w.id==='hand_tracking'));
 for(const id of ['mood_conductor','hand_tracking']) {
  const env=environment(`https://example.com/?project=${id}&keep=1`);
  works.push(project);
  try {
   router(env,{view:'spatial'});
   const url=new URL(location.href);
   assert.equal(url.searchParams.get('project'),'mood_conductor');
   assert.equal(url.searchParams.get('keep'),'1');
   const content=env.elements.get('projectContent');
   const sections=content.querySelectorAll('section');
   assert.equal(sections.length,3);
   assert.equal(sections[0].querySelectorAll('aside').length,1);
   assert.equal(sections[0].querySelectorAll('p').find(n=>n.className==='research-text').textContent,project.description);
   assert.deepEqual(content.querySelectorAll('h2').map(h=>h.children[1].textContent),['Conducting Emotion','Sound in Your Hands']);
   assert.deepEqual(content.querySelectorAll('iframe').map(f=>f.src),['UfMzmrSV7N8','g-zxB0aLuqU']);
   if(id==='hand_tracking') {
    assert.equal(url.hash,'#research-sound-in-your-hands');
    assert.equal(content.querySelectorAll('h2').find(h=>h.id===url.hash.slice(1)).scrolledIntoView,true);
   }
  } finally {works.pop();}
 }
});
