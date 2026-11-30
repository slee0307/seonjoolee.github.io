/* Only an explicitly configured public dataset is loaded; no raw local data is bundled. */
(async function () {
  const mount=document.getElementById('dataset');
  try {
    const response=await fetch('manifest.json');
    if(!response.ok) throw new Error('Manifest unavailable');
    const manifest=await response.json();
    const project=manifest.items.find(work=>work.id==='sensing_altadena');
    const data=project.researchSections.find(section=>section.id==='human-sensors').dataset;
    mount.replaceChildren(PortfolioResearch.tableFor({...data,fullDatasetUrl:'',fullViewer:true,pageSize:25},'Sensing Altadena — Human Sensors'));
  } catch(error) {
    mount.textContent='The dataset could not be loaded. Please return to the project page and try again.';
  }
})();
