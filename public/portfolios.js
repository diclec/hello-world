let scopePortfolio='',scopeProgram='';
function normalizeScope(){state.portfolios??=[];state.programs??=[];if(scopePortfolio&&scopePortfolio!=='unassigned'&&!state.portfolios.some(p=>p.id===scopePortfolio))scopePortfolio='';if(scopeProgram&&!state.programs.some(p=>p.id===scopeProgram&&p.portfolioId===scopePortfolio))scopeProgram='';}
function scopedProjects(){return state.projects.filter(p=>(!scopePortfolio||(scopePortfolio==='unassigned'?!p.portfolioId:p.portfolioId===scopePortfolio))&&(!scopeProgram||p.programId===scopeProgram));}
function scopedItems(kind){const ids=new Set(scopedProjects().map(p=>p.id));return state[kind].filter(r=>ids.has(r.projectId));}
function scopeName(){return state.programs.find(p=>p.id===scopeProgram)?.name||state.portfolios.find(p=>p.id===scopePortfolio)?.name||(scopePortfolio==='unassigned'?'Unassigned projects':'All portfolios');}
function scopeBar(){if(['Administration','Account','AI Assistant'].includes(page))return '';return `<section class="scope-bar" aria-label="Portfolio context"><div><span class="scope-icon">▦</span><label>Portfolio<select id="scope-portfolio" aria-label="Portfolio view">${options([{id:'',name:'All portfolios'},...state.portfolios,{id:'unassigned',name:'Unassigned projects'}],scopePortfolio)}</select></label><label>Program<select id="scope-program" aria-label="Program view" ${!scopePortfolio||scopePortfolio==='unassigned'?'disabled':''}>${options([{id:'',name:'All programs / direct projects'},...state.programs.filter(p=>p.portfolioId===scopePortfolio)],scopeProgram)}</select></label></div><span>${scopedProjects().length} accessible projects</span></section>`;}
function navigationLinks(){return [['Portfolio Home',icons.home],['Financials Overview',icons.reports],['Portfolios',icons.home],['Programs',icons.templates],['Projects',icons.projects],['Resources',icons.work],['My Work',icons.work],['Reports',icons.reports],['AI Assistant',icons.work],['Administration',icons.settings]].filter(([n])=>n!=='Administration'||identity.role==='admin').map(([n,icon])=>`<button data-nav="${n}" aria-label="${n}" class="nav-item ${page===n?'active':''}"><span class="nav-icon" aria-hidden="true">${icon}</span>${n}${n==='My Work'?`<span class="nav-count">${assignedWorkTasks().filter(t=>t.status!=='Done').length}</span>`:''}</button>`).join('');}
function creationActions(kind){
 if(!['admin','manager'].includes(identity.role))return '';
 const containerClass=kind?'primary':'button';
 const portfolio=`<button class="${containerClass}" data-create="portfolios">＋ New portfolio</button>`;
 const program=`<button class="${containerClass}" data-create="programs">＋ New program</button>`;
 const project='<button class="primary" data-create="projects">＋ New project</button>';
 if(kind==='portfolios')return portfolio;
 if(kind==='programs')return program;
 if(kind==='projects')return project;
 return portfolio+program+project;
}
function canRemoveRecord(record){return identity.role==='admin'||(identity.role==='manager'&&record.authorId===identity.id);}
function confirmRemoval(kind,record){
 const title={projects:'project',programs:'program',portfolios:'portfolio'}[kind],d=$('#modal');
 const consequence={projects:'The project and its associated records will be permanently removed.',programs:'Move or unassign any projects in this program before removing it.',portfolios:'Move or unassign any projects and move or remove any programs in this portfolio before removing it.'}[kind];
 d.innerHTML=`<div class="padded"><h2>Remove ${title}?</h2><p><strong>${esc(record.name)}</strong></p><p>${consequence}</p><p class="form-error" role="alert"></p><div class="modal-footer"><button class="button" id="cancel-record-removal" autofocus>Cancel</button><button class="danger" id="confirm-record-removal">Remove ${title}</button></div></div>`;
 if(!d.open)d.showModal();
 const cancel=$('#cancel-record-removal'),confirm=$('#confirm-record-removal');
 cancel.focus();
 cancel.onclick=()=>d.close();
 confirm.onclick=async()=>{
  confirm.disabled=true;
  try{
   await api(kind+'/'+encodeURIComponent(record.id),'DELETE',{revision:record.revision});
   if(kind==='projects'&&selected===record.id){
    history.replaceState(null,'',location.pathname+location.search);
    selected=null;
    tab='Overview';
   }
   d.close();
   await load();
   toast(`${title[0].toUpperCase()+title.slice(1)} removed`);
  }catch(err){d.querySelector('.form-error').textContent=err.message;}
  finally{confirm.disabled=false;}
 };
}
function currencySummary(projects){const currencies=[...new Set(projects.map(p=>p.currency||'USD'))];return currencies.map(currency=>{const ps=projects.filter(p=>(p.currency||'USD')===currency);return `<div class="container-finance"><span>${esc(currency)} approved budget</span><strong>${fullMoney(ps.reduce((s,p)=>s+p.budget,0),currency)}</strong><small>Forecast ${fullMoney(ps.reduce((s,p)=>s+p.forecast,0),currency)}</small></div>`;}).join('')||'<p class="muted">No project budgets yet.</p>';}
function containersPage(kind){
 const actions=creationActions(kind);
 return (actions?`<section class="project-actions" aria-label="Creation actions">${actions}</section>`:'')+
  (kind==='portfolios'?portfolioHeroGrid():directoryLedger(kind));
}
function projectHierarchyFields(project){const portfolioId=project?.portfolioId??(page==='Portfolio Home'||scopePortfolio==='unassigned'?'':scopePortfolio);const programId=project?.programId??(page==='Portfolio Home'?'':scopeProgram);return `<div class="form-grid">${selectField('Portfolio (optional)','portfolioId',[{id:'',name:'Unassigned — choose later'},...state.portfolios],portfolioId||'')}${selectField('Program (optional)','programId',[{id:'',name:'Direct project — no program'},...state.programs.filter(p=>p.portfolioId===portfolioId)],programId||'')}</div>`;}
function containerForm(kind,record,createProgramNext=false){
 const portfolio=kind==='portfolios';
 if(!portfolio&&!state.portfolios.length)return containerForm('portfolios',null,true);
 const p=record||{},d=$('#modal'),title=portfolio?'portfolio':'program';
 d.innerHTML=`<form id="container-form"><div class="modal-heading"><div><div class="eyebrow">STRATEGY, CONNECTED TO DELIVERY</div><h2>${record?'Edit':'New'} ${title}</h2></div><button type="button" class="icon-button" id="close-container" aria-label="Close dialog">✕</button></div>${createProgramNext?'<p>Create a parent portfolio to continue adding your program.</p>':''}${field(portfolio?'Portfolio name':'Program name','name',p.name,'text',true)}${portfolio?'':selectField('Parent portfolio','portfolioId',state.portfolios,p.portfolioId||(page==='Portfolio Home'?'':scopePortfolio)||state.portfolios[0]?.id)}<label>Description & objectives<textarea name="description" rows="3">${esc(p.description)}</textarea></label><div class="form-grid">${field('Owner','owner',p.owner||identity.name)}${selectField('Status','status',['Draft','Active','On Hold'],p.status||'Draft')}</div><p class="form-error" role="alert"></p><div class="modal-footer"><button class="button" type="button" id="cancel-container">Cancel</button><button class="primary" type="submit">${record?'Save changes':createProgramNext?'Create portfolio and continue':'Create '+title}</button></div></form>`;d.showModal();$('#close-container').onclick=$('#cancel-container').onclick=()=>d.close();
 $('#container-form').onsubmit=async e=>{e.preventDefault();const button=e.target.querySelector('[type="submit"]');button.disabled=true;try{const data=Object.fromEntries(new FormData(e.target));if(record)data.revision=record.revision;const result=await api(kind+(record?'/'+record.id:''),record?'PATCH':'POST',data);d.close();if(!record){scopePortfolio=portfolio?result.id:result.portfolioId;scopeProgram=portfolio?'':result.id;page=portfolio?'Portfolios':'Programs';selected=null;}await load();toast(`${portfolio?'Portfolio':'Program'} ${record?'updated':'created'}`);if(createProgramNext&&state.portfolios.some(p=>p.id===result.id))containerForm('programs');}catch(err){e.target.querySelector('.form-error').textContent=err.message;}finally{button.disabled=false;}};
}
function projectProgramName(project){return state.programs.find(program=>program.id===project.programId)?.name||'Unassigned';}
function projectLocation(project){const portfolio=state.portfolios.find(p=>p.id===project.portfolioId),program=state.programs.find(p=>p.id===project.programId);return [portfolio?.name||'Unassigned',program?.name].filter(Boolean).join(' / ');}
function bindHierarchy(){
 bindPortfolioHeroes();
 if($('#scope-portfolio'))$('#scope-portfolio').onchange=e=>{scopePortfolio=e.target.value;scopeProgram='';selected=null;query='';render();};
 if($('#scope-program'))$('#scope-program').onchange=e=>{scopeProgram=e.target.value;selected=null;query='';render();};
 document.querySelectorAll('[data-open-container]').forEach(el=>el.onclick=()=>{const portfolio=el.dataset.containerKind==='portfolios',r=state[el.dataset.containerKind].find(r=>r.id===el.dataset.openContainer);scopePortfolio=portfolio?r.id:r.portfolioId;scopeProgram=portfolio?'':r.id;selected=null;page='Projects';render();});
 document.querySelectorAll('[data-remove-program]').forEach(el=>el.onclick=()=>confirmRemoval('programs',state.programs.find(r=>r.id===el.dataset.removeProgram)));
 document.querySelectorAll('[data-edit-container]').forEach(el=>el.onclick=()=>containerForm(el.dataset.containerKind,state[el.dataset.containerKind].find(r=>r.id===el.dataset.editContainer)));
}

function portfolioContents(id){return {projects:state.projects.filter(p=>id==='unassigned'?!p.portfolioId:p.portfolioId===id),programs:state.programs.filter(p=>p.portfolioId===id)};}
function portfolioHeroGrid(){
 const portfolios=[...state.portfolios];if(state.projects.some(p=>!p.portfolioId))portfolios.push({id:'unassigned',name:'Unassigned projects'});
 return `<section class="portfolio-heroes-scroll" tabindex="0" role="region" aria-label="Portfolios"><div class="portfolio-heroes">${portfolios.map(p=>{const {projects,programs}=portfolioContents(p.id);return `<article class="portfolio-hero" tabindex="0" role="button" aria-haspopup="dialog" aria-label="Open portfolio ${esc(p.name)}" data-open-portfolio="${esc(p.id)}"><div class="portfolio-hero-heading"><h2>${esc(p.name)}</h2>${portfolioHealthIcon(projects)}</div><dl class="portfolio-hero-counts"><div><dt>Projects</dt><dd>${projects.length}</dd></div><div><dt>Programs</dt><dd>${programs.length}</dd></div></dl><div class="portfolio-hero-budget">${financialTotals(projects).map(financialChart).join('')||'<p class="portfolio-budget-empty">No project budget recorded yet.</p>'}</div><span class="portfolio-hero-open">View projects &amp; programs <span aria-hidden="true">→</span></span></article>`;}).join('')||'<p class="empty">No portfolios yet.</p>'}</div></section>`;
}
function portfolioDrawerStatus(projects,isProgram=false){
 const reports=projects.flatMap(p=>statusReports(p.id)).sort((a,b)=>statusReportDate(b).localeCompare(statusReportDate(a))||(b.createdAt||'').localeCompare(a.createdAt||'')||b.id.localeCompare(a.id)),report=reports[0];
 if(!report)return '<p class="portfolio-drawer-status empty-status">No status report yet.</p>';
 const source=isProgram?projects.find(p=>p.id===report.projectId)?.name:'';
 return `<div class="portfolio-drawer-status"><small>${isProgram?'Latest project status':'Latest status'} · ${esc(statusReportDate(report))}${source?' · '+esc(source):''}</small><p>${esc(report.description)}</p></div>`;
}
function openPortfolioDrawer(id,opener){
 const portfolio=id==='unassigned'?{id,name:'Unassigned projects'}:state.portfolios.find(p=>p.id===id);if(!portfolio)return;
 document.getElementById('portfolio-drawer')?.remove();const {projects,programs}=portfolioContents(id),drawer=document.createElement('dialog');drawer.id='portfolio-drawer';drawer.className='portfolio-drawer';drawer.setAttribute('aria-labelledby','portfolio-drawer-title');
 const table=(kind,records)=>`<section class="portfolio-drawer-section"><h3>${kind==='program'?'Programs':'Projects'} <span class="count">${records.length}</span></h3><table><thead><tr><th scope="col">${kind==='program'?'Program Name':'Project Name'}</th>${kind==='project'?'<th scope="col">Program Name</th>':''}<th scope="col">Owner</th><th scope="col">RAG Status</th></tr></thead><tbody>${records.map(r=>{const ps=kind==='program'?projects.filter(p=>p.programId===r.id):[r],health=kind==='program'?overviewHealth(ps,'program'):r.health||'Unknown',details=kind==='program'?(state.healthSettings?.enabled?PmoHealth.evaluate(ps,state.healthSettings.levels.program):null):r.healthDetails;return `<tr data-drawer-${kind}="${esc(r.id)}"><th scope="row">${kind==='project'?`<button class="text-button" data-drawer-project-open="${esc(r.id)}">${esc(r.name)}</button>`:`<span class="portfolio-drawer-name">${esc(r.name)}</span>`}${portfolioDrawerStatus(ps,kind==='program')}</th>${kind==='project'?`<td>${esc(projectProgramName(r))}</td>`:''}<td>${esc(r.owner||'Unassigned')}</td><td>${healthStoplight(kind==='program'?'Program':'Project',health,details,kind==='project'?'project-rag':'program-rag')}</td></tr>`;}).join('')||`<tr><td colspan="${kind==='project'?4:3}" class="empty">No ${kind==='program'?'programs':'projects'} in this portfolio.</td></tr>`}</tbody></table></section>`;
 drawer.innerHTML=`<header class="portfolio-drawer-heading"><div><div class="eyebrow">PORTFOLIO DETAILS</div><h2 id="portfolio-drawer-title">${esc(portfolio.name)}</h2></div><button class="icon-button" id="close-portfolio-drawer" aria-label="Close portfolio drawer" autofocus>✕</button></header><div class="portfolio-drawer-body">${table('program',programs)}${table('project',projects)}${id!=='unassigned'&&canRemoveRecord(portfolio)?'<button class="danger" id="remove-portfolio">Remove portfolio</button>':''}</div>`;
 document.body.append(drawer);drawer.addEventListener('close',()=>{drawer.remove();if(opener?.isConnected)opener.focus();},{once:true});drawer.querySelector('#close-portfolio-drawer').onclick=()=>drawer.close();drawer.addEventListener('click',e=>{if(e.target===drawer)drawer.close();});drawer.querySelectorAll('[data-drawer-project-open]').forEach(el=>el.onclick=()=>{drawer.close();openProject(el.dataset.drawerProjectOpen);});const removeButton=drawer.querySelector('#remove-portfolio');if(removeButton)removeButton.onclick=()=>{drawer.close();confirmRemoval('portfolios',portfolio);};drawer.showModal();
}
function bindPortfolioHeroes(){document.querySelectorAll('[data-open-portfolio]').forEach(el=>{el.onclick=()=>openPortfolioDrawer(el.dataset.openPortfolio,el);el.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();openPortfolioDrawer(el.dataset.openPortfolio,el);}};});}
