document.documentElement.classList.add("js");

    (function () {
      "use strict";

      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };

      /* 1. Blocks fade and rise into view as you scroll */
      const reveals = Array.prototype.slice.call(document.querySelectorAll(".reveal"));
      if ("IntersectionObserver" in window && !reduce) {
        const io = new IntersectionObserver(function (entries) {
          entries.forEach(function (entry) {
            if (entry.isIntersecting) {
              entry.target.classList.add("in");
              io.unobserve(entry.target);
            }
          });
        }, { rootMargin: "0px 0px -10% 0px", threshold: 0.12 });
        reveals.forEach(function (el) { io.observe(el); });
      } else {
        reveals.forEach(function (el) { el.classList.add("in"); });
      }

      /* 2. The glowing line fills as you scroll through the roadmap */
      const timelines = Array.prototype.slice.call(document.querySelectorAll(".timeline"));
      const topBtn = document.getElementById("top-btn");
      let ticking = false;

      function onScroll() {
        ticking = false;
        timelines.forEach(function (tl) {
          const box = tl.getBoundingClientRect();
          const p = clamp((window.innerHeight * 0.65 - box.top) / box.height, 0, 1);
          tl.style.setProperty("--p", p.toFixed(3));
        });
        topBtn.hidden = window.scrollY < 600;
      }

      window.addEventListener("scroll", function () {
        if (!ticking) {
          ticking = true;
          window.requestAnimationFrame(onScroll);
        }
      }, { passive: true });
      onScroll();

      topBtn.addEventListener("click", function () {
        window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
        document.querySelector(".brand").focus();
      });

      /* 3. A soft lilac light follows the cursor over the roadmap */
      const roadmap = document.getElementById("timeline");
      const orb = roadmap.querySelector(".orb");
      let ox = 0;
      let oy = 0;
      let tx = 0;
      let ty = 0;
      let running = false;

      function glide() {
        ox += (tx - ox) * 0.18;
        oy += (ty - oy) * 0.18;
        orb.style.transform = "translate(" + ox.toFixed(1) + "px," + oy.toFixed(1) + "px)";
        if (Math.abs(tx - ox) > 0.3 || Math.abs(ty - oy) > 0.3) {
          window.requestAnimationFrame(glide);
        } else {
          running = false;
        }
      }

      roadmap.addEventListener("pointermove", function (event) {
        if (reduce || event.pointerType === "touch") { return; }
        const box = roadmap.getBoundingClientRect();
        tx = event.clientX - box.left;
        ty = event.clientY - box.top;
        orb.style.opacity = "1";
        if (!running) {
          running = true;
          window.requestAnimationFrame(glide);
        }
      });
      roadmap.addEventListener("pointerleave", function () { orb.style.opacity = "0"; });

      /* 4. The dots on the right show which section you are in */
      const dots = Array.prototype.slice.call(document.querySelectorAll(".dots a"));
      if ("IntersectionObserver" in window) {
        const spy = new IntersectionObserver(function (entries) {
          entries.forEach(function (entry) {
            if (entry.isIntersecting) {
              dots.forEach(function (dot) {
                if (dot.getAttribute("href") === "#" + entry.target.id) {
                  dot.setAttribute("aria-current", "true");
                } else {
                  dot.removeAttribute("aria-current");
                }
              });
            }
          });
        }, { rootMargin: "-45% 0px -50% 0px", threshold: 0 });
        document.querySelectorAll("main > section[id]").forEach(function (s) { spy.observe(s); });
      }

      /* 5. Footer year */
      document.getElementById("year").textContent = new Date().getFullYear();
    })();
  
