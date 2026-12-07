/* Saisie de séances et recherche dans la bibliothèque locale. */
(() => {
  'use strict';
  const SE = window.SE;
  const draftKey = 'se_session_draft_v1';
  const blank = () => ({exercise:'', sets:'3', quantity:'8', unit:'rép.', weight:'', note:''});
  const number = value => Number(String(value).replace(',', '.'));
  const normalize = value => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  function filterBooks() {
    const box = document.querySelector('#fileList');
    const query = normalize(document.querySelector('#bookSearch').value);
    const files = Array.from(box.querySelectorAll('.file'));
    if (document.querySelector('#bookOrder').value === 'name') {
      files.sort((a,b) => a.querySelector('b').textContent.localeCompare(b.querySelector('b').textContent,'fr'));
      files.forEach(el => box.appendChild(el));
    }
    let visible = 0;
    for (const el of files) {
      const match = normalize(el.querySelector('b').textContent).includes(query);
      el.style.display = match ? '' : 'none';
      if (match) visible++;
    }
    document.querySelector('#noMatch').hidden = !files.length || visible > 0;
  }
  const render = SE.renderHome;
  SE.renderHome = () => { render(); filterBooks(); };
  document.querySelector('#bookSearch').oninput = filterBooks;
  document.querySelector('#bookOrder').onchange = () => SE.renderHome();

  function buildBook(draft) {
    const wb = SE.newWorkbook(draft.title.trim());
    const sh = wb.sheets[0];
    sh.name = 'Séance';
    sh.rows = Math.max(sh.rows, draft.rows.length + 10);
    const b = new SE.Builder(sh);
    const text = value => "'" + value;
    b.widths([200,72,88,84,108,115,115,200]);
    b.banner(0,0,7,text(wb.name),text(draft.date));
    b.row(2,0,['Exercice','Séries','Quantité','Unité','Charge (kg)','Répétitions','Maintien (s)','Notes'],{bg:'#243445',fc:'#FFFFFF',b:true});
    draft.rows.forEach((row,i) => {
      const r = i+4;
      b.row(i+3,0,[text(row.exercise.trim()),number(row.sets),number(row.quantity),row.unit,row.weight ? number(row.weight) : '',
        '=IF(D'+r+'="rép.",B'+r+'*C'+r+',0)', '=IF(D'+r+'="s",B'+r+'*C'+r+',0)',text(row.note)]);
      if (i%2===0) b.style(i+3,0,i+3,7,{bg:'#EDF5F4',fc:'#182625'});
    });
    const end = draft.rows.length + 3;
    b.row(end,0,['Total','=SUM(B4:B'+end+')','','','','=SUM(F4:F'+end+')','=SUM(G4:G'+end+')',''],{bg:'#173F39',fc:'#FFFFFF',b:true});
    sh.freezeR = 3;
    return wb;
  }

  function startSession() {
    const now = new Date();
    const localDate = new Date(now.getTime()-now.getTimezoneOffset()*60000).toISOString().slice(0,10);
    let draft = {title:'Séance du '+now.toLocaleDateString('fr-FR'), date:localDate, rows:[blank()]};
    try {
      const saved = JSON.parse(localStorage.getItem(draftKey));
      if (saved && typeof saved.title==='string' && typeof saved.date==='string' && Array.isArray(saved.rows) && saved.rows.length && saved.rows.every(row => row && Object.keys(blank()).every(k => typeof row[k]==='string'))) draft=saved;
    } catch {}
    const body = SE.h('<form class="coach-form"><div class="coach-meta"><label>Nom de la séance<input required maxlength="100" name="title"></label><label>Date<input required type="date" name="date"></label></div><div class="coach-rows"></div><datalist id="exerciseList"></datalist><button class="btn" type="button" data-add>＋ Ajouter un exercice</button><output class="coach-total" aria-live="polite"></output><small class="coach-draft"></small></form>');
    body.onsubmit = e => e.preventDefault();
    body.elements.title.value=draft.title;
    body.elements.date.value=draft.date;
    const library = body.querySelector('datalist');
    [...new Set([...SE.allExercises(),'Full planche','Front lever','Handstand','Tractions lestées'])].forEach(name => library.appendChild(new Option(name,name)));
    function sync() {
      draft.title=body.elements.title.value;
      draft.date=body.elements.date.value;
      let reps=0, seconds=0, sets=0;
      draft.rows.forEach(row => {
        if (!row.exercise.trim()) return;
        const n=number(row.sets)||0, q=number(row.quantity)||0;
        sets+=n;
        if(row.unit==='s') seconds+=n*q; else reps+=n*q;
      });
      body.querySelector('output').textContent=sets+' séries · '+reps+' répétitions · '+seconds+' s de maintien';
      const status = body.querySelector('.coach-draft');
      try { localStorage.setItem(draftKey,JSON.stringify(draft)); status.textContent='Brouillon enregistré sur cet appareil'; }
      catch { status.textContent='Espace insuffisant pour enregistrer le brouillon'; }
    }
    function draw() {
      const list=body.querySelector('.coach-rows');
      list.replaceChildren();
      draft.rows.forEach((row,i) => {
        const card=SE.h('<fieldset><legend>Exercice '+(i+1)+'</legend><label>Mouvement<input data-k="exercise" list="exerciseList" required maxlength="120" placeholder="Ex. Front lever"></label><div class="coach-values"><label>Séries<input data-k="sets" type="number" min="1" max="999" required></label><label>Quantité<input data-k="quantity" type="number" min="1" max="99999" required></label><label>Unité<select data-k="unit"><option>rép.</option><option>s</option></select></label><label>Charge (kg)<input data-k="weight" type="number" step="any" min="0"></label></div><label>Notes<input data-k="note" maxlength="400" placeholder="Facultatif"></label><button class="btn" type="button" data-remove>Retirer cet exercice</button></fieldset>');
        card.querySelectorAll('[data-k]').forEach(input => {
          input.value=row[input.dataset.k];
          input.oninput=() => {row[input.dataset.k]=input.value; sync();};
        });
        const remove=card.querySelector('[data-remove]');
        remove.disabled=draft.rows.length===1;
        remove.onclick=()=>{draft.rows.splice(i,1);draw();sync();};
        list.appendChild(card);
      });
    }
    body.elements.title.oninput=body.elements.date.oninput=sync;
    body.querySelector('[data-add]').onclick=()=>{draft.rows.push(blank());draw();sync();body.querySelector('fieldset:last-child input').focus();};
    draw(); sync();
    SE.modal({title:'Journal de séance',body,wide:true,buttons:[{label:'Garder le brouillon'},{label:'Créer le classeur',cls:'primary',onClick(){
      if(!body.reportValidity()) return false;
      if(!draft.title.trim() || draft.rows.some(row=>!row.exercise.trim())) {SE.toast('Renseigne le nom de la séance et de chaque mouvement.','err');return false;}
      const wb=buildBook(draft);
      if(!SE.store.save(wb)) return false;
      localStorage.removeItem(draftKey);
      SE.app.open(wb);
    }}]});
  }
  document.querySelector('#startSession').onclick=startSession;
})();