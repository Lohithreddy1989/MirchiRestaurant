async function fetchJson(url, options) {
  const response = await fetch(url, {
    headers: {
      "Content-Type": "application/json",
      ...(options && options.headers ? options.headers : {}),
    },
    ...options,
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.error || "Request failed");
  }

  return data;
}

async function setLanguage(language) {
  await fetchJson("/api/language", {
    method: "POST",
    body: JSON.stringify({ language }),
  });
}

function groupItemsByCategory(items) {
  return items.reduce((groups, item) => {
    if (!groups[item.categoryKey]) {
      groups[item.categoryKey] = [];
    }

    groups[item.categoryKey].push(item);
    return groups;
  }, {});
}
