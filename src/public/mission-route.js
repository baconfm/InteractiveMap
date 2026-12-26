// The road points an enemy patrols, drawn while its pin is open. Without a route the line goes away.
export function drawRoute(root, { width, height }, marker) {
  if (!marker?.route) return root.replaceChildren();
  const points = marker.route.map((point) => point.join(",")).join(" ");
  root.innerHTML = `<svg class="mission-route" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" aria-hidden="true"><polyline class="mission-route__edge" points="${points}"/><polyline class="mission-route__line" points="${points}"/></svg>`;
}
