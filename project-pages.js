/* Shared media ordering and static-host-friendly project navigation. */
(function (root) {
  // Completed projects retain their existing year; ongoing projects share one label.
  function projectDateLabel(work) {
    if (work.dateLabel) return work.dateLabel;
    const year = work.year ? String(work.year) : '';
    return work.status === 'ongoing'
      ? `${year ? year + '–Present · ' : ''}Ongoing Project`
      : year;
  }
  function mediaFor(work, youtubeId) {
    const media = [];
    if ((work.type === 'image' || work.type === 'pdf') && work.src) media.push({type:work.type, src:work.src});
    else if (youtubeId(work.youtube)) media.push({type:'youtube', src:work.youtube});
    else if (work.src) media.push({type:'video', src:work.src});
    for (const src of work.slides || []) media.push({type:'image', src});
    return media;
  }
  function featureFor(work) {
    if (!work.feature) return null;
    const feature = document.createElement('section');
    feature.className = 'project-feature';
    const heading = document.createElement('strong');
    heading.textContent = work.feature.heading;
    const paragraph = document.createElement('p');
    const title = document.createElement('em');
    title.textContent = work.feature.workTitle;
    paragraph.append(title, document.createTextNode(work.feature.text));
    const link = document.createElement('a');
    link.href = work.feature.url;
    link.textContent = work.feature.linkText;
    feature.append(heading, paragraph, link);
    return feature;
  }
  // Optional manifest metadata; unknown keys (including year) are not rendered.
  function metadataFor(work) {
    const fields = [
      ['program', 'Program'], ['collaboratingInstitutions', 'Collaborating Institutions'],
      ['medium', 'Medium'], ['materials', 'Materials'], ['hardware', 'Hardware'],
      ['softwareCode', 'Software'], ['technologies', 'Technologies'],
      ['aiModelDataset', 'AI Model & Dataset'],
      ['dimensions', 'Dimensions'], ['role', 'Role'], ['organization', 'Organization'], ['collaborators', 'Collaborators']
    ];
    const entries = fields.map(([key, label]) => {
      const value = work.metadata?.[key];
      return [label, typeof value === 'string' ? value.trim() : ''];
    }).filter(([, value]) => value);
    if (!entries.length) return null;
    const sidebar = document.createElement('aside');
    sidebar.className = 'project-metadata';
    sidebar.setAttribute('aria-label', 'Project details');
    const list = document.createElement('dl');
    for (const [label, value] of entries) {
      const group = document.createElement('div');
      const term = document.createElement('dt');
      term.textContent = label;
      const detail = document.createElement('dd');
      detail.textContent = value;
      group.appendChild(term);
      group.appendChild(detail);
      list.appendChild(group);
    }
    sidebar.appendChild(list);
    return sidebar;
  }
  function projectURL(id, href) {
    const url = new URL(href);
    if (id) url.searchParams.set('project', id);
    else url.searchParams.delete('project');
    url.hash = '';
    return url.pathname + url.search;
  }
  function mediaGallery(slides, title, embed, layout, imageHeading) {
        const gallery = document.createElement('div');
        gallery.className = 'full-project-media';
        if (layout) gallery.setAttribute('data-layout', layout);
        slides.forEach((slide, index) => {
          if (imageHeading && index === 1) {
            const heading = document.createElement('h2');
            heading.className = 'project-image-heading';
            heading.textContent = imageHeading;
            gallery.appendChild(heading);
          }
          const figure = document.createElement('figure');
          if (slide.type === 'image') {
            const image = document.createElement('img');
            image.src = slide.src;
            image.alt = slide.alt || `${title} — image ${index + 1}`;
            image.loading = 'lazy';
            if (slide.enlarge) {
              const trigger = document.createElement('button');
              trigger.type = 'button';
              trigger.className = 'research-enlarge';
              trigger.setAttribute('aria-label', `Enlarge ${image.alt}`);
              trigger.appendChild(image);
              const dialog = document.createElement('dialog');
              dialog.className = 'research-lightbox';
              dialog.setAttribute('aria-label', image.alt);
              const close = document.createElement('button');
              close.type = 'button';
              close.textContent = 'Close (Esc)';
              const enlarged = document.createElement('img');
              enlarged.src = slide.src;
              enlarged.alt = image.alt;
              dialog.appendChild(close);
              dialog.appendChild(enlarged);
              trigger.addEventListener('click', () => dialog.showModal());
              close.addEventListener('click', () => dialog.close());
              dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
              figure.appendChild(trigger);
              figure.appendChild(dialog);
            } else figure.appendChild(image);
          } else if (slide.type === 'video') {
            const video = document.createElement('video');
            video.src = slide.src;
            video.controls = true;
            video.playsInline = true;
            video.preload = 'metadata';
            figure.appendChild(video);
          } else {
            const frame = document.createElement('iframe');
            frame.title = `${title} — ${slide.type === 'pdf' ? 'PDF' : 'video'}`;
            frame.loading = 'lazy';
            if (slide.type === 'youtube') {
              frame.src = embed(slide.src).replace('autoplay=1', 'autoplay=0');
              frame.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';
              frame.allowFullscreen = true;
              frame.referrerPolicy = 'strict-origin-when-cross-origin';
            } else {
              frame.src = encodeURI(slide.src);
              frame.className = 'full-project-pdf';
            }
            figure.appendChild(frame);
            if (slide.type === 'pdf') {
              const pdf = document.createElement('a');
              pdf.href = encodeURI(slide.src);
              pdf.textContent = 'Read PDF ↗';
              figure.appendChild(pdf);
            }
          }
          if (slide.caption) {
            const caption = document.createElement('figcaption');
            caption.className = 'research-caption';
            caption.textContent = slide.caption;
            figure.appendChild(caption);
          }
          gallery.appendChild(figure);
        });
        return gallery;

  }
  function create({works, getGallery, restoreGallery, enter, leave, media, embed}) {
    const page = document.getElementById('projectPage');
    const content = document.getElementById('projectContent');
    const back = document.getElementById('backToWorks');
    const initialTitle = document.title;
    let currentId = null;
    let restoring = false;
    let scrollSaveTimer;
    history.scrollRestoration = 'manual';
    const urlFor = id => projectURL(id, location.href);
    const currentProject = () => new URL(location.href).searchParams.get('project');
    const stateFor = (gallery, scroll = 0) => ({portfolio:true, gallery, projectScroll:scroll});
    if (!history.state?.portfolio) history.replaceState(stateFor(getGallery()), '', location.href);
    function save() {
      if (restoring) return;
      const state = history.state || stateFor(getGallery());
      history.replaceState(stateFor(currentId ? state.gallery : getGallery(), currentId ? page.scrollTop : 0), '', location.href);
    }
    function link(text, id, className) {
      const a = document.createElement('a');
      a.textContent = text;
      a.href = urlFor(id);
      if (className) a.className = className;
      a.addEventListener('click', event => {
        if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        navigate(id);
      });
      return a;
    }
    function render() {
      clearTimeout(scrollSaveTimer);
      restoring = true;
      let id = currentProject();
      const work = works.find(work => work.id === id) || works.find(work => work.aliases?.includes(id));
      const aliasSection = work?.aliasSections?.[id];
      if (work && id !== work.id) {
        id = work.id;
        history.replaceState(history.state, '', urlFor(id) + (aliasSection ? `#research-${aliasSection}` : ''));
      }
      // Stop media before removing a page, including on browser back/forward.
      page.querySelectorAll('video').forEach(video => video.pause());
      page.querySelectorAll('iframe').forEach(frame => frame.removeAttribute('src'));
      content.replaceChildren();
      currentId = id;
      if (!id) {
        page.hidden = true;
        leave();
        restoreGallery(history.state?.gallery);
        document.title = initialTitle;
        restoring = false;
        return;
      }
      enter();
      page.hidden = false;
      back.href = urlFor(null);
      const article = document.createElement('article');
      const title = document.createElement('h1');
      title.tabIndex = -1;
      title.textContent = work ? work.title : 'Project not found';
      article.appendChild(title);
      document.title = `${title.textContent} — Seonjoo Lee`;
      if (work) {
        if (work.subtitle) {
          const subtitle = document.createElement('p');
          subtitle.className = 'full-project-subtitle';
          subtitle.textContent = work.subtitle;
          article.appendChild(subtitle);
        }
        if (projectDateLabel(work)) {
          const year = document.createElement('p');
          year.className = 'full-project-year';
          year.textContent = projectDateLabel(work);
          article.appendChild(year);
        }
        if (Array.isArray(work.researchSections)) {
          const research = typeof module !== 'undefined' && module.exports ? require('./project-research.js') : root.PortfolioResearch;
          article.appendChild(research.render(work, metadataFor(work), (slides, title, layout) => mediaGallery(slides, title, embed, layout), media(work)));
        } else {
        const description = document.createElement('p');
        description.className = 'full-project-description';
        description.textContent = work.detailDescription ?? work.description;
        const section = document.createElement('div');
        section.className = 'project-description-section';
        const prose = document.createElement('div');
        prose.className = 'project-prose';
        if (description.textContent) prose.appendChild(description);
        const feature = featureFor(work);
        if (feature) prose.appendChild(feature);
        const metadata = metadataFor(work);
        if (metadata) {
          section.className += ' has-metadata';
          // Metadata first in reading order on mobile; placed right via desktop grid.
          section.appendChild(metadata);
        }
        section.appendChild(prose);
        article.appendChild(section);
        if (work.beforeMedia) {
          const feature = document.createElement('section');
          feature.className = 'project-collection';
          const label = document.createElement('p');
          label.className = 'collection-label';
          label.textContent = work.beforeMedia.category;
          const heading = document.createElement('h2');
          heading.textContent = work.beforeMedia.title;
          const copy = document.createElement('p');
          copy.className = 'full-project-description';
          copy.textContent = work.beforeMedia.text;
          feature.appendChild(label);
          feature.appendChild(heading);
          feature.appendChild(copy);
          feature.appendChild(mediaGallery(work.beforeMedia.media,work.beforeMedia.title,embed,'collection-pair'));
          article.appendChild(feature);
        }
        if (work.mediaHeading) {
          const header = document.createElement('header');
          header.className = 'project-collection project-media-heading';
          const label = document.createElement('p');
          label.className = 'collection-label';
          label.textContent = work.mediaHeading.category;
          const heading = document.createElement('h2');
          heading.textContent = work.mediaHeading.title;
          header.appendChild(label);
          header.appendChild(heading);
          article.appendChild(header);
        }
        const slides = media(work).map((slide,index)=>work.detailMediaCaptions?.[index]
          ? {...slide,caption:work.detailMediaCaptions[index]} : slide);
        if (slides.length) article.appendChild(mediaGallery(slides, work.title, embed, work.mediaLayout, work.imageHeading));
        if (work.mediaCaption) {
          const caption = document.createElement('p');
          caption.className = 'full-project-description';
          const emphasis = document.createElement('strong');
          emphasis.textContent = work.mediaCaption;
          caption.appendChild(emphasis);
          article.appendChild(caption);
        }
        }
        const nav = document.createElement('nav');
        nav.className = 'project-pagination';
        nav.setAttribute('aria-label', 'Project navigation');
        const index = works.indexOf(work);
        if (index > 0) nav.appendChild(link(`← Previous Project · ${works[index - 1].title}`, works[index - 1].id));
        if (index < works.length - 1) nav.appendChild(link(`Next Project · ${works[index + 1].title} →`, works[index + 1].id, 'next-project'));
        article.appendChild(nav);
      }
      content.appendChild(article);
      title.focus({preventScroll:true});
      page.scrollTop = history.state?.projectScroll || 0;
      const sectionId = aliasSection || (work?.aliasSections && Object.values(work.aliasSections).find(section => new URL(location.href).hash === `#research-${section}`));
      if (sectionId) {
        const heading = Array.from(article.querySelectorAll('h2')).find(node => node.id === `research-${sectionId}`);
        if (heading) {
          heading.tabIndex = -1;
          heading.scrollIntoView({block:'start'});
          heading.focus({preventScroll:true});
        }
      }
      restoring = false;
    }
    function navigate(id) {
      save();
      const gallery = history.state?.gallery || getGallery();
      history.pushState(stateFor(gallery), '', urlFor(id));
      render();
    }
    back.addEventListener('click', event => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      navigate(null);
    });
    page.addEventListener('scroll', () => {
      clearTimeout(scrollSaveTimer);
      scrollSaveTimer = setTimeout(save, 150);
    }, {passive:true});
    window.addEventListener('pagehide', save);
    window.addEventListener('popstate', render);
    render();
    return {open:navigate, urlFor};
  }
  const api = {projectDateLabel, mediaFor, featureFor, metadataFor, projectURL, create};
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.PortfolioPages = api;
})(globalThis);
