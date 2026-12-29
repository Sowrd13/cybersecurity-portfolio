// The greeting plays once per visit. Coming back in the same session goes straight to the main page.
    try { if (sessionStorage.getItem("salaamSeen")) { location.replace("main.html"); } } catch (e) {}
