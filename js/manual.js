// Practice stays on this device, separate from the December contest and its analytics.
const manualDraftKey = 'bs-manual-practice-v1';
let practicePicks = {}, practiceMatch;

function initManual() {
  const saved = load(manualDraftKey) || {};
  for (const game of GAMES) {
    const winner = saved.picks?.[game.id];
    if (winner && cands(game, practicePicks).includes(winner)) practicePicks[game.id] = winner;
  }
  const url = new URL(location.href);
  const schoolGame = openingMatch(url.searchParams.get('school'));
  practiceMatch = schoolGame || manualMatch(practicePicks, saved.current);
  if (schoolGame) {
    saveManual();
    url.searchParams.delete('school');
    history.replaceState(null, '', url);
  }
  for (const id of ['893', '201142', '1628369']) {
    const player = NBA_ALUMNI.find(alum => alum.id === id);
    const button = el('button', 'court-alum');
    button.type = 'button';
    const words = el('span');
    words.append(el('b', '', player.name), el('small', '', TEAMS[player.team].name));
    const arrow = el('span', 'court-arrow', '→');
    arrow.setAttribute('aria-hidden', 'true');
    button.append(alumniPortrait(player), words, arrow);
    button.addEventListener('click', () => openManualSchool(player.team));
    $('manual-stars').append(button);
  }
  $('manual-back').addEventListener('click', () => moveManual(adjacentMatch(practicePicks, practiceMatch.id, -1)));
  $('manual-next').addEventListener('click', () => {
    if (!practicePicks[practiceMatch.id]) return;
    moveManual(nextManualMatch(practicePicks, practiceMatch.id));
  });
  renderManual();
}
function saveManual() { store(manualDraftKey, {picks:practicePicks, current:practiceMatch.id}); }
function selectPracticeWinner(game, team) {
  practiceMatch = game;
  practicePicks = applyPick(practicePicks, game.id, team);
  saveManual();
  renderManual();
}
function moveManual(game) {
  if (!game) return;
  practiceMatch = game;
  saveManual(); renderManual();
  $('manual-teams').querySelector('button').focus({preventScroll:true});
}
function openManualSchool(team) {
  if (inPracticeGrid()) {
    history.replaceState(null, '', '#practice-picks');
    setPracticeGrid(false);
    renderAllLocal();
  }
  moveManual(openingMatch(team));
  $('practice-picks').scrollIntoView({block:'start'});
}
function renderManual() {
  const game = practiceMatch, count = countPicks(practicePicks);
  const winner = practicePicks[game.id];
  $('manual-region').textContent = game.br === 'F' ? 'National finals' : BR[game.br].name;
  $('manual-round').textContent = ROUND_NAME[game.round];
  $('manual-count').textContent = count + ' / 63';
  $('manual-progress').value = count;
  const teams = $('manual-teams'); teams.replaceChildren();
  for (const id of cands(game, practicePicks)) {
    const team = TEAMS[id], row = el('div', 'court-row'), button = el('button', 'court-pick');
    button.type = 'button'; button.dataset.team = id;
    button.setAttribute('aria-pressed', String(winner === id));
    button.setAttribute('aria-label', 'Pick ' + team.name + ', seed ' + team.seed);
    const words = el('span', 'court-school');
    words.append(el('strong','',team.name), el('small','',team.seed + ' seed'));
    const check = el('span', 'court-check', winner === id ? '✓' : '');
    check.setAttribute('aria-hidden','true');
    button.append(teamLogo(id), words, check);
    button.addEventListener('click', () => {
      selectPracticeWinner(game, id);
      teams.querySelector('[data-team="' + id + '"]').focus({preventScroll:true});
    });
    const info = el('button','court-info','ⓘ'); info.type = 'button';
    info.setAttribute('aria-label','About ' + team.name);
    info.addEventListener('click', () => showTeamProfile(id));
    row.append(button,info); teams.append(row);
  }
  $('manual-back').disabled = !adjacentMatch(practicePicks, game.id, -1);
  $('manual-next').disabled = !winner || (count === 63 && game.round === 6);
  $('manual-feedback').textContent = count === 63 ? 'Your champion: ' + TEAMS[practicePicks['F6-0']].name :
    winner ? TEAMS[winner].name + ' advances.' : 'Practice only. Saved on this device.';
}
