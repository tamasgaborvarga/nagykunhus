/* =============================================================================
   Rendelési lap — megrendelői adatok és a kész levél összeállítása.

   FONTOS: ez NEM webshop. A gyártó nyilvános terméktáblája nem közöl árat, és a cég
   közlése szerint a megrendeléseket kizárólag e-mailben fogadja. A lap ezért nem
   számol árat, nem vesz fel fizetést és nem köt szerződést — csak összeállítja a
   tételsort, amit a felhasználó elküld a rendeles@nagykunhus.hu címre.

   A terméklista NEM itt van: egyetlen lista létezik, a Termékeink oldalon. Onnan
   kerülnek a tételek a rendelési listára. A kosarat a közös assets/js/kosar.js
   kezeli, ez a modul csak az űrlapot, az előnézetet és a beküldési ágakat viszi.
   ========================================================================== */
(function () {
  'use strict';

  var K = window.NkhKosar;
  if (!K) return;

  var CEL_EMAIL = 'rendeles@nagykunhus.hu';

  var el = {
    allapot: document.getElementById('rendeles-allapot'),
    kosarTukor: document.getElementById('kosar-db-tukor'),

    urlap: document.getElementById('rendeles-urlap'),
    elonezet: document.getElementById('rendeles-elonezet'),
    kuldes: document.getElementById('rendeles-kuldes'),
    masolas: document.getElementById('rendeles-masolas'),
    letoltes: document.getElementById('rendeles-letoltes'),
    csv: document.getElementById('rendeles-csv'),
    valasz: document.getElementById('rendeles-valasz'),
    kuldesFelirat: document.getElementById('rendeles-kuldes-felirat'),
    levelezo: document.getElementById('rendeles-levelezo'),
    alternativCim: document.getElementById('rendeles-alternativ-cim'),
    levelezoJegyzet: document.getElementById('levelezo-jegyzet'),
    elonezetCim: document.getElementById('elonezet-cim'),
    elonezetSugo: document.getElementById('elonezet-sugo'),
    turnstileHely: document.getElementById('turnstile-hely'),
    siker: document.getElementById('rendeles-siker'),
    sikerAzon: document.getElementById('siker-azonosito'),
    sikerSzoveg: document.getElementById('siker-szoveg'),
    sikerLetoltes: document.getElementById('siker-letoltes')
  };

  if (!el.urlap) return;

  /* ------------------------------------------------------- Levél összeállítása */
  function urlapErtek(nev) {
    var m = el.urlap && el.urlap.elements[nev];
    return m ? m.value.trim() : '';
  }

  function tetelsor() {
    return K.tetelek().map(function (t, i) {
      return (i + 1) + '. ' + t.c + ' — ' + t.n + ' — ' + t.db + ' ' + t.e;
    }).join('\n');
  }

  function levelTorzs() {
    var sorok = [
      'MEGRENDELÉS – a nagykunhus.hu rendelési lapjáról',
      '',
      'Megrendelő: ' + (urlapErtek('nev') || '[nincs megadva]'),
      'Cég / intézmény: ' + (urlapErtek('ceg') || '[nincs megadva]'),
      'Telefon: ' + (urlapErtek('telefon') || '[nincs megadva]'),
      'E-mail: ' + (urlapErtek('email') || '[nincs megadva]'),
      'Szállítási cím: ' + (urlapErtek('cim') || '[nincs megadva]'),
      'Kívánt átvételi idő: ' + (urlapErtek('idopont') || '[nincs megadva]'),
      '',
      'TÉTELEK (' + K.tetelek().length + ' db):',
      tetelsor(),
      ''
    ];
    var megj = urlapErtek('megjegyzes');
    if (megj) { sorok.push('Megjegyzés:', megj, ''); }
    sorok.push('Kérem a megrendelés visszaigazolását és az árajánlatot.');
    return sorok.join('\n');
  }

  /* A lista bármely változása ide fut be: az előnézet, a tükörszámláló és a
     beküldő gombok állapota mindig a kosárral együtt mozog. */
  function listaValtozott() {
    var db = K.tetelek().length;
    if (el.kosarTukor) el.kosarTukor.textContent = db;
    if (el.kuldes) el.kuldes.disabled = db === 0;
    if (el.masolas) el.masolas.disabled = db === 0;
    if (el.letoltes) el.letoltes.disabled = db === 0;
    if (el.csv) el.csv.disabled = db === 0;
    elonezetFrissit();
  }

  function elonezetFrissit() {
    if (!el.elonezet) return;
    var db = K.tetelek().length;
    el.elonezet.textContent = db ? levelTorzs() : '';
    el.elonezet.hidden = db === 0;
  }

  function valaszUzenet(html) {
    el.valasz.hidden = false;
    el.valasz.innerHTML = html;
  }

  /* ------------------------------------------------------------- Beküldés-ág */
  var KOTELEZO = {
    nev: 'Kérjük, adja meg a nevét.',
    telefon: 'Kérjük, adjon meg egy telefonszámot.',
    email: 'Kérjük, adjon meg egy érvényes e-mail címet.',
    cim: 'Kérjük, adja meg a szállítási vagy átvételi címet.'
  };

  function urlapEllenoriz() {
    var elsoHibas = null;
    Object.keys(KOTELEZO).forEach(function (nev) {
      var mezo = el.urlap.elements[nev];
      var ertek = mezo.value.trim();
      var rendben = nev === 'email'
        ? /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(ertek)
        : (nev === 'telefon' ? ertek.replace(/\D/g, '').length >= 6 : ertek.length >= 2);
      var hibaElem = document.getElementById(nev + '-hiba');
      mezo.setAttribute('aria-invalid', rendben ? 'false' : 'true');
      if (hibaElem) hibaElem.textContent = rendben ? '' : KOTELEZO[nev];
      if (!rendben && !elsoHibas) elsoHibas = mezo;
    });
    if (elsoHibas) { elsoHibas.focus(); return false; }
    return true;
  }

  Array.prototype.forEach.call(el.urlap.querySelectorAll('input, textarea'), function (mezo) {
    mezo.addEventListener('input', elonezetFrissit);
    mezo.addEventListener('blur', function () {
      if (mezo.getAttribute('aria-invalid') === 'true') urlapEllenoriz();
    });
  });

  el.urlap.addEventListener('submit', function (e) {
    e.preventDefault();
    if (!K.tetelek().length || kuldesFolyamatban) return;
    if (!urlapEllenoriz()) { el.valasz.hidden = true; return; }
    if (szerver.elerheto) { szerverKuldes(); return; }
    levelezoMegnyit();
  });

  if (el.levelezo) el.levelezo.addEventListener('click', function () {
    if (!K.tetelek().length) return;
    if (!urlapEllenoriz()) { el.valasz.hidden = true; return; }
    levelezoMegnyit();
  });

  function levelezoMegnyit() {
    var targy = 'Megrendelés – ' + (urlapErtek('ceg') || urlapErtek('nev'));
    var mailto = 'mailto:' + CEL_EMAIL +
      '?subject=' + encodeURIComponent(targy) +
      '&body=' + encodeURIComponent(levelTorzs());

    // A mailto hossza böngészőnként korlátos; hosszú listánál a letöltés a biztos út.
    if (mailto.length > 1900) {
      valaszUzenet(
        '<strong>Ez a lista túl hosszú a levelezőprogram automatikus megnyitásához.</strong>' +
        '<p style="margin:.5rem 0 .75rem">Töltse le vagy másolja ki a listát, és csatolja/illessze be ' +
        'egy levélbe a <a href="mailto:' + CEL_EMAIL + '">' + CEL_EMAIL + '</a> címre.</p>');
      el.valasz.setAttribute('tabindex', '-1');
      el.valasz.focus();
      return;
    }

    window.location.href = mailto;
    valaszUzenet(
      '<strong>A levél elkészült, de még nincs elküldve.</strong>' +
      '<p style="margin:.5rem 0 .75rem">Ha megnyílt a levelezőprogramja, ellenőrizze a levelet, és nyomja meg ott a Küldés gombot. ' +
      'Ha nem nyílt meg, töltse le vagy másolja ki a listát, és küldje el a ' +
      '<a href="mailto:' + CEL_EMAIL + '">' + CEL_EMAIL + '</a> címre. ' +
      'A megrendelés a visszaigazolásunkkal válik véglegessé.</p>');
    el.valasz.setAttribute('tabindex', '-1');
    el.valasz.focus();
  }

  /* ------------------------------------------------------ Szerveres küldés
     Ha a weboldalt kiszolgáló Worker-en él a rendelési API (…/api/egeszseg
     válaszol), a fő gomb közvetlenül elküldi a megrendelést, és azonosítót ad
     vissza. Ha nincs API (pl. GitHub Pages) vagy a küldés elbukik, a levelező-
     programos út, a másolás és a letöltés tartalékként megmarad. */
  var szerver = { elerheto: false, turnstileKulcs: null, widget: null };
  var kuldesFolyamatban = false;
  var utolsoOsszesito = '';

  function api(ut) { return new URL('api/' + ut, document.baseURI).href; }

  function szerverModBekapcsol(adat) {
    szerver.elerheto = true;
    szerver.turnstileKulcs = adat.turnstile || null;
    if (el.kuldesFelirat) el.kuldesFelirat.textContent = 'Megrendelés elküldése';
    if (el.levelezo) el.levelezo.hidden = false;
    if (el.alternativCim) el.alternativCim.hidden = false;
    if (el.levelezoJegyzet) el.levelezoJegyzet.hidden = true;
    if (el.elonezetCim) el.elonezetCim.textContent = 'A megrendelés összesítése';
    if (el.elonezetSugo) el.elonezetSugo.textContent = 'Ellenőrizze elküldés előtt — ezt kapjuk meg mi, és ezt kapja meg Ön is visszaigazolásként.';
    if (szerver.turnstileKulcs) turnstileBetolt();
  }

  /* Turnstile: csak szerveres módban, csak ezen a lapon tölt be. „interaction-
     only” megjelenés — a legtöbb látogató semmit sem lát belőle. */
  function turnstileBetolt() {
    if (!el.turnstileHely || document.getElementById('turnstile-szkript')) return;
    window.nkhTurnstileKesz = function () {
      if (!window.turnstile) return;
      el.turnstileHely.hidden = false;
      szerver.widget = window.turnstile.render(el.turnstileHely, {
        sitekey: szerver.turnstileKulcs,
        language: 'hu',
        appearance: 'interaction-only',
        action: 'rendeles'
      });
    };
    var s = document.createElement('script');
    s.id = 'turnstile-szkript';
    s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=nkhTurnstileKesz';
    s.async = true; s.defer = true;
    document.head.appendChild(s);
  }

  function turnstileToken() {
    if (!szerver.turnstileKulcs) return '';
    if (!window.turnstile || szerver.widget == null) return null;
    return window.turnstile.getResponse(szerver.widget) || null;
  }

  function gombAllapot(kuld) {
    kuldesFolyamatban = kuld;
    if (!el.kuldes) return;
    el.kuldes.disabled = kuld || !K.tetelek().length;
    el.kuldes.setAttribute('aria-busy', String(kuld));
    if (el.kuldesFelirat) el.kuldesFelirat.textContent = kuld ? 'Küldés folyamatban…' : 'Megrendelés elküldése';
  }

  function szerverKuldes() {
    var token = turnstileToken();
    if (token === null) {
      valaszUzenet('<strong>A robotszűrő még ellenőriz.</strong>' +
        '<p style="margin:.5rem 0 0">Pár másodperc, majd nyomja meg újra a Megrendelés elküldése gombot.</p>');
      return;
    }
    var adat = {
      nev: urlapErtek('nev'), ceg: urlapErtek('ceg'), telefon: urlapErtek('telefon'),
      email: urlapErtek('email'), cim: urlapErtek('cim'), idopont: urlapErtek('idopont'),
      megjegyzes: urlapErtek('megjegyzes'), weboldal: urlapErtek('weboldal'),
      turnstile: token,
      tetelek: K.tetelek().map(function (t) { return { c: t.c, db: t.db, e: t.e }; })
    };
    var osszesito = levelTorzs();
    el.valasz.hidden = true;
    gombAllapot(true);

    var vezerlo = window.AbortController ? new AbortController() : null;
    var ora = vezerlo ? setTimeout(function () { vezerlo.abort(); }, 20000) : null;

    fetch(api('rendeles'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(adat),
      signal: vezerlo ? vezerlo.signal : undefined
    }).then(function (r) {
      return r.json().catch(function () { return { ok: false }; });
    }).then(function (v) {
      if (ora) clearTimeout(ora);
      if (v && v.ok) { siker(v, adat, osszesito); return; }
      kuldesHiba(v && v.uzenet, v && v.hiba);
    }).catch(function () {
      if (ora) clearTimeout(ora);
      kuldesHiba('A kapcsolat megszakadt, a megrendelés nem ment el.', 'halozat');
    });
  }

  function kuldesHiba(uzenet, kod) {
    gombAllapot(false);
    if (szerver.widget != null && window.turnstile) window.turnstile.reset(szerver.widget);
    var adathiba = kod === 'hianyzo-adat' || kod === 'ures-lista' || kod === 'ismeretlen-termek' ||
      kod === 'rossz-egyseg' || kod === 'rossz-mennyiseg' || kod === 'tul-sok-tetel';
    valaszUzenet('<strong>' + (uzenet || 'A megrendelést most nem tudtuk elküldeni.') + '</strong>' +
      (adathiba ? '' :
        '<p style="margin:.5rem 0 0">A lista és az adatai megmaradtak. Próbálja újra, vagy küldje el ' +
        'a Levelezőprogrammal gombbal, illetve hívjon minket a <a href="tel:+3659326115">+36-59/326-115</a> számon.</p>'));
    el.valasz.setAttribute('tabindex', '-1');
    el.valasz.focus();
  }

  function siker(v, adat, osszesito) {
    gombAllapot(false);
    utolsoOsszesito = 'Azonosító: ' + v.azonosito + '\n\n' + osszesito;
    if (el.sikerAzon) el.sikerAzon.textContent = v.azonosito;
    if (el.sikerSzoveg) {
      el.sikerSzoveg.textContent =
        'A visszaigazolást és az árakat a(z) ' + adat.email + ' címre küldjük; a megrendelés a ' +
        'visszaigazolásunkkal válik véglegessé. ' +
        (v.masolat ? 'A megrendelés másolatát ugyanide elküldtük.' :
          'Az azonosítót és az összesítőt érdemes megőriznie.') +
        (v.teszt ? ' (Bemutató mód: levél nem ment ki.)' : '');
    }
    el.urlap.hidden = true;
    if (el.elonezetCim && el.elonezetCim.parentElement) el.elonezetCim.parentElement.hidden = true;
    if (el.siker) { el.siker.hidden = false; el.siker.focus(); }
    // A lista kiürül — a megrendelés elment; az összesítő letölthető marad.
    K.urit();
    if (el.allapot) el.allapot.textContent = 'Megrendelését megkaptuk. Azonosító: ' + v.azonosito;
  }

  if (el.sikerLetoltes) el.sikerLetoltes.addEventListener('click', function () {
    var blob = new Blob([utolsoOsszesito], { type: 'text/plain;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = 'nagykun-hus-' + (el.sikerAzon ? el.sikerAzon.textContent : 'megrendeles') + '.txt';
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  });

  /* Van-e szerveres küldés? Rövid időkorláttal; ha nincs, marad a mailto. */
  if (window.fetch && window.Promise) {
    var egVezerlo = window.AbortController ? new AbortController() : null;
    var egOra = egVezerlo ? setTimeout(function () { egVezerlo.abort(); }, 4000) : null;
    fetch(api('egeszseg'), { headers: { Accept: 'application/json' }, signal: egVezerlo ? egVezerlo.signal : undefined })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) { if (egOra) clearTimeout(egOra); if (d && d.ok) szerverModBekapcsol(d); })
      .catch(function () { /* nincs API — marad a levelezőprogramos út */ });
  }

  el.masolas.addEventListener('click', function () {
    var szoveg = levelTorzs();
    var kesz = function () {
      valaszUzenet('<strong>A lista a vágólapra került.</strong>' +
        '<p style="margin:.5rem 0 0">Illessze be egy levélbe a <a href="mailto:' + CEL_EMAIL + '">' +
        CEL_EMAIL + '</a> címre.</p>');
    };
    /* Tartalék: a vágólap-API csak fókuszált, biztonságos környezetben megy, és
       engedély híján némán elutasít. Ilyenkor a régi execCommand még működik. */
    var tartalek = function () {
      var mezo = document.createElement('textarea');
      mezo.value = szoveg;
      mezo.setAttribute('readonly', '');
      mezo.style.cssText = 'position:fixed;top:0;left:-9999px;opacity:0';
      document.body.appendChild(mezo);
      mezo.select();
      var sikerult = false;
      try { sikerult = document.execCommand('copy'); } catch (e) { sikerult = false; }
      document.body.removeChild(mezo);
      if (sikerult) kesz();
      else valaszUzenet('<strong>A másolás nem sikerült.</strong>' +
        '<p style="margin:.5rem 0 0">Jelölje ki az alábbi előnézetet, és másolja ki kézzel, ' +
        'vagy használja a Letöltés (.txt) gombot.</p>');
    };

    /* Óra a vágólap-API-ra: ha a dokumentum nincs fókuszban, a Chrome ígérete
       némán függőben maradhat — ilyenkor a gomb halottnak látszana. Ezért
       fókuszt ellenőrzünk, és időkorláttal a tartalékra váltunk. Mindkét ág
       csak egyszer üzenhet. */
    var lezart = false;
    var egyszer = function (fn) { return function () { if (!lezart) { lezart = true; fn(); } }; };

    if (navigator.clipboard && navigator.clipboard.writeText && document.hasFocus()) {
      var ora = setTimeout(egyszer(tartalek), 700);
      navigator.clipboard.writeText(szoveg).then(
        egyszer(function () { clearTimeout(ora); kesz(); }),
        egyszer(function () { clearTimeout(ora); tartalek(); })
      );
    } else {
      egyszer(tartalek)();
    }
  });

  el.letoltes.addEventListener('click', function () {
    var blob = new Blob([levelTorzs()], { type: 'text/plain;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    var ma = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = 'nagykun-hus-megrendeles-' + ma + '.txt';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    valaszUzenet('<strong>A lista letöltve.</strong>' +
      '<p style="margin:.5rem 0 0">Csatolja egy levélhez a <a href="mailto:' + CEL_EMAIL + '">' +
      CEL_EMAIL + '</a> címre.</p>');
  });

  /* Táblázatos export (cikkszám, név, mennyiség, egység) — nagykereskedelmi
     partnereknek, akik a saját rendszerükbe emelik át a listát. Pontosvessző
     és UTF-8 BOM, hogy a magyar Excel ékezethelyesen, oszlopokra bontva nyissa. */
  if (el.csv) el.csv.addEventListener('click', function () {
    var mezo = function (v) { v = String(v == null ? '' : v); return /[";\r\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
    var sorok = [['Cikkszám', 'Termék', 'Mennyiség', 'Egység']];
    K.tetelek().forEach(function (t) {
      sorok.push([t.c, t.n, String(t.db).replace('.', ','), t.e]);
    });
    var szoveg = '﻿' + sorok.map(function (s) { return s.map(mezo).join(';'); }).join('\r\n') + '\r\n';
    var blob = new Blob([szoveg], { type: 'text/csv;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = 'nagykun-hus-megrendeles-' + new Date().toISOString().slice(0, 10) + '.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    valaszUzenet('<strong>A táblázat letöltve.</strong>' +
      '<p style="margin:.5rem 0 0">A megrendelői adatokat ez nem tartalmazza: csatolja egy levélhez a <a href="mailto:' +
      CEL_EMAIL + '">' + CEL_EMAIL + '</a> címre, és a levélben adja meg őket.</p>');
  });

  /* ------------------------------------------------------------------ Indítás */
  K.figyel(listaValtozott);

  /* A panel „Tovább a megrendeléshez" gombja ezen az oldalon az űrlapra visz. */
  K.tovabbKezelo = function () {
    K.panelZar();
    var mezo = document.getElementById('nev');
    if (mezo) setTimeout(function () { mezo.focus(); }, 120);
  };

  K.uritesUtan = function () {
    if (el.valasz) el.valasz.hidden = true;
    if (el.allapot) el.allapot.textContent = 'A rendelési lap kiürítve.';
  };

  /* A bélyegképekhez kell a terméktábla; ha nem tölt be, a lista szöveggel megy. */
  if (window.NkhTermek) {
    window.NkhTermek.betolt().then(function (adat) {
      K.termekek(adat);
    }).catch(function (hiba) {
      if (window.console) console.warn('Rendelési lap: a terméktábla nem töltött be.', hiba);
      listaValtozott();
    });
  }

  listaValtozott();
})();
