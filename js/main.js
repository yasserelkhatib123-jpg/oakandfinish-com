(function () {
  "use strict";
  /* Før/efter-slidere (én eller flere) */
  Array.prototype.forEach.call(document.querySelectorAll(".ba[data-ba]"), function (ba) {
    var range = ba.querySelector("input");
    var set = function () { ba.style.setProperty("--pos", range.value + "%"); };
    range.addEventListener("input", set); set();
  });

  /* Tilbudsguide (trin-for-trin formular) */
  var form = document.getElementById("tilbudsform");
  if (!form) return;
  var MAX_FILES = 5, MAX_EDGE = 1600;
  var statusEl = document.getElementById("status");
  var btn = document.getElementById("send");
  var nextBtn = document.getElementById("wiz-next");
  var backBtn = document.getElementById("wiz-back");
  var tid = document.getElementById("_tid");
  var fileInput = document.getElementById("billeder");
  var fileInfo = document.getElementById("fil-info");
  var defaultInfo = fileInfo.textContent;
  var steps = Array.prototype.slice.call(form.querySelectorAll(".step"));
  var last = steps.length - 1, cur = 0;
  var m2 = document.getElementById("m2"), m2u = document.getElementById("m2-ukendt");

  /* Tidsfælde: stemples ved sideindlæsning (sekunder). Nulstilles KUN efter en vellykket afsendelse – aldrig lige før afsendelse. */
  function stamp() { tid.value = String(Math.floor(Date.now() / 1000)); }
  stamp();

  function show(kind, html) {
    statusEl.className = "status show " + kind;
    statusEl.innerHTML = html;
    statusEl.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }
  function val(name) { var e = form.querySelector('[name="' + name + '"]:checked'); return e ? e.value : ""; }
  function summary() {
    var parts = [val("ydelse"), form.elements.anbefaling.value ? "anbefalet: " + form.elements.anbefaling.value : (form.elements.visualiser.value ? "ønsker: " + form.elements.visualiser.value : ""), m2u.checked ? "m² ukendt" : (m2.value ? m2.value + " m²" : ""), val("gulvtype"), val("stand")].filter(function (x) { return x && x !== "Ved ikke"; });
    document.getElementById("wiz-sum").textContent = parts.length ? "Din forespørgsel: " + parts.join(" · ") : "";
  }
  function showStep(i, scroll) {
    cur = i;
    steps.forEach(function (s, k) { s.classList.toggle("on", k === i); });
    backBtn.hidden = i === 0; nextBtn.hidden = i === last; btn.hidden = i !== last;
    document.getElementById("wiz-fill").style.width = ((i + 1) / steps.length * 100) + "%";
    document.getElementById("wiz-count").textContent = "Trin " + (i + 1) + " af " + steps.length;
    if (i === last) summary();
    statusEl.className = "status";
    if (scroll) form.scrollIntoView({ block: "start", behavior: "smooth" });
  }
  function stepValid(i) {
    var s = steps[i];
    if (s.contains(m2)) {
      m2.setCustomValidity(!m2.value && !m2u.checked ? "Skriv cirka antal m², eller vælg \"Jeg ved det ikke\"." : "");
    }
    var fields = s.querySelectorAll("input, select, textarea");
    for (var k = 0; k < fields.length; k++) {
      if (!fields[k].checkValidity()) { fields[k].reportValidity(); return false; }
    }
    return true;
  }
  m2u.addEventListener("change", function () {
    m2.disabled = m2u.checked; if (m2u.checked) m2.value = ""; m2.setCustomValidity("");
  });
  /* Udfyldning udefra (gulvtjek og finish-visualiser) */
  var HID = ["trae", "alder", "onske", "anbefaling", "visualiser", "tjek"];
  function setRadio(name, v) {
    var e = v && form.querySelector('input[name="' + name + '"][value="' + String(v).replace(/"/g, "") + '"]');
    if (e) e.checked = true;
  }
  window.OFWiz = {
    prefill: function (d, step) {
      ["ydelse", "gulvtype", "stand"].forEach(function (n) { setRadio(n, d[n]); });
      if (d.overflade) form.elements.overflade.value = d.overflade;
      if (d.m2_ukendt) { m2u.checked = true; m2.value = ""; m2.disabled = true; }
      else if (d.m2) { m2u.checked = false; m2.disabled = false; m2.value = d.m2; }
      HID.forEach(function (n) { form.elements[n].value = d[n] || ""; });
      showStep(step, true);
    }
  };
  form.classList.add("wiz-on");
  showStep(0, false);
  nextBtn.addEventListener("click", function () { if (stepValid(cur)) showStep(cur + 1, true); });
  backBtn.addEventListener("click", function () { showStep(cur - 1, true); });
  Array.prototype.forEach.call(form.querySelectorAll('input[name="ydelse"]'), function (r) {
    var adv = function () { if (cur === 0) setTimeout(function () { if (cur === 0 && stepValid(0)) showStep(1, false); }, 250); };
    r.addEventListener("change", adv);
    /* Går man "Tilbage" til trin 1, er ydelsen allerede valgt – et nyt klik på den udløser ikke "change" */
    r.addEventListener("click", function () { if (r.checked) adv(); });
    r.addEventListener("keydown", function (e) { if ((e.key === " " || e.key === "Enter") && r.checked) adv(); });
  });

  fileInput.addEventListener("change", function () {
    var n = fileInput.files.length;
    if (n > MAX_FILES) {
      fileInput.value = "";
      fileInfo.textContent = "Du kan vedhæfte op til " + MAX_FILES + " billeder. Vælg igen.";
      return;
    }
    fileInfo.textContent = n ? n + (n === 1 ? " billede valgt" : " billeder valgt") : defaultInfo;
  });

  /* Skalér billeder ned i browseren, så mobilfotos (5-10 MB) kan sendes. Falder tilbage til originalen. */
  function shrink(file) {
    return new Promise(function (resolve) {
      if (!/^image\/(jpeg|png|webp)$/.test(file.type) || !window.createImageBitmap) return resolve(file);
      createImageBitmap(file).then(function (bmp) {
        var s = Math.min(1, MAX_EDGE / Math.max(bmp.width, bmp.height));
        var c = document.createElement("canvas");
        c.width = Math.round(bmp.width * s); c.height = Math.round(bmp.height * s);
        c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
        c.toBlob(function (b) {
          if (!b || b.size >= file.size) return resolve(file);
          resolve(new File([b], file.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" }));
        }, "image/jpeg", 0.82);
      }).catch(function () { resolve(file); });
    });
  }

  var qs = /[?&]sendt=([^&#]*)/.exec(location.search);
  var phoneFail = document.querySelector(".direct [data-call]");
  var callHref = phoneFail ? phoneFail.getAttribute("href") : "#";
  var callText = phoneFail ? phoneFail.textContent : "";
  var fail = function (msg) {
    show("err", msg + ' Du kan også ringe på <a href="' + callHref + '">' + callText + "</a>.");
  };
  if (qs) {
    if (qs[1] === "ok") show("ok", "Tak for din henvendelse – vi vender tilbage med et tilbud.");
    else fail("Beskeden kunne ikke sendes.");
  }


  /* Statisk hosting (fx GitHub Pages): ingen PHP – send i baggrunden via FormSubmit (AJAX).
     Åbner aldrig kundens mail-app. */
  var ENDPOINT = "https://formsubmit.co/ajax/info@oakandfinish.com";
  var TO = "info@oakandfinish.com";
  var sendLabel = btn.textContent;
  var sending = false;

  function failSend() {
    show("err", 'Din forespørgsel kunne ikke sendes lige nu. Prøv igen om lidt, eller kontakt os direkte på ' +
      '<a href="' + callHref + '">+45 55 22 10 48</a> eller <a href="mailto:' + TO + '">' + TO + '</a>. Dine oplysninger står stadig i formularen.');
  }

  function buildPayload(files) {
    var f = form.elements, fd = new FormData();
    function add(label, v) { v = (v == null ? "" : String(v)).trim(); if (v) fd.append(label, v); }
    add("Opgave", val("ydelse"));
    add("Cirka m²", m2u.checked ? "Ved ikke – sender billeder" : (m2.value ? m2.value + " m²" : ""));
    add("Gulvtype", val("gulvtype"));
    add("Stand", val("stand"));
    add("Nuværende overflade", f.overflade.value);
    add("Gulvtjek: træsort", f.trae.value);
    add("Gulvtjek: gulvets alder", f.alder.value);
    add("Gulvtjek: ønske", f.onske.value);
    add("Gulvtjek: anbefaling", f.anbefaling.value);
    add("Kom fra gulvtjekket", f.tjek.value ? "Ja" : "");
    add("Valgt finish i visualiser", f.visualiser.value);
    add("Postnummer", f.postnr.value);
    add("Navn", f.navn.value);
    add("Telefon", f.telefon.value);
    add("E-mail", f.email.value);
    add("Kommentar", f.besked.value);
    add("Samtykke", form.elements.samtykke && form.elements.samtykke.checked ? "Ja – accepterer behandling af oplysninger" : "");
    add("Billeder", files.length ? files.length + " stk. vedhæftet" : "");
    add("Side", location.href.split("#")[0]);
    files.forEach(function (file, k) { fd.append(k === 0 ? "attachment" : "attachment" + (k + 1), file, file.name); });
    fd.append("_subject", "Ny tilbudsforespørgsel – Oak & Finish");
    fd.append("_template", "table");
    fd.append("_captcha", "false");
    if (f.email.value.trim()) fd.append("_replyto", f.email.value.trim());
    fd.append("_honey", f.website ? f.website.value : "");
    return fd;
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    if (sending) return;
    statusEl.className = "status";
    if (cur < last) { if (stepValid(cur)) showStep(cur + 1, true); return; }
    for (var i = 0; i <= last; i++) { if (!stepValid(i)) { if (i !== cur) showStep(i, true); return; } }

    sending = true;
    var wasNextHidden = nextBtn.hidden, wasBackHidden = backBtn.hidden;
    btn.disabled = true; btn.textContent = "Sender din forespørgsel…";
    nextBtn.hidden = true; backBtn.hidden = true;
    show("sending", "Sender din forespørgsel…");

    var files = Array.prototype.slice.call(fileInput.files, 0, MAX_FILES);
    var ctrl = window.AbortController ? new AbortController() : null;
    var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, 60000) : null;

    Promise.all(files.map(shrink)).then(function (small) {
      var opts = { method: "POST", headers: { "Accept": "application/json" }, body: buildPayload(small) };
      if (ctrl) opts.signal = ctrl.signal;
      return fetch(ENDPOINT, opts);
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) {
        var okFlag = j && (j.success === true || String(j.success).toLowerCase() === "true");
        return r.ok && okFlag;
      });
    }).then(function (ok) {
      if (ok) {
        form.reset(); m2.disabled = false; HID.forEach(function (n) { form.elements[n].value = ""; }); fileInfo.textContent = defaultInfo;
        stamp(); /* ny tidsfælde til en evt. næste forespørgsel */
        showStep(0, false);
        show("ok", 'Tak for din forespørgsel! Vi har modtaget dine oplysninger og vender tilbage hurtigst muligt — typisk inden for 1 hverdag. Haster det, er du altid velkommen til at ringe på <a href="' + callHref + '">+45 55 22 10 48</a>.');
      } else {
        failSend();
      }
    }).catch(function () {
      failSend();
    }).then(function () {
      if (timer) clearTimeout(timer);
      sending = false;
      btn.disabled = false; btn.textContent = sendLabel;
      if (cur === last) { nextBtn.hidden = wasNextHidden; backBtn.hidden = wasBackHidden; }
    });
  });
})();
