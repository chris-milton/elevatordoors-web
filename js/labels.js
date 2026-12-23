'use strict';

// The parts' names, in a column down each side of what they name, each with
// a line to its part, so they never lie over one another however the
// entrance is turned.
function drawLabels(context, labels, project, { width, height, ratio, colors }) {
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  context.clearRect(0, 0, width, height);
  const size = 13, line = size + 7, margin = 10;
  context.font = `500 ${size}px "Segoe UI Variable Text", "Segoe UI", system-ui, sans-serif`;
  context.textBaseline = 'middle';
  context.lineJoin = 'round';

  const top = 58, bottom = height - 14;
  const seen = [];
  for (const label of labels) {
    const p = project(label.at);
    if (p && p[0] > 0 && p[0] < width && p[1] > 0 && p[1] < height) seen.push({ ...label, x: p[0], y: p[1], wide: context.measureText(label.text).width });
  }
  if (!seen.length) return;

  // Half to each side, by where their parts stand across the view.
  seen.sort((a, b) => a.x - b.x);
  const half = Math.ceil(seen.length / 2);
  const sides = [seen.slice(0, half), seen.slice(half)];
  sides.forEach((side, right) => {
    if (!side.length) return;
    side.sort((a, b) => a.y - b.y);
    const widest = Math.max(...side.map((l) => l.wide));
    const reach = Math.min(90, width * 0.08);
    const column = right ? Math.min(width - margin - widest, Math.max(...side.map((l) => l.x)) + reach)
                         : Math.max(margin + widest, Math.min(...side.map((l) => l.x)) - reach);
    // Level with their parts where there is room, and apart where not.
    side.forEach((l, i) => { l.to = Math.max(l.y, i ? side[i - 1].to + line : top); });
    for (let i = side.length - 1, limit = bottom; i >= 0; --i, limit -= line) side[i].to = Math.min(side[i].to, limit);
    for (const l of side) {
      const ink = colors[l.tone] || colors.text, edge = right ? column - 5 : column + 5;
      for (const [style, wide] of [[colors.halo, 3.5], [ink, 1.1]]) {
        context.strokeStyle = context.fillStyle = style;
        context.lineWidth = wide;
        context.beginPath();
        context.moveTo(edge, l.to);
        context.lineTo(l.x, l.y);
        context.stroke();
        context.beginPath();
        context.arc(l.x, l.y, wide > 2 ? 3.6 : 2.3, 0, 7);
        context.fill();
      }
      context.textAlign = right ? 'left' : 'right';
      context.strokeStyle = colors.halo;
      context.lineWidth = 4;
      context.strokeText(l.text, column, l.to);
      context.fillStyle = ink;
      context.fillText(l.text, column, l.to);
    }
  });
}
