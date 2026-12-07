export function paintTitle(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const rect = (x: number, y: number, w: number, h: number, color: string) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  };
  const tree = (
    x: number,
    base: number,
    size: number,
    color: string,
    snow: string,
  ) => {
    const unit = size / 12;
    rect(x - unit, base - 4 * unit, 2 * unit, 4 * unit, color);
    for (let tier = 0; tier < 3; tier++) {
      for (let step = 0; step < 4; step++) {
        const radius = (tier + step + 1) * unit;
        const y = base - size + (tier * 3 + step) * unit;
        rect(x - radius, y, 2 * radius + unit, unit, step === 0 ? snow : color);
      }
    }
  };
  rect(0, 0, 512, 320, "#141431");
  rect(0, 95, 512, 132, "#25264c");
  rect(0, 152, 512, 108, "#333456");
  for (let x = 8; x < 512; x += 13) {
    const y = (x * 67) % 143;
    rect(x, y, x % 7 === 0 ? 2 : 1, 1, x % 3 ? "#8a85ae" : "#f3d7a0");
  }
  rect(416, 18, 41, 47, "#e8a371");
  rect(408, 26, 57, 31, "#e8a371");
  rect(416, 20, 41, 37, "#ffe4a9");
  rect(408, 28, 55, 24, "#ffe4a9");
  rect(430, 29, 9, 4, "#f5c390");
  rect(447, 48, 11, 3, "#f5c390");
  for (let x = 2; x < 532; x += 8) {
    const peak =
      148 - Math.round(Math.sin(x * 0.027) * 31 + Math.sin(x * 0.068) * 8);
    rect(x, peak, 8, 150, "#30365a");
    rect(x, peak, 8, 5, "#626388");
    const front = 189 - Math.round(Math.sin(x * 0.033 + 1) * 16);
    rect(x, front, 8, 109, "#424769");
    rect(x, front, 8, 3, "#777797");
  }
  for (let x = 8; x < 525; x += 17)
    tree(x, 233 + (x % 15), 27 + ((x * 7) % 42), "#24354d", "#505972");
  rect(0, 234, 512, 86, "#555a82");
  for (let x = 4; x < 512; x += 8) {
    const y = 226 + Math.round(Math.sin(x * 0.031) * 5);
    rect(x, y, 8, 10, "#888aa8");
    rect(x, 263 + (x % 17), 10 + (x % 12), 1, "#6f7197");
  }

  // The lit workshop sits behind the menu.
  rect(387, 104, 17, 57, "#34253d");
  rect(391, 104, 13, 28, "#894f50");
  rect(385, 102, 21, 5, "#e7d0c2");
  rect(262, 165, 179, 76, "#292339");
  rect(268, 165, 166, 70, "#834545");
  rect(283, 169, 151, 66, "#a45f50");
  for (let y = 176; y < 231; y += 9) rect(270, y, 162, 2, "#643a46");
  for (let step = 0; step < 13; step++) {
    const x = 334 - step * 7;
    const y = 115 + step * 4;
    rect(x, y, 22 + step * 14, 10, "#4a344f");
    rect(x, y - 2, 22 + step * 14, 4, "#d7c7d7");
  }
  rect(246, 163, 210, 7, "#4a344f");
  rect(246, 161, 210, 3, "#c7b8ca");
  for (const [x, y, w, h] of [
    [300, 177, 31, 30],
    [380, 177, 33, 30],
    [342, 139, 19, 19],
  ]) {
    rect(x - 3, y - 3, w + 6, h + 6, "#452c41");
    rect(x, y, w, h, "#f1ae68");
    rect(x + 2, y + 2, w - 4, h - 4, "#ffe3a0");
    rect(x + Math.floor(w / 2), y, 2, h, "#9b5c51");
    rect(x, y + Math.floor(h / 2), w, 2, "#9b5c51");
    rect(x - 4, y + h, w + 8, 3, "#fce0be");
  }
  rect(340, 184, 33, 53, "#442e47");
  rect(345, 189, 23, 47, "#735057");
  rect(349, 194, 15, 15, "#ffce80");
  rect(361, 217, 3, 3, "#ecc080");
  rect(263, 235, 178, 5, "#ded0d5");
  rect(337, 240, 41, 4, "#847d9e");
  rect(333, 244, 48, 5, "#b7a9bd");
  for (let x = 288; x < 413; x += 11)
    rect(x, 172, 3, 3, ["#f4cd70", "#dc7874", "#abdad0"][x % 3]);

  for (const [x, y, size] of [
    [59, 263, 82],
    [133, 284, 99],
    [222, 266, 72],
    [459, 266, 62],
    [498, 288, 100],
  ])
    tree(x, y, size, "#213047", "#79829a");
  const presents = [
    [305, 276, "#ed8d80"],
    [327, 269, "#76c5ba"],
    [346, 284, "#eebb75"],
  ] as const;
  for (const [x, y, color] of presents) {
    rect(x + 5, y + 18, 19, 4, "#41425f");
    rect(x, y + 3, 18, 16, "#282338");
    rect(x + 2, y + 5, 14, 12, color);
    rect(x - 1, y + 1, 20, 5, "#3b314b");
    rect(x + 1, y + 2, 16, 3, color);
    rect(x + 8, y - 2, 3, 19, "#ffe4a5");
    rect(x + 4, y - 3, 9, 3, "#ffe4a5");
  }
  for (let x = 9; x < 512; x += 19)
    rect(x, 38 + ((x * 37) % 259), 2, 2, "#ddd1e0");
}
