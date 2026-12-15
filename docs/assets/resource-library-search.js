(() => {
  const input = document.getElementById("resource-search");
  const status = document.getElementById("resource-search-status");
  const form = input.closest(".library-search");

  function normalize(value) {
    return value.normalize("NFKD")
      .toLowerCase()
      .replace(/\p{M}/gu, "")
      .replace(/[^\p{L}\p{N}+#]+/gu, " ")
      .trim();
  }

  const cards = [...document.querySelectorAll("#resource-cards > .card")];
  const searchable = cards.map((card) => ({
    card,
    text: normalize(card.textContent),
  }));

  function filterResources() {
    const terms = normalize(input.value).split(" ").filter(Boolean);
    let count = 0;
    for (const { card, text } of searchable) {
      card.hidden = !terms.every((term) => text.includes(term));
      if (!card.hidden) count += 1;
    }

    status.textContent = count === 0
      ? "No matching resources. Try fewer words."
      : `${count} ${count === 1 ? "resource" : "resources"}`;
  }

  function restoreQuery() {
    input.value = new URL(window.location.href).searchParams.get("q") ?? "";
    filterResources();
  }

  function saveQuery() {
    const url = new URL(window.location.href);
    const query = input.value.trim();
    if (query) {
      url.searchParams.set("q", query);
      if (!url.hash) url.hash = "library";
    } else {
      url.searchParams.delete("q");
    }
    if (url.href !== window.location.href) {
      window.history.replaceState(window.history.state, "", url);
    }
  }

  input.addEventListener("input", filterResources);
  input.addEventListener("change", saveQuery);
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    saveQuery();
  });
  window.addEventListener("popstate", restoreQuery);
  restoreQuery();
  form.hidden = false;
})();
