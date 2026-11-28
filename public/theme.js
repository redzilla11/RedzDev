(() => {
  let theme = "dark";
  try {
    theme =
      localStorage.getItem("redzdev-theme") === "light" ? "light" : "dark";
  } catch {}
  document.documentElement.dataset.theme = theme;
})();
