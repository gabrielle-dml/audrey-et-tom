/* RSVP : recherche d'un foyer et envoi des réponses.
   L'adresse du script Google (SCRIPT_URL) se règle dans reponse.html. */
{
  /* ----- RSVP ----- */
  const EVENTS = [
    { cle: 'mairie', nom: 'Mairie' }, { cle: 'eglise', nom: 'Église' },
    { cle: 'vin', nom: "Vin d'honneur" }, { cle: 'repas', nom: 'Repas' }, { cle: 'brunch', nom: 'Brunch' }
  ];
  const TYPES = { 'adulte': 'Adulte', 'enfant': 'Enfant', '+1': 'Accompagnant·e' };
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[-'’]/g, ' ').replace(/\s+/g, ' ').trim();

  /* Données d'exemple pour le mode démo (quand SCRIPT_URL est vide). */
  const DEMO = [
    { foyer: 'Martin', prenom: 'Sophie', nom: 'Martin', type: 'adulte', inv: ['mairie', 'eglise', 'vin', 'repas', 'brunch'] },
    { foyer: 'Martin', prenom: 'Paul', nom: 'Martin', type: '+1', inv: ['mairie', 'eglise', 'vin', 'repas', 'brunch'] },
    { foyer: 'Martin', prenom: 'Léa', nom: 'Martin', type: 'enfant', inv: ['eglise', 'vin', 'repas'] },
    { foyer: 'Dubois', prenom: 'Marc', nom: 'Dubois', type: 'adulte', inv: ['eglise', 'vin'] },
    { foyer: 'Dubois', prenom: 'Claire', nom: 'Dubois', type: 'adulte', inv: ['eglise', 'vin'] }
  ];
  const demoSaved = {};
  const demo = {
    find(name) {
      const n = norm(name);
      const me = DEMO.find(p => norm(p.prenom + ' ' + p.nom) === n || norm(p.nom + ' ' + p.prenom) === n);
      if (!me) return { ok: false, error: 'notfound' };
      const saved = demoSaved[me.foyer] || {};
      return {
        ok: true, ferme: false, commentaire: saved.comment || '',
        personnes: DEMO.filter(p => p.foyer === me.foyer).map(p => {
          const s = (saved.people || []).find(x => x.prenom === p.prenom && x.nom === p.nom);
          const invite = {}, reponse = {};
          EVENTS.forEach(e => {
            invite[e.cle] = p.inv.includes(e.cle);
            reponse[e.cle] = s && invite[e.cle] ? (s.events[e.cle] ? 'Oui' : 'Non') : '';
          });
          return { prenom: p.prenom, nom: p.nom, type: p.type, invite, reponse, allergies: s ? s.allergies : '', repondu: !!s };
        })
      };
    },
    save(req) {
      const me = DEMO.find(p => norm(p.prenom + ' ' + p.nom) === norm(req.name) || norm(p.nom + ' ' + p.prenom) === norm(req.name));
      demoSaved[me.foyer] = { people: req.people, comment: req.comment };
      return { ok: true };
    }
  };

  async function api(body) {
    if (!SCRIPT_URL) {
      await new Promise(r => setTimeout(r, 400));
      return body.action === 'find' ? demo.find(body.name) : demo.save(body);
    }
    const res = await fetch(SCRIPT_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(body)
    });
    return res.json();
  }

  let current = null;   // { name, data }
  if (!SCRIPT_URL) $('demo').hidden = false;

  function show(step) {
    $('step1').hidden = step !== 1;
    $('msg1').hidden = step !== 1;
    $('step2').hidden = step !== 2;
    $('step3').hidden = step !== 3;
  }

  $('step1').addEventListener('submit', async e => {
    e.preventDefault();
    const name = $('who').value.trim();
    const msg = $('msg1');
    msg.className = 'msg';
    if (name.split(/\s+/).length < 2) {
      msg.className = 'msg err';
      msg.textContent = 'Merci d\'indiquer votre prénom et votre nom.';
      return;
    }
    $('findBtn').disabled = true;
    msg.textContent = 'Recherche…';
    try {
      const data = await api({ action: 'find', name });
      if (!data.ok) {
        msg.className = 'msg err';
        msg.textContent = data.error === 'notfound'
          ? 'Nous ne trouvons pas ce nom. Vérifiez l\'orthographe (comme sur le faire-part) ou écrivez-nous.'
          : 'Un problème est survenu. Merci de réessayer dans un instant.';
        return;
      }
      msg.textContent = '';
      current = { name, data };
      const anyAnswer = data.personnes.some(p => p.repondu);
      if (anyAnswer) renderDone(true); else renderForm();
    } catch (err) {
      msg.className = 'msg err';
      msg.textContent = 'Connexion impossible. Vérifiez votre réseau et réessayez.';
    } finally {
      $('findBtn').disabled = false;
    }
  });

  const boxes = () => [...$('grid').querySelectorAll('input[type=checkbox]')];
  let mode = null;   // 'all' | 'some' | 'none'

  function setMode(m) {
    mode = m;
    document.querySelectorAll('.choice').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.mode === m)));
    $('extras').hidden = m === 'none';
    $('msg2').textContent = '';
  }
  function syncRows() {
    $('grid').querySelectorAll('tbody tr').forEach(tr => {
      const bs = [...tr.querySelectorAll('input[type=checkbox]')];
      const btn = tr.querySelector('.rowbtn');
      if (btn) btn.textContent = bs.every(b => b.checked) ? 'Ne vient pas' : 'Vient à tout';
    });
  }
  function fromBoxes() {
    const bs = boxes();
    if (bs.every(b => b.checked)) return 'all';
    if (bs.every(b => !b.checked)) return 'none';
    return 'some';
  }

  function renderForm() {
    const { data } = current;
    const ps = data.personnes;
    const solo = ps.length === 1;
    const me = ps.find(p => norm(p.prenom + ' ' + p.nom) === norm(current.name) || norm(p.nom + ' ' + p.prenom) === norm(current.name)) || ps[0];
    $('hello').textContent = 'Bonjour ' + me.prenom + ' !';
    const names = ps.map(p => p.prenom);
    $('forwho').textContent = solo ? 'Votre invitation :' : 'Vous répondez pour ' + names.slice(0, -1).join(', ') + ' et ' + names[names.length - 1] + '.';
    $('cAll').textContent = solo ? 'Je serai là' : 'Nous serons tous là';
    $('cAllSub').textContent = solo ? 'À tous les moments où vous êtes invité·e' : 'Tout le monde, à tous les moments où chacun est invité';
    $('cNone').textContent = solo ? 'Je ne pourrai pas venir' : 'Nous ne pourrons pas venir';

    const evs = EVENTS.filter(e => ps.some(p => p.invite[e.cle]));
    const dis = data.ferme ? 'disabled' : '';
    $('grid').innerHTML =
      '<thead><tr><th scope="col">Invité·e</th>' + evs.map(e => `<th scope="col">${esc(e.nom)}</th>`).join('') + '</tr></thead><tbody>' +
      ps.map((p, i) => '<tr><td class="who"><div class="line"><b>' + esc(p.prenom + ' ' + p.nom) + '</b><span class="tag">' + esc(TYPES[p.type] || p.type) + '</span>' +
        (solo || data.ferme ? '' : `<button type="button" class="rowbtn" data-row="${i}">Vient à tout</button>`) + '</div></td>' +
        evs.map(e => p.invite[e.cle]
          ? `<td><label class="cell"><input type="checkbox" id="p${i}-${e.cle}" ${p.reponse[e.cle] === 'Oui' ? 'checked' : ''} ${dis} aria-label="${esc(p.prenom + ' : ' + e.nom)}"><span class="evn">${esc(e.nom)}</span></label></td>`
          : '<td class="no"><span class="na" title="Non invité·e">–</span></td>').join('') + '</tr>').join('') +
      '</tbody>';

    $('allergies').innerHTML = ps.map((p, i) => `<div><label for="p${i}-all">Allergies ou régime de ${esc(p.prenom)}</label>
      <input type="text" id="p${i}-all" value="${esc(p.allergies)}" placeholder="Aucune" ${dis}></div>`).join('');

    const answered = ps.some(p => p.repondu);
    setMode(answered ? fromBoxes() : null);
    syncRows();
    $('comment').value = data.commentaire || '';
    $('comment').disabled = !!data.ferme;
    $('saveBtn').hidden = !!data.ferme;
    $('msg2').className = 'msg';
    $('msg2').textContent = data.ferme ? 'La date limite est passée : les réponses ne peuvent plus être modifiées. Écrivez-nous en cas de changement.' : '';
    show(2);
    $('reponse').scrollIntoView({ behavior: 'smooth' });
  }

  document.querySelectorAll('.choice').forEach(b => b.addEventListener('click', () => {
    if (current?.data.ferme) return;
    const m = b.dataset.mode;
    if (m === 'all') boxes().forEach(x => { x.checked = true; });
    if (m === 'none') boxes().forEach(x => { x.checked = false; });
    setMode(m);
    syncRows();
    if (m === 'some') $('grid').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }));
  $('grid').addEventListener('change', () => { setMode(fromBoxes() === 'all' ? 'all' : 'some'); syncRows(); });
  $('grid').addEventListener('click', e => {
    const btn = e.target.closest('.rowbtn');
    if (!btn) return;
    const bs = [...btn.closest('tr').querySelectorAll('input[type=checkbox]')];
    const all = bs.every(b => b.checked);
    bs.forEach(b => { b.checked = !all; });
    setMode(fromBoxes() === 'all' ? 'all' : (fromBoxes() === 'none' ? 'none' : 'some'));
    syncRows();
  });

  $('step2').addEventListener('submit', async e => {
    e.preventDefault();
    if (!mode) {
      $('msg2').className = 'msg err';
      $('msg2').textContent = 'Choisissez d\'abord une des trois réponses ci-dessus.';
      return;
    }
    if (mode !== 'none' && fromBoxes() === 'none') {
      $('msg2').className = 'msg err';
      $('msg2').textContent = 'Aucun moment n\'est coché. Cochez au moins un moment, ou choisissez « ne pourrons pas venir ».';
      return;
    }
    const people = current.data.personnes.map((p, i) => {
      const events = {};
      EVENTS.forEach(ev => { if (p.invite[ev.cle]) events[ev.cle] = $(`p${i}-${ev.cle}`).checked; });
      return { prenom: p.prenom, nom: p.nom, events, allergies: $(`p${i}-all`).value.trim() };
    });
    const comment = $('comment').value.trim();
    $('saveBtn').disabled = true;
    $('msg2').className = 'msg';
    $('msg2').textContent = 'Envoi en cours…';
    try {
      const res = await api({ action: 'save', name: current.name, people, comment });
      if (!res.ok) {
        $('msg2').className = 'msg err';
        $('msg2').textContent = res.error === 'closed'
          ? 'La date limite est passée. Écrivez-nous pour tout changement.'
          : 'L\'envoi n\'a pas fonctionné. Merci de réessayer.';
        return;
      }
      current.data.commentaire = comment;
      current.data.personnes.forEach((p, i) => {
        EVENTS.forEach(ev => { p.reponse[ev.cle] = p.invite[ev.cle] ? (people[i].events[ev.cle] ? 'Oui' : 'Non') : ''; });
        p.allergies = people[i].allergies;
        p.repondu = true;
      });
      renderDone(false);
    } catch (err) {
      $('msg2').className = 'msg err';
      $('msg2').textContent = 'Connexion impossible : votre réponse n\'a pas été envoyée. Réessayez.';
    } finally {
      $('saveBtn').disabled = false;
    }
  });

  function renderDone(fromBefore) {
    const { data } = current;
    const coming = data.personnes.some(p => EVENTS.some(e => p.reponse[e.cle] === 'Oui'));
    $('doneTitle').textContent = fromBefore ? 'Votre réponse' : (coming ? 'Merci, à très bientôt !' : 'Merci de nous avoir prévenus');
    $('doneText').textContent = fromBefore
      ? 'Voici ce que nous avons reçu pour votre foyer.'
      : (coming ? 'Votre réponse est bien enregistrée. Nous avons hâte de vous voir !' : 'Votre réponse est bien enregistrée. Vous nous manquerez.');
    $('recap').innerHTML = data.personnes.map(p => {
      const yes = EVENTS.filter(e => p.reponse[e.cle] === 'Oui').map(e => e.nom);
      const line = yes.length ? yes.join(', ') : 'Ne pourra pas venir';
      return `<li><b>${esc(p.prenom)} ${esc(p.nom)}</b><span>${esc(line)}${p.allergies ? ' · ' + esc(p.allergies) : ''}</span></li>`;
    }).join('');
    $('editBtn').textContent = data.ferme ? 'Retour' : 'Modifier ma réponse';
    show(3);
  }

  $('editBtn').addEventListener('click', () => { if (current.data.ferme) { show(1); } else { renderForm(); } });
  $('backBtn').addEventListener('click', () => { current = null; $('who').value = ''; show(1); $('who').focus(); });
}
