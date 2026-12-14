(() => {
  const control = document.getElementById("fleet-size-control");
  const select = document.getElementById("fleet-size-filter");
  const table = document.getElementById("fleet-pricing-table");
  const sizeHeaders = [...table.querySelectorAll("th[data-fleet-size]")];
  const allowedSizes = new Set(sizeHeaders.map((header) => header.dataset.fleetSize));

  function showSelectedSize() {
    for (const header of sizeHeaders) {
      const hide = select.value !== "all" && select.value !== header.dataset.fleetSize;
      for (const row of table.rows) {
        row.cells[header.cellIndex].hidden = hide;
      }
    }
  }

  function restoreSelectedSize() {
    const sizes = new URL(window.location.href).searchParams.getAll("endpoints");
    select.value = sizes.length === 1 && allowedSizes.has(sizes[0]) ? sizes[0] : "all";
    showSelectedSize();
  }

  select.addEventListener("change", () => {
    const url = new URL(window.location.href);
    if (allowedSizes.has(select.value)) {
      url.searchParams.set("endpoints", select.value);
    } else {
      url.searchParams.delete("endpoints");
    }
    window.history.replaceState(window.history.state, "", url);
    showSelectedSize();
  });
  window.addEventListener("popstate", restoreSelectedSize);
  restoreSelectedSize();
  control.hidden = false;
})();
