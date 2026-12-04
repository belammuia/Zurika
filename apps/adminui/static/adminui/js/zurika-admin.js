"use strict";
(function () {
  var body = document.body;
  document.addEventListener("click", function (e) {
    if (e.target.closest("[data-zk-toggle-sidebar]")) {
      body.classList.toggle("zk-sidebar-open");
    } else if (e.target.closest("[data-zk-close-sidebar]")) {
      body.classList.remove("zk-sidebar-open");
    }
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") body.classList.remove("zk-sidebar-open");
  });
  // Keep the active nav link visible in long sidebars.
  var active = document.querySelector(".zk-nav-link.is-active");
  if (active && active.scrollIntoView) active.scrollIntoView({ block: "nearest" });
})();
