(() => {
  const $ = id => document.getElementById(id);
  const palette = ['#2c7653','#ed835c','#5b83bf','#b47ec0','#c7a44f','#6ba7a3','#dc778b','#8178b6','#83a84f','#d8985a','#567e86','#ab8e74','#6090d3','#b36f55','#798c71','#ba789e'];
  const escapeHTML = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const num = v => typeof v === 'number' && Number.isFinite(v) ? v : null;
  const format = (v, digits=2) => v == null ? '—' : v.toLocaleString(undefined,{maximumFractionDigits:digits});
  const money = v => v == null ? '—' : '$' + format(v, 4);
  let data=[], selected=new Set(), providers=[], colors={}, toggleGroups=new Map(), page=1, sortKey='index', sortDir=-1, chartReady=false;
  const pageSize=25;
  function normalize(x,i){const index=num(x.evaluations?.artificial_analysis_intelligence_index),cost=num(x.artificial_analysis_intelligence_index_cost?.cost_per_task?.total_cost),output=num(x.pricing?.price_1m_output_tokens);return {id:String(i),name:x.name || 'Unnamed model',provider:x.model_creator?.name || 'Unknown',date:x.release_date || null,index,cost,input:num(x.pricing?.price_1m_input_tokens),output,intelligencePerCost:index!==null && cost>0 ? num(index/cost) : null,intelligencePerOutput:index!==null && output>0 ? num(index/output) : null,speed:num(x.performance?.median_output_tokens_per_second),ttft:num(x.performance?.median_time_to_first_token_seconds)};}
  const matches = x => {const q=$('search').value.trim().toLowerCase();return !q || (x.name+' '+x.provider).toLowerCase().includes(q)};
  const inRange = (value, minId, maxId) => {const min=$(minId).valueAsNumber,max=$(maxId).valueAsNumber,hasMin=Number.isFinite(min),hasMax=Number.isFinite(max);return !(hasMin||hasMax) || (value!==null && (!hasMin||value>=min) && (!hasMax||value<=max));};
  const visible = () => data.filter(x => selected.has(x.id) && inRange(x.index,'index-min','index-max') && inRange(x.output,'output-min','output-max'));
  function renderFilters(){
    const q=$('search').value.trim().toLowerCase();
    const shownProviders=providers.filter(p => !q || p.toLowerCase().includes(q) || data.some(x=>x.provider===p && x.name.toLowerCase().includes(q)));
    $('providers').innerHTML=shownProviders.map(p=>{const group=data.filter(x=>x.provider===p), n=group.filter(x=>selected.has(x.id)).length;return `<label class="check-row"><input type="checkbox" data-provider="${escapeHTML(p)}" ${n===group.length?'checked':''} ${n>0&&n<group.length?'data-partial="true"':''}><span class="name">${escapeHTML(p)}</span><span class="count">${n}/${group.length}</span></label>`}).join('') || '<div class="empty-list">No providers found.</div>';
    $('providers').querySelectorAll('[data-partial]').forEach(el=>el.indeterminate=true);
    const modelGroups=new Map();
    data.forEach(x=>{const base=x.name.replace(/\s*\([^()]*\)\s*$/,'').trim();const key=`${x.provider}\u0000${base}`;if(!modelGroups.has(key))modelGroups.set(key,{base,models:[]});modelGroups.get(key).models.push(x)});
    let groupId=0;toggleGroups=new Map();
    const html=[];
    for(const group of modelGroups.values()){
      const groupMatches=group.models.some(matches);
      if(!groupMatches)continue;
      const hasVariants=group.models.length>1&&group.models.some(x=>/\s*\([^()]*\)\s*$/.test(x.name))&&new Set(group.models.map(x=>x.name)).size>1;
      if(hasVariants){
        const visibleModels=group.models, selectedInGroup=visibleModels.filter(x=>selected.has(x.id)).length, id=groupId++;
        html.push(`<div class="model-group"><div class="model-group-head"><span class="model-group-name" title="${escapeHTML(group.models[0].provider)}">${escapeHTML(group.base)}</span><button type="button" class="group-toggle" data-group="${id}">${selectedInGroup===visibleModels.length?'Deselect all':'Select all'}</button></div>${visibleModels.map(x=>`<label class="check-row model-variant" title="${escapeHTML(x.name)} · ${escapeHTML(x.provider)}"><input type="checkbox" data-model="${x.id}" ${selected.has(x.id)?'checked':''}><span class="name">${escapeHTML(x.name)}</span></label>`).join('')}</div>`);
        toggleGroups.set(id,visibleModels);
      }else{
        group.models.filter(matches).forEach(x=>html.push(`<label class="check-row" title="${escapeHTML(x.name)} · ${escapeHTML(x.provider)}"><input type="checkbox" data-model="${x.id}" ${selected.has(x.id)?'checked':''}><span class="name">${escapeHTML(x.name)}</span></label>`));
      }
    }
    $('models').innerHTML=html.join('') || '<div class="empty-list">No models found.</div>';
    $('selected-count').textContent=`${selected.size} / ${data.length} selected`;
    $('toggle-providers').textContent=data.every(x=>selected.has(x.id))?'Clear all':'Select all';
    $('toggle-models').textContent=models.length && models.every(x=>selected.has(x.id))?'Clear shown':'Select shown';
  }
  function drawChart(){
    const rows=visible(), points=rows.filter(x=>x.index!==null && x.cost!==null && x.cost>0);
    $('plot-count').textContent=`${points.length} ${points.length===1?'model':'models'} plotted`;
    $('missing-count').textContent=`· ${rows.length-points.length} missing index or positive cost`;
    const traces=providers.map(p=>{const a=points.filter(x=>x.provider===p);return {type:'scatter',mode:$('show-labels').checked?'markers+text':'markers',name:p,x:a.map(x=>x.cost),y:a.map(x=>x.index),text:a.map(x=>`${escapeHTML(x.provider)} · ${escapeHTML(x.name)}`),textposition:'top center',textfont:{size:10,color:'#344e3d'},customdata:a.map(x=>[escapeHTML(x.name),escapeHTML(x.provider),escapeHTML(x.date||'—')]),marker:{size:10,color:colors[p],opacity:.82,line:{color:'#fff',width:1}},hovertemplate:'<b>%{customdata[0]}</b><br>%{customdata[1]}<br>Intelligence: %{y:.1f}<br>Cost per task: $%{x:.4f}<br>Released: %{customdata[2]}<extra></extra>',showlegend:true};}).filter(t=>t.x.length);
    const sorted=[...points].sort((a,b)=>a.cost-b.cost || b.index-a.index);let best=-Infinity;const frontier=sorted.filter(x=>{if(x.index>best){best=x.index;return true}return false});
    if(frontier.length) traces.push({type:'scatter',mode:'lines',x:frontier.map(x=>x.cost),y:frontier.map(x=>x.index),line:{color:'#6c8070',width:1.5,dash:'dot'},hoverinfo:'skip',showlegend:false});
    const layout={margin:{l:62,r:20,t:76,b:65},paper_bgcolor:'white',plot_bgcolor:'white',font:{family:'DM Sans, sans-serif',color:'#829088',size:11},hoverlabel:{bgcolor:'#20382c',font:{color:'white',family:'DM Sans'}},legend:{orientation:'h',x:0,y:1.14,xanchor:'left',yanchor:'bottom',font:{size:10,color:'#596a60'},bgcolor:'rgba(255,255,255,.85)',maxheight:.14},dragmode:'pan',uirevision:'model-atlas',xaxis:{type:'log',title:{text:'Cost per task (USD)  →',standoff:18,font:{size:12,color:'#53675a'}},tickprefix:'$',gridcolor:'#edf1ec',zeroline:false,automargin:true},yaxis:{title:{text:'Intelligence index  →',standoff:12,font:{size:12,color:'#53675a'}},gridcolor:'#edf1ec',zeroline:false,automargin:true},annotations:points.length?[]:[{text:'No selected models have both an intelligence index and a positive cost.',xref:'paper',yref:'paper',x:.5,y:.5,showarrow:false,font:{color:'#87958b',size:13}}],shapes:[]};
    if(points.length){const xs=points.map(x=>x.cost).sort((a,b)=>a-b),ys=points.map(x=>x.index).sort((a,b)=>a-b);const mx=xs[Math.floor(xs.length/2)],my=ys[Math.floor(ys.length/2)];layout.shapes=[{type:'rect',xref:'x',yref:'y',x0:Math.min(...xs)/2,x1:mx,y0:my,y1:Math.max(...ys)+10,fillcolor:'rgba(195, 233, 187, .22)',line:{width:0},layer:'below'}]}
    Plotly.react('chart',traces,layout,{responsive:true,scrollZoom:true,displaylogo:false,modeBarButtonsToRemove:['select2d','lasso2d','autoScale2d'],toImageButtonOptions:{filename:'model-atlas'}});chartReady=true;
  }
  function renderTable(){const rows=visible().sort((a,b)=>{const av=a[sortKey],bv=b[sortKey];if(av==null)return bv==null?0:1;if(bv==null)return -1;return (typeof av==='string'?av.localeCompare(bv):av-bv)*sortDir || a.name.localeCompare(b.name)});const pages=Math.max(1,Math.ceil(rows.length/pageSize));page=Math.min(page,pages);$('table-count').textContent=`${rows.length} ${rows.length===1?'model':'models'} in view`;$('table-body').innerHTML=rows.slice((page-1)*pageSize,page*pageSize).map(x=>`<tr><td>${escapeHTML(x.name)}</td><td><span class="provider-dot" style="background:${colors[x.provider]}"></span>${escapeHTML(x.provider)}</td><td>${escapeHTML(x.date || '—')}</td><td class="score">${format(x.index,1)}</td><td>${money(x.cost)}</td><td>${format(x.intelligencePerCost,2)}</td><td>${money(x.input)}</td><td>${money(x.output)}</td><td>${format(x.intelligencePerOutput,2)}</td><td>${format(x.speed,1)}</td><td>${format(x.ttft,2)}</td></tr>`).join('') || '<tr><td colspan="11" class="status">No models match this view.</td></tr>';$('page-info').textContent=`${page} / ${pages}`;$('prev').disabled=page===1;$('next').disabled=page===pages;}
  function render(){renderFilters();drawChart();renderTable()}
  $('search').addEventListener('input',renderFilters);
  ['index-min','index-max','output-min','output-max'].forEach(id=>$(id).addEventListener('input',()=>{page=1;drawChart();renderTable()}));
  $('show-labels').addEventListener('change',drawChart);
  $('providers').addEventListener('change',e=>{const p=e.target.dataset.provider;if(p===undefined)return;data.filter(x=>x.provider===p).forEach(x=>e.target.checked?selected.add(x.id):selected.delete(x.id));page=1;render()});
  $('models').addEventListener('change',e=>{const id=e.target.dataset.model;if(id===undefined)return;e.target.checked?selected.add(id):selected.delete(id);page=1;render()});
  $('models').addEventListener('click',e=>{const button=e.target.closest('[data-group]');if(!button)return;const group=toggleGroups.get(Number(button.dataset.group))||[];const allSelected=group.every(x=>selected.has(x.id));group.forEach(x=>allSelected?selected.delete(x.id):selected.add(x.id));page=1;render()});
  $('toggle-providers').onclick=()=>{const all=data.every(x=>selected.has(x.id));selected=all?new Set():new Set(data.map(x=>x.id));page=1;render()};
  $('toggle-models').onclick=()=>{const shown=data.filter(matches),all=shown.every(x=>selected.has(x.id));shown.forEach(x=>all?selected.delete(x.id):selected.add(x.id));page=1;render()};
  $('reset-zoom').onclick=()=>{if(chartReady)Plotly.relayout('chart',{'xaxis.autorange':true,'yaxis.autorange':true})};
  document.querySelectorAll('[data-sort]').forEach(b=>b.onclick=()=>{const key=b.dataset.sort;sortDir=sortKey===key?-sortDir: ['name','provider','date'].includes(key)?1:-1;sortKey=key;page=1;renderTable()});
  $('prev').onclick=()=>{page--;renderTable()};$('next').onclick=()=>{page++;renderTable()};
  fetch('data.json').then(r=>{if(!r.ok)throw new Error(`Could not load data.json (HTTP ${r.status}).`);return r.json()}).then(raw=>{if(!Array.isArray(raw))throw new Error('Expected data.json to contain a list of models.');if(!window.Plotly)throw new Error('The chart library could not be loaded. Check your internet connection.');data=raw.map(normalize);providers=[...new Set(data.map(x=>x.provider))].sort((a,b)=>a.localeCompare(b));providers.forEach((p,i)=>colors[p]=palette[i%palette.length]);selected=new Set(data.map(x=>x.id));$('loading').hidden=true;$('app').hidden=false;render()}).catch(err=>{$('loading').classList.add('error');$('loading').textContent=`${err.message} If opening this file directly, run a local web server (for example: python -m http.server) and visit http://localhost:8000.`});
})();
