/* Optional research sections. All prose, media, credits and data come from the manifest. */
(function(root) {
  const text = value => typeof value === 'string' ? value.trim() : '';
  function hasContent(section) {
    return !!(text(section.text) || section.blocks?.length || section.systemDiagram || section.useProjectMedia || section.media?.some(item=>item.src)
      || section.dataset?.csv || section.dataset?.fullDatasetUrl || section.dataset?.rows?.length || text(section.dataset?.introduction)
      || text(section.dataset?.source) || text(section.dataset?.methodology) || section.visualization?.src);
  }
  // RFC-style quoted CSV fields, including commas, escaped quotes and multiline observations.
  function parseCSV(input) {
    const rows=[]; let row=[], field='', quoted=false;
    const source=input.replace(/^\uFEFF/,'');
    for(let i=0;i<source.length;i++) {
      const char=source[i];
      if(char==='"') {
        if(quoted && source[i+1]==='"') { field+='"'; i++; }
        else if(quoted || field==='') quoted=!quoted;
        else field+=char;
      } else if(char===',' && !quoted) { row.push(field); field=''; }
      else if((char==='\n'||char==='\r') && !quoted) {
        if(char==='\r' && source[i+1]==='\n') i++;
        row.push(field); if(row.some(value=>value.trim())) rows.push(row);
        row=[]; field='';
      } else field+=char;
    }
    if(quoted) throw new Error('Unclosed CSV field');
    row.push(field); if(row.some(value=>value.trim())) rows.push(row);
    const columns=rows.shift() || [];
    return {columns, rows:rows.map(row=>columns.map((_,i)=>row[i] || ''))};
  }
  function el(tag, className, value) {
    const node=document.createElement(tag);
    if(className) node.className=className;
    if(value) node.textContent=value;
    return node;
  }
  function tableFor(data, title) {
    const wrapper=el('div','research-dataset');
    if(text(data.introduction)) wrapper.appendChild(el('p','research-text',data.introduction));
    const mount=el('div'); wrapper.appendChild(mount);
    function table({columns,rows}) {
      if(!columns?.length || !rows?.length) { mount.appendChild(el('p','research-caption','No dataset rows available.')); return; }
      const search=el('input'); search.type='search'; search.placeholder='Search dataset'; search.setAttribute('aria-label',`Search ${title} dataset`);
      const scroll=el('div','research-table-scroll'); scroll.tabIndex=0; scroll.setAttribute('role','region'); scroll.setAttribute('aria-label',`${title} dataset`);
      const grid=el('table'); const caption=el('caption','research-caption',title); grid.appendChild(caption);
      const head=el('thead'), header=el('tr'), body=el('tbody');
      const status=el('p','research-caption'); status.setAttribute('aria-live','polite');
      const paging=el('div','research-table-controls'); const previous=el('button','','Previous rows'), next=el('button','','Next rows');
      previous.type=next.type='button'; paging.appendChild(previous); paging.appendChild(next);
      let sort=-1, ascending=true, page=0; const pageSize=data.pageSize || 25;
      let filterColumn=-1, filterValue='';
      const visible=columns.map(()=>true);
      let filterSelect;
      if(data.fullViewer) {
        const controls=el('div','dataset-filters');
        const columnLabel=el('label','','Filter column');
        const columnSelect=el('select');
        const all=el('option','','All columns'); all.value='-1'; columnSelect.appendChild(all);
        columns.forEach((name,i)=>{const option=el('option','',name);option.value=String(i);columnSelect.appendChild(option);});
        columnLabel.appendChild(columnSelect);
        const valueLabel=el('label','','Filter value'); filterSelect=el('select');
        valueLabel.appendChild(filterSelect);
        const populate=()=>{
          filterSelect.replaceChildren();
          const allValues=el('option','','All values');allValues.value='';filterSelect.appendChild(allValues);
          if(filterColumn>=0) [...new Set(rows.map(row=>String(row[filterColumn]??'')))].sort().forEach(value=>{
            const option=el('option','',value || '(Empty)');option.value=JSON.stringify(value);filterSelect.appendChild(option);
          });
          filterSelect.disabled=filterColumn<0;
        };
        columnSelect.addEventListener('change',()=>{filterColumn=Number(columnSelect.value);filterValue='';page=0;populate();draw();});
        filterSelect.addEventListener('change',()=>{filterValue=filterSelect.value;page=0;draw();});populate();
        controls.appendChild(columnLabel);controls.appendChild(valueLabel);
        const visibility=el('details','dataset-columns');visibility.appendChild(el('summary','','Visible columns'));
        columns.forEach((name,i)=>{
          const label=el('label'); const checkbox=el('input');checkbox.type='checkbox';checkbox.checked=true;
          checkbox.addEventListener('change',()=>{visible[i]=checkbox.checked;draw();});
          label.appendChild(checkbox);label.appendChild(el('span','',name));visibility.appendChild(label);
        });
        controls.appendChild(visibility);mount.appendChild(controls);
      }
      const headings=[];
      const draw=()=>{
        const query=search.value.toLowerCase();
        let filtered=rows.filter(row=>row.some(value=>String(value).toLowerCase().includes(query)));
        if(filterColumn>=0 && filterValue!=='') filtered=filtered.filter(row=>String(row[filterColumn]??'')===JSON.parse(filterValue));
        if(sort>=0) filtered=filtered.slice().sort((a,b)=>String(a[sort]??'').localeCompare(String(b[sort]??''),undefined,{numeric:true})*(ascending?1:-1));
        const pages=Math.max(1,Math.ceil(filtered.length/pageSize)); page=Math.min(page,pages-1);
        body.replaceChildren();
        filtered.slice(page*pageSize,(page+1)*pageSize).forEach(row=>{
          const tr=el('tr'); columns.forEach((_,i)=>{const cell=el('td','',String(row[i]??''));cell.hidden=!visible[i];tr.appendChild(cell);}); body.appendChild(tr);
        });
        headings.forEach((th,i)=>{th.hidden=!visible[i];th.setAttribute('aria-sort',sort===i ? ascending?'ascending':'descending' : 'none');});
        status.textContent=filtered.length ? `${page*pageSize+1}–${Math.min((page+1)*pageSize,filtered.length)} of ${filtered.length} rows` : 'No matching rows.';
        if(data.fullViewer || data.pageSize) status.textContent+=` · ${rows.length} records in dataset`;
        previous.disabled=page===0; next.disabled=page>=pages-1;
      };
      columns.forEach((label,index)=>{
        const th=el('th'); th.scope='col'; headings.push(th);
        const button=el('button','',String(label)); button.type='button'; button.setAttribute('aria-label',`Sort by ${label}`);
        button.addEventListener('click',()=>{ascending=sort===index?!ascending:true; sort=index; page=0; draw();});
        th.appendChild(button); header.appendChild(th);
      });
      head.appendChild(header); grid.appendChild(head); grid.appendChild(body); scroll.appendChild(grid);
      mount.appendChild(search); mount.appendChild(scroll); mount.appendChild(status); mount.appendChild(paging);
      search.addEventListener('input',()=>{page=0;draw();}); previous.addEventListener('click',()=>{page--;draw();}); next.addEventListener('click',()=>{page++;draw();}); draw();
    }
    if(data.csv) {
      const loading=el('p','research-caption','Loading dataset…'); mount.appendChild(loading);
      fetch(data.csv).then(response=>{if(!response.ok) throw new Error('Dataset unavailable'); return response.text();})
        .then(csv=>{const parsed=parseCSV(csv);mount.replaceChildren();table(parsed);})
        .catch(()=>{mount.replaceChildren(el('p','research-caption','The dataset could not be loaded. Please use the full dataset link.'));});
    } else if(data.rows?.length) table(data);
    else if(data.fullDatasetUrl || data.fullViewer) mount.appendChild(el('p','research-caption','The dataset is not yet available for public viewing.'));
    if(data.fullDatasetUrl || data.csv) {
      const link=el('a','research-link','View Full Dataset'); link.href=data.fullDatasetUrl || data.csv; wrapper.appendChild(link);
    }
    for(const [key,label] of [['source','Dataset source'],['methodology','Collection methodology']]) {
      if(text(data[key])) { wrapper.appendChild(el('h3','',label)); wrapper.appendChild(el('p','research-text',data[key])); }
    }
    return wrapper;
  }
  function render(work, metadata, renderMedia, primaryMedia) {
    const wrapper=el('div','project-research'); let placedMetadata=false;
    if (work.id === 'lunar_hud') wrapper.className+=' lunar-research';
    if (work.id === 'sensing_altadena') wrapper.className+=' altadena-research';
    if (work.id === 'stzS77HykKA') wrapper.className+=' rorschach-research';
    if (work.id === 'second_loop') wrapper.className+=' second-loop-research';
    if (work.id === 'partical') wrapper.className+=' digital-drift-research';
    if (work.id === 'mood_conductor') wrapper.className+=' mood-conductor-research';
    for(const section of work.researchSections.filter(section => work.showEmptyResearchSections || hasContent({...section, useProjectMedia:section.useProjectMedia && primaryMedia.length > 0}))) {
      if(section.phaseLabel) wrapper.appendChild(el('p','research-phase',section.phaseLabel));
      const node=el('section','research-section');
      const prose=el('div','project-prose');
      if (section.category) prose.appendChild(el('p','research-category',section.category));
      if (!section.hideHeading) {
        const heading=el('h2'); heading.id=`research-${section.id}`; node.setAttribute('aria-labelledby',heading.id);
        heading.appendChild(el('span','research-number',section.number)); heading.appendChild(el('span','',section.title));
        prose.appendChild(heading);
      }
      if(text(section.contextText)) prose.appendChild(el('p','research-caption',section.contextText));
      if(text(section.text)) {
        if(section.emphasizedParagraphs?.length) {
          for(const paragraph of section.text.split('\n\n')) {
            const copy=el('p','research-text');
            if(section.emphasizedParagraphs.includes(paragraph)) copy.appendChild(el('strong','',paragraph));
            else copy.textContent=paragraph;
            prose.appendChild(copy);
          }
        } else prose.appendChild(el('p','research-text',section.text));
      }
      const layout=el('div','project-description-section');
      if(metadata && !placedMetadata) { layout.className+=' has-metadata'; layout.appendChild(metadata); placedMetadata=true; }
      layout.appendChild(prose); node.appendChild(layout);
      const media=[...(section.useProjectMedia ? primaryMedia : []), ...(section.media || []).filter(item=>item.src)];
      if(media.length) node.appendChild(renderMedia(media,section.title,section.mediaLayout));
      if(section.conceptDiagram) {
        const concept=section.conceptDiagram;
        const figure=el('figure','research-concept');
        const title=el('h3','',concept.title);title.id=`${work.id}-${section.id}-concept`;
        figure.appendChild(title);
        const svgNode=(tag,attributes={},value)=>{
          const element=document.createElementNS('http://www.w3.org/2000/svg',tag);
          for(const [key,value] of Object.entries(attributes)) element.setAttribute(key,String(value));
          if(value) element.textContent=value;
          return element;
        };
        const svg=svgNode('svg',{viewBox:'0 0 480 470',role:'img','aria-labelledby':title.id});
        svg.appendChild(svgNode('desc',{},'Proposed early-stage application concept: resident photographs or scans feed a physics-informed visualization for interactive inspection. This does not measure actual contamination.'));
        concept.nodes.forEach((item,index)=>{
          const y=10+index*170;
          svg.appendChild(svgNode('rect',{x:20,y,width:440,height:120,rx:7,class:'concept-node'}));
          svg.appendChild(svgNode('text',{x:240,y:y+35,'text-anchor':'middle',class:'concept-main'},item.title));
          item.lines.forEach((line,i)=>svg.appendChild(svgNode('text',{x:240,y:y+68+i*27,'text-anchor':'middle',class:'concept-secondary'},line)));
          if(index<concept.nodes.length-1) svg.appendChild(svgNode('path',{d:`M240 ${y+120} V${y+160} M235 ${y+154} L240 ${y+160} L245 ${y+154}`,class:'concept-line'}));
        });
        figure.appendChild(svg);
        figure.appendChild(el('figcaption','research-caption',concept.caption));
        node.appendChild(figure);
      }
      if(section.references?.length) {
        const references=el('div','research-references');
        references.appendChild(el('h3','','Research References'));
        for(const reference of section.references) {
          const entry=el('div');entry.appendChild(el('p','research-category',reference.category));
          entry.appendChild(el('p','research-text',reference.citation));
          const link=el('a','research-link',reference.label);link.href=reference.url;link.target='_blank';link.rel='noopener noreferrer';entry.appendChild(link);references.appendChild(entry);
        }
        node.appendChild(references);
      }
      if(section.systemDiagram) {
        const diagram=el('figure','lunar-system');
        diagram.setAttribute('aria-label','Foot sensors and lunar terrain data feed Unity. Unity produces sound; haptic feedback remains under exploration.');
        const svgNode=(tag,attributes={},value)=>{
          const element=document.createElementNS('http://www.w3.org/2000/svg',tag);
          for(const [key,value] of Object.entries(attributes)) element.setAttribute(key,String(value));
          if(value) element.textContent=value;
          return element;
        };
        const svg=svgNode('svg',{viewBox:'0 0 600 480',role:'img','aria-labelledby':'lunar-flow-title lunar-flow-description'});
        svg.appendChild(svgNode('title',{id:'lunar-flow-title'},'From Physical Data to Sensory Experience'));
        svg.appendChild(svgNode('desc',{id:'lunar-flow-description'},'Body: foot sensors measure pressure and impact. Environment: lunar terrain data provides elevation and slope. Both feed Unity for data processing and mapping. Sound uses volume and pitch. Haptic feedback remains under exploration, shown with dashed lines.'));
        const line=(d,dashed=false)=>svg.appendChild(svgNode('path',{d,class:dashed?'flow-line flow-exploration':'flow-line'}));
        // Orthogonal input merger and output branches; arrowheads stay solid for clarity.
        line('M140 140 V172 H460 V140 M300 172 V200');
        line('M295 194 L300 200 L305 194');
        line('M300 305 V334 H140 V365');
        line('M135 359 L140 365 L145 359');
        line('M300 334 H460 V365',true);
        line('M455 359 L460 365 L465 359');
        const label=(x,y,value,className)=>svg.appendChild(svgNode('text',{x,y,'text-anchor':'middle',class:className},value));
        const box=(x,y,main,secondary,exploration=false)=>{
          svg.appendChild(svgNode('rect',{x,y,width:260,height:100,rx:7,class:exploration?'flow-node flow-exploration':'flow-node'}));
          label(x+130,y+38,main,'flow-main');
          for(const [i,part] of secondary.entries()) label(x+130,y+66+i*23,part,'flow-secondary');
        };
        label(140,23,'BODY','flow-category');
        label(460,23,'ENVIRONMENT','flow-category');
        box(10,40,'Foot Sensors',['Pressure · Impact']);
        box(330,40,'Lunar Terrain Data',['Elevation · Slope']);
        box(170,205,'Unity',['Data Processing','& Mapping']);
        box(10,370,'Sound',['Volume · Pitch']);
        box(330,370,'Haptic Feedback',['Under Exploration'],true);
        diagram.appendChild(svg);
        const legend=el('figcaption','lunar-system-legend');
        for(const [className,label] of [['current','Current prototype'],['exploration','Under exploration']]) {
          const item=el('span');
          const sample=el('i',className); sample.setAttribute('aria-hidden','true');
          item.appendChild(sample); item.appendChild(el('span','',label)); legend.appendChild(item);
        }
        diagram.appendChild(legend);
        node.appendChild(diagram);
      }
      if(section.mappings?.length) {
        const group=el('div','lunar-mapping-group');
        if(section.mappingHeading) group.appendChild(el('h3','lunar-mapping-heading',section.mappingHeading));
        if(section.mappingNote) group.appendChild(el('p','research-caption',section.mappingNote));
        const mappings=el('dl','lunar-mappings');
        for(const mapping of section.mappings) {
          const row=el('div');
          row.appendChild(el('dt','',mapping.input));
          const output=el('dd');
          const arrow=el('span','mapping-arrow','→'); arrow.setAttribute('aria-hidden','true');
          output.appendChild(arrow); output.appendChild(el('span','',mapping.output));
          row.appendChild(output);
          mappings.appendChild(row);
        }
        group.appendChild(mappings);
        node.appendChild(group);
      }
      const blockContainer=section.blocksLayout ? el('div','research-blocks '+section.blocksLayout) : node;
      if(blockContainer!==node) node.appendChild(blockContainer);
      for(const block of section.blocks || []) {
        const group=el('div',block.media?.length ? 'research-block has-media' : 'research-block');
        const copy=el('div');
        copy.appendChild(el('h3','',block.title));
        copy.appendChild(el('p','research-text',block.text));
        group.appendChild(copy);
        if(block.media?.length) group.appendChild(renderMedia(block.media,block.title));
        blockContainer.appendChild(group);
      }
      if(section.closingText) node.appendChild(el('p','research-text',section.closingText));
      for(const item of section.links || []) {
        const link=el('a','research-link',item.label);link.href=item.url;link.target='_blank';link.rel='noopener';node.appendChild(link);
      }
      if(section.dataset) node.appendChild(tableFor(section.dataset,section.title));
      if(section.visualization?.src) {
        const stage=el('div','research-visualization');
        const frame=el('iframe'); frame.src=section.visualization.src; frame.title=section.visualization.title || section.title;
        frame.loading='lazy'; frame.allowFullscreen=true;
        frame.setAttribute('sandbox','allow-scripts allow-same-origin');
        stage.appendChild(frame);
        const actions=el('div','research-table-controls');
        if(section.visualization.activationRequired) {
          stage.className+=' research-visualization-activated';
          const toggle=el('button'); toggle.type='button';
          const hint=el('p','research-caption','Activate to explore here, or launch the visualization in a separate tab. Turn interaction off to resume page scrolling over the visualization.');
          hint.id=`${work.id}-${section.id}-interaction-help`;
          toggle.setAttribute('aria-describedby',hint.id);
          frame.id=`${work.id}-${section.id}-frame`;
          toggle.setAttribute('aria-controls',frame.id);
          let active=false;
          const update=()=>{
            stage.setAttribute('data-active',String(active));
            frame.inert=!active;frame.tabIndex=active?0:-1;
            toggle.textContent=active?'Return to page scrolling':'Interact with visualization';
            toggle.setAttribute('aria-pressed',String(active));
          };
          toggle.addEventListener('click',()=>{active=!active;update();});update();
          actions.appendChild(toggle);node.appendChild(hint);
        }
        if(stage.requestFullscreen) {
          const button=el('button','','View fullscreen'); button.type='button';
          button.addEventListener('click',()=>stage.requestFullscreen().catch(()=>{})); actions.appendChild(button);
        }
        const open=el('a','research-link',section.visualization.linkLabel || 'Open visualization ↗'); open.href=section.visualization.src; open.target='_blank'; open.rel='noopener'; actions.appendChild(open);
        node.appendChild(actions); node.appendChild(stage);
        if(section.visualization.caption) node.appendChild(el('p','research-caption',section.visualization.caption));
      }
      wrapper.appendChild(node);
    }
    if(metadata && !placedMetadata) wrapper.appendChild(metadata);
    return wrapper;
  }
  const api={hasContent,parseCSV,render,tableFor};
  if(typeof module!=='undefined' && module.exports) module.exports=api; else root.PortfolioResearch=api;
})(globalThis);
