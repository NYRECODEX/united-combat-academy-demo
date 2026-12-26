(function () {
  "use strict";
  document.documentElement.classList.add("js");
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var all = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  /* Menu */
  var menu = $("#menu"), menuBtn = $(".menu-btn");
  function setMenu(open) {
    menu.classList.toggle("open", open);
    menuBtn.setAttribute("aria-expanded", String(open));
    menuBtn.textContent = open ? "Close" : "Menu";
  }
  menuBtn.addEventListener("click", function () { setMenu(!menu.classList.contains("open")); });
  menu.addEventListener("click", function (e) { if (e.target.closest("a")) setMenu(false); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") setMenu(false); });

  /* Contact window. Phones open the text app directly; computers see the number first. */
  var dialog = $("#contact"), send = $("#send"), standard = send.getAttribute("href");
  function openContact(href) {
    send.setAttribute("href", href);
    $("#msg").textContent = decodeURIComponent(href.split("body=")[1]);
    dialog.showModal();
  }
  var desktop = window.matchMedia("(hover:hover) and (pointer:fine)");
  all('a[href^="sms:"]').forEach(function (a) {
    if (a === send) return;
    a.addEventListener("click", function (e) {
      if (!desktop.matches || !dialog.showModal) return;
      e.preventDefault();
      openContact(a.getAttribute("href"));
    });
  });
  var floating = $(".float");
  floating.addEventListener("click", function () { openContact(standard); });
  $(".close").addEventListener("click", function () { dialog.close(); });
  dialog.addEventListener("click", function (e) { if (e.target === dialog) {
    var r = dialog.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dialog.close();
  } });
  /* The floating button waits until the main button and the game are off screen */
  if (window.IntersectionObserver) {
    floating.classList.add("tuck");
    new IntersectionObserver(function (es) { floating.classList.toggle("tuck", es[0].isIntersecting); }).observe($(".hero"));
  }

  /* Schedule: one day at a time on phones */
  var tabs = all(".day-tabs button"), days = all(".day");
  function showDay(i) {
    tabs.forEach(function (t, k) { t.setAttribute("aria-pressed", String(k === i)); });
    days.forEach(function (d, k) { d.classList.toggle("on", k === i); });
  }
  tabs.forEach(function (t, i) { t.addEventListener("click", function () { showDay(i); }); });
  var today = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][new Date().getDay()];
  showDay(Math.max(0, tabs.findIndex(function (t) { return t.textContent === today; })));

  /* Sound: off until the visitor turns it on */
  var audio = null, soundOn = false, soundBtn = $(".sound");
  soundBtn.addEventListener("click", function () {
    soundOn = !soundOn;
    if (soundOn && !audio) audio = new (window.AudioContext || window.webkitAudioContext)();
    soundBtn.textContent = soundOn ? "Turn sound off" : "Turn sound on";
    soundBtn.setAttribute("aria-pressed", String(soundOn));
    if (soundOn) beep(180, 0.12);
  });
  function beep(freq, len, type) {
    if (!soundOn) return;
    var o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime;
    o.type = type || "sine";
    o.frequency.setValueAtTime(freq, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(40, freq / 2), t + len);
    g.gain.setValueAtTime(0.35, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + len);
    o.connect(g); g.connect(audio.destination);
    o.start(t); o.stop(t + len);
  }

  /* Games */
  var box = $(".game"), cfg = JSON.parse(box.dataset.config), status = $(".status", box);
  var say = function (t) { status.textContent = t; };
  var pick = function (n) { return Math.floor(Math.random() * n); };
  function flash(b) { b.classList.add("lit"); setTimeout(function () { b.classList.remove("lit"); }, 330); }

  var games = {
    /* Heavy bag: hits fill one level after another */
    saco: function () {
      var bag = $(".stage", box), bars = all(".levels i", box), hits = 0, per = cfg.golpes;
      bag.addEventListener("click", function () {
        hits = hits >= per * bars.length ? 1 : hits + 1;
        bag.classList.remove("hit"); void bag.offsetWidth; bag.classList.add("hit");
        beep(110, 0.18);
        bars.forEach(function (b, i) { b.style.setProperty("--f", Math.max(0, Math.min(1, (hits - i * per) / per))); });
        var level = Math.floor(hits / per);
        if (hits === per * bars.length) say(cfg.fim);
        else if (hits % per === 0) say(cfg.niveis[level - 1][0] + " earned. Next: " + cfg.niveis[level][0] + ".");
        else say(hits + (hits === 1 ? " hit. " : " hits. ") + (per - hits % per) + " more for " + cfg.niveis[level][0] + ".");
      });
    },
    /* Focus mitts: tap the lit one for ten seconds */
    luvas: function () {
      var m = all(".mitts button", box), lit = -1, score = 0, best = 0, end = 0, blocked = false;
      function next() { lit = lit < 0 ? pick(2) : (Math.random() < 0.65 ? 1 - lit : lit); m.forEach(function (b, i) { b.classList.toggle("lit", i === lit); }); }
      m[0].classList.add("lit"); lit = 0;
      m.forEach(function (b, i) {
        b.addEventListener("click", function () {
          if (blocked) return;
          if (!end) {
            if (i !== lit) return;
            end = Date.now() + 10000; score = 0;
            var t = setInterval(function () {
              var left = Math.ceil((end - Date.now()) / 1000);
              if (left > 0) { say(score + " landed. " + left + " seconds left."); return; }
              clearInterval(t); end = 0; blocked = true;
              best = Math.max(best, score);
              beep(700, 0.6, "triangle");
              say(score + " punches in 10 seconds. " + (score >= 20 ? cfg.rapido : cfg.lento) + " Best: " + best + ".");
              setTimeout(function () { blocked = false; }, 900);
            }, 200);
          }
          if (i !== lit) { say("Other mitt!"); return; }
          score++; beep(150 + i * 50, 0.1); next();
          say(score + " landed. " + Math.max(1, Math.ceil((end - Date.now()) / 1000)) + " seconds left.");
        });
      });
    },
    /* Combo: the coach calls it, the visitor repeats it */
    combo: function () {
      var p = all(".pads button", box), seq = [], pos = 0, live = false, start = $(".go-btn", box), best = 0;
      function play() {
        live = false; pos = 0; seq.push(pick(p.length));
        say("Watch: " + seq.length + (seq.length === 1 ? " strike." : " strikes."));
        seq.forEach(function (s, k) { setTimeout(function () { flash(p[s]); beep(160 + s * 60, 0.15); }, 500 + k * 560); });
        setTimeout(function () { live = true; say("Your turn."); }, 500 + seq.length * 560);
      }
      start.addEventListener("click", function () { if (seq.length) return; start.disabled = true; start.textContent = "Coach is calling"; play(); });
      p.forEach(function (b, i) {
        b.addEventListener("click", function () {
          if (!live) { if (!seq.length) say("Press start and the coach will call it."); return; }
          flash(b); beep(160 + i * 60, 0.12);
          if (i !== seq[pos]) {
            best = Math.max(best, seq.length - 1);
            say("The coach called " + p[seq[pos]].textContent + ". You landed a " + (seq.length - 1) + "-strike combo. Best: " + best + ".");
            seq = []; live = false; start.disabled = false; start.textContent = "Go again"; return;
          }
          pos++;
          if (pos === seq.length) { live = false; say(seq.length >= 5 ? cfg.elogio : "Clean. One more."); setTimeout(play, 800); }
        });
      });
    },
    /* Bell: reaction time */
    sino: function () {
      var b = $(".bell", box), state = "idle", t = 0, timer, best = 0;
      b.addEventListener("click", function () {
        if (state === "idle") {
          state = "wait"; b.className = "bell wait"; b.textContent = "Hands up…"; say("Wait for it to light up.");
          timer = setTimeout(function () { state = "go"; t = performance.now(); b.className = "bell go"; b.textContent = "Punch!"; beep(880, 0.5, "triangle"); }, 1200 + pick(2200));
        } else if (state === "wait") {
          clearTimeout(timer); state = "idle"; b.className = "bell"; b.textContent = "Try again"; say("Too early. Wait for the bell.");
        } else {
          var ms = Math.round(performance.now() - t);
          best = best ? Math.min(best, ms) : ms;
          state = "idle"; b.className = "bell"; b.textContent = "Go again"; beep(120, 0.15);
          say(ms + " ms. " + (ms < 300 ? cfg.rapido : cfg.lento) + " Best: " + best + " ms.");
        }
      });
    },
    /* Belt: tie it in four taps, then move up a rank */
    faixa: function () {
      var s = $(".stage", box), svg = $("svg", s), step = 0, rank = 0;
      function draw() { svg.setAttribute("data-step", step); svg.style.setProperty("--belt", cfg.faixas[rank][1]); }
      draw();
      s.addEventListener("click", function () {
        if (step === 4) { step = 0; rank = (rank + 1) % cfg.faixas.length; draw(); say("Now the " + cfg.faixas[rank][0] + "."); return; }
        step++; draw(); beep(130 + step * 40, 0.12);
        say(step < 4 ? cfg.passos[step - 1] : cfg.faixas[rank][0].replace(/^./, function (c) { return c.toUpperCase(); }) + " tied. " + (rank === cfg.faixas.length - 1 ? cfg.fim : "Tap for the next rank."));
      });
    },
    /* Timing: stop the marker in the zone to move up */
    posicao: function () {
      var mark = $(".mark", box), zone = $(".zone", box), li = all(".steps li", box), btn = $(".go-btn", box), n = 0, x = 0, dir = 1, last = 0, still = window.matchMedia("(prefers-reduced-motion:reduce)").matches;
      function frame(t) {
        var dt = Math.min(40, t - last); last = t;
        x += dir * dt * (0.05 + n * 0.011) * (still ? 0.5 : 1);
        if (x > 98) { x = 98; dir = -1; } if (x < 0) { x = 0; dir = 1; }
        mark.style.left = x + "%";
        requestAnimationFrame(frame);
      }
      requestAnimationFrame(frame);
      btn.addEventListener("click", function () {
        if (n === li.length) { n = 0; li.forEach(function (l) { l.classList.remove("done"); }); btn.textContent = cfg.botao; say(cfg.reinicio); return; }
        var a = zone.offsetLeft / zone.parentNode.clientWidth * 100, w = zone.offsetWidth / zone.parentNode.clientWidth * 100;
        if (x + 1 >= a && x <= a + w) {
          li[n].classList.add("done"); n++; beep(200 + n * 60, 0.15);
          if (n === li.length) { say(cfg.fim); btn.textContent = "Roll again"; }
          else { zone.style.left = 8 + pick(68) + "%"; say(cfg.acerto[(n - 1) % cfg.acerto.length]); }
        } else { beep(90, 0.2); say("Missed the timing. Breathe and try again."); }
      });
    }
  };
  games[box.dataset.game]();
})();
