(() => {
  const control = document.getElementById("fleet-size-control");
  const select = document.getElementById("fleet-size-filter");
  const table = document.getElementById("fleet-pricing-table");
  const sizeHeaders = [...table.querySelectorAll("th[data-fleet-size]")];

  function showSelectedSize() {
    for (const header of sizeHeaders) {
      const hide = select.value !== "all" && select.value !== header.dataset.fleetSize;
      for (const row of table.rows) {
        row.cells[header.cellIndex].hidden = hide;
      }
    }
  }

  select.addEventListener("change", showSelectedSize);
  showSelectedSize();
  control.hidden = false;
})();
