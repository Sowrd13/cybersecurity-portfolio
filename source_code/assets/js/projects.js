document.documentElement.classList.add("js");

    (function () {
      "use strict";
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

      /* 1. Blocks fade and rise into view */
      const reveals = Array.prototype.slice.call(document.querySelectorAll(".reveal"));
      if ("IntersectionObserver" in window && !reduce) {
        const io = new IntersectionObserver(function (entries) {
          entries.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } });
        }, { rootMargin: "0px 0px -10% 0px", threshold: 0.12 });
        reveals.forEach(function (el) { io.observe(el); });
      } else { reveals.forEach(function (el) { el.classList.add("in"); }); }

      /* 2. Back-to-top button */
      const topBtn = document.getElementById("top-btn");
      window.addEventListener("scroll", function () { topBtn.hidden = window.scrollY < 600; }, { passive: true });
      topBtn.hidden = window.scrollY < 600;
      topBtn.addEventListener("click", function () {
        window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
        document.querySelector(".brand").focus();
      });

      /* 3. Dots show the current section */
      const dots = Array.prototype.slice.call(document.querySelectorAll(".dots a"));
      if ("IntersectionObserver" in window) {
        const spy = new IntersectionObserver(function (entries) {
          entries.forEach(function (entry) {
            if (!entry.isIntersecting) { return; }
            dots.forEach(function (d) {
              if (d.getAttribute("href") === "#" + entry.target.id) { d.setAttribute("aria-current", "true"); } else { d.removeAttribute("aria-current"); }
            });
          });
        }, { rootMargin: "-45% 0px -50% 0px", threshold: 0 });
        document.querySelectorAll("main > section[id]").forEach(function (s) { spy.observe(s); });
      }

      /* 4. Project filter: auto-advancing pills with a progress fill */
      const buttons = Array.prototype.slice.call(document.querySelectorAll(".filters button[data-filter]"));
      const cards = Array.prototype.slice.call(document.querySelectorAll("#gallery .pcard"));
      const count = document.getElementById("count");
      const group = buttons[0].parentNode;
      const apBtn = document.getElementById("ap-toggle");
      let current = 0, auto = !reduce;
      function restartFill() {
        buttons.forEach(function (b) { b.classList.remove("run"); });
        if (!auto) { return; }
        void buttons[current].offsetWidth;
        buttons[current].classList.add("run");
      }
      function setAuto(on) {
        auto = on; group.classList.toggle("auto-off", !on);
        apBtn.textContent = on ? "Pause auto-play" : "Start auto-play";
        restartFill();
      }
      function applyFilter(i, manual) {
        current = i;
        const f = buttons[i].getAttribute("data-filter");
        buttons.forEach(function (b, k) { b.setAttribute("aria-pressed", k === i ? "true" : "false"); });
        let shown = 0;
        cards.forEach(function (c) {
          const on = f === "all" || c.getAttribute("data-cat") === f;
          c.hidden = !on;
          if (on) { shown += 1; c.classList.add("in"); }
        });
        document.getElementById("gallery").classList.toggle("solo", shown === 1);
        count.setAttribute("aria-live", manual ? "polite" : "off");
        count.textContent = "Showing " + shown + " of " + cards.length + " projects";
        restartFill();
      }
      buttons.forEach(function (btn, i) { btn.addEventListener("click", function () { applyFilter(i, true); }); });
      group.addEventListener("animationend", function (e) {
        if (e.animationName === "pillfill" && auto) { applyFilter((current + 1) % buttons.length, false); }
      });
      /* the timer keeps running all the time, even with the cursor on the pills. Use the Pause button to stop it. */
      apBtn.addEventListener("click", function () { setAuto(!auto); });
      setAuto(auto);
      applyFilter(0, false);

      /* 5. Learning journal (kept in this browser with localStorage) */
      const KEY = "lj-entries-v1";
      const SEEDED = "lj-seeded-v1";
      const seed = [
        { id: 1, date: "", topic: "Linux", title: "Linux command line self-study course", text: "In progress. Goal for this stage: finish the course and write a command reference I can use without looking up the basics." },
        { id: 2, date: "", topic: "Wargames", title: "OverTheWire wargames", text: "My hands-on practice. Bandit covers Unix/Linux basics; later games move into web security, cryptography, reverse engineering and binary exploitation." },
        { id: 3, date: "", topic: "Web", title: "Building this portfolio", text: "Built with semantic HTML, CSS and JavaScript for the Web Technologies course, with accessibility in mind." }
      ];
      let entries = [];
      let canSave = true;
      try {
        entries = JSON.parse(localStorage.getItem(KEY) || "null") || [];
        if (!localStorage.getItem(SEEDED)) { entries = seed.slice(); localStorage.setItem(KEY, JSON.stringify(entries)); localStorage.setItem(SEEDED, "1"); }
      } catch (err) { canSave = false; entries = seed.slice(); }

      function persist() { if (!canSave) { return; } try { localStorage.setItem(KEY, JSON.stringify(entries)); } catch (err) { canSave = false; } }
      function fmt(d) {
        if (!d) { return "Ongoing"; }
        const date = new Date(d + "T00:00:00");
        return isNaN(date) ? d : date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
      }

      const list = document.getElementById("jlist");
      const jcount = document.getElementById("j-count");
      function render() {
        list.textContent = "";
        const sorted = entries.slice().sort(function (a, b) {
          if (a.date !== b.date) { return a.date < b.date ? 1 : -1; }
          return b.id - a.id;
        });
        if (!sorted.length) {
          const p = document.createElement("p");
          p.className = "empty";
          p.textContent = "No entries yet. Add your first one above.";
          list.appendChild(p);
        }
        sorted.forEach(function (en) {
          const row = document.createElement("article");
          row.className = "entry";
          const t = document.createElement("time"); t.textContent = fmt(en.date);
          if (en.date) { t.setAttribute("datetime", en.date); }
          const mid = document.createElement("div");
          const h = document.createElement("h4"); h.textContent = en.title;
          const p = document.createElement("p"); p.textContent = en.text;
          const tag = document.createElement("span"); tag.className = "mini topic"; tag.textContent = en.topic;
          mid.appendChild(h); mid.appendChild(p); mid.appendChild(tag);
          const del = document.createElement("button");
          del.type = "button"; del.className = "del"; del.textContent = "Delete";
          del.setAttribute("aria-label", "Delete entry: " + en.title);
          del.addEventListener("click", function () {
            entries = entries.filter(function (x) { return x.id !== en.id; });
            persist(); render();
          });
          row.appendChild(t); row.appendChild(mid); row.appendChild(del);
          list.appendChild(row);
          if (window.wrapWords) { window.wrapWords(row); }
        });
        jcount.textContent = entries.length + (entries.length === 1 ? " entry" : " entries");
      }

      const form = document.getElementById("jform");
      const dateInput = document.getElementById("j-date");
      const hint = document.getElementById("j-hint");
      function today() { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); }
      dateInput.value = today();
      if (!canSave) { hint.textContent = "Entries will not be saved after you close this page in this browser."; }
      form.addEventListener("submit", function (event) {
        event.preventDefault();
        const title = document.getElementById("j-title");
        const text = document.getElementById("j-text");
        if (!title.value.trim() || !text.value.trim()) { return; }
        entries.push({ id: Date.now(), date: dateInput.value || today(), topic: document.getElementById("j-topic").value, title: title.value.trim(), text: text.value.trim() });
        persist(); render();
        title.value = ""; text.value = ""; dateInput.value = today(); title.focus();
      });
      render();

      /* 6. Words move under the cursor (not on touch screens or with reduced motion) */
      if (!reduce && window.matchMedia("(hover: hover)").matches) {
        const sel = ".fcard h3, .fcard p, .title, .kicker, .lead, .sub, .count, .pcard h4, .pcard p, .skill b, .skill small, .wargames > p, .wg li, .plat h4, .plat .why, .entry h4, .entry p";
        window.wrapWords = function (root) {
          const targets = [];
          if (root.matches && root.matches(sel)) { targets.push(root); }
          root.querySelectorAll(sel).forEach(function (n) { targets.push(n); });
          targets.forEach(function (el) {
            const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
            const nodes = [];
            while (walker.nextNode()) { nodes.push(walker.currentNode); }
            nodes.forEach(function (node) {
              if (!node.nodeValue.trim() || node.parentNode.classList.contains("w") || node.parentNode.closest(".status, .mini, a")) { return; }
              const frag = document.createDocumentFragment();
              node.nodeValue.split(/(\s+)/).forEach(function (part) {
                if (!part) { return; }
                if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(part)); return; }
                const span = document.createElement("span");
                span.className = "w"; span.textContent = part; frag.appendChild(span);
              });
              node.parentNode.replaceChild(frag, node);
            });
          });
        };
        window.wrapWords(document.querySelector("main"));
        document.documentElement.classList.add("has-words");
        let lit = [];
        function clearLit() { lit.forEach(function (n) { n.classList.remove("n1"); }); lit = []; }
        document.addEventListener("mouseover", function (event) {
          const w = event.target.closest && event.target.closest(".w");
          clearLit();
          if (!w) { return; }
          [w.previousElementSibling, w.nextElementSibling].forEach(function (n) { if (n && n.classList.contains("w")) { n.classList.add("n1"); lit.push(n); } });
        });
      }


      /* 7. Simulation lab */
      const $ = function (id) { return document.getElementById(id); };
      const SIMNAME = { threat: "Web app threat model", network: "Network traffic analysis lab", hardening: "Linux server hardening lab", soc: "Build your own SOC", vuln: "Vulnerability scanning lab", ransom: "Simulate a ransomware attack", ci: "Automated security testing", intel: "Dark web intelligence research" };
      const labEl = $("lab");
      const panels = Array.prototype.slice.call(labEl.querySelectorAll(".simpanel"));
      function showSim(name, scroll) {
        panels.forEach(function (p) { p.hidden = p.id !== "sim-" + name; });
        $("lab-title").textContent = SIMNAME[name];
        labEl.hidden = false;
        labEl.querySelectorAll(".reveal").forEach(function (r) { r.classList.add("in"); });
        if (scroll) { labEl.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" }); }
      }
      $("lab-back").addEventListener("click", function () {
        $("projects").scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
      });
      document.querySelectorAll(".simlink, .pc-btn").forEach(function (b) { b.addEventListener("click", function () { showSim(b.getAttribute("data-sim"), true); }); });
      function el(tag, cls, text) { const e = document.createElement(tag); if (cls) { e.className = cls; } if (text) { e.textContent = text; } return e; }

      /* 7b. Packet capture (made-up data) */
      const A = "10.0.0.23", S = "10.0.0.5", D = "10.0.0.2", X = "10.0.0.66";
      const pk = [
        [0.000, A, "Broadcast", "ARP", "Who has " + S + "? Tell " + A, "ARP request. Normal: a host asks for a neighbour's hardware address.", [0, 0]],
        [0.001, S, A, "ARP", S + " is at 08:00:27:aa:bb:05", "ARP reply. Normal.", [0, 0]],
        [0.120, A, D, "DNS", "Standard query A intranet.example.test", "DNS lookup for an internal name. Normal.", [53, 53]],
        [0.131, D, A, "DNS", "Standard query response A " + S, "DNS answer. Normal.", [53, 53]],
        [0.150, A, S, "TCP", "52144 \u2192 80 [SYN]", "Start of the TCP three-way handshake. Normal.", [52144, 80]],
        [0.151, S, A, "TCP", "80 \u2192 52144 [SYN, ACK]", "Handshake step 2. Normal.", [80, 52144]],
        [0.151, A, S, "TCP", "52144 \u2192 80 [ACK]", "Handshake complete. Normal.", [52144, 80]],
        [0.180, A, S, "HTTP", "GET /login HTTP/1.1", "A page request over plain HTTP. Normal, but not encrypted.", [52144, 80]],
        [0.210, S, A, "HTTP", "HTTP/1.1 200 OK (text/html)", "The login page is returned.", [80, 52144]],
        [0.950, A, S, "HTTP", "POST /login (application/x-www-form-urlencoded)", "Form data: username=student&password=Winter2026! The password travels in clear text, so anyone on the path can read it.", [52144, 80], "clear"],
        [0.990, S, A, "HTTP", "HTTP/1.1 302 Found \u2192 /dashboard", "Login accepted. Redirect to the dashboard.", [80, 52144]],
        [1.500, A, S, "ICMP", "Echo (ping) request", "A ping. Normal.", [0, 0]],
        [1.502, S, A, "ICMP", "Echo (ping) reply", "Ping reply. Normal.", [0, 0]]
      ];
      [21, 22, 23, 25, 80, 110, 443, 3389].forEach(function (port, i) {
        pk.push([2.100 + i * 0.001, X, S, "TCP", "40001 \u2192 " + port + " [SYN]", "A SYN from " + X + " to port " + port + ". The same host tries many ports within milliseconds.", [40001, port], "scan"]);
      });
      pk.push([2.110, S, X, "TCP", "21 \u2192 40001 [RST, ACK]", "Port 21 is closed, so the server resets the attempt.", [21, 40001], "scan"]);
      pk.push([2.111, S, X, "TCP", "22 \u2192 40001 [SYN, ACK]", "Port 22 is open and answers. The scanner now knows SSH is available.", [22, 40001], "scan"]);
      pk.push([2.112, S, X, "TCP", "23 \u2192 40001 [RST, ACK]", "Port 23 is closed.", [23, 40001], "scan"]);
      pk.push([3.000, A, D, "DNS", "Standard query A updates.example.test", "DNS lookup for an update server. Normal.", [53, 53]]);
      pk.sort(function (a, b) { return a[0] - b[0]; });
      let shown = 0, timer = null, selPk = -1;
      const flags = {};
      const body = $("cap-body");
      function matches(p, q) {
        q = q.trim().toLowerCase(); if (!q) { return true; }
        let m;
        if ((m = q.match(/^ip\.addr\s*==\s*(\S+)$/))) { return p[1] === m[1] || p[2] === m[1]; }
        if ((m = q.match(/^tcp\.port\s*==\s*(\d+)$/))) { return p[3] !== "ARP" && p[3] !== "ICMP" && (p[6][0] === +m[1] || p[6][1] === +m[1]); }
        if (["tcp", "http", "dns", "arp", "icmp"].indexOf(q) > -1) { return q === "tcp" ? (p[3] === "TCP" || p[3] === "HTTP") : p[3].toLowerCase() === q; }
        return (p[1] + " " + p[2] + " " + p[3] + " " + p[4]).toLowerCase().indexOf(q) > -1;
      }
      function capRender() {
        body.textContent = "";
        pk.slice(0, shown).forEach(function (p, i) {
          if (!matches(p, $("cap-filter").value)) { return; }
          const tr = el("tr", "p-" + p[3] + (i === selPk ? " sel" : "") + (flags[i] ? " flag" : ""));
          tr.tabIndex = 0;
          [i + 1, p[0].toFixed(3), p[1], p[2], p[3], p[4]].forEach(function (c) { tr.appendChild(el("td", "", String(c))); });
          function pick() {
            selPk = i; $("cap-flag").disabled = false; $("cap-flag").textContent = flags[i] ? "Unflag selected" : "Flag selected";
            const d = $("cap-detail"); d.textContent = "";
            d.appendChild(el("strong", "", "Packet " + (i + 1) + ": ")); d.appendChild(document.createTextNode(p[5]));
            capRender();
          }
          tr.addEventListener("click", pick);
          tr.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick(); } });
          body.appendChild(tr);
        });
        const wrap = body.closest(".tablewrap"); wrap.scrollTop = wrap.scrollHeight;
      }
      function capStop() { clearInterval(timer); timer = null; $("cap-go").textContent = shown >= pk.length ? "Capture finished" : "Resume capture"; }
      $("cap-go").addEventListener("click", function () {
        if (timer) { capStop(); return; }
        if (shown >= pk.length) { shown = 0; selPk = -1; }
        $("cap-go").textContent = "Pause capture";
        timer = setInterval(function () { shown += 1; capRender(); if (shown >= pk.length) { capStop(); } }, reduce ? 60 : 350);
      });
      $("cap-all").addEventListener("click", function () { shown = pk.length; capStop(); capRender(); });
      $("cap-filter").addEventListener("input", capRender);
      $("cap-flag").addEventListener("click", function () {
        if (selPk < 0) { return; }
        if (flags[selPk]) { delete flags[selPk]; } else { flags[selPk] = true; }
        $("cap-flag").textContent = flags[selPk] ? "Unflag selected" : "Flag selected"; capRender();
      });
      $("cap-check").addEventListener("click", function () {
        const r = $("cap-result"); r.hidden = false; r.textContent = "";
        function has(kind) { return Object.keys(flags).some(function (i) { return pk[i][4] && pk[i][7] === kind; }); }
        const wrong = Object.keys(flags).filter(function (i) { return !pk[i][7]; }).length;
        const lines = [
          [has("scan"), "Port scan: " + X + " sent SYN packets to many ports in a few milliseconds. Defence: firewall rules, rate limiting and an alert in an IDS or SIEM."],
          [has("clear"), "Clear-text password: the login form was posted over plain HTTP. Defence: HTTPS with TLS everywhere, plus HSTS."]
        ];
        lines.forEach(function (l) { r.appendChild(el("p", "", (l[0] ? "\u2713 Found. " : "\u2717 Not flagged yet. ") + l[1])); });
        if (wrong) { r.appendChild(el("p", "", wrong + " flagged packet" + (wrong > 1 ? "s were" : " was") + " normal traffic.")); }
      });
      capRender();

      /* 7c. Linux hardening */
      const FIX = [
        { id: "ssh", w: 20, risk: "High", t: "Root can log in over SSH", cmd: "sudo sed -i 's/^PermitRootLogin yes/PermitRootLogin no/' /etc/ssh/sshd_config", out: "(no output) sshd_config updated", ver: "grep ^PermitRootLogin /etc/ssh/sshd_config\nPermitRootLogin no" },
        { id: "ufw", w: 20, risk: "High", t: "Firewall is off", cmd: "sudo ufw default deny incoming && sudo ufw allow 22/tcp && sudo ufw enable", out: "Default incoming policy changed to 'deny'\nRule added\nFirewall is active and enabled on system startup", ver: "sudo ufw status\nStatus: active" },
        { id: "telnet", w: 15, risk: "High", t: "Telnet service is running", cmd: "sudo systemctl disable --now telnet.socket", out: "Removed /etc/systemd/system/sockets.target.wants/telnet.socket.", ver: "systemctl is-active telnet.socket\ninactive" },
        { id: "pass", w: 15, risk: "Medium", t: "SSH allows password login", cmd: "sudo sed -i 's/^PasswordAuthentication yes/PasswordAuthentication no/' /etc/ssh/sshd_config", out: "(no output) Make sure your SSH key works first, or you can lock yourself out.", ver: "grep ^PasswordAuthentication /etc/ssh/sshd_config\nPasswordAuthentication no" },
        { id: "upd", w: 10, risk: "Medium", t: "Packages are out of date", cmd: "sudo apt update && sudo apt upgrade -y", out: "Reading package lists... Done\n14 packages upgraded, 0 newly installed.", ver: "apt list --upgradable\nListing... Done" },
        { id: "f2b", w: 10, risk: "Medium", t: "No protection against brute force", cmd: "sudo apt install -y fail2ban", out: "Setting up fail2ban ...\nCreated symlink for fail2ban.service", ver: "systemctl is-active fail2ban\nactive" },
        { id: "perm", w: 10, risk: "Medium", t: "Config file is world-writable", cmd: "sudo chmod o-w /srv/app/config.ini", out: "(no output) permissions changed", ver: "ls -l /srv/app/config.ini\n-rw-r----- 1 app app 412 config.ini" }
      ];
      let hdDone = {};
      const term = $("term");
      function say(text, cls) { const d = document.createElement("div"); d.textContent = text; if (cls) { d.style.color = cls; } term.appendChild(d); term.scrollTop = term.scrollHeight; }
      function norm(s) { return s.replace(/\s+/g, " ").trim(); }
      function hdScore() { return FIX.reduce(function (n, f) { return n + (hdDone[f.id] ? f.w : 0); }, 0); }
      function hdRender() {
        const list = $("hd-list"); list.textContent = "";
        FIX.forEach(function (f) {
          const li = el("li", hdDone[f.id] ? "done" : "");
          const left = el("div"); left.appendChild(el("b", "", f.t)); left.appendChild(el("small", "", f.cmd));
          li.appendChild(left);
          if (hdDone[f.id]) { li.appendChild(el("span", "risk", "Fixed")); } else {
            const b = el("button", "ghost", "Run fix"); b.type = "button"; b.setAttribute("aria-label", "Run fix: " + f.t);
            b.addEventListener("click", function () { run(f); }); li.appendChild(b);
          }
          list.appendChild(li);
        });
        const sc = hdScore(); $("hd-score").textContent = sc; $("hd-bar").style.width = sc + "%";
      }
      function run(f) {
        say("$ " + f.cmd, "#fff");
        if (hdDone[f.id]) { say("Already applied.", "#9aa7ad"); return; }
        say(f.out); hdDone[f.id] = true;
        say("$ " + f.ver.split("\n")[0], "#fff"); say(f.ver.split("\n").slice(1).join("\n"));
        hdRender();
        if (hdScore() === 100) { say("Audit complete: no open findings. Score 100/100.", "#7ff0df"); }
      }
      function audit() {
        FIX.forEach(function (f) { say((hdDone[f.id] ? "[ OK ]  " : "[FAIL]  ") + f.t + (hdDone[f.id] ? "" : "  (" + f.risk + ")"), hdDone[f.id] ? "#7ff0df" : "#ffb347"); });
        say("Score: " + hdScore() + "/100");
      }
      function hdReset() { hdDone = {}; term.textContent = ""; say("Simulated Ubuntu server. Type help to start."); hdRender(); }
      $("term-form").addEventListener("submit", function (e) {
        e.preventDefault();
        const input = $("term-in"), c = norm(input.value); input.value = ""; if (!c) { return; }
        const f = FIX.filter(function (x) { return norm(x.cmd) === c; })[0];
        if (f) { run(f); return; }
        say("$ " + c, "#fff");
        if (c === "help") { say("Commands: audit, clear, help, and any command from the checklist."); }
        else if (c === "audit") { audit(); }
        else if (c === "clear") { term.textContent = ""; }
        else { say("This simulation only understands the checklist commands. Try audit or help.", "#9aa7ad"); }
      });
      $("hd-reset").addEventListener("click", hdReset);
      hdReset();


      /* 8. Advanced labs (front-end previews with made-up data) */
      function kpis(box, items) { box.textContent = ""; items.forEach(function (i) { const k = el("div", "kpi"); k.appendChild(el("b", "", String(i[1]))); k.appendChild(el("span", "", i[0])); box.appendChild(k); }); }
      function clock() { const d = new Date(); return ("0" + d.getHours()).slice(-2) + ":" + ("0" + d.getMinutes()).slice(-2) + ":" + ("0" + d.getSeconds()).slice(-2); }
      const step = reduce ? 40 : 1;

      /* 8a. SOC */
      const SRC = { Firewall: true, Endpoint: true, Authentication: true, DNS: true };
      const TPL = [
        ["Firewall", "Medium", "Port scan from 203.0.113.7", "Many ports were probed in seconds. Check whether the source is known; block it at the firewall if not."],
        ["Firewall", "Low", "Outbound traffic to rarely used port 4444", "Find which host opened the connection and what program did it."],
        ["Authentication", "High", "12 failed logins for account admin", "Possible brute force. Lock the account, check the source addresses and force a password reset."],
        ["Authentication", "Medium", "Login from a new country", "Ask the user if it was them. Require multi-factor authentication."],
        ["Endpoint", "Critical", "Unsigned script launched by an Office document", "Isolate the endpoint and start incident response."],
        ["Endpoint", "Low", "Antivirus detected the EICAR test file", "This is a harmless test file. Close as a false positive if someone was testing."],
        ["DNS", "Medium", "Lookup of a newly registered domain", "Check the domain age and which host asked for it."],
        ["DNS", "High", "Very long random-looking DNS names", "Possible data tunnelling. Inspect the host that sent them."]
      ];
      let alerts = [], aid = 0, socTimer = null, escalated = 0;
      function addAlert() {
        const on = TPL.filter(function (t) { return SRC[t[0]]; }); if (!on.length) { return; }
        const t = on[Math.floor(Math.random() * on.length)];
        alerts.unshift({ id: ++aid, time: clock(), src: t[0], sev: t[1], title: t[2], help: t[3], status: "New" });
        alerts = alerts.slice(0, 10); socRender();
      }
      function socRender() {
        const body = $("soc-body"); body.textContent = "";
        alerts.forEach(function (a) {
          const tr = el("tr", a.status === "Closed" ? "closed" : "");
          tr.appendChild(el("td", "", a.time));
          const sv = el("td"); sv.appendChild(el("span", "sev " + a.sev, a.sev)); tr.appendChild(sv);
          tr.appendChild(el("td", "", a.src)); tr.appendChild(el("td", "", a.title)); tr.appendChild(el("td", "", a.status));
          const ac = el("td");
          [["Investigate", "Investigating"], ["Close", "Closed"], ["Escalate", "Escalated"]].forEach(function (b) {
            const btn = el("button", "rowbtn", b[0]); btn.type = "button"; btn.setAttribute("aria-label", b[0] + ": " + a.title);
            btn.addEventListener("click", function () {
              if (b[1] === "Escalated" && a.status !== "Escalated") { escalated += 1; }
              a.status = b[1];
              if (b[0] === "Investigate") { const d = $("soc-detail"); d.textContent = ""; d.appendChild(el("strong", "", a.title + ": ")); d.appendChild(document.createTextNode(a.help)); }
              socRender();
            });
            ac.appendChild(btn);
          });
          tr.appendChild(ac); body.appendChild(tr);
        });
        const open = alerts.filter(function (a) { return a.status === "New" || a.status === "Investigating"; }).length;
        const online = Object.keys(SRC).filter(function (k) { return SRC[k]; }).length;
        kpis($("soc-kpis"), [["Open alerts", open], ["Escalated", escalated], ["Mean time to detect", "4 min"], ["Log sources online", online + "/4"]]);
      }
      const srcBox = $("soc-src");
      Object.keys(SRC).forEach(function (k) {
        const b = el("button", "", k); b.type = "button"; b.setAttribute("aria-pressed", "true");
        b.addEventListener("click", function () { SRC[k] = !SRC[k]; b.setAttribute("aria-pressed", SRC[k] ? "true" : "false"); socRender(); });
        srcBox.appendChild(b);
      });
      $("soc-go").addEventListener("click", function () {
        if (socTimer) { clearInterval(socTimer); socTimer = null; $("soc-go").textContent = "Resume live feed"; return; }
        $("soc-go").textContent = "Pause live feed"; addAlert(); socTimer = setInterval(addAlert, reduce ? 800 : 1800);
      });
      socRender();

      /* 8b. Vulnerability scan */
      const ASSETS = ["web-01 (192.0.2.10)", "db-01 (192.0.2.20)", "vpn-gw (192.0.2.1)", "print-02 (192.0.2.45)", "laptop-07 (192.0.2.77)"];
      const VF = [
        ["Critical", 9.0, 2, "Remote desktop exposed to the internet", "Close the port or put it behind a VPN"],
        ["High", 8.1, 3, "Printer still uses its default admin password", "Set a strong unique password"],
        ["High", 7.5, 0, "Web server software is out of date", "Update to the latest supported version"],
        ["Medium", 5.9, 1, "Old TLS version still enabled", "Allow only TLS 1.2 and above"],
        ["Medium", 5.3, 2, "SSH accepts password logins", "Use keys and turn password login off"],
        ["Low", 3.7, 0, "Security headers missing", "Add CSP and HSTS headers"],
        ["Low", 3.1, 4, "Directory listing is switched on", "Turn off directory indexes"]
      ];
      let vFixed = {}, vFound = false;
      function vRender() {
        const body = $("vs-body"); body.textContent = "";
        VF.forEach(function (f, i) {
          const tr = el("tr", vFixed[i] ? "closed" : "");
          const sv = el("td"); sv.appendChild(el("span", "sev " + f[0], f[0])); tr.appendChild(sv);
          tr.appendChild(el("td", "", f[1].toFixed(1))); tr.appendChild(el("td", "", ASSETS[f[2]])); tr.appendChild(el("td", "", f[3])); tr.appendChild(el("td", "", f[4]));
          const ac = el("td"), b = el("button", "rowbtn", vFixed[i] ? "Undo" : "Mark fixed"); b.type = "button";
          b.addEventListener("click", function () { vFixed[i] = !vFixed[i]; vRender(); }); ac.appendChild(b); tr.appendChild(ac); body.appendChild(tr);
        });
        const open = VF.filter(function (f, i) { return !vFixed[i]; });
        const risk = Math.round(open.reduce(function (n, f) { return n + f[1]; }, 0) / VF.reduce(function (n, f) { return n + f[1]; }, 0) * 100);
        kpis($("vs-kpis"), [["Open findings", open.length], ["Critical or high", open.filter(function (f) { return f[0] === "Critical" || f[0] === "High"; }).length], ["Fixed", VF.length - open.length], ["Open risk", risk + "%"]]);
      }
      $("vs-go").addEventListener("click", function () {
        const phases = ["Finding live hosts", "Scanning ports", "Detecting services", "Checking for known weaknesses", "Building the report"];
        let p = 0; $("vs-go").disabled = true; vFixed = {}; $("vs-body").textContent = ""; $("vs-kpis").textContent = "";
        const t = setInterval(function () {
          p += 1; $("vs-bar").style.width = Math.min(100, p * 20) + "%";
          if (p <= phases.length) { $("vs-status").textContent = phases[p - 1] + "..."; }
          if (p >= phases.length) { clearInterval(t); $("vs-status").textContent = "Scan complete: " + VF.length + " findings on 5 assets."; $("vs-go").disabled = false; $("vs-go").textContent = "Scan again"; vFound = true; vRender(); }
        }, 650 / step);
      });

      /* 8c. Ransomware (visual only) */
      const FILES = ["Report_Q3.docx", "Budget.xlsx", "Photos.zip", "Notes.txt", "Invoice_104.pdf", "Contracts.docx", "Backup_old.zip", "Slides.pptx", "Payroll.xlsx", "Todo.md", "Design.psd", "Logo.png"];
      let rsTimer = null, rsState = [], rsT = 0, rsRunning = false;
      const rsLog = $("rs-log");
      function rsSay(t, c) { const d = el("div", "", "T+" + rsT + "s  " + t); if (c) { d.style.color = c; } rsLog.appendChild(d); rsLog.scrollTop = rsLog.scrollHeight; }
      function rsDraw() {
        const box = $("rs-files"); box.textContent = "";
        FILES.forEach(function (f, i) { box.appendChild(el("div", "file " + (rsState[i] === 1 ? "enc" : rsState[i] === 2 ? "safe" : ""), rsState[i] === 1 ? f + ".locked" : f)); });
        const lost = rsState.filter(function (x) { return x === 1; }).length;
        $("rs-count").textContent = lost + " of " + FILES.length + " files affected (simulated)";
        document.querySelectorAll("[data-rs]").forEach(function (b) { b.disabled = !rsRunning && !(b.getAttribute("data-rs") === "restore" && lost > 0); });
        $("rs-go").disabled = rsRunning;
      }
      function rsStop(msg, c) { clearInterval(rsTimer); rsRunning = false; rsSay(msg, c); rsDraw(); }
      function rsReset() { clearInterval(rsTimer); rsRunning = false; rsState = FILES.map(function () { return 0; }); rsT = 0; rsLog.textContent = ""; rsSay("Training machine is clean. Press Start attack."); rsDraw(); }
      $("rs-go").addEventListener("click", function () {
        rsReset(); rsRunning = true; rsLog.textContent = ""; rsSay("A staff member opens a phishing attachment.", "#ffb347"); rsDraw();
        const script = ["EDR alert: Office program started a script.", "The script reaches a shared folder.", "Files start changing. Respond now!"];
        let n = 0;
        rsTimer = setInterval(function () {
          rsT += 1;
          if (rsT <= script.length) { rsSay(script[rsT - 1], rsT === 3 ? "#ff6b6b" : "#ffb347"); return; }
          if (n < FILES.length) { rsState[n] = 1; n += 1; rsDraw(); if (n === 1) { rsSay("First file locked.", "#ff6b6b"); } }
          else { rsStop("All files locked. Restore from backup and review what went wrong.", "#ff6b6b"); }
        }, 900 / step);
      });
      document.querySelectorAll("[data-rs]").forEach(function (b) {
        b.addEventListener("click", function () {
          const a = b.getAttribute("data-rs");
          if (a === "isolate") { rsStop("Host isolated from the network. Spread stopped.", "#7ff0df"); }
          else if (a === "account") { rsSay("User account disabled. Stolen session closed.", "#7ff0df"); b.disabled = true; }
          else if (a === "restore") { rsState = rsState.map(function (x) { return x === 1 ? 2 : x; }); rsSay("Files restored from an offline backup.", "#7ff0df"); rsStop("Recovery complete. Next: find the entry point and fix it.", "#7ff0df"); }
        });
      });
      $("rs-reset").addEventListener("click", rsReset); rsReset();

      /* 8d. Automated security testing */
      const STG = [["Secrets scan", "fail", "Hard-coded API key in config.js line 12"], ["Code analysis (SAST)", "fail", "SQL built from user input in login.js line 44"], ["Dependency check", "warn", "Outdated library with known flaws"], ["Build", "pass", ""], ["App test (DAST)", "warn", "Content-Security-Policy header is missing"], ["Report", "pass", ""]];
      let ciFixed = false, ciBusy = false;
      function ciDraw(states) {
        const box = $("ci-stages"); box.textContent = "";
        STG.forEach(function (st, i) { const d = el("div", "pstep " + (states[i] || "")); d.appendChild(el("i", "", states[i] === "pass" ? "\u2713" : states[i] === "fail" ? "\u2717" : states[i] === "warn" ? "!" : states[i] === "skip" ? "\u2013" : "\u25CB")); d.appendChild(document.createTextNode(st[0])); box.appendChild(d); });
      }
      $("ci-go").addEventListener("click", function () {
        if (ciBusy) { return; } ciBusy = true; $("ci-found").textContent = ""; $("ci-result").textContent = "Running...";
        const states = STG.map(function () { return ""; }), found = []; let i = 0, blocked = false;
        (function next() {
          if (i >= STG.length) {
            ciBusy = false; found.forEach(function (f) { $("ci-found").appendChild(el("li", "", f)); });
            $("ci-result").textContent = blocked ? "Deploy blocked: fix the failed checks and run again." : (found.length ? "Deploy allowed with warnings to review." : "All checks passed. Safe to deploy."); return;
          }
          if (blocked) { states[i] = "skip"; ciDraw(states); i += 1; setTimeout(next, 150 / step); return; }
          states[i] = "run"; ciDraw(states);
          setTimeout(function () {
            const st = STG[i]; let r = "pass";
            if (st[1] !== "pass" && !ciFixed) { r = st[1]; found.push(st[0] + ": " + st[2]); if (r === "fail" && $("ci-gate").checked) { blocked = true; } }
            states[i] = r; ciDraw(states); i += 1; next();
          }, 650 / step);
        })();
      });
      $("ci-fix").addEventListener("click", function () { ciFixed = true; $("ci-result").textContent = "Issues fixed in the code. Run the pipeline again."; });
      ciDraw(STG.map(function () { return ""; }));

      /* 8e. Threat intelligence (invented posts) */
      const POSTS = [
        ["Forum (example)", "2 days ago", "A user advertises employee logins for examplecorp.test.", "High", "About 400 credentials claimed", "Medium"],
        ["Paste site (example)", "3 days ago", "Email addresses ending in @examplecorp.test appear inside a larger dump.", "Medium", "1,200 addresses", "Low"],
        ["Marketplace listing (example)", "4 days ago", "Access to a vendor VPN is advertised. The company is not named.", "Medium", "Vendor VPN access", "Low"],
        ["Chat channel (example)", "5 days ago", "Discussion of a phishing kit that copies a bank login page.", "Low", "Generic phishing kit", "High"],
        ["Forum (example)", "6 days ago", "Names of examplecorp.test staff are used in a social-engineering thread.", "Medium", "12 staff names", "Low"]
      ];
      const inSt = { relevant: 0, alerts: 0, hidden: {} };
      function inRender() {
        const kw = $("in-kw").value.trim().toLowerCase(), feed = $("in-feed"); feed.textContent = "";
        let n = 0;
        POSTS.forEach(function (p, i) {
          if (inSt.hidden[i] || (kw && p[2].toLowerCase().indexOf(kw) < 0)) { return; }
          n += 1; const d = el("article", "post");
          const h = el("div"); h.appendChild(el("span", "sev " + p[3], p[3])); h.appendChild(document.createTextNode("  " + p[0] + " \u00B7 " + p[1])); d.appendChild(h);
          d.appendChild(el("p", "", p[2])); d.appendChild(el("small", "", "Indicator: " + p[4] + " \u00B7 Source confidence: " + p[5] + "  "));
          [["Mark relevant", "relevant"], ["Create alert", "alerts"], ["Dismiss", "x"]].forEach(function (b) {
            const btn = el("button", "rowbtn", b[0]); btn.type = "button"; btn.setAttribute("aria-label", b[0] + ": " + p[2]);
            btn.addEventListener("click", function () { if (b[1] === "x") { inSt.hidden[i] = true; } else { inSt[b[1]] += 1; } inRender(); }); d.appendChild(btn);
          }); feed.appendChild(d);
        });
        if (!n) { feed.appendChild(el("p", "empty", "No posts match this keyword.")); }
        kpis($("in-kpis"), [["Mentions shown", n], ["Marked relevant", inSt.relevant], ["Alerts created", inSt.alerts], ["Sources watched", 4]]);
      }
      const spark = $("in-spark"), vals = [2, 5, 3, 8, 4, 9, 6];
      vals.forEach(function () { spark.appendChild(el("i")); });
      setTimeout(function () { Array.prototype.forEach.call(spark.children, function (b, i) { b.style.height = vals[i] * 10 + "%"; }); }, 300);
      $("in-kw").addEventListener("input", inRender); inRender();


      /* 7. Threat map */
      const TMN = [
        ["Browser", "Spoofing", "Someone logs in with stolen or guessed credentials.", "Require multi-factor authentication and lock the account after repeated failures."],
        ["Login form", "Information disclosure", "Error messages reveal which usernames exist.", "Show one generic message for every failed login."],
        ["Web server", "Tampering", "Input is injected into pages or database queries.", "Validate input and use parameterised queries."],
        ["Database", "Elevation of privilege", "The app account is allowed to drop tables.", "Grant only the permissions the app really needs."]
      ];
      const tmFixed = {}; let tmSel = -1;
      function tmDraw() {
        const map = document.getElementById("tm-map"); map.textContent = "";
        TMN.forEach(function (n, i) {
          const b = document.createElement("button"); b.type = "button";
          b.className = "dnode" + (tmFixed[i] ? " safe" : "") + (i === tmSel ? " sel" : "");
          b.setAttribute("aria-pressed", i === tmSel ? "true" : "false");
          b.textContent = n[0] + (tmFixed[i] ? " \u2713" : "");
          b.addEventListener("click", function () { tmSel = i; tmDraw(); });
          map.appendChild(b);
        });
        const d = document.getElementById("tm-detail"); d.textContent = "";
        if (tmSel >= 0) {
          const n = TMN[tmSel];
          const st = document.createElement("strong"); st.textContent = n[0] + " - " + n[1] + ": "; d.appendChild(st);
          d.appendChild(document.createTextNode((tmFixed[tmSel] ? "Fixed. " + n[3] : n[2]) + " "));
          const btn = document.createElement("button"); btn.type = "button"; btn.className = "rowbtn";
          btn.textContent = tmFixed[tmSel] ? "Undo" : "Apply fix";
          btn.addEventListener("click", function () { if (tmFixed[tmSel]) { delete tmFixed[tmSel]; } else { tmFixed[tmSel] = true; } tmDraw(); });
          d.appendChild(btn);
        } else { d.textContent = "Select a part of the app."; }
        const n = Object.keys(tmFixed).length;
        document.getElementById("tm-bar").style.width = n / TMN.length * 100 + "%";
        document.getElementById("tm-label").textContent = n + " of " + TMN.length + " parts protected." + (n === TMN.length ? " Every part has a fix." : "");
      }
      tmDraw();

      document.getElementById("year").textContent = new Date().getFullYear();
    })();
  
