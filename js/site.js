(() => {
  'use strict';

  const pages = [...document.querySelectorAll('.page')];
  const liens = [...document.querySelectorAll('.menu nav a')];
  const lueurs = new Map([...document.querySelectorAll('.lueur')].map((l) => [l.dataset.page, l]));
  const titreSite = document.title;
  const auChangement = new Map();
  const calme = matchMedia('(prefers-reduced-motion: reduce)');
  const racine = document.documentElement;


  const cadre = document.querySelector('main');
  const course = document.querySelector('.course');
  const zones = pages.map((p) => p.querySelector('.defile'));
  const dernier = pages.length - 1;
  let debuts = [];
  let dedans = [];
  let trajet = 1;
  let taille = '';
  let active = -1;
  let saut = false;

  function mesurer() {
    trajet = cadre.clientHeight + parseFloat(getComputedStyle(racine).getPropertyValue('--bande'));
    dedans = zones.map((z) => (z ? Math.max(0, z.scrollHeight - z.clientHeight) : 0));
    let y = 0;
    debuts = dedans.map((d) => { const ici = y; y += d + trajet; return ici; });
    course.style.height = 'calc(' + (debuts[dernier] + dedans[dernier]) + 'px + 100lvh)';
    taille = cadre.clientWidth + 'x' + cadre.clientHeight;
  }

  function lieu(y = scrollY) {
    let i = dernier;
    while (i > 0 && y < debuts[i]) i -= 1;
    const d = Math.max(0, y - debuts[i]);
    return { i, d: Math.min(d, dedans[i]), part: i < dernier ? Math.min(1, Math.max(0, (d - dedans[i]) / trajet)) : 0 };
  }

  const allerA = (y) => scrollTo({ top: y, behavior: 'instant' });

  function placer(page, pos) {
    const visible = Math.abs(pos) < 1;
    if (page.pos === pos) return;
    page.pos = pos;
    page.style.setProperty('--pos', pos);
    const lueur = lueurs.get(page.id);
    if (lueur) {
      lueur.style.setProperty('--pos', pos);
      lueur.style.setProperty('--vue', 1 - Math.abs(pos));
    }
    if (page.classList.contains('visible') !== visible) {
      page.classList.toggle('visible', visible);
      auChangement.get(page.id)?.(visible, saut);
    }
  }

  function activer(i, adresse) {
    if (i === active) return;
    if (active < 0) adresse = false;
    active = i;
    pages.forEach((page, k) => { page.inert = k !== i; });
    liens.forEach((lien) => {
      if (lien.hash === '#' + pages[i].id) lien.setAttribute('aria-current', 'page');
      else lien.removeAttribute('aria-current');
    });
    document.title = i === 0 ? titreSite : pages[i].dataset.titre + ' · KTOD';
    if (adresse) try { history.replaceState(null, '', '#' + pages[i].id); } catch {}
  }

  function rendre() {
    if (saut) return;
    const { i, d, part } = lieu();
    const avance = i + (calme.matches ? Math.round(part) : part);
    pages.forEach((page, k) => placer(page, Math.min(1, Math.max(-1, +(k - avance).toFixed(4)))));
    zones.forEach((z, k) => {
      if (!z) return;
      const y = k < i ? dedans[k] : k > i ? 0 : d;
      if (Math.abs(z.scrollTop - y) > 0.5) z.scrollTop = y;
    });
    activer(part >= 0.5 ? i + 1 : i, true);
  }

  let sens = 1;
  let dernierY = 0;
  let doigt = false;
  let pause;
  let glisse = null;

  function terminer() {
    if (saut || doigt || glisse || calme.matches) return;
    const { i, part } = lieu();
    if (part <= 0 || part >= 1) return;
    const seuil = Math.min(0.12, 80 / trajet);
    const suivante = sens > 0 ? part > seuil : part > 1 - seuil;
    const de = scrollY;
    const vers = suivante ? debuts[i + 1] : debuts[i] + dedans[i];
    const duree = 300 + 500 * Math.abs(vers - de) / trajet;
    const depart = performance.now();
    const moi = glisse = {};
    requestAnimationFrame(function pas(t) {
      if (glisse !== moi) return;
      const x = Math.min(1, Math.max(0, (t - depart) / duree));
      allerA(de + (vers - de) * (1 - (1 - x) ** 3));
      if (x < 1) requestAnimationFrame(pas);
      else glisse = null;
    });
  }

  addEventListener('scroll', () => {
    if (scrollY !== dernierY) sens = scrollY > dernierY ? 1 : -1;
    dernierY = scrollY;
    rendre();
    clearTimeout(pause);
    pause = setTimeout(terminer, 140);
  }, { passive: true });
  const reprendre = () => { glisse = null; };
  ['wheel', 'touchstart', 'keydown', 'pointerdown'].forEach((e) => addEventListener(e, reprendre, { passive: true }));
  addEventListener('touchstart', () => { doigt = true; }, { passive: true });
  ['touchend', 'touchcancel'].forEach((e) => addEventListener(e, () => {
    doigt = false;
    clearTimeout(pause);
    pause = setTimeout(terminer, 140);
  }, { passive: true }));

  zones.forEach((z, k) => z?.addEventListener('scroll', () => {
    if (saut || k !== lieu().i) return;
    const ecart = z.scrollTop - lieu().d;
    if (Math.abs(ecart) > 1.5) allerA(debuts[k] + z.scrollTop);
  }, { passive: true }));

  let finSaut;
  function sauter(id) {
    const cible = Math.max(0, pages.findIndex((p) => p.id === id));
    glisse = null;
    clearTimeout(pause);
    clearTimeout(finSaut);
    if (cible === active && lieu().part === 0) { allerA(debuts[cible]); return; }
    saut = true;
    if (!calme.matches) racine.classList.add('saut');
    if (zones[cible]) zones[cible].scrollTop = 0;
    pages.forEach((page, k) => placer(page, Math.sign(k - cible)));
    activer(cible, false);
    allerA(debuts[cible]);
    finSaut = setTimeout(() => {
      racine.classList.remove('saut');
      saut = false;
      if (lieu().i !== cible) allerA(debuts[cible]);
      dernierY = scrollY;
      rendre();
    }, calme.matches ? 0 : 960);
  }

  [...liens, document.querySelector('.menu .accueil')].forEach((lien) => lien.addEventListener('click', (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    try { if (location.hash !== lien.hash) history.pushState(null, '', lien.hash); } catch {}
    sauter(lien.hash.slice(1));
  }));
  addEventListener('hashchange', () => sauter(location.hash.slice(1)));

  const film = document.querySelector('#home iframe');
  auChangement.set('home', (visible) => {
    if (!visible) film.contentWindow?.postMessage('{"event":"command","func":"pauseVideo","args":""}', '*');
  });

  function remesurer() {
    if (!debuts.length) return;
    const { i, d, part } = lieu();
    const ratio = dedans[i] ? d / dedans[i] : 0;
    mesurer();
    allerA(debuts[i] + (part > 0 ? dedans[i] + part * trajet : ratio * dedans[i]));
    rendre();
  }
  addEventListener('resize', () => {
    if (taille !== cadre.clientWidth + 'x' + cadre.clientHeight) remesurer();
  });


  const petit = document.createElement('canvas');
  petit.width = 12;
  petit.height = 9;
  const flou = document.createElement('canvas');
  flou.width = 96;
  flou.height = 72;

  function eclairer(toile, image, part = 1) {
    const p = petit.getContext('2d');
    p.imageSmoothingQuality = 'high';
    p.drawImage(image, 0, 0, petit.width, petit.height);

    const f = flou.getContext('2d');
    f.imageSmoothingQuality = 'high';
    let n = 0;
    for (let y = -8; y <= 8; y += 4) {
      for (let x = -8; x <= 8; x += 4) {
        n += 1;
        f.globalAlpha = 1 / n;
        f.drawImage(petit, x - 8, y - 8, flou.width + 16, flou.height + 16);
      }
    }

    if (toile.width !== flou.width) {
      toile.width = flou.width;
      toile.height = flou.height;
    }
    const t = toile.getContext('2d');
    t.globalAlpha = part;
    t.drawImage(flou, 0, 0);
  }

  async function eclairerAvec(toile, image) {
    if (!toile || !image) return;
    toile.source = image;
    try { await image.decode(); } catch { return; }
    if (toile.source === image) eclairer(toile, image);
  }

  lueurs.forEach((toile) => {
    if (!toile.dataset.image) return;
    const img = new Image();
    img.src = toile.dataset.image;
    eclairerAvec(toile, img);
  });


  function comparateur(tele) {
    const ecran = tele.querySelector('.ecran');
    const curseur = tele.querySelector('.curseur');
    const couper = () => ecran.style.setProperty('--coupe', curseur.value + '%');
    curseur.addEventListener('input', couper);
    return (valeur) => { curseur.value = valeur; couper(); };
  }

  document.querySelectorAll('.carrousel').forEach((tele) => {
    const placer = comparateur(tele);
    const diapos = [...tele.querySelectorAll('.diapo')];
    const zonePoints = tele.querySelector('.points');
    const annonce = tele.querySelector('.annonce');
    const lueur = lueurs.get(tele.closest('.page').id);
    let index = 0;

    const points = diapos.map((_, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.setAttribute('aria-label', 'Image ' + (i + 1));
      b.innerHTML = '<svg viewBox="0 0 9 9" aria-hidden="true"><use href="#point"/></svg>';
      b.addEventListener('click', () => montrer(i));
      zonePoints.append(b);
      return b;
    });

    function montrer(i, premiereFois = false) {
      index = (i + diapos.length) % diapos.length;
      diapos.forEach((d, k) => { d.hidden = k !== index; });
      points.forEach((b, k) => {
        if (k === index) b.setAttribute('aria-current', 'true');
        else b.removeAttribute('aria-current');
      });
      placer(50);
      eclairerAvec(lueur, diapos[index].querySelector('.avant'));
      if (!premiereFois) annonce.textContent = 'Image ' + (index + 1) + ' of ' + diapos.length;
    }

    tele.querySelector('.precedent').addEventListener('click', () => montrer(index - 1));
    tele.querySelector('.suivant').addEventListener('click', () => montrer(index + 1));
    montrer(0, true);
  });

  addEventListener('load', () => {
    document.querySelectorAll('.diapo img[loading="lazy"]').forEach((img) => { img.loading = 'eager'; });
  });


  document.querySelectorAll('.magnetoscope').forEach((tele) => {
    const page = tele.closest('.page');
    const video = tele.querySelector('video');
    const [avant, apres] = tele.querySelectorAll('canvas');
    const lueur = lueurs.get(page.id);
    const boutonLecture = tele.querySelector('.lecture');
    const boutonSon = tele.querySelector('.son');
    let pauseVoulue = calme.matches;
    let images = 0;

    comparateur(tele)(50);
    video.controls = false;

    const copier = (toile, source, haut, l, h) => {
      if (toile.width !== l || toile.height !== h) { toile.width = l; toile.height = h; }
      toile.getContext('2d').drawImage(source, 0, haut, l, h, 0, 0, l, h);
    };

    function dessiner() {
      const l = video.videoWidth;
      const h = video.videoHeight / 2;
      copier(avant, video, 0, l, h);
      copier(apres, video, h, l, h);
      if (lueur && images++ % 4 === 0) eclairer(lueur, avant, 0.18);
    }

    const suivante = video.requestVideoFrameCallback
      ? (f) => video.requestVideoFrameCallback(f)
      : (f) => requestAnimationFrame(f);
    let boucle = false;
    function tourner() {
      if (video.readyState >= 2) dessiner();
      if (video.paused) { boucle = false; return; }
      suivante(tourner);
    }
    video.addEventListener('playing', () => { if (!boucle) { boucle = true; suivante(tourner); } });

    const majLecture = () => {
      boutonLecture.setAttribute('aria-label', video.paused ? 'Play video' : 'Pause video');
      boutonLecture.classList.toggle('actif', !video.paused);
    };
    const majSon = () => {
      boutonSon.setAttribute('aria-label', video.muted ? 'Unmute' : 'Mute');
      boutonSon.classList.toggle('actif', !video.muted);
    };
    video.addEventListener('play', majLecture);
    video.addEventListener('pause', majLecture);
    video.addEventListener('volumechange', majSon);
    majLecture();
    majSon();

    const lire = () => video.play().catch(() => {});
    boutonLecture.addEventListener('click', () => {
      pauseVoulue = !video.paused;
      if (pauseVoulue) video.pause(); else lire();
    });
    boutonSon.addEventListener('click', () => {
      video.muted = !video.muted;
      if (!video.muted && video.paused) { pauseVoulue = false; lire(); }
    });

    [avant, apres].forEach((toile) => {
      const affiche = new Image();
      affiche.src = toile.dataset.affiche;
      affiche.decode().then(() => {
        if (images) return;
        copier(toile, affiche, 0, affiche.naturalWidth, affiche.naturalHeight);
        if (lueur && toile === avant) eclairer(lueur, avant);
      }).catch(() => {});
    });

    let minuteur;
    auChangement.set(page.id, (visible) => {
      clearTimeout(minuteur);
      if (visible) { if (!pauseVoulue) lire(); }
      else if (!video.paused) minuteur = setTimeout(() => video.pause(), 950);
    });
  });


  document.querySelectorAll('.long').forEach((zone) => {
    const page = zone.closest('.page');
    const scene = page.querySelector('.cadre-montage');
    const texte = zone.querySelector('.fonctions');
    const piste = zone.querySelector('.piste');
    const atouts = zone.querySelector('.atouts');
    const points = [...atouts.querySelectorAll('li')];
    const invite = zone.querySelector('.invite');
    const inviteTexte = invite.querySelector('span');
    const inviteDepart = inviteTexte.textContent;
    const $ = (s) => scene.querySelector(s);
    const $$ = (s) => [...scene.querySelectorAll(s)];
    const [diodeConsole, diodeCarte] = $$('.diode');
    const cables = $$('.cable');
    const flux = $$('.flux');
    const fiches = $$('.fiche');
    const legende = $('.legende');

    const legendes = [
      [0, "The console plugs into the capture card."],
      [0.4, "The card connects to the computer over USB."],
      [0.6, "The game appears on screen."],
      [0.74, 'KTOD adds the retro filter.'],
    ];

    const etape = (t, debut, fin) => {
      const x = Math.min(1, Math.max(0, (t - debut) / (fin - debut)));
      return x * x * (3 - 2 * x);
    };
    const deplacer = (el, x, y) => el.setAttribute('transform', 'translate(' + x.toFixed(2) + ' ' + y.toFixed(2) + ')');

    function poser(t) {
      scene.style.setProperty('--vue', etape(t, 0, 0.05));
      deplacer($('.console'), 0, 24 * (1 - etape(t, 0, 0.1)));
      deplacer($('.cartouche'), 0, -9 * (1 - etape(t, 0.1, 0.16)));
      deplacer($('.carte'), 34 * (1 - etape(t, 0.16, 0.24)), 0);
      diodeConsole.setAttribute('opacity', t > 0.16 ? 1 : 0.15);

      [[0.24, 0.38], [0.42, 0.56]].forEach(([debut, fin], i) => {
        const a = etape(t, debut, fin);
        cables[i].setAttribute('stroke-dashoffset', 1 - a);
        cables[i].setAttribute('opacity', a > 0 ? 1 : 0);
        const bout = cables[i].getPointAtLength(cables[i].getTotalLength() * a);
        deplacer(fiches[i], bout.x, bout.y);
        fiches[i].setAttribute('opacity', a > 0 && a < 1 ? 1 : 0);
        flux[i].style.display = t > 0.57 ? '' : 'none';
      });
      diodeCarte.setAttribute('opacity', t > 0.57 ? 1 : 0.15);

      const signal = etape(t, 0.6, 0.67);
      $('.image').setAttribute('opacity', signal < 1 ? Math.floor(signal * 5) / 5 : 1);

      const f = etape(t, 0.76, 0.95);
      $('.volet').setAttribute('width', 76 * f);
      deplacer($('.trait'), 26 + 76 * f, 0);
      $('.trait').setAttribute('opacity', f > 0 && f < 1 ? 1 : 0);

      const texteEtape = legendes.filter(([debut]) => t >= debut).pop()[1];
      if (legende.textContent !== texteEtape) legende.textContent = texteEtape;
    }

    function reperes() {
      const h = zone.clientHeight;
      const listeCollee = texte.offsetHeight + piste.offsetHeight;
      return {
        debut: texte.offsetHeight * 0.88,
        fin: listeCollee - h * 1.1,
        depart: listeCollee - h,
        liste: listeCollee,
        bas: zone.scrollHeight - h,
      };
    }

    function suivre() {
      const r = reperes();
      const y = zone.scrollTop;
      const sortie = Math.max(0, y - r.depart);
      scene.style.setProperty('--sortie', -sortie + 'px');

      const q = (y - r.liste) / (r.bas - r.liste);
      points.forEach((point, i) => point.classList.toggle('vu', calme.matches || q >= -0.08 + i * 0.36));

      const mot = y < texte.offsetHeight * 0.3 ? inviteDepart : 'Keep scrolling';
      if (inviteTexte.textContent !== mot) inviteTexte.textContent = mot;
      return Math.min(1, Math.max(0, (y - r.debut) / (r.fin - r.debut)));
    }

    let vu = 0;
    let tourne = false;
    function avancer() {
      const but = suivre();
      vu = calme.matches ? (but > 0 ? 1 : 0) : vu + (but - vu) * 0.18;
      if (Math.abs(but - vu) < 0.0008) vu = but;
      poser(vu);
      if (vu !== but) requestAnimationFrame(avancer);
      else tourne = false;
    }
    const relancer = () => { if (!tourne) { tourne = true; requestAnimationFrame(avancer); } };
    zone.addEventListener('scroll', relancer, { passive: true });
    addEventListener('resize', relancer);
    atouts.classList.add('anime');
    poser(0);

    invite.addEventListener('click', () => {
      const r = reperes();
      const de = zone.scrollTop;
      const base = debuts[pages.indexOf(page)];
      if (de > r.bas - 10) { liens[pages.indexOf(page) + 1]?.click(); return; }
      const versSchema = de < r.fin - 10;
      const a = versSchema ? r.fin : r.bas;
      if (calme.matches) { allerA(base + a); return; }

      const duree = versSchema ? 9000 * Math.max(0.15, (a - Math.max(de, r.debut)) / (r.fin - r.debut)) + 700 : 4500;
      const arret = new AbortController();
      ['wheel', 'touchstart', 'keydown', 'pointerdown'].forEach((e) => {
        addEventListener(e, () => arret.abort(), { signal: arret.signal, passive: true });
      });
      const depart = performance.now();
      const entree = Math.max(0, r.debut - de);
      requestAnimationFrame(function jouer(maintenant) {
        if (arret.signal.aborted || page.inert) { arret.abort(); return; }
        const x = Math.min(1, Math.max(0, (maintenant - depart) / duree));
        allerA(base + (versSchema && entree
          ? (x < 0.1 ? de + entree * x * 10 : r.debut + (a - r.debut) * (x - 0.1) / 0.9)
          : de + (a - de) * x));
        if (x < 1) requestAnimationFrame(jouer);
        else arret.abort();
      });
    });

    auChangement.set(page.id, (visible, parMenu) => {
      if (!visible || !parMenu) return;
      vu = 0;
      poser(0);
      suivre();
    });
  });


  try { history.scrollRestoration = 'manual'; } catch {}
  mesurer();
  allerA(debuts[Math.max(0, pages.findIndex((p) => '#' + p.id === location.hash))]);
  dernierY = scrollY;
  rendre();
  document.fonts?.ready.then(remesurer);
  addEventListener('load', remesurer);
})();
