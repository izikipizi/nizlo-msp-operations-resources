(() => {
  const input = document.getElementById("resource-search");
  const status = document.getElementById("resource-search-status");
  const cards = [...document.querySelectorAll("#resource-cards > .card")];
  const searchable = cards.map((card) => ({
    card,
    text: card.textContent.toLowerCase(),
  }));

  function filterResources() {
    const terms = input.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
    let count = 0;
    for (const { card, text } of searchable) {
      card.hidden = !terms.every((term) => text.includes(term));
      if (!card.hidden) count += 1;
    }

    status.textContent = count === 0
      ? "No matching resources. Try fewer words."
      : `${count} ${count === 1 ? "resource" : "resources"}`;
  }

  filterResources();
  input.addEventListener("input", filterResources);
  input.closest(".library-search").hidden = false;
})();
