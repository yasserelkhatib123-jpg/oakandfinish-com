(function () {
  "use strict";
  var W = window.OFWiz;

  /* ===================== FINISH-VISUALISER ===================== */
  var vis = document.getElementById("vis");
  if (vis) {
    var MAXW = 800;
    var oc = document.getElementById("vis-orig"), tc = document.getElementById("vis-out");
    var octx = oc.getContext("2d", { willReadFrequently: true }), tctx = tc.getContext("2d");
    var stage = document.getElementById("vis-stage");
    var cmp = document.getElementById("vis-cmp");
    var floorR = document.getElementById("vis-floor");
    var line = document.getElementById("vis-line");
    var desc = document.getElementById("vis-desc");
    var upl = document.getElementById("vis-file");
    var err = document.getElementById("vis-err");
    var ctaBtn = document.getElementById("vis-cta");
    var cur = "Naturolie", orig = null, lum = null;

    /* gradient map: mørk, mellem, lys (RGB), kontrast-gamma, styrke, glans */
    var LOOK = {
      "Naturolie": { c: [[88, 54, 26], [176, 122, 66], [228, 182, 122]], g: 1.0, k: 0.9, s: 0,
        t: "Varm, naturlig tone hvor åren træder frem. Mat, åben overflade, som plejes med jævne mellemrum.", y: "Olie" },
      "Hvid olie": { c: [[148, 124, 98], [212, 194, 168], [244, 234, 216]], g: 0.85, k: 0.9, s: 0,
        t: "Lysere, let hvidlig tone, men stadig åben og mat overflade. Plejes periodisk.", y: "Olie" },
      "Lud": { c: [[158, 148, 134], [208, 200, 186], [240, 234, 223]], g: 0.9, k: 0.92, s: 0,
        t: "Lyst, råt og nordisk udtryk. Plejes typisk løbende med sæbe.", y: "Ludbehandling" },
      "Mat lak": { c: [[104, 64, 30], [190, 134, 72], [234, 190, 126]], g: 1.0, k: 0.9, s: 0.05,
        t: "Beskyttende overflade med lav glans. Nem at holde ren.", y: "Lak" },
      "Blank lak": { c: [[78, 44, 18], [168, 104, 50], [238, 178, 106]], g: 1.18, k: 0.92, s: 0.34,
        t: "Mere glans og dybere farve. Kan vise ridser og støv tydeligere end mat lak.", y: "Lak" }
    };

    function fit(w, h) {
      var s = Math.min(1, MAXW / w);
      var W2 = Math.round(w * s), H2 = Math.round(h * s);
      oc.width = tc.width = W2; oc.height = tc.height = H2;
      stage.style.aspectRatio = W2 + " / " + H2;
      return [W2, H2];
    }
    function setImage(img, floor) {
      var w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
      var d = fit(w, h);
      octx.drawImage(img, 0, 0, d[0], d[1]);
      orig = octx.getImageData(0, 0, d[0], d[1]);
      lum = new Float32Array(d[0] * d[1]);
      for (var i = 0, p = 0; i < lum.length; i++, p += 4) lum[i] = 0.299 * orig.data[p] + 0.587 * orig.data[p + 1] + 0.114 * orig.data[p + 2];
      floorR.value = floor; cmp.value = 0; stage.style.setProperty("--pos", "0%");
      render();
    }
    function ramp(c, n) { /* n 0..1 → [r,g,b] */
      var a, b, t;
      if (n < 0.5) { a = c[0]; b = c[1]; t = n * 2; } else { a = c[1]; b = c[2]; t = (n - 0.5) * 2; }
      return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
    }
    function render() {
      if (!orig) return;
      var L = LOOK[cur], w = oc.width, h = oc.height;
      var fy = Math.round(h * (+floorR.value) / 100);
      line.style.top = (+floorR.value) + "%";
      line.hidden = +floorR.value === 0;
      /* percentil-udtræk på gulvfladen, så mørke og lyse fotos opfører sig ens */
      var hist = new Uint32Array(256), cnt = 0, i, x, y;
      for (y = fy; y < h; y += 2) for (x = 0; x < w; x += 2) { hist[lum[y * w + x] | 0]++; cnt++; }
      var lo = 0, hi = 255, acc = 0;
      for (i = 0; i < 256; i++) { acc += hist[i]; if (acc >= cnt * 0.02) { lo = i; break; } }
      acc = 0;
      for (i = 255; i >= 0; i--) { acc += hist[i]; if (acc >= cnt * 0.02) { hi = i; break; } }
      if (hi - lo < 30) { lo = Math.max(0, lo - 15); hi = Math.min(255, hi + 15); }
      var out = tctx.createImageData(w, h), o = out.data, s = orig.data, k = L.k, inv = 1 / (hi - lo);
      for (y = 0; y < h; y++) {
        for (x = 0; x < w; x++) {
          var p = (y * w + x) * 4;
          if (y < fy) { o[p] = s[p]; o[p + 1] = s[p + 1]; o[p + 2] = s[p + 2]; o[p + 3] = 255; continue; }
          var n = (lum[y * w + x] - lo) * inv; n = n < 0 ? 0 : n > 1 ? 1 : n;
          n = Math.pow(n, L.g);
          var c = ramp(L.c, n), r = c[0], g = c[1], b = c[2];
          if (L.s) { /* glans: diagonale, bløde lysbånd (screen) */
            var t = (x / w) * 0.6 + ((y - fy) / (h - fy)) * 0.4;
            var q = (t - 0.34) / 0.16, q2 = (t - 0.78) / 0.22;
            var sh = L.s * (Math.exp(-q * q) + 0.45 * Math.exp(-q2 * q2));
            r += (255 - r) * sh; g += (255 - g) * sh; b += (255 - b) * sh;
          }
          o[p] = s[p] + (r - s[p]) * k; o[p + 1] = s[p + 1] + (g - s[p + 1]) * k; o[p + 2] = s[p + 2] + (b - s[p + 2]) * k; o[p + 3] = 255;
        }
      }
      tctx.putImageData(out, 0, 0);
      desc.textContent = L.t;
      ctaBtn.textContent = "Få tilbud: " + cur.toLowerCase();
    }
    function fail(m) { err.textContent = m; err.hidden = !m; }

    var examples = {
      "stue": { src: "/assets/after.webp", floor: 48 },
      "slidt": { src: "/assets/before.webp", floor: 48 },
      "planker": { src: "/assets/finish-lak.webp", floor: 0 }
    };
    function loadExample(key) {
      var e = examples[key]; if (!e) return; fail("");
      var im = new Image();
      im.onload = function () { setImage(im, e.floor); };
      im.onerror = function () { fail("Eksempelbilledet kunne ikke indlæses."); };
      im.src = e.src;
    }
    Array.prototype.forEach.call(vis.querySelectorAll('input[name="vis-ex"]'), function (r) {
      r.addEventListener("change", function () { upl.value = ""; loadExample(r.value); });
    });
    Array.prototype.forEach.call(vis.querySelectorAll('input[name="vis-look"]'), function (r) {
      r.addEventListener("change", function () { cur = r.value; render(); history.replaceState(null, "", "#" + encodeURIComponent(cur.toLowerCase().replace(/ /g, "-"))); });
    });
    cmp.addEventListener("input", function () { stage.style.setProperty("--pos", cmp.value + "%"); });
    floorR.addEventListener("input", render);
    upl.addEventListener("change", function () {
      var f = upl.files[0]; if (!f) return; fail("");
      if (!/^image\//.test(f.type)) { fail("Vælg et billede (JPG, PNG eller WebP)."); return; }
      var done = function (bmp) {
        var ex = vis.querySelector('input[name="vis-ex"]:checked'); if (ex) ex.checked = false;
        setImage(bmp, 35);
      };
      var opts = { imageOrientation: "from-image" };
      (window.createImageBitmap ? createImageBitmap(f, opts) : Promise.reject()).then(done).catch(function () {
        var u = URL.createObjectURL(f), im = new Image();
        im.onload = function () { done(im); URL.revokeObjectURL(u); };
        im.onerror = function () { fail("Billedet kunne ikke åbnes. Prøv et andet."); };
        im.src = u;
      });
    });
    ctaBtn.addEventListener("click", function () {
      if (!W) { location.hash = "tilbud"; return; }
      W.prefill({ ydelse: LOOK[cur].y, visualiser: cur }, 1);
    });

    /* start: valgt behandling fra #hash, ellers Naturolie */
    var h0 = decodeURIComponent(location.hash.replace("#", "")).replace(/-/g, " ").toLowerCase();
    Object.keys(LOOK).forEach(function (n) { if (n.toLowerCase() === h0) cur = n; });
    Array.prototype.forEach.call(vis.querySelectorAll('input[name="vis-look"]'), function (r) { r.checked = r.value === cur; });
    vis.classList.add("on");
    loadExample("stue");
  }

  /* ===================== GULVTJEK ===================== */
  var tj = document.getElementById("tjek");
  if (tj) {
    var Q = [
      { k: "gulvtype", q: "Hvilken gulvtype er det?", o: ["Plankegulv", "Parket", "Sildeben", "Lamelgulv", "Ved ikke"] },
      { k: "trae", q: "Hvilken træsort?", o: ["Eg", "Ask", "Fyr / gran", "Bøg", "Ahorn", "Ved ikke"] },
      { k: "alder", q: "Hvor gammelt er gulvet?", o: ["Under 10 år", "10–30 år", "Over 30 år", "Ved ikke"] },
      { k: "stand", q: "Hvordan er standen?", o: ["Let slidt", "Meget slidt eller ridset", "Gamle lag eller skader", "Ved ikke"] },
      { k: "overflade", q: "Hvad har gulvet i dag?", o: ["Lak", "Olie", "Lud / sæbe", "Voks", "Malet", "Ubehandlet / råt træ", "Ved ikke"] },
      { k: "onske", q: "Hvad er vigtigst for dig?", o: ["Let vedligehold", "Naturligt udseende", "Lyst, nordisk udtryk", "Ved ikke"] }
    ];
    var ans = {}, qi = 0, total = Q.length + 1;
    var body = document.getElementById("tj-body"), fill = document.getElementById("tj-fill"), cnt = document.getElementById("tj-count");
    var res = document.getElementById("tj-res"), back = document.getElementById("tj-back");
    var tjForm = document.getElementById("tj-flow");
    function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
    function prog() { fill.style.width = ((qi + 1) / total * 100) + "%"; cnt.textContent = "Spørgsmål " + (qi + 1) + " af " + total; back.hidden = qi === 0; }
    function draw() {
      prog(); res.hidden = true; tjForm.hidden = false;
      if (qi < Q.length) {
        var q = Q[qi], h = '<fieldset><legend>' + esc(q.q) + '</legend><div class="chips">';
        q.o.forEach(function (o) {
          h += '<label class="chip"><input type="radio" name="' + q.k + '" value="' + esc(o) + '"' + (ans[q.k] === o ? " checked" : "") + '><span>' + esc(o) + "</span></label>";
        });
        body.innerHTML = h + "</div></fieldset>";
        Array.prototype.forEach.call(body.querySelectorAll("input"), function (r) {
          var chosen = false; /* kun ét trin frem pr. spørgsmål, også hvis både click og change udløses */
          var pick = function () {
            if (chosen) return;
            chosen = true;
            ans[q.k] = r.value; setTimeout(function () { qi++; draw(); }, 200);
          };
          r.addEventListener("change", pick);
          /* Går man "Tilbage", er det tidligere svar allerede valgt – et nyt klik på det udløser ikke "change", så klik håndteres også */
          r.addEventListener("click", function () { if (r.checked) pick(); });
          r.addEventListener("keydown", function (e) { if ((e.key === " " || e.key === "Enter") && r.checked) pick(); });
        });
      } else {
        body.innerHTML = '<fieldset><legend>Størrelse og billeder</legend>' +
          '<div class="f"><label for="tj-m2">Cirka antal m²</label><input id="tj-m2" type="number" inputmode="numeric" min="1" max="10000" placeholder="Fx 45" value="' + esc(ans.m2 || "") + '"></div>' +
          '<label class="chk2"><input type="checkbox" id="tj-m2u"' + (ans.m2u ? " checked" : "") + '><span>Jeg ved det ikke</span></label>' +
          '<div class="f"><label for="tj-img">Billeder af gulvet <span class="opt">(valgfrit, op til 5)</span></label><input id="tj-img" type="file" accept="image/*" multiple></div>' +
          '<p class="hint">Billederne følger med videre til tilbuddet, så vi kan vurdere gulvet bedre.</p>' +
          '<button class="btn btn-gold" type="button" id="tj-go">Se min anbefaling</button></fieldset>';
        document.getElementById("tj-go").addEventListener("click", function () {
          var m = document.getElementById("tj-m2"), u = document.getElementById("tj-m2u");
          if (!u.checked && !m.value) { m.setCustomValidity("Skriv cirka antal m², eller vælg \"Jeg ved det ikke\"."); m.reportValidity(); m.setCustomValidity(""); return; }
          ans.m2 = m.value; ans.m2u = u.checked; ans.files = document.getElementById("tj-img").files;
          result();
        });
      }
    }
    back.addEventListener("click", function () { if (res.hidden === false) { res.hidden = true; qi = Q.length; } else if (qi > 0) qi--; draw(); });

    /* Regelbaseret anbefaling – ingen pris (markedspriserne er for spredte til et ærligt interval) */
    function recommend(a) {
      var why = [], note = [], t, ydelse = "Gulvslibning";
      var onske = a.onske, trae = a.trae, blodt = trae === "Fyr / gran";
      if (onske === "Naturligt udseende") t = "Naturolie";
      else if (onske === "Lyst, nordisk udtryk") t = (trae === "Ahorn" || trae === "Bøg") ? "Hvid olie" : "Lud + sæbe";
      else t = "Mat lak";
      if (t === "Mat lak") {
        why.push(onske === "Let vedligehold" ? "Du vil have let vedligehold: lak lægger en beskyttende overflade oven på træet, så almindelig rengøring er nok." : "Når du er i tvivl, er mat lak ofte det enkleste valg: beskyttende, nem at rengøre og diskret i udtrykket.");
      } else if (t === "Naturolie") {
        why.push("Du vil have et naturligt udseende: olie trænger ind i træet og lader åre og farve træde frem. Gulvet plejes jævnligt med olie eller plejemiddel.");
      } else if (t === "Hvid olie") {
        why.push("Du vil have et lyst udtryk, og " + trae.toLowerCase() + " er i forvejen et lyst træ: hvid olie giver en lys, åben overflade uden at gøre gulvet gråt.");
      } else {
        why.push("Du vil have et lyst, nordisk udtryk: lud lysner træet, og sæbe bruges bagefter til pleje og som overflade.");
      }
      if (blodt) why.push("Fyr og gran er bløde træsorter, som bulker og ridses lettere. Mange vælger derfor lak, hvis gulvet bruges meget – tal med os om dit valg.");
      if (trae === "Eg" || trae === "Ask") why.push("Eg og ask er hårde træsorter og tåler normalt både slibning, olie og lak godt.");
      if (a.gulvtype === "Lamelgulv") note.push("Lamelgulve har kun et tyndt slidlag. Vi skal se billeder (gerne af kanten ved en dørtrin) for at vurdere, om gulvet kan slibes.");
      if (a.gulvtype === "Sildeben" || a.gulvtype === "Parket") note.push("Ved sildeben og parket skifter træets retning, så slibningen kræver ekstra omhu.");
      if (a.stand === "Gamle lag eller skader") { ydelse = "Afhøvling"; note.push("Med gamle lag eller skader kan afhøvling være nødvendig. Det afgør vi ud fra billeder eller et besøg."); }
      else if (a.stand === "Meget slidt eller ridset") note.push("Dybe ridser kræver grundig slibning, men der er grænser for, hvor mange gange et gulv kan slibes.");
      if (a.alder === "Over 30 år") note.push("Ældre gulve er ofte slebet før. Slidlagets tykkelse afgør, hvor meget der er tilbage at slibe af.");
      if (a.overflade === "Malet") note.push("Maling skal fjernes fra gulvet, hvilket kan kræve ekstra slibning.");
      if (a.overflade === "Voks") note.push("Voks skal fjernes grundigt, før gulvet kan få ny behandling.");
      if (a.overflade === "Lak" && (t === "Naturolie" || t === "Hvid olie")) note.push("Skifter du fra lak til olie, skal gulvet slibes helt ned til rent træ først.");
      if (a.overflade === "Olie" && t === "Mat lak") note.push("Skifter du fra olie til lak, skal al olie slibes af, før der lakeres.");
      return { t: t, ydelse: ydelse, why: why, note: note };
    }
    var LINKV = { "Naturolie": "naturolie", "Hvid olie": "hvid-olie", "Lud + sæbe": "lud", "Mat lak": "mat-lak" };
    function result() {
      var r = recommend(ans); tjForm.hidden = true; res.hidden = false; back.hidden = false;
      fill.style.width = "100%"; cnt.textContent = "Din anbefaling";
      var m2t = ans.m2u ? "m² ukendt" : ans.m2 + " m²";
      var sum = [ans.gulvtype, ans.trae, ans.alder, ans.stand, "nu: " + ans.overflade, ans.onske, m2t].filter(function (x) { return x && !/^Ved ikke$|nu: Ved ikke/.test(x); }).join(" · ");
      var h = '<p class="eyebrow">Anbefalet behandling</p><h2>' + esc(r.t) + '</h2><ul class="tick">' + r.why.map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") + "</ul>";
      if (r.note.length) h += '<h3>Vær opmærksom på</h3><ul class="tick">' + r.note.map(function (x) { return "<li>" + esc(x) + "</li>"; }).join("") + "</ul>";
      h += '<p class="hint">Dine svar: ' + esc(sum) + '</p>' +
        '<p class="hint"><b>Pris:</b> Vi viser ikke et automatisk prisinterval. Markedspriserne varierer for meget (moms, behandling og tilvalg), så du får et konkret tilbud ud fra dine billeder.</p>' +
        '<p class="hint">Vejledende anbefaling – den endelige vurdering afhænger af gulvets faktiske stand.</p>' +
        '<div class="cta"><button class="btn btn-gold" type="button" id="tj-quote">Fortsæt til tilbud – svarene er udfyldt</button>' +
        '<a class="btn btn-ghost" href="/finish-visualiser/#' + LINKV[r.t] + '">Se ' + esc(r.t.toLowerCase()) + ' i visualiseren</a></div>';
      res.innerHTML = h;
      document.getElementById("tj-quote").addEventListener("click", function () { go(r); });
      res.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }
    function go(r) {
      if (!W) { location.hash = "tilbud"; return; }
      var fi = document.getElementById("billeder");
      if (ans.files && ans.files.length && fi && window.DataTransfer) {
        try {
          var dt = new DataTransfer();
          Array.prototype.slice.call(ans.files, 0, 5).forEach(function (f) { dt.items.add(f); });
          fi.files = dt.files; fi.dispatchEvent(new Event("change"));
        } catch (e) { /* uden billeder – kunden kan vedhæfte dem i næste trin */ }
      }
      W.prefill({ ydelse: r.ydelse, m2: ans.m2u ? "" : ans.m2, m2_ukendt: ans.m2u, gulvtype: ans.gulvtype, stand: ans.stand, overflade: ans.overflade,
        trae: ans.trae, alder: ans.alder, onske: ans.onske, anbefaling: r.t, tjek: "1" }, 3);
    }
    tj.classList.add("on");
    draw();
  }

  /* ===================== PLEJEPLAN ===================== */
  var pl = document.getElementById("plan");
  if (pl) {
    var SRC = {
      jo: ["Junckers: Sådan plejer du et olieret trægulv", "https://www.junckers.dk/traepleje/privatkunde/olierede-traegulve/pleje-af-olierede-traegulve"],
      bo: ["Bona: Oil Care, datablad (2025)", "https://cms.bona.com/globalassets/catalogassets/tds-bona-oil-care-en_20250821.pdf"],
      bc: ["Bona: Maintenance guide, oiled floors", "https://cms.bona.com/globalassets/catalogassets/bona-maintenance-guide-for-commercial-wood-floors-finished-with-penetrating-oils_final.pdf"],
      bl: ["Bona: Maintenance Instructions – Lacquered Wood Flooring (2023)", "https://cms.bona.com/globalassets/shared/professional/clean--maintain/bona_instructions_lacquered_floors_2023_hires.pdf"],
      bp: ["Bona: Polish", "https://www.bona.com/en-ca/homeowner/bona-polish"],
      jl: ["Junckers: Vedligeholdelse lakerede trægulve (G 4.0)", "https://www.junckers.dk/traegulve/guides/teknisk-vejledning/produktdatablade/g-rengoering-og-pleje-af-traegulve/vedligeholdelse-lakerede-traegulve-bolig-og-erhverv-g-4-0"],
      js: ["Junckers: Natursæbe (F 14.2)", "https://www.junckers.dk/traegulve/guides/teknisk-vejledning/produktdatablade/f-traepleje/natursaebe-f-14-2"],
      jr: ["Junckers: Rengøring af sæbebehandlede trægulve", "https://www.junckers.dk/traepleje/privatkunde/saebebehandlede-traegulve/rengoering-af-saebebehandlede-traegulve"],
      kg: ["Kastrup Gulve: vejledning, sæbebehandlede gulve (gulvfirma)", "https://www.kastrupgulve.dk/wp-content/uploads/2025/04/Rengoering-og-vedligeholdelsesvejledning-saebehandlede-gulve.pdf"]
    };
    var USE = { let: "Let brug", normal: "Normalt brug", haard: "Hårdt brug", erhverv: "Erhverv / meget hårdt" };
    var USEHINT = { let: "soveværelse, gæsteværelse", normal: "stue og de fleste hjem", haard: "entré, køkken, børn, kæledyr", erhverv: "butik, kontor, café" };
    var CARE = {
      "Olie": {
        title: "Olieret gulv",
        every: { let: 12, normal: 6, haard: 4, erhverv: 3 }, unit: "m",
        everyTxt: { let: "1 gang om året", normal: "2 gange om året", haard: "3 gange om året", erhverv: "hver 3. måned" },
        main: "Plejeolie",
        daily: ["Støvsug eller fej med blød børste jævnligt – grus og sand ridser gulvet.", "Tør af med en moppe eller klud, der er vredet hårdt op i rent vand. Brug så lidt vand som muligt.", "Er gulvet meget snavset: brug en sæbe, der er beregnet til oliebehandlede gulve."],
        periodic: function (u) { return ["Giv gulvet plejeolie " + CARE.Olie.everyTxt[u] + " – eller når det begynder at se mat og tørt ud. Olien mætter træet og dækker små ridser.", "Gulvet skal være rent og helt tørt først. Olien påføres tyndt i træets retning, og overskydende olie tørres af. Følg altid anvisningen på produktet."]; },
        after: "Et nyoliet gulv må tidligst vaskes efter 72 timer (tjek altid produktets tørretid).",
        renov: "Er olien slidt helt væk, eller tørrer træet kraftigt ud, hjælper plejeolie ikke længere. Så skal gulvet slibes og have en ny grundbehandling.",
        avoid: ["Meget vand og vådmoppe.", "Almindelige rengøringsmidler og polish, som ikke er beregnet til oliegulve.", "Møbler uden filtdupper."],
        src: ["jo", "bo", "bc"],
        ics: "Plejeolie til gulvet"
      },
      "Lak": {
        title: "Lakeret gulv",
        every: { let: 12, normal: 6, haard: 4, erhverv: 3 }, unit: "m",
        everyTxt: { let: "1 gang om året", normal: "2 gange om året", haard: "3 gange om året", erhverv: "hver 3. måned" },
        recoat: { let: 5, normal: 4, haard: 3, erhverv: 2 },
        main: "Eftersyn og opfriskning",
        daily: ["Støvsug eller fej 1–2 gange om ugen, oftere ved mange sko eller dyr.", "Aftør jævnligt med en hårdt opvredet klud og et rengøringsmiddel, der er beregnet til lakerede gulve.", "Tør spild op med det samme – lak tåler ikke stående vand."],
        periodic: function (u) { return ["Lav et eftersyn " + CARE.Lak.everyTxt[u] + ": ser gulvet mat ud i færdselsårerne, eller har det små ridser? Så kan en dybderens og en opfriskning med en polish til lakerede gulve hjælpe.", "Vurdér genlakering omkring hvert " + CARE.Lak.recoat[u] + ". år: gulvet slibes let, og der lægges et nyt lag lak, før lakken er slidt helt igennem."]; },
        after: "Et nylakeret gulv må tidligst vaskes efter 72 timer (tjek altid produktets hærdetid). Brug ikke polish på nylakeret gulv.",
        renov: "Er lakken slidt igennem til bart træ, skal hele gulvet slibes tilbage til bart træ, før det lakeres igen.",
        avoid: ["Vådmoppe og stående vand.", "Polish og rengøringsmidler, som ikke er beregnet til lakerede gulve (de kan gøre senere genlakering svær).", "Møbler uden filtdupper og sko med grus under."],
        src: ["bl", "bp", "jl"],
        ics: "Eftersyn af lakeret gulv"
      },
      "Lud": {
        title: "Ludbehandlet gulv (sæbe)",
        every: { let: 3, normal: 2, haard: 1, erhverv: 1 }, unit: "w",
        everyTxt: { let: "hver 3. uge", normal: "hver 2. uge", haard: "hver uge", erhverv: "hver uge" },
        main: "Vask med sæbe",
        daily: ["Støvsug eller fej jævnligt.", "Tør spild op med det samme – et ludbehandlet gulv er mindre modstandsdygtigt over for væske og pletter.", "Brug en sæbe, der er lavet til sæbebehandlede gulve. Almindelig rengøringssæbe kan skade overfladen."],
        periodic: function (u) { return ["Vask gulvet med sæbe " + CARE.Lud.everyTxt[u] + ". Sæbevasken er selve plejen: beskyttelsen aftager med tiden og opbygges igen, når gulvet vaskes.", "Typisk blandes 250 ml sæbe i 5 liter varmt vand (følg altid produktets angivelse). Vask i træets retning med en hårdt opvredet moppe eller klud."]; },
        after: "Et nyligt ludbehandlet gulv mættes ofte med tre sæbevaske over to dage (tjek produktets anvisning).",
        renov: "Bliver gulvet gråt, plettet eller tørt, selv med jævn sæbevask, skal det måske slibes og behandles på ny.",
        avoid: ["Meget vand og iblødsætning.", "Almindelig rengøringssæbe og kemisk rengøring.", "Møbler uden filtdupper."],
        src: ["js", "jr", "kg"],
        ics: "Sæbevask af gulvet"
      }
    };
    var COMMON = ["Læg måtter ved yderdøre (og indenfor), så grus og sand ikke kommer ind på gulvet.", "Sæt filtdupper under møbelben, og klip hundens kløer jævnligt.", "Undgå stilethæle og træk ikke tunge ting hen over gulvet."];
    var selT = "", selU = "", sheet = document.getElementById("pl-out"), dateEl = document.getElementById("pl-date");
    var todayISO = function () { var d = new Date(); return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); };
    dateEl.value = todayISO();
    function parse(iso) { var a = iso.split("-"); return new Date(+a[0], +a[1] - 1, +a[2]); }
    function add(d, n, unit) { var r = new Date(d.getTime()); if (unit === "w") r.setDate(r.getDate() + 7 * n); else { var day = r.getDate(); r.setDate(1); r.setMonth(r.getMonth() + n); r.setDate(Math.min(day, new Date(r.getFullYear(), r.getMonth() + 1, 0).getDate())); } return r; }
    var MON = ["januar", "februar", "marts", "april", "maj", "juni", "juli", "august", "september", "oktober", "november", "december"];
    function fmt(d) { return d.getDate() + ". " + MON[d.getMonth()] + " " + d.getFullYear(); }
    function esc2(x) { return String(x).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
    function li(a) { return "<ul class=\"tick\">" + a.map(function (x) { return "<li>" + esc2(x) + "</li>"; }).join("") + "</ul>"; }
    function plan() {
      if (!selT || !selU) { sheet.hidden = true; return; }
      var c = CARE[selT], start = parse(dateEl.value || todayISO()), n = c.every[selU];
      var next = add(start, n, c.unit), yr = add(start, 12, "m");
      var rows = [["Behandling", c.title], ["Brug", USE[selU] + " (" + USEHINT[selU] + ")"], ["Senest behandlet", fmt(start)], [c.main, c.everyTxt[selU] + " · næste: " + fmt(next)]];
      if (c.recoat) rows.push(["Vurdér genlakering", "omkring " + fmt(add(start, 12 * c.recoat[selU], "m"))]);
      else rows.push(["Årligt eftersyn", fmt(yr)]);
      var h = '<div class="pl-sheet"><div class="pl-head"><div><p class="pl-brand">Oak<span>&amp;</span>Finish</p><p class="pl-sub">Gulvslibning · Rengøring</p></div><p class="pl-doc">Plejeplan<br><span>Lavet ' + fmt(new Date()) + "</span></p></div>" +
        "<h2>Din plejeplan: " + esc2(c.title.toLowerCase()) + "</h2><table class=\"pl-tab\"><tbody>" + rows.map(function (r) { return "<tr><th scope=\"row\">" + esc2(r[0]) + "</th><td>" + esc2(r[1]) + "</td></tr>"; }).join("") + "</tbody></table>" +
        "<h3>Hver uge</h3>" + li(c.daily) + "<h3>Løbende pleje</h3>" + li(c.periodic(selU)) + "<h3>Efter en ny behandling</h3>" + li([c.after]) +
        "<h3>Hvornår rækker pleje ikke</h3>" + li([c.renov]) + "<h3>Undgå</h3>" + li(c.avoid) + "<h3>Skån gulvet</h3>" + li(COMMON) +
        '<p class="pl-fine">Vejledende plan. Intervallerne bygger på producenternes offentlige vejledninger og skal tilpasses gulvets faktiske tilstand. Følg altid anvisningen på det produkt, du bruger. Tjek gulvet efter udseende – ikke kun efter kalenderen.</p>' +
        '<div class="pl-src"><h3>Kilder</h3><ul>' + c.src.map(function (k) { return '<li><a href="' + SRC[k][1] + '" rel="noopener" target="_blank">' + esc2(SRC[k][0]) + "</a></li>"; }).join("") + "</ul></div>" +
        '<p class="pl-foot">' + sheet.getAttribute("data-foot") + "</p></div>" +
        '<div class="pl-acts"><button class="btn btn-gold" type="button" id="pl-ics">Hent kalenderpåmindelse (.ics)</button><button class="btn btn-ghost" type="button" id="pl-print">Print / gem som PDF</button></div>' +
        '<p class="hint pl-hint">Kalenderfilen laves i din browser og indeholder kun påmindelserne – ingen data sendes nogen steder.</p>';
      sheet.innerHTML = h; sheet.hidden = false;
      document.getElementById("pl-print").addEventListener("click", function () { window.print(); });
      document.getElementById("pl-ics").addEventListener("click", function () { download(c, selU, start); });
    }
    /* ---- iCalendar (RFC 5545), helt i browseren ---- */
    function ds(d) { return d.getFullYear() + ("0" + (d.getMonth() + 1)).slice(-2) + ("0" + d.getDate()).slice(-2); }
    function ics(t) { return String(t).replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n"); }
    function fold(line) {
      var enc = new TextEncoder(), out = "", cur = "", bytes = 0, lim = 74;
      for (var ch of line) { var b = enc.encode(ch).length; if (bytes + b > lim) { out += cur + "\r\n "; cur = ""; bytes = 0; lim = 73; } cur += ch; bytes += b; }
      return out + cur;
    }
    function uid() { var a = new Uint8Array(8); (window.crypto || {}).getRandomValues ? crypto.getRandomValues(a) : a.forEach(function (_, i) { a[i] = Math.random() * 256; }); return Array.prototype.map.call(a, function (x) { return ("0" + x.toString(16)).slice(-2); }).join("") + "@oakandfinish.com"; }
    function ev(o) {
      var e = ["BEGIN:VEVENT", "UID:" + uid(), "DTSTAMP:" + new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+/, ""), "DTSTART;VALUE=DATE:" + ds(o.d), "DTEND;VALUE=DATE:" + ds(new Date(o.d.getFullYear(), o.d.getMonth(), o.d.getDate() + 1)), "SUMMARY:" + ics(o.t), "DESCRIPTION:" + ics(o.desc)];
      if (o.rr) e.push("RRULE:" + o.rr);
      e.push("TRANSP:TRANSPARENT", "BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:" + ics(o.t), "TRIGGER:-PT15H", "END:VALARM", "END:VEVENT");
      return e;
    }
    function download(c, u, start) {
      var n = c.every[u], first = add(start, n, c.unit), note = "Vejledende påmindelse fra Oak & Finish. Følg altid produktets anvisning, og tjek gulvet efter udseende.";
      var rr = c.unit === "w" ? "FREQ=WEEKLY;INTERVAL=" + n : "FREQ=MONTHLY;INTERVAL=" + n;
      var evs = [];
      if (c === CARE.Lak) {
        evs = ev({ d: first, t: c.ics, rr: rr, desc: "Tjek gulvets overflade. Dybderens og opfriskning efter behov. " + note })
          .concat(ev({ d: add(start, 12 * c.recoat[u], "m"), t: "Vurdér genlakering af gulvet", desc: "Er lakken ved at være slidt? Så er det tid til at få vurderet genlakering. Send billeder på oakandfinish.com. " + note }));
      } else if (c === CARE.Olie) {
        evs = ev({ d: first, t: c.ics, rr: rr, desc: "Rengør gulvet, og påfør plejeolie, hvis det ser mat og tørt ud. " + note })
          .concat(ev({ d: add(start, 12, "m"), t: "Årligt eftersyn af oliegulvet", rr: "FREQ=YEARLY", desc: "Er olien slidt væk? Så skal gulvet muligvis slibes og olieres på ny. Send billeder på oakandfinish.com. " + note }));
      } else {
        evs = ev({ d: first, t: c.ics, rr: rr, desc: "Vask gulvet med sæbe beregnet til sæbebehandlede gulve, med hårdt opvredet moppe. " + note })
          .concat(ev({ d: add(start, 12, "m"), t: "Årligt eftersyn af ludgulvet", rr: "FREQ=YEARLY", desc: "Er gulvet blevet gråt eller tørt? Så er det måske tid til ny behandling. Send billeder på oakandfinish.com. " + note }));
      }
      var txt = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Oak & Finish//Plejeplan//DA", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", "X-WR-CALNAME:Gulvpleje – Oak & Finish"].concat(evs, ["END:VCALENDAR"]).map(fold).join("\r\n") + "\r\n";
      var blob = new Blob([txt], { type: "text/calendar;charset=utf-8" }), url = URL.createObjectURL(blob), a = document.createElement("a");
      a.href = url; a.download = "plejeplan-oak-finish.ics"; document.body.appendChild(a); a.click();
      setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 1500);
    }
    Array.prototype.forEach.call(pl.querySelectorAll('input[name="pl-t"]'), function (r) { r.addEventListener("change", function () { selT = r.value; plan(); }); });
    Array.prototype.forEach.call(pl.querySelectorAll('input[name="pl-u"]'), function (r) { r.addEventListener("change", function () { selU = r.value; plan(); }); });
    dateEl.addEventListener("change", plan);
    pl.classList.add("on");
    var qt = decodeURIComponent(location.hash.replace("#", "")).toLowerCase();
    var map0 = { olie: "Olie", lak: "Lak", lud: "Lud" };
    if (map0[qt]) { var rr0 = pl.querySelector('input[name="pl-t"][value="' + map0[qt] + '"]'); if (rr0) { rr0.checked = true; selT = rr0.value; } }
  }
})();
