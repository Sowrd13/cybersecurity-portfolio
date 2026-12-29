document.documentElement.classList.add("js");

    (function () {
      "use strict";

      /* ===== Fill in your own details here (the email is required) ===== */
      var PROFILE = {
        email: "",      // your professional email address, for example name@gmail.com
        github: "",     // full GitHub profile link, or leave empty
        linkedin: ""    // full LinkedIn profile link, or leave empty
      };
      /* Only genuine profiles belong here. An empty value is simply not shown. */

      var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      var $ = function (id) { return document.getElementById(id); };

      /* 1. Email and profile links, built only from the values above */
      var emailLink = $("email-link");
      var copyBtn = $("copy-email");
      if (PROFILE.email) {
        emailLink.textContent = PROFILE.email;
        emailLink.href = "mailto:" + PROFILE.email;
        emailLink.hidden = false;
        copyBtn.hidden = false;
        copyBtn.addEventListener("click", function () {
          var done = function () { $("copy-status").textContent = "Email address copied."; copyBtn.textContent = "Copied"; setTimeout(function () { copyBtn.textContent = "Copy address"; }, 2000); };
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(PROFILE.email).then(done, function () { $("copy-status").textContent = "Copy failed. Select the address and copy it."; });
          } else {
            $("copy-status").textContent = "Copying is not available here. Select the address and copy it.";
          }
        });
      } else {
        $("email-missing").hidden = false;
      }

      var profiles = $("profiles");
      [["GitHub", PROFILE.github], ["LinkedIn", PROFILE.linkedin]].forEach(function (p) {
        if (!p[1]) { return; }
        var li = document.createElement("li");
        var a = document.createElement("a");
        a.href = p[1];
        a.target = "_blank";
        a.rel = "noopener noreferrer";
        a.textContent = p[0] + " \u2197";
        a.setAttribute("aria-label", p[0] + " profile (opens in a new tab)");
        li.appendChild(a);
        profiles.appendChild(li);
      });
      if (!profiles.children.length) { profiles.hidden = true; }

      /* 2. Contact form: checks only, nothing is sent */
      var form = $("form");
      var status = $("status");
      var counter = $("message-count");
      var emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

      var rules = {
        name: function (v) { return v ? "" : "Please enter your name."; },
        email: function (v) {
          if (!v) { return "Please enter your email address."; }
          return emailPattern.test(v) ? "" : "Please enter a valid email address, for example name@example.com.";
        },
        subject: function (v) { return v ? "" : "Please enter a subject."; },
        message: function (v) {
          if (!v) { return "Please enter a message."; }
          return v.length >= 10 ? "" : "Your message is too short. Please write at least 10 characters.";
        }
      };

      function check(name) {
        var input = form.elements[name];
        var msg = rules[name](input.value.trim());
        $(name + "-err").textContent = msg;
        if (msg) { input.setAttribute("aria-invalid", "true"); } else { input.removeAttribute("aria-invalid"); }
        return msg === "";
      }

      Object.keys(rules).forEach(function (name) {
        var input = form.elements[name];
        input.addEventListener("blur", function () { if (input.value || input.getAttribute("aria-invalid")) { check(name); } });
        input.addEventListener("input", function () { if (input.getAttribute("aria-invalid") === "true") { check(name); } });
      });
      form.elements.message.addEventListener("input", function () {
        counter.textContent = form.elements.message.value.length + " / 2000";
      });

      function show(kind, parts) {
        status.hidden = false;
        status.textContent = "";
        var box = document.createElement("div");
        box.className = "result" + (kind === "bad" ? " bad" : "");
        parts.forEach(function (node) { box.appendChild(node); });
        status.appendChild(box);
      }
      function para(text) { var p = document.createElement("p"); p.textContent = text; return p; }

      form.addEventListener("submit", function (event) {
        event.preventDefault();
        var results = Object.keys(rules).map(check);

        if (results.indexOf(false) !== -1) {
          // Everything typed stays in the form; focus goes to the first problem
          show("bad", [para("Please fix the highlighted fields. Nothing has been sent.")]);
          form.querySelector('[aria-invalid="true"]').focus();
          return;
        }

        var sendBtn = form.querySelector('button[type="submit"]');
        var payload = {
          name: form.elements.name.value.trim(),
          email: form.elements.email.value.trim(),
          subject: form.elements.subject.value.trim(),
          message: form.elements.message.value.trim(),
          website: form.elements.website ? form.elements.website.value : ""
        };

        // Used when there is no server behind this page (for example a static host or a local file)
        function offlineResult() {
          var parts = [
            para("The message server is not reachable from this page, so nothing was sent."),
            para(PROFILE.email ? "You can open it in your email app instead:" : "Please copy your message and email it to me.")
          ];
          if (PROFILE.email) {
            var a = document.createElement("a");
            a.href = "mailto:" + PROFILE.email +
              "?subject=" + encodeURIComponent(payload.subject) +
              "&body=" + encodeURIComponent("From: " + payload.name + " (" + payload.email + ")\n\n" + payload.message);
            a.textContent = "Open this message in your email app \u2192";
            parts.push(a);
          }
          show("bad", parts);
        }

        sendBtn.disabled = true;
        sendBtn.setAttribute("aria-busy", "true");
        fetch("/api/contact", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload)
        }).then(function (res) {
          return res.json().catch(function () { return {}; }).then(function (data) { return { status: res.status, data: data }; });
        }).then(function (r) {
          if (r.status === 200 && r.data.ok) {
            show("ok", [para("Thank you. Your message was sent."), para("I will reply to " + payload.email + " as soon as I can.")]);
            form.reset();
            form.elements.message.dispatchEvent(new Event("input"));
          } else if (r.status === 400 || r.status === 429) {
            show("bad", [para(r.data.error || "Your message could not be sent. Please check the form and try again.")]);
          } else if (r.status === 404 || r.status === 405) {
            offlineResult();
          } else {
            show("bad", [para("Something went wrong on the server. Please try again in a few minutes.")]);
          }
        }).catch(offlineResult).then(function () {
          sendBtn.disabled = false;
          sendBtn.removeAttribute("aria-busy");
        });
      });

      /* 3. Reveal on scroll, section dots, back to top, footer year */
      var reveals = Array.prototype.slice.call(document.querySelectorAll(".reveal"));
      if ("IntersectionObserver" in window && !reduce) {
        var io = new IntersectionObserver(function (entries) {
          entries.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } });
        }, { rootMargin: "0px 0px -10% 0px", threshold: 0.12 });
        reveals.forEach(function (el) { io.observe(el); });
      } else {
        reveals.forEach(function (el) { el.classList.add("in"); });
      }

      var dots = Array.prototype.slice.call(document.querySelectorAll(".dots a"));
      if ("IntersectionObserver" in window) {
        var spy = new IntersectionObserver(function (entries) {
          entries.forEach(function (entry) {
            if (!entry.isIntersecting) { return; }
            dots.forEach(function (d) {
              if (d.getAttribute("href") === "#" + entry.target.id) { d.setAttribute("aria-current", "true"); } else { d.removeAttribute("aria-current"); }
            });
          });
        }, { rootMargin: "-45% 0px -50% 0px" });
        document.querySelectorAll("main > section[id]").forEach(function (s) { spy.observe(s); });
      }

      var topBtn = $("top-btn");
      window.addEventListener("scroll", function () { topBtn.hidden = window.scrollY < 600; }, { passive: true });
      topBtn.addEventListener("click", function () {
        window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
        document.querySelector(".brand").focus();
      });
      $("year").textContent = new Date().getFullYear();
    })();
  
