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
    r.addEventListener("change", function () { if (cur === 0) setTimeout(function () { if (cur === 0 && stepValid(0)) showStep(1, false); }, 250); });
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


  /* Statisk hosting (fx GitHub Pages, data-static="1"): ingen PHP – lav en færdig e-mail i stedet. */
  var STATIC = form.getAttribute("data-static") === "1";
  var MAILTO = form.getAttribute("data-mailto") || "info@oakandfinish.com";
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function buildSummary() {
    var f = form.elements, rows = [];
    function add(label, v) { v = (v || "").trim(); if (v) rows.push([label, v]); }
    add("Ydelse", val("ydelse"));
    add("Cirka m²", m2u.checked ? "Ved ikke – sender billeder" : (m2.value ? m2.value + " m²" : ""));
    add("Gulvtype", val("gulvtype"));
    add("Stand", val("stand"));
    add("Nuværende overflade", f.overflade.value);
    add("Træsort", f.trae.value);
    add("Gulvets alder", f.alder.value);
    add("Ønske", f.onske.value);
    add("Anbefaling fra gulvtjek", f.anbefaling.value);
    add("Valgt finish i visualiser", f.visualiser.value);
    add("Besked", f.besked.value);
    rows.push(["", ""]);
    add("Navn", f.navn.value);
    add("Telefon", f.telefon.value);
    add("E-mail", f.email.value);
    add("Postnummer", f.postnr.value);
    var files = Array.prototype.slice.call(fileInput.files, 0, MAX_FILES).map(function (x) { return x.name; });
    if (files.length) add("Billeder", files.length + " stk. (" + files.join(", ") + ") – vedhæft dem venligst i mailen");
    var text = "Tilbudsforespørgsel fra oakandfinish.com\n\n" + rows.map(function (r) {
      return r[0] ? r[0] + ": " + r[1] : "";
    }).join("\n").replace(/\n{3,}/g, "\n\n").trim() + "\n";
    var subj = "Tilbudsforespørgsel" + (val("ydelse") ? " – " + val("ydelse") : "") + (f.navn.value ? " – " + f.navn.value.trim() : "");
    return { text: text, subject: subj, files: files.length };
  }
  function showMailPanel(d) {
    var href = "mailto:" + MAILTO + "?subject=" + encodeURIComponent(d.subject) + "&body=" + encodeURIComponent(d.text);
    var html = '<p class="mq-h">Din forespørgsel er klar – men den er ikke sendt endnu.</p>' +
      '<p>Tryk på <b>Åbn i mail-app</b>, og send mailen. Eller kopiér forespørgslen og send den selv til <a href="mailto:' + esc(MAILTO) + '"><b>' + esc(MAILTO) + '</b></a>.</p>' +
      (d.files ? '<p class="mq-files">Husk at vedhæfte dine ' + (d.files === 1 ? "billede" : d.files + " billeder") + ' i mailen – billeder kan ikke lægges i mailen automatisk.</p>' : '') +
      '<pre class="mq-text">' + esc(d.text) + '</pre>' +
      '<p class="mq-btns"><a class="btn btn-gold" id="mq-open" href="' + esc(href) + '">Åbn i mail-app</a>' +
      '<button class="btn btn-ghost" type="button" id="mq-copy">Kopiér forespørgsel</button></p>' +
      '<p class="mq-mail">E-mail: <a href="mailto:' + esc(MAILTO) + '">' + esc(MAILTO) + '</a></p>' +
      '<p class="mq-copied" id="mq-copied" role="status" aria-live="polite"></p>';
    statusEl.className = "status show ok mq";
    statusEl.innerHTML = html;
    var copyBtn = document.getElementById("mq-copy"), copied = document.getElementById("mq-copied");
    function fallbackCopy() {
      var ta = document.createElement("textarea");
      ta.value = d.text; ta.setAttribute("readonly", ""); ta.style.position = "fixed"; ta.style.opacity = "0";
      document.body.appendChild(ta); ta.select();
      var ok = false; try { ok = document.execCommand("copy"); } catch (e) { ok = false; }
      document.body.removeChild(ta); return ok;
    }
    function done(ok) { copied.textContent = ok ? "Kopieret! Indsæt teksten i en mail til " + MAILTO + "." : "Kunne ikke kopiere automatisk. Markér teksten ovenfor og kopiér den."; }
    copyBtn.addEventListener("click", function () {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(d.text).then(function () { done(true); }, function () { done(fallbackCopy()); });
      } else { done(fallbackCopy()); }
    });
    statusEl.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    if (STATIC) {
      statusEl.className = "status";
      if (!form.classList.contains("wiz-on") && cur < last) { if (stepValid(cur)) showStep(cur + 1, true); return; }
      for (var j = 0; j <= last; j++) { if (!stepValid(j)) { if (j !== cur) showStep(j, true); return; } }
      showMailPanel(buildSummary());
      return;
    }
    if (cur < last) { if (stepValid(cur)) showStep(cur + 1, true); return; }
    for (var i = 0; i <= last; i++) { if (!stepValid(i)) { if (i !== cur) showStep(i, true); return; } }
    statusEl.className = "status";
    btn.disabled = true; btn.textContent = "Sender …";
    var files = Array.prototype.slice.call(fileInput.files, 0, MAX_FILES);
    Promise.all(files.map(shrink)).then(function (small) {
      var fd = new FormData(form);
      fd.delete("billeder[]");
      small.forEach(function (f) { fd.append("billeder[]", f, f.name); });
      return fetch(form.action, { method: "POST", body: fd, headers: { "Accept": "application/json", "X-Requested-With": "XMLHttpRequest" } });
    }).then(function (r) {
      return r.json().catch(function () { return { ok: false, message: "" }; });
    }).then(function (j) {
      if (j && j.ok) {
        form.reset(); m2.disabled = false; HID.forEach(function (n) { form.elements[n].value = ""; }); fileInfo.textContent = defaultInfo;
        stamp(); /* ny tidsfælde til en evt. næste forespørgsel */
        showStep(0, false);
        show("ok", "Tak for din henvendelse – vi vender tilbage med et tilbud.");
      } else {
        fail((j && j.message) || "Beskeden kunne ikke sendes. Prøv igen om lidt.");
      }
    }).catch(function () {
      fail("Beskeden kunne ikke sendes. Tjek din forbindelse og prøv igen.");
    }).then(function () { btn.disabled = false; btn.textContent = "Send forespørgsel"; });
  });
})();
