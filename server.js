import http from 'node:http';
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { createAuth, readJSON } from './auth.js';
import { createHierarchy } from './hierarchy.js';
import { createSchedule } from './schedule.js';
import { createAssignments } from './assignments.js';
import { createHealth } from './health.js';
import { createAssistant } from './assistant.js';
import './public/stages-core.js';
import './public/project-registers.js';
import './public/project-location.js';
const root = path.dirname(fileURLToPath(import.meta.url));
const dataDir = process.env.DATA_DIR || path.join(root,'.data'); mkdirSync(dataDir,{recursive:true,mode:0o700});
const db = new DatabaseSync(path.join(dataDir,'pmo.sqlite')); db.exec('PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS records(id TEXT PRIMARY KEY, kind TEXT NOT NULL, data TEXT NOT NULL);');
db.exec('CREATE TABLE IF NOT EXISTS health_snapshots(project_id TEXT NOT NULL, day TEXT NOT NULL, health TEXT NOT NULL, PRIMARY KEY(project_id,day));');
const all = kind => db.prepare('SELECT data FROM records WHERE kind=?').all(kind).map(r=>JSON.parse(r.data));
const get = id => { const r=db.prepare('SELECT data FROM records WHERE id=?').get(id); return r&&JSON.parse(r.data); };
const put = (kind,r) => db.prepare('INSERT OR REPLACE INTO records VALUES(?,?,?)').run(r.id,kind,JSON.stringify(r));
const remove = (kind,id) => db.prepare('DELETE FROM records WHERE kind=? AND id=?').run(kind,id);
const today = new Date(); const date = n => { const d=new Date(today);d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10); };
if(!get('initialized')){
 if(process.env.SEED_DEMO==='true'){
 const rows=[
 ['p1','Hospital network integration','Infrastructure','Sarah Mitchell','SM','Active',68,2400000,2260000,0,'Connect Northstar Hospital’s clinical and enterprise networks with a secure, resilient infrastructure.','Jun 15, 2027'],
 ['p2','Zero Trust security rollout','Cybersecurity','James Chen','JC','Active',42,850000,918000,5,'Introduce identity-first access and endpoint protection across the organization.','Jul 30, 2027'],
 ['p3','Patient experience platform','Digital transformation','Emily Parker','EP','Active',81,1200000,1170000,0,'Create a connected digital journey for patients and care teams.','May 28, 2027'],
 ['p4','ERP cloud migration','Enterprise systems','Michael Torres','MT','Active',35,1800000,2070000,14,'Modernize finance and operations on a shared cloud platform.','Sep 10, 2027'],
 ['p5','Clinical data interoperability','Infrastructure','Sarah Mitchell','SM','Authorized',18,650000,650000,0,'Enable secure clinical data exchange between care providers.','Oct 22, 2027'],
 ['p6','Workplace modernization','Digital transformation','Alex Morgan','AM','Closing',94,420000,403000,0,'Deliver a flexible, accessible workplace for every team.','Apr 30, 2027']
 ];
 for(const [id,name,category,owner,initials,status,progress,budget,forecast,slip,description,target] of rows) put('projects',{id,name,category,owner,initials,status,progress,budget,forecast,currency:'USD',slip,description,target,revision:1,demo:true,createdAt:new Date().toISOString(),lastReport:date(-2)});
 for(const [id,name] of [['w1','Discovery & assessment'],['w2','Connectivity & segmentation'],['w3','Testing & cutover']]) put('workstreams',{id,name,projectId:'p1',revision:1,demo:true});
 [['Network discovery and asset inventory','Done','w1',-4],['Approve segmentation design','In progress','w2',2],['Validate clinical device connectivity','In progress','w2',4],['Prepare cutover and rollback plan','To do','w3',7],['Clinical owner acknowledgement','To do','w3',10]].forEach(([name,status,workstreamId,due],i)=>put('tasks',{id:'t'+i,name,status,workstreamId,projectId:'p1',owner:i%2?'James Chen':'Sarah Mitchell',due:date(due),revision:1,demo:true}));
 [['r1','Risk','Legacy devices may not support network segmentation','High','Sarah Mitchell','p1',3],['r2','Issue','ERP data mapping requires vendor resolution','Critical','Michael Torres','p4',-2],['r3','Decision','Approve revised security rollout window','High','James Chen','p2',1],['r4','Dependency','Identity platform readiness for cutover','Medium','Sarah Mitchell','p1',6]].forEach(([id,type,name,severity,owner,projectId,due])=>put('raid',{id,type,name,severity,owner,projectId,due:date(due),status:'Open',probability:3,impact:4,revision:1,demo:true}));
 }
 put('meta',{id:'initialized'});
}
function health(p){const issues=all('raid').some(r=>r.projectId===p.id&&r.type==='Issue'&&r.severity==='Critical'&&r.status!=='Resolved');const variance=p.budget?(p.forecast-p.budget)/p.budget:null;const stale=p.lastReport&&Date.now()-Date.parse(p.lastReport)>7*86400000;const overdueRisk=all('raid').some(r=>r.projectId===p.id&&r.type==='Risk'&&['High','Critical'].includes(r.severity)&&r.status!=='Resolved'&&r.due&&r.due<new Date().toISOString().slice(0,10)); if(issues||p.slip>10||variance>.1)return 'At risk'; if(p.slip>0||variance>0||stale||overdueRisk)return 'Needs attention';if(!p.budget||!p.lastReport)return 'Unknown';return 'On track';}
const host = process.env.HOST || '127.0.0.1';
const auth = createAuth(db,{dataDir,host});
const resourceWorkstreamNames=['Product Support','Project Managers','Vendors','IT Security','CFS','LVC','Network','Telecom'];
function addResourceWorkstreams(project,existing=[]){
 const existingNames=new Set(existing.map(stream=>stream.name.trim().toLowerCase()));
 for(const name of resourceWorkstreamNames){
  if(existingNames.has(name.toLowerCase()))continue;
  put('workstreams',{id:randomUUID(),projectId:project.id,name,revision:1,demo:!!project.demo,resourceDefault:true,createdAt:new Date().toISOString()});
 }
}
auth.transaction(()=>{
 const migrationId='resource-workstreams-v1';
 if(get(migrationId))return;
 const byProject=Map.groupBy(all('workstreams'),stream=>stream.projectId);
 for(const project of all('projects'))addResourceWorkstreams(project,byProject.get(project.id));
 put('meta',{id:migrationId});
});
const healthScoring=createHealth({db,all,auth});
const hierarchy=createHierarchy({all,put,remove,auth});
const assignments=createAssignments({all,auth,db});
const schedule=createSchedule({all,put,auth,db,assignments});
schedule.refreshExisting();
const assistant=createAssistant({all,hierarchy,auth,assignments,healthSettings:healthScoring.settings,enrich:p=>healthScoring.enrich({...p,health:health(p)})});
const types=['projects','tasks','raid','workstreams','changeOrders','statusUpdates','financialEntries','resources','transparencies','escalations','projectSectionEntries','resourceCatalog'];
const server=http.createServer(async(req,res)=>{
 res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','no-referrer');res.setHeader('Cache-Control','no-store');
 const url=new URL(req.url,'http://localhost'); const send=(code,data)=>{res.writeHead(code,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(data));};
 try{
 if(url.pathname.startsWith('/api/')){
 auth.checkOrigin(req);
 if(url.pathname==='/api/admin/health-settings'){const actor=auth.requireUser(req);await healthScoring.handle(req,url,actor,send,['GET','HEAD'].includes(req.method)?{}:await readJSON(req));return;}
 if(await auth.handle(req,res,url,send))return;
 if(!['GET','HEAD'].includes(req.method))await readJSON(req);
 const actor=auth.requireUser(req);
 if(await assistant.handle(req,url,actor,send,['GET','HEAD'].includes(req.method)?{}:await readJSON(req)))return;
 if(await hierarchy.handle(req,url,actor,send))return;
 const assigneesRoute=url.pathname.match(/^\/api\/projects\/([^/]+)\/assignees$/);
 if(assigneesRoute&&req.method==='GET')return send(200,{users:assignments.list(actor,assigneesRoute[1])});
 if(url.pathname==='/api/my-work'&&req.method==='GET'){
 const tasks=assignments.forActor(actor),ids=new Set(tasks.map(t=>t.projectId)),projects=all('projects').filter(p=>ids.has(p.id)),visible=hierarchy.visible(actor);
 return send(200,{tasks,projects,programs:visible.programs.filter(p=>projects.some(r=>r.programId===p.id)),portfolios:visible.portfolios.filter(p=>projects.some(r=>r.portfolioId===p.id))});
 }
 if(url.pathname==='/api/workspace'&&req.method==='GET'){
 const healthSettings=healthScoring.settings(),healthRecords=Object.fromEntries(['tasks','raid','resources','statusUpdates'].map(k=>[k,all(k)]));
 const projects=all('projects').filter(p=>auth.canRead(actor,p.id)).map(p=>healthScoring.enrich({...p,health:health(p)},healthSettings,healthRecords));const ids=new Set(projects.map(p=>p.id));
 const snapshotDay=new Date().toISOString().slice(0,10);const cutoff=new Date(Date.now()-30*86400000).toISOString().slice(0,10);
 const snapshot=db.prepare('INSERT INTO health_snapshots VALUES(?,?,?) ON CONFLICT(project_id,day) DO UPDATE SET health=excluded.health WHERE health<>excluded.health');
 auth.transaction(()=>{for(const p of projects)snapshot.run(p.id,snapshotDay,p.health);});
 const healthHistory=projects.flatMap(p=>db.prepare('SELECT day,health FROM health_snapshots WHERE project_id=? AND day>=? ORDER BY day').all(p.id,cutoff).map(r=>({projectId:p.id,...r})));
 return send(200,{...hierarchy.visible(actor),projects,healthSettings,healthHistory,resourceWorkstreamNames,resourceCatalog:all('resourceCatalog'),projectSectionEntries:all('projectSectionEntries').filter(r=>ids.has(r.projectId)),resources:all('resources').filter(r=>ids.has(r.projectId)),transparencies:all('transparencies').filter(r=>ids.has(r.projectId)),escalations:all('escalations').filter(r=>ids.has(r.projectId)),financialEntries:all('financialEntries').filter(r=>ids.has(r.projectId)),changeOrders:all('changeOrders').filter(r=>ids.has(r.projectId)),statusUpdates:all('statusUpdates').filter(r=>ids.has(r.projectId)),myTaskIds:assignments.forActor(actor).map(t=>t.id),tasks:all('tasks').filter(r=>ids.has(r.projectId)),raid:all('raid').filter(r=>ids.has(r.projectId)),workstreams:all('workstreams').filter(r=>ids.has(r.projectId))});
 }
 if(url.pathname==='/api/demo'&&req.method==='DELETE'){auth.admin(actor);db.exec('BEGIN');try{const userRecords=types.filter(k=>k!=='projects').flatMap(all).filter(r=>!r.demo);const retainedTasks=new Set(userRecords.filter(r=>r.projectId).flatMap(r=>[r.parentId,...(r.dependsOn||[])]).filter(Boolean));let grew=true;while(grew){grew=false;for(const t of all('tasks'))if(retainedTasks.has(t.id))for(const id of [t.parentId,...(t.dependsOn||[])].filter(Boolean))if(!retainedTasks.has(id)){retainedTasks.add(id);grew=true;}}const retainedProjects=new Set([...userRecords,...all('tasks').filter(t=>retainedTasks.has(t.id))].map(r=>r.projectId));const retainedStreams=new Set(userRecords.map(r=>r.workstreamId));for(const kind of types)for(const r of all(kind))if(r.demo){if((kind==='tasks'&&retainedTasks.has(r.id))||(kind==='projects'&&retainedProjects.has(r.id))||(kind==='workstreams'&&(retainedStreams.has(r.id)||r.resourceDefault&&retainedProjects.has(r.projectId)))){put(kind,{...r,demo:false,revision:r.revision+1});}else db.prepare('DELETE FROM records WHERE id=?').run(r.id);}auth.audit(actor,'demo.removed');db.exec('COMMIT');}catch(e){db.exec('ROLLBACK');throw e;}return send(200,{ok:true});}
 const [, ,kind,id]=url.pathname.split('/');if(!types.includes(kind))return send(404,{error:'Not found'});
 if(req.method==='GET'&&id){const record=all(kind).find(r=>r.id===id);if(!record||(kind!=='resourceCatalog'&&!auth.canRead(actor,kind==='projects'?id:record.projectId)))return send(404,{error:'Record not found'});return send(200,kind==='projects'?healthScoring.enrich({...record,health:health(record)}):record);}
 const input=await readJSON(req);
 if(kind==='projects'&&id&&req.method==='DELETE'&&url.pathname==='/api/projects/'+id){
 const project=all('projects').find(p=>p.id===id);
 if(!project||!auth.canRead(actor,id))return send(404,{error:'Project not found'});
 if(actor.role!=='admin'&&(actor.role!=='manager'||project.authorId!==actor.id))return send(403,{error:'Only the creator or an administrator can remove this project'});
 if(project.revision!==input.revision)return send(409,{error:'This project changed. Refresh and try again.'});
 auth.transaction(()=>{
 const clearWorkstream=db.prepare('DELETE FROM user_workstreams WHERE workstream_id=?');
 for(const stream of all('workstreams'))if(stream.projectId===id)clearWorkstream.run(stream.id);
 const deleteChildren=db.prepare("DELETE FROM records WHERE kind=? AND json_extract(data,'$.projectId')=?");
 for(const childKind of types)if(childKind!=='projects')deleteChildren.run(childKind,id);
 db.prepare('DELETE FROM memberships WHERE project_id=?').run(id);
 db.prepare('DELETE FROM health_snapshots WHERE project_id=?').run(id);
 remove('projects',id);
 auth.audit(actor,'projects.deleted',id,{revision:project.revision});
 });
 return send(200,{ok:true});
 }
 if(kind==='resources'&&id&&req.method==='DELETE'){
 const old=all('resources').find(r=>r.id===id);if(!old)return send(404,{error:'Resource assignment not found'});
 auth.authorizeWrite(actor,kind,old,{});if(old.revision!==input.revision)return send(409,{error:'This assignment changed. Refresh and try again.'});
 auth.transaction(()=>{db.prepare("DELETE FROM records WHERE id=? AND kind='resources'").run(id);auth.audit(actor,'resources.deleted',id,{projectId:old.projectId,resourceId:old.resourceId||old.id});});return send(200,{ok:true});
 }
 if(kind==='projectSectionEntries'&&id&&url.pathname==='/api/projectSectionEntries/'+id&&req.method==='DELETE'){
 const assessment=all(kind).find(r=>r.id===id&&r.section==='it-closet-assessment');
 if(!assessment)return send(404,{error:'IT Closet Assessment not found'});
 auth.authorizeWrite(actor,kind,assessment,{});
 if(get(assessment.projectId)?.status==='Closed')return send(409,{error:'Closed projects are read-only'});
 if(assessment.revision!==input.revision)return send(409,{error:'This assessment changed. Refresh and try again.'});
 auth.transaction(()=>{
  remove(kind,id);
  auth.audit(actor,'projectSectionEntries.deleted',id,{projectId:assessment.projectId,section:assessment.section,revision:assessment.revision});
 });
 return send(200,{ok:true});
 }
 if(kind==='tasks'&&id&&req.method==='DELETE'){schedule.remove(actor,id,input);return send(200,{ok:true});}
 if(req.method==='POST'||req.method==='PATCH'){
 const old=id&&get(id);if(id&&(!old||!all(kind).some(r=>r.id===id)))return send(404,{error:'Record not found'});
 let assignmentTargets;
 if(kind==='resources'&&Object.hasOwn(input,'assignments')){
  if(id||req.method!=='POST'||!input.sourceResourceId||!Array.isArray(input.assignments)||!input.assignments.length||input.assignments.some(target=>!target||typeof target.projectId!=='string'||!target.projectId||typeof target.workstreamId!=='string'))return send(400,{error:'Select projects for this resource'});
  assignmentTargets=[...new Map(input.assignments.map(target=>[target.projectId,{projectId:target.projectId,workstreamId:target.workstreamId}])).values()];
  const projects=new Map(all('projects').map(project=>[project.id,project]));
  const workstreams=new Map(all('workstreams').map(stream=>[stream.id,stream.projectId]));
  for(const target of assignmentTargets){
   auth.authorizeWrite(actor,kind,null,target);
   if(!projects.has(target.projectId))return send(404,{error:'Project not found'});
   if(projects.get(target.projectId).status==='Closed')return send(409,{error:'Closed projects are read-only'});
   if(target.workstreamId&&workstreams.get(target.workstreamId)!==target.projectId)return send(400,{error:'Workstream must belong to the project'});
  }
  Object.assign(input,assignmentTargets[0]);
  delete input.assignments;
 }

 auth.authorizeWrite(actor,kind,old,input);
 if(old&&old.revision!==input.revision)return send(409,{error:'This record changed. Refresh and try again.'});
 if(kind==='workstreams'&&old&&input.projectId&&old.projectId!==input.projectId)return send(400,{error:'Workstreams cannot move between projects'});
 const r={...(old||{}),...input,id:old?.id||randomUUID(),revision:(old?.revision||0)+1,demo:old?.demo||false,createdAt:old?.createdAt||new Date().toISOString(),authorId:old?.authorId||actor.id,updatedBy:actor.id,updatedAt:new Date().toISOString()};
 for(const key of ['owner','category','description','response','currency','target','due','status','type','severity','workstreamId','projectId'])if(r[key]!==undefined&&(typeof r[key]!=='string'||r[key].length>10000))return send(400,{error:'Invalid '+key});
 if(kind==='resources'){
 if(input.sourceResourceId!==undefined&&typeof input.sourceResourceId!=='string')return send(400,{error:'Select a valid resource'});
 if(old&&input.sourceResourceId)return send(400,{error:'An existing assignment cannot change resource identity'});
 if(!old&&input.sourceResourceId){const catalog=all('resourceCatalog').find(r=>r.id===input.sourceResourceId);const source=catalog||all('resources').find(r=>r.id===input.sourceResourceId);if(!source||!catalog&&!auth.canRead(actor,source.projectId))return send(404,{error:'Resource not found'});r.resourceId=source.resourceId||source.id;r.name=source.name;if(catalog&&!r.description)r.description=catalog.description||'';}else r.resourceId=old?.resourceId||old?.id||r.id;
 delete r.sourceResourceId;
 for(const key of ['allocatedHours','utilizedHours'])if(Object.hasOwn(input,key)){if(input[key]===''||input[key]===null)delete r[key];else if(!['number','string'].includes(typeof input[key])||!String(input[key]).trim()||!Number.isFinite(Number(input[key]))||Number(input[key])<0)return send(400,{error:'Hours must be nonnegative numbers, or blank when unrecorded'});else r[key]=Number(input[key]);}
 }
 if(kind==='statusUpdates'){
 if(input.reportDate===undefined&&old)r.reportDate=old.reportDate||old.createdAt?.slice(0,10);
 if(!PmoSchedule.validDate(r.reportDate))return send(400,{error:'Enter a valid report date'});
 r.name='Status report — '+r.reportDate;
 }
 if(kind==='projectSectionEntries'&&(r.section==='it-closet-assessment'||Object.hasOwn(input,'assessment'))){
 if(r.section!=='it-closet-assessment')return send(400,{error:'Assessment fields belong to an IT Closet Assessment'});
 const fields=r.assessment;
 if(!fields||typeof fields!=='object'||Array.isArray(fields))return send(400,{error:'Enter the assessment details'});
 r.assessment={...old?.assessment};
 for(const [key,value] of Object.entries(fields)){
  if(!Object.hasOwn(PmoClosetAssessmentFields,key))return send(400,{error:'Unknown assessment field'});
  const [label,type]=PmoClosetAssessmentFields[key],choices=pmoLvcChoices(type);
  if(value===''){delete r.assessment[key];continue;}
  const valid=choices?choices.includes(value):type==='date'?PmoSchedule.validDate(value):type==='number'?
   (typeof value==='number'||typeof value==='string'&&/^\d+$/.test(value))&&Number.isSafeInteger(Number(value))&&Number(value)>=0:
   typeof value==='string'&&value.length<=(type==='textarea'?10000:500)&&(type!=='email'||/^[^\s@]+@[^\s@]+$/.test(value));
  if(!valid)return send(400,{error:'Invalid '+label});
  r.assessment[key]=type==='number'?Number(value):value;
 }
 if(!r.assessment.practiceName?.trim())return send(400,{error:'Enter a practice name'});
 r.name=[r.assessment.practiceName,r.assessment.room].filter(Boolean).join(' · ');
 r.owner=r.assessment.assessorName||'';
 }
 if(kind==='projects'&&Object.hasOwn(input,'location')){
 const location=input.location;
 if(!location||typeof location.address!=='string'||!location.address.trim()||location.address.length>240||!Array.isArray(location.suites))return send(400,{error:'Enter a valid location address and suite list'});
 const suites=[];
 for(const suite of location.suites){
  if(!suite||typeof suite.suite!=='string'||!suite.suite.trim()||!suite.hours||typeof suite.hours!=='object'||Array.isArray(suite.hours))return send(400,{error:'Enter a suite for each set of location details'});
  const clean={hours:{}};
  for(const [key,label,type] of PmoLocation.suiteFields){
   const value=suite[key]??'';
   if(type==='number'){
    if(value==='')continue;
    if((typeof value!=='number'&&(typeof value!=='string'||!/^\d+$/.test(value)))||!Number.isSafeInteger(Number(value))||Number(value)<0)return send(400,{error:'Enter a nonnegative whole number of providers'});
    clean[key]=Number(value);
   }else{
    if(typeof value!=='string'||value.length>240)return send(400,{error:'Invalid '+label});
    clean[key]=value.trim();
   }
  }
  for(const day of PmoLocation.days){
   const value=suite.hours[day]??'';
   if(typeof value!=='string'||value.length>240)return send(400,{error:'Invalid hours for '+day});
   clean.hours[day]=value.trim();
  }
  suites.push(clean);
 }
 r.location={address:location.address.trim(),suites};
 if(!old||(!Object.hasOwn(input,'name')&&old.name===old.location?.address))r.name=r.location.address;
 if(!old){
  r.status??='Draft';
  r.budget??=0;
  r.forecast??=0;
 }
 }
 if(typeof r.name!=='string'||!r.name.trim())return send(400,{error:'A name is required'});r.name=r.name.trim().slice(0,240);
 if(kind==='resourceCatalog'){
 if(r.projectId!==undefined||r.workstreamId!==undefined)return send(400,{error:'Assign the resource separately'});
 if(r.workstreamName!==undefined&&r.workstreamName!==''&&!resourceWorkstreamNames.includes(r.workstreamName))return send(400,{error:'Select a valid resource workstream'});
 }
 if(!['projects','resourceCatalog'].includes(kind)&&!all('projects').some(p=>p.id===r.projectId))return send(400,{error:'Select a valid project'});
 const project=kind==='projects'?old:r.projectId?get(r.projectId):null;if(project?.status==='Closed'||(kind!=='projects'&&old&&get(old.projectId)?.status==='Closed'))return send(409,{error:'Closed projects are read-only'});
 if(kind==='projectSectionEntries'){
 if(typeof r.section!=='string'||!Object.hasOwn(PmoProjectRegisters,r.section))return send(400,{error:'Select a valid project section'});
 if(old&&(old.projectId!==r.projectId||old.section!==r.section))return send(400,{error:'Entries cannot move between projects or sections'});
 if(Object.hasOwn(input,'lvc')){
 if(r.section!=='lvc'||!input.lvc||typeof input.lvc!=='object'||Array.isArray(input.lvc))return send(400,{error:'Invalid LVC fields'});
 r.lvc={...old?.lvc};
 for(const [key,value] of Object.entries(input.lvc)){
 if(!Object.hasOwn(PmoLvcFields,key))return send(400,{error:'Unknown LVC field'});
 const [label,type]=PmoLvcFields[key],choices=pmoLvcChoices(type);
 if(value===''){delete r.lvc[key];continue;}
 const valid=choices?choices.includes(value):type==='number'?
   (typeof value==='number'||typeof value==='string'&&/^\d+$/.test(value))&&Number.isSafeInteger(Number(value))&&Number(value)>=0:
   type==='date'?PmoSchedule.validDate(value):typeof value==='string'&&value.length<=240;
 if(!valid)return send(400,{error:'Invalid '+label});
 r.lvc[key]=type==='number'?Number(value):value;
 }
 }
 }
 if(kind==='projects'){
 hierarchy.validateProject(actor,r);
 if(Object.hasOwn(input,'stages')){
 const stages=input.stages;
 if(!stages||typeof stages!=='object'||Array.isArray(stages)||Object.entries(stages).some(([key,status])=>!Object.hasOwn(PmoStages.fields,key)||!PmoStages.statuses.includes(status)))return send(400,{error:'Select a valid status for each project stage'});
 r.stages={...old?.stages,...stages};
 }
 r.category=r.category||'Infrastructure';r.owner=r.owner||actor.name;
 if(!['Draft','Pending Authorization','Authorized','Active','Closing','Closed','On Hold','Canceled'].includes(r.status))return send(400,{error:'Invalid project status'});
 if(['Closed','Canceled'].includes(r.status))return send(400,{error:'Controlled closure and cancellation are not available in this increment'});
 for(const key of ['actuals','committedCosts'])if(Object.hasOwn(r,key)){if(r[key]===''||r[key]===null)delete r[key];else if(!['number','string'].includes(typeof r[key])||!String(r[key]).trim()||!Number.isFinite(Number(r[key]))||Number(r[key])<0)return send(400,{error:'Actuals and committed costs must be nonnegative numbers, or blank when unrecorded'});else r[key]=Number(r[key]);}
 for(const key of ['budget','forecast'])if(!Number.isFinite(Number(r[key]))||Number(r[key])<0)return send(400,{error:'Costs must be nonnegative numbers'});else r[key]=Number(r[key]);
 if(!['USD','EUR','GBP','CAD','AUD'].includes(r.currency||'USD'))return send(400,{error:'Unsupported currency'});r.currency=r.currency||'USD'; r.progress=Number(r.progress)||0;r.slip=Number(r.slip)||0;
 }
 if(['resources','transparencies','escalations'].includes(kind)){
 if(kind==='resources'&&!r.status)r.status='Planned';
 const statuses={resources:['Planned','Active','Released'],transparencies:['Open','In progress','Closed'],escalations:['Open','In progress','Resolved']};
 if(!statuses[kind].includes(r.status))return send(400,{error:'Select a valid record status'});
 }
 if(kind==='resources'){
 for(const key of ['assignmentStartDate','assignmentEndDate'])if(r[key]!==undefined&&(typeof r[key]!=='string'||r[key]&&!PmoSchedule.validDate(r[key])))return send(400,{error:'Enter valid assignment dates'});
 const end=r.assignmentEndDate??r.due;if(r.assignmentStartDate&&end&&end<r.assignmentStartDate)return send(400,{error:'Assignment End Date must be on or after Assignment Start Date'});
 if(input.assignmentEndDate!==undefined)r.due=r.assignmentEndDate;
 }
 if(kind==='financialEntries'){
 if(!['Budget','Actual','Committed','Forecast'].includes(r.entryType))return send(400,{error:'Select a valid financial record type'});
 if(!['number','string'].includes(typeof r.amount)||!String(r.amount).trim()||!Number.isFinite(Number(r.amount))||Number(r.amount)<0)return send(400,{error:'Amount must be a nonnegative number'});
 if(!PmoSchedule.validDate(r.entryDate))return send(400,{error:'Enter a valid financial record date'});
 r.amount=Number(r.amount);r.currency=project.currency||'USD';
 }
 if(kind==='tasks'&&!['To do','In progress','Done','Blocked'].includes(r.status))return send(400,{error:'Invalid task status'});
 if(['tasks','raid','changeOrders','financialEntries','resources'].includes(kind)&&r.workstreamId&&!all('workstreams').some(w=>w.id===r.workstreamId&&w.projectId===r.projectId))return send(400,{error:'Workstream must belong to the project'});
 if(kind==='raid'&&(!['Risk','Assumption','Issue','Dependency','Decision','Action'].includes(r.type)||!['Open','In progress','Resolved'].includes(r.status)))return send(400,{error:'Invalid RAID type or status'});
 if(kind==='raid'){if(!['Low','Medium','High','Critical'].includes(r.severity))return send(400,{error:'Invalid severity'});if(r.type==='Risk')for(const key of ['probability','impact']){r[key]=Number(r[key]||3);if(!Number.isInteger(r[key])||r[key]<1||r[key]>5)return send(400,{error:'Risk scores must be integers from 1 to 5'});}}
 if(['changeOrders','statusUpdates'].includes(kind)){
 if(old&&input.projectId&&input.projectId!==old.projectId)return send(400,{error:'Project records cannot move between projects'});
 if(typeof r.description!=='string'||!r.description.trim())return send(400,{error:'Enter the update or change details'});
 if(kind==='changeOrders'){
 if(!['Draft','Submitted','Approved','Rejected'].includes(r.status))return send(400,{error:'Invalid change order status'});
 for(const key of ['budgetImpact','scheduleImpact']){if(!['number','string'].includes(typeof r[key])||!String(r[key]).trim()||!Number.isFinite(Number(r[key]))||(key==='scheduleImpact'&&!Number.isInteger(Number(r[key]))))return send(400,{error:'Enter a valid budget impact and whole-day schedule impact'});r[key]=Number(r[key]);}
 }
 }
 if(r.due&&!/^\d{4}-\d{2}-\d{2}$/.test(r.due))return send(400,{error:'Use a valid due date'});
 if(kind==='tasks')return send(old?200:201,schedule.save(actor,input,old,r));
 if(assignmentTargets){
 const created=auth.transaction(()=>{
  const existing=all('resources').filter(record=>(record.resourceId||record.id)===r.resourceId);
  return assignmentTargets.filter(target=>!existing.some(record=>record.projectId===target.projectId&&(record.workstreamId||'')===target.workstreamId)).map(target=>{
   const assignment={...r,...target,id:randomUUID()};
   put(kind,assignment);
   auth.audit(actor,'resources.created',assignment.id,{projectId:assignment.projectId,revision:assignment.revision});
   return assignment;
  });
 });
 return send(201,{created:created.length,skipped:assignmentTargets.length-created.length});
 }

 auth.transaction(()=>{put(kind,r);if(kind==='projects'&&!old){auth.grantCreator(actor,r.id);addResourceWorkstreams(r);}auth.audit(actor,kind+(old?'.updated':'.created'),r.id,{projectId:kind==='projects'?r.id:r.projectId,revision:r.revision});});return send(old?200:201,r);
 }
 return send(405,{error:'Method not allowed'});
 }
 const file=url.pathname==='/'?'index.html':url.pathname.slice(1);if(!['index.html','app.js','identity.js','portfolios.js','overview.js','my-work.js','financials.js','health-core.js','health-settings.js','assistant.js','schedule-core.js','schedule.js','stages-core.js','project-registers.js','project-location.js','styles.css'].includes(file)){res.writeHead(404);return res.end('Not found');}
 res.writeHead(200,{'Content-Type':file.endsWith('.css')?'text/css':file.endsWith('.js')?'text/javascript':'text/html','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data:; script-src 'self'; connect-src 'self'; frame-ancestors 'none'"});res.end(readFileSync(path.join(root,'public',file)));
 }catch(e){send(e.status||(e instanceof SyntaxError?400:500),{error:e.status?e.message:e instanceof SyntaxError?'Invalid JSON':'Request failed'});}
});
server.requestTimeout=15000;server.headersTimeout=10000;
server.listen(process.env.PORT||3000,host,()=>console.log(`PathToo PMO listening on ${host}:${process.env.PORT||3000}`));
