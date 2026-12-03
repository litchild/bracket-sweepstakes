const pilot = {
  board: [], mine:null, scored:0, closed:false, closesAt:'2026-12-02T16:00:00Z',
  crowd:{roots:{},champions:{},games:{}}, serial:0, loaded:false, error:false
};
function visitorToken() {
  let token=localStorage.getItem('pilot-dec-token');
  if(!token){
    token=Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,'0')).join('');
    localStorage.setItem('pilot-dec-token',token);
  }
  return token;
}
async function pilotRequest(action,body) {
  const response=await fetch('/api/pilot?action='+action,{
    method:body?'POST':'GET',cache:'no-store',
    headers:{'Content-Type':'application/json',Authorization:'Bearer '+visitorToken()},
    body:body?JSON.stringify(body):undefined
  });
  const data=await response.json();
  if(!response.ok)throw new Error(data.error||'storage');
  return data;
}
async function refreshPilot() {
  const serial=++pilot.serial;
  const wasClosed=pilot.closed;
  try {
    const data=await pilotRequest('board');
    if(serial!==pilot.serial)return;
    Object.assign(pilot,data,{loaded:true,error:false});
    S.dbState='on';
    if(data.mine && !countPicks(S.picks) && !load('bs-draft')){
      S.picks={...data.mine.picks}; S.root=data.mine.root==='manual'?null:data.mine.root;
      S.cnTeam=S.root?S.picks['F6-0']:null;
      renderAllLocal();
    }
    if(data.mine && !$('pilotName').value)$('pilotName').value=data.mine.name;
  } catch {
    if(serial!==pilot.serial)return;
    pilot.error=true; S.dbState='off';
  }
  if(pilot.closed!==wasClosed)renderAll();
  else {renderLive(); renderBar();}
  renderContactButtons();
  if(S.tab==='standings')renderPilotBoard();
  if(S.tab==='crowd')renderCrowd();
}
const sendingEvents=new Set();
async function pilotEvent(event) {
  try {
    let session=sessionStorage.getItem('pilot-session');
    if(!session){session=crypto.randomUUID();sessionStorage.setItem('pilot-session',session);}
    const store=event==='visit'?sessionStorage:localStorage, key='pilot-event-'+event;
    if(store.getItem(key)||sendingEvents.has(event))return;
    sendingEvents.add(event);
    await pilotRequest('event',{event,session});store.setItem(key,'1');
  } catch { /* A failed visit count must never prevent entry. */ }
  finally {sendingEvents.delete(event);}
}
function recordProgress(count) {
  if(count){pilotEvent('start');track('start','bracket');}
  if(count===63){pilotEvent('complete');track('complete','bracket');}
}
function renderPilotBoard() {
  $('boardProgress').textContent=pilot.scored+' / 63';
  const own=pilot.board.find(e=>e.id===pilot.mine?.id);
  $('myStanding').textContent=own && own.rank ? 'Your rank: #'+own.rank+' · '+own.correct+' / '+pilot.scored : 'Your standing';
  $('boardStatus').textContent=pilot.error?'Could not refresh standings. Try again.':
    !pilot.loaded?'Loading standings…':!pilot.board.length?(locked()?'No entries were submitted.':'Be the first to submit a bracket.'):
    !pilot.scored?(locked()?'Entries are closed. Rankings are pending results.':'Entries received. Scores appear when the organizer releases results.'):own?'Your submitted picks are scored below.':'Ranked by correct picks.';
  const list=$('leaderRows');list.replaceChildren();
  for(const row of pilot.board) {
    const li=el('li'), name=el('b','',row.name);
    name.translate=false;
    li.append(el('span','',row.rank?'#'+row.rank:'·'),name);
    if(row.id===pilot.mine?.id){li.classList.add('is-mine');li.append(el('small','','You'));}
    li.append(el('strong','',pilot.scored?row.correct+' / '+pilot.scored:'—'));list.append(li);
  }
}
function renderContactButtons(){
  for(const button of document.querySelectorAll('[data-prize-contact]')){
    button.hidden=!pilot.mine;
    button.textContent=pilot.mine?.hasWechatId?'Update my WeChat ID':'Add my WeChat ID';
  }
}
function openEntryDialog(mode){
  const contactOnly=mode==='contact';
  if(contactOnly ? !pilot.mine : locked()||countPicks(S.picks)!==63)return;
  const needsContact=contactOnly||!pilot.mine?.hasWechatId;
  $('entryForm').dataset.mode=contactOnly?'contact':'entry';
  $('pilotDialogTitle').textContent=contactOnly?'Prize contact':'Submit your Bracket Battle entry';
  $('pilotSave').textContent=contactOnly?'Save WeChat ID':'Save my entry';
  $('pilotNicknameFields').hidden=contactOnly;
  $('pilotName').disabled=contactOnly;
  $('pilotContactFields').hidden=!needsContact;
  $('pilotWechat').disabled=!needsContact;
  $('pilotContactSaved').hidden=needsContact;
  $('entryError').textContent='';$('entryDialog').showModal();
  $(contactOnly?'pilotWechat':'pilotName').focus();
}
function initPilot(){
  $('boardRefresh').addEventListener('click',refreshPilot);
  document.querySelectorAll('[data-prize-contact]').forEach(button=>button.addEventListener('click',()=>openEntryDialog('contact')));
  $('entryDialog').addEventListener('close',()=>{$('pilotWechat').value='';});
  $('entryCancel').addEventListener('click',()=>$('entryDialog').close());
  $('entryForm').addEventListener('submit',async e=>{
    e.preventDefault();if(S.busy)return;
    const action=$('entryForm').dataset.mode;
    const body=action==='contact'?{}:{name:$('pilotName').value,picks:S.picks,root:S.root};
    if(!$('pilotWechat').disabled)body.wechatId=$('pilotWechat').value.trim();
    const submit=$('pilotSave'); S.busy=true;submit.disabled=true;renderBar();
    try {
      const {entry}=await pilotRequest(action,body);
      pilot.mine=entry;renderContactButtons();$('entryDialog').close();
      if(action==='entry')navigateTo('standings');
      $('sMsg').textContent=action==='contact'?'WeChat ID saved.':'Entry saved.';
      await refreshPilot();
    } catch(error) {
      if(error.message==='closed')pilot.closed=true;
      const messages={closed:'The entry deadline has passed.',name:'Use a nickname of 1 to 32 characters.',wechat:'Enter your WeChat ID using 6 to 64 letters, numbers, hyphens or underscores.',stale:'Your entry changed in another tab. Close this window, refresh and try again.'};
      $('entryError').textContent=messages[error.message]||'Could not save. Check your connection and try again.';
      if(error.message==='wechat')$('pilotWechat').focus();
    } finally {S.busy=false;submit.disabled=false;renderBar();}
  });
  refreshPilot();trackVisit();track('tab',S.tab);pilotEvent('visit');recordProgress(countPicks(S.picks));
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshPilot();});
  setInterval(()=>{if(!document.hidden && (S.tab==='standings'||(S.tab==='bracket'&&!locked())))refreshPilot();},45000);
  const untilClose=Date.parse(pilot.closesAt)-Date.now();
  if(untilClose>0 && untilClose<2147483647)setTimeout(()=>{pilot.closed=true;renderAll();},untilClose);
}
