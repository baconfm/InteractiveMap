const create = (tag, className, properties = {}) => Object.assign(document.createElement(tag), { className, ...properties });

function listSection(title, lines) {
  const list = create("ul", "beta-list");
  list.append(...lines.map((textContent) => create("li", "", { textContent })));
  return [create("h3", "spawn-section", { textContent: title }), list];
}

// The roads of a region that is still in the files, drawn from the positions of their pieces.
function roadsPicture({ box, points, spots }) {
  const dots = points.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="7"/>`).join("");
  const labels = spots.map(({ label, x, y }) => {
    const isRight = x > (box.x0 + box.x1) / 2;
    return `<circle cx="${x}" cy="${y}" r="22" fill="#e0574c"/><text x="${x + (isRight ? -30 : 30)}" y="${isRight ? y + 85 : y - 5}" text-anchor="${isRight ? "end" : "start"}">${label}</text>`;
  }).join("");
  const figure = create("figure", "beta-roads");
  figure.innerHTML = `<svg viewBox="${box.x0 + 180} ${box.y0} 1360 890" role="img" aria-label="Roads of Pinnacles"><g fill="#f0cf7a">${dots}</g><g fill="#fff" stroke="#18211a" stroke-width="16" paint-order="stroke" font-weight="700" font-size="66" font-family="sans-serif">${labels}</g></svg>`;
  figure.append(create("figcaption", "", { textContent: "Its roads in the newest game files. They don't line up with the old map." }));
  return figure;
}

// What the beta map says about a cut mission or an old place. What the files show and what is a guess stay apart.
export function betaRows({ about, finished, proven = [], guess = [], spots = [], roads, planned }) {
  return [
    create("p", "beta-about", { textContent: about }),
    ...(finished ? [create("h3", "spawn-section", { textContent: "How far it got" }), create("p", "beta-about", { textContent: finished })] : []),
    ...(proven.length ? listSection("In the game files", proven) : []),
    ...(roads ? [roadsPicture(roads)] : []),
    ...(guess.length ? listSection("Only a guess", guess) : []),
    ...(planned ? [create("h3", "beta-planned", { textContent: planned.title }), create("p", "beta-planned__label", { textContent: planned.label }), ...betaRows(planned)] : []),
    ...(spots.length > 1 ? listSection("Red dots on the map", spots.map(({ label, note }) => (note ? `${label}. ${note}.` : label))) : []),
  ];
}
