function countIds(value) {
  const counts = new Map();
  for (const line of value.split(/\r\n?|\n/)) {
    const id = line.trim();
    if (id) counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  return counts;
}

export function reconcileIds(source, destination) {
  const expected = countIds(source);
  const observed = countIds(destination);
  const duplicates = (counts) =>
    [...counts].filter(([, count]) => count > 1).map(([id, count]) => `${id} (${count} rows)`);

  return {
    expected: expected.size,
    observed: observed.size,
    missing: [...expected.keys()].filter((id) => !observed.has(id)),
    unexpected: [...observed.keys()].filter((id) => !expected.has(id)),
    sourceDuplicates: duplicates(expected),
    destinationDuplicates: duplicates(observed),
  };
}

const tool = globalThis.document?.querySelector("[data-migration-id-check]");
if (tool) {
  const source = tool.querySelector("#migration-source-ids");
  const destination = tool.querySelector("#migration-destination-ids");
  const check = tool.querySelector("[data-compare-ids]");
  const result = tool.querySelector("#migration-id-result");
  const example = tool.querySelector("[data-example-ids]");
  const clear = tool.querySelector("[data-clear-ids]");
  const fields = [
    ["missing", "Missing from destination"],
    ["unexpected", "Unexpected in destination"],
    ["sourceDuplicates", "Repeated in source"],
    ["destinationDuplicates", "Repeated in destination"],
  ];

  function showResult() {
    const extraColumns = [source, destination].filter((field) => field.value.includes("\t"));
    if (extraColumns.length) {
      const labels = extraColumns.map((field) => field.labels[0].textContent);
      result.textContent = `Copy only the ID column into ${labels.join(" and ")}. Leave out headings and other columns.`;
      return;
    }

    const comparison = reconcileIds(source.value, destination.value);
    if (!comparison.expected || !comparison.observed) {
      result.textContent = "Enter at least one ID in each list before comparing.";
      return;
    }

    const summary = document.createElement("p");
    summary.textContent = `${comparison.expected} distinct source IDs and ${comparison.observed} distinct destination IDs.`;
    const list = document.createElement("ul");
    for (const [key, label] of fields) {
      const item = document.createElement("li");
      item.textContent = `${label} — ${comparison[key].length || "none"}`;
      if (comparison[key].length) {
        const ids = document.createElement("pre");
        ids.textContent = comparison[key].join("\n");
        item.append(ids);
      }
      list.append(item);
    }
    result.replaceChildren(summary, list);
  }

  for (const button of [check, example, clear]) button.disabled = false;
  check.addEventListener("click", showResult);
  example.addEventListener("click", () => {
    source.value = "AT-101\nAT-102\nAT-103\nAT-104";
    destination.value = "AT-101\nAT-102\nAT-103\nAT-103";
    showResult();
  });
  clear.addEventListener("click", () => {
    source.value = "";
    destination.value = "";
    result.textContent = "";
    source.focus();
  });
  for (const field of [source, destination]) {
    field.addEventListener("input", () => { result.textContent = ""; });
  }
}
