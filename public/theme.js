// Chạy trước khi vẽ trang để không nháy màu sáng trong chế độ tối.
(function () {
  try {
    var t = localStorage.getItem("ieltspathway-theme") || "auto";
    var dark = t === "dark" || (t === "auto" && matchMedia("(prefers-color-scheme: dark)").matches);
    document.documentElement.dataset.theme = dark ? "dark" : "light";
  } catch (e) {
    document.documentElement.dataset.theme = "light";
  }
})();
