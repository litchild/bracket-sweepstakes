const L = require('../../utils/logic');
const S = require('../../utils/store');
const V = require('../../utils/view');

const copy = {
  zh: {
    title:'谁能晋级？', label:'模拟预测', intro:'点选你看好的球队。你选出的胜队将在下一轮相遇。',
    share:'邀请朋友来预测', previous:'上一场', next:'下一场 →', hint:'这是练习，进度保存在本机。', advances:' 晋级。', champion:'你选的冠军：',
    stars:'从熟悉的球星开始', alumni:'NBA 球星的母校', help:'什么是种子排名？', seed:'种子排名从 1 到 16。数字越小，赛前排名越高。',
    clear:'清空本机草稿', clearBody:'只清除当前预测。之前保存的名单和练习进度会保留。',
    locked:'本机已开始计分，预测已锁定。', entry:'保存本机预测', name:'昵称', saved:'已保存', changed:'预测已修改，可重新保存。', invalid:'请填入昵称并完成 63 场预测。',
    nextFan:'下一位球迷 →', standings:'查看本机排名 →', national:'全国决赛阶段', school:'查看学校资料',
    regions:{E:'东区',S:'南区',W:'西区',M:'中西区'}, rounds:['','64 强','32 强','甜蜜十六强','精英八强','最终四强','冠军赛']
  },
  en: {
    title:'Who advances?', label:'Bracket practice', intro:'Tap the team you think will win. Your winners meet in the next round.',
    share:'Invite a friend to pick', previous:'Previous game', next:'Next game →', hint:'Practice picks save on this device.', advances:' advances.', champion:'Your champion: ',
    stars:'Start with a star you know.', alumni:'NBA connections', help:'What is a seed?', seed:'Teams are ranked 1 to 16 in their region. A smaller number means a higher rank.',
    clear:'Clear local draft', clearBody:'Earlier saved entries and practice progress stay on this device.',
    locked:'Local scoring has started. Picks are locked.', entry:'Save local entry', name:'Fan name', saved:'Saved', changed:'Picks changed. Save your entry again.', invalid:'Enter a name and make all 63 picks.',
    nextFan:'Next fan →', standings:'See local standings →', national:'National finals', school:'School profile',
    regions:{E:'East',S:'South',W:'West',M:'Midwest'}, rounds:L.ROUND_NAME
  }
};
const stars = [
  {id:'S6',zh:'迈克尔·乔丹',en:'Michael Jordan'},
  {id:'W11',zh:'凯文·杜兰特',en:'Kevin Durant'},
  {id:'E1',zh:'杰森·塔图姆',en:'Jayson Tatum'}
];

Page({
  data:{name:'', showSeed:false, current:'', pendingTeam:''},
  onLoad(options){this.setData({pendingTeam:options && options.team || ''});},
  onShow(){
    const team = this.data.pendingTeam || V.takeMatchTeam();
    const first = team && L.openingMatch(team);
    if(first) S.change(state=>{state.cursor=first.id;});
    this.setData({pendingTeam:''}); this.refresh();
  },
  refresh(){
    const state=S.load(), game=L.manualMatch(state.picks,state.cursor);
    const count=L.countPicks(state.picks), winner=state.picks[game.id], words=copy[state.language];
    wx.setNavigationBarTitle({title:state.language==='zh'?'我的预测':'My bracket'});
    const entry=state.entries.find(e=>e.id===state.submittedId);
    this.setData({
      current:game.id, match:V.game(game,state.picks), count, words, language:state.language,
      regionName:words.regions[game.br] || words.national, roundName:words.rounds[game.round],
      previous:!!L.adjacentMatch(state.picks,game.id,-1), nextEnabled:!!winner && !(count===63 && game.round===6),
      feedback:count===63 ? words.champion+L.TEAMS[state.picks['F6-0']].name : winner ? L.TEAMS[winner].name+words.advances : words.hint,
      stars:stars.map(s=>({id:s.id,player:s[state.language],team:V.team(s.id)})),
      locked:!!Object.keys(state.results).length, submitted:!!entry, name:entry && !this.data.name ? entry.name : this.data.name,
      dirty:!!entry && (count!==63 || L.encode(entry.picks)!==L.encode(state.picks) || entry.root!==state.root)
    });
  },
  language(){S.change(s=>{s.language=s.language==='en'?'zh':'en';});this.refresh();},
  seed(){this.setData({showSeed:!this.data.showSeed});},
  pick(e){
    const {game,id}=e.currentTarget.dataset;
    if(this.data.locked || !id || game!==this.data.current)return;
    S.pick(game,id);this.refresh();wx.vibrateShort({type:'light'});
  },
  move(game){
    if(!game)return;
    S.change(s=>{s.cursor=game.id;});this.refresh();
  },
  back(){this.move(L.adjacentMatch(S.load().picks,this.data.current,-1));},
  next(){
    if(!this.data.nextEnabled)return;
    const picks=S.load().picks;
    this.move(L.nextManualMatch(picks,this.data.current));
  },
  matchup(e){this.move(L.openingMatch(e.currentTarget.dataset.id));wx.pageScrollTo({scrollTop:0});},
  profile:V.profile,
  clear(){
    if(this.data.locked)return;
    wx.showModal({title:this.data.words.clear,content:this.data.words.clearBody,success:r=>{if(r.confirm)this.nextFan();}});
  },
  name(e){this.setData({name:e.detail.value});},
  submit(){
    const ok=S.submit(this.data.name);
    wx.showToast({title:ok?this.data.words.saved:this.data.words.invalid,icon:ok?'success':'none'});this.refresh();
  },
  nextFan(){
    if(this.data.locked)return;
    S.change(s=>{s.picks={};s.root='';s.submittedId='';s.cursor='';});
    this.setData({name:''});this.refresh();wx.pageScrollTo({scrollTop:0});
  },
  standings(){V.go('standings');},
  onShareAppMessage(){
    const game=L.G[this.data.current], path='/pages/bracket/index';
    if(!game || !game.srcT)return V.share(this.data.words.title,path);
    const [a,b]=game.srcT.map(id=>L.TEAMS[id].name);
    return V.share(a+' vs '+b+' · '+this.data.words.title,path+'?team='+game.srcT[0]);
  }
});
