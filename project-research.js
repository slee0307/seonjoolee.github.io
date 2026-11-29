/* Optional research sections. All prose, media, credits and data come from the manifest. */
(function(root) {
  const text = value => typeof value === 'string' ? value.trim() : '';
  function hasContent(section) {
    return !!(text(section.text) || section.useProjectMedia || section.media?.some(item=>item.src)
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
      let sort=-1, ascending=true, page=0; const pageSize=25;
      const headings=[];
      const draw=()=>{
        const query=search.value.toLowerCase();
        let filtered=rows.filter(row=>row.some(value=>String(value).toLowerCase().includes(query)));
        if(sort>=0) filtered=filtered.slice().sort((a,b)=>String(a[sort]??'').localeCompare(String(b[sort]??''),undefined,{numeric:true})*(ascending?1:-1));
        const pages=Math.max(1,Math.ceil(filtered.length/pageSize)); page=Math.min(page,pages-1);
        body.replaceChildren();
        filtered.slice(page*pageSize,(page+1)*pageSize).forEach(row=>{
          const tr=el('tr'); columns.forEach((_,i)=>tr.appendChild(el('td','',String(row[i]??'')))); body.appendChild(tr);
        });
        headings.forEach((th,i)=>th.setAttribute('aria-sort',sort===i ? ascending?'ascending':'descending' : 'none'));
        status.textContent=filtered.length ? `${page*pageSize+1}–${Math.min((page+1)*pageSize,filtered.length)} of ${filtered.length} rows` : 'No matching rows.';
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
    for(const section of work.researchSections.filter(section => work.showEmptyResearchSections || hasContent({...section, useProjectMedia:section.useProjectMedia && primaryMedia.length > 0}))) {
      const node=el('section','research-section');
      const heading=el('h2'); heading.id=`research-${section.id}`; node.setAttribute('aria-labelledby',heading.id);
      heading.appendChild(el('span','research-number',section.number)); heading.appendChild(el('span','',section.title));
      const prose=el('div','project-prose'); prose.appendChild(heading);
      if(text(section.text)) prose.appendChild(el('p','research-text',section.text));
      const layout=el('div','project-description-section');
      if(metadata && !placedMetadata) { layout.className+=' has-metadata'; layout.appendChild(metadata); placedMetadata=true; }
      layout.appendChild(prose); node.appendChild(layout);
      const media=[...(section.useProjectMedia ? primaryMedia : []), ...(section.media || []).filter(item=>item.src)];
      if(media.length) node.appendChild(renderMedia(media,section.title));
      if(section.dataset) node.appendChild(tableFor(section.dataset,section.title));
      if(section.visualization?.src) {
        const stage=el('div','research-visualization');
        const frame=el('iframe'); frame.src=section.visualization.src; frame.title=section.visualization.title || section.title;
        frame.loading='lazy'; frame.allowFullscreen=true;
        frame.setAttribute('sandbox','allow-scripts allow-same-origin');
        stage.appendChild(frame);
        const actions=el('div','research-table-controls');
        if(stage.requestFullscreen) {
          const button=el('button','','View fullscreen'); button.type='button';
          button.addEventListener('click',()=>stage.requestFullscreen().catch(()=>{})); actions.appendChild(button);
        }
        const open=el('a','research-link','Open visualization ↗'); open.href=section.visualization.src; open.target='_blank'; open.rel='noopener'; actions.appendChild(open);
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
