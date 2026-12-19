function illustration(key) {
  const repeat = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join("");
  const rect = (x, y, w, h, fill = "url(#steel)", r = 1) =>
    '<rect x="' +
    x +
    '" y="' +
    y +
    '" width="' +
    w +
    '" height="' +
    h +
    '" rx="' +
    r +
    '" fill="' +
    fill +
    '"/>';
  const lid = (x, y, w, h) =>
    rect(x, y, w, h, "url(#black)", 4) +
    repeat(Math.floor(w / 3), (i) =>
      rect(x + 2 + i * 3, y + 3, 1, h - 6, "#ffffff25"),
    );
  const screw =
    lid(-79, -18, 36, 36) +
    rect(-43, -10, 112, 20, "url(#black)") +
    repeat(
      22,
      (i) =>
        '<path d="M' +
        (-42 + i * 5) +
        ' -10l4 20" stroke="#111" stroke-width="2"/><path d="M' +
        (-40 + i * 5) +
        ' -10l4 20" stroke="#ffffff55"/>',
    ) +
    '<ellipse cx="-79" rx="6" ry="18" fill="#404145"/><ellipse cx="-80" rx="4" ry="10" fill="#131419"/>';
  const wood = repeat(
    3,
    (j) =>
      '<g transform="translate(0 ' +
      (15 - j * 16) +
      ") rotate(" +
      (j === 1 ? 2 : -2) +
      ')"><path d="M-104 0L20 -40 105 -5 -20 38Z" fill="url(#birch)"/><path d="M-104 0L-20 38 105 -5v13L-20 51 -104 13Z" fill="#c38a50"/>' +
      repeat(
        5,
        (i) =>
          '<path d="M-104 ' +
          i * 2.7 +
          'l84 38 125 -43" fill="none" stroke="' +
          (i % 2 ? "#ecc28a" : "#a66f3b") +
          '" stroke-width="2"/>',
      ) +
      repeat(
        34,
        (i) =>
          '<path d="M' +
          (-103 + i * 2.45) +
          " " +
          i * 1.1 +
          'q40 -15 66 -21t57 -20" stroke="#955418" stroke-opacity="' +
          (i % 5) * 0.055 +
          '" fill="none"/>',
      ) +
      "</g>",
  );
  const paints = key === "red" ? "#bf3426" : "#21689d";
  const art = {
    paint:
      '<g transform="rotate(-12)"><path d="M-28 68V-11Q-28 -21 -16 -25V-38H16V-25Q28 -21 28 -11V68Q28 76 0 76T-28 68" fill="#676b3c"/>' +
      rect(-28, -9, 56, 74, "#f8f6ef", 0) +
      rect(-28, 3, 56, 18, "#252621", 0) +
      '<g fill="#242424" text-anchor="middle" font-family="Arial" font-weight="bold"><text y="16" font-size="12" font-style="italic" fill="white">vallejo</text><text y="34" font-size="11">MODEL</text><text y="45" font-size="11">COLOR</text><text y="56" font-size="6">70.887</text></g>' +
      rect(-28, -13, 56, 88, "url(#shade)", 6) +
      '<path d="M-23 -29L-20 -71Q-19 -78 0 -78T20 -71L23 -29Z" fill="url(#black)"/>' +
      lid(-24, -44, 48, 17) +
      "</g>",
    mill:
      '<g transform="rotate(-36)">' +
      rect(-101, -14, 202, 28, "url(#steel)", 4) +
      rect(-101, -14, 92, 28, "#363e42") +
      repeat(
        4,
        (i) =>
          '<path transform="translate(' +
          (-101 + i * 23) +
          ' 0)" d="M0 -14Q22 -11 23 14H12Q14 -4 0 -14" fill="url(#steel)"/>',
      ) +
      '<text x="21" y="1" font-size="6" fill="#656565">Ø6   CARBIDE</text></g>',
    air:
      '<g transform="rotate(-25)">' +
      rect(-82, -9, 180, 18) +
      rect(-105, -5, 24, 10) +
      rect(-117, -2, 14, 4) +
      rect(45, -8, 70, 16) +
      rect(-79, -10, 5, 20) +
      rect(39, -10, 7, 20) +
      rect(4, -11, 6, 22, "#202327") +
      '<path d="M-56 -7v-11Q-76 -25 -74 -55h47Q-26 -24 -44 -18v11Z" fill="url(#chrome)"/>' +
      rect(-76, -60, 51, 7) +
      '<ellipse cx="-50" cy="-60" rx="25" ry="4" fill="#d2d3d4" stroke="#565859"/>' +
      rect(-16, -25, 6, 16, "url(#chrome)") +
      rect(-23, -28, 20, 5) +
      rect(-22, 8, 21, 32, "url(#chrome)") +
      rect(-24, 17, 25, 11, "url(#chrome)") +
      rect(-20, 40, 17, 12, "url(#chrome)") +
      repeat(5, (i) => rect(-20, 40 + i * 2, 17, 1, "#353435")) +
      rect(62, -5, 35, 10, "#27272a", 5) +
      rect(67, -2, 25, 3) +
      "</g>",
    wood,
    screw:
      '<g transform="rotate(-29) translate(22 -21)">' +
      screw +
      '</g><g transform="rotate(-29) translate(-22 23)">' +
      screw +
      "</g>",
    knife:
      '<g transform="rotate(-34)">' +
      rect(-63, -9, 175, 18, "#e47820", 8) +
      rect(-63, -9, 175, 18, "url(#shade)", 8) +
      rect(-68, -9, 52, 18) +
      repeat(14, (i) => rect(-60 + i * 3, -9, 1, 18, "#3336")) +
      rect(-78, -6, 11, 12) +
      '<path d="M-123 -6H-78V6Z" fill="url(#steel)" stroke="#848484"/></g>',
    board:
      '<g transform="rotate(-31) skewX(9)">' +
      rect(-84, -36, 168, 72, "#113043", 5) +
      rect(-84, -40, 168, 72, "#107792", 5) +
      repeat(15, (i) =>
        [-35, 26]
          .map(
            (y) =>
              rect(-78 + i * 10.5, y, 6, 6, "#d7cba3") +
              rect(-77 + i * 10.5, y + 1, 4, 4, "#282823"),
          )
          .join(""),
      ) +
      repeat(9, (i) => rect(-12 + i * 4, -21, 2, 34)) +
      rect(-16, -18, 42, 30, "#222525", 3) +
      rect(-91, -19, 35, 32) +
      rect(-91, -15, 6, 24, "#333") +
      rect(42, -17, 20, 13) +
      repeat(6, (i) => rect(-49 + i * 17, 16, 9, 4, "#f5eac5")) +
      "</g>",
    rod: repeat(
      4,
      (i) =>
        '<g transform="rotate(-30) translate(' +
        (i % 2) * 13 +
        " " +
        (i * 16 - 24) +
        ')">' +
        rect(-90, -8, 172, 16, "url(#brass)") +
        '<ellipse cx="-90" rx="4" ry="8" fill="#a16b20"/></g>',
    ),
    brush:
      '<g transform="rotate(-35)">' +
      rect(-40, -5, 156, 10, "#59352b", 5) +
      rect(-79, -5, 49, 10) +
      '<path d="M-79 -5L-114 0 -79 5" fill="#b17541"/></g>',
  };
  const jar =
    rect(-47, -31, 94, 96, paints, 12) +
    rect(-47, -20, 94, 72, "#fbf8ee") +
    rect(-26, -13, 26, 26, "#d31d23") +
    rect(0, -13, 26, 26, "#1859a1") +
    '<text text-anchor="middle" y="8" font-size="22" fill="white">★ ★</text><text text-anchor="middle" y="27" font-size="15" font-weight="900">TAMIYA</text><text text-anchor="middle" y="42" font-size="9">ACRYLIC PAINT</text>' +
    rect(-47, -31, 94, 96, "url(#shade)", 12) +
    lid(-50, -61, 100, 35);
  const gradients = {
    steel: "#545558 #a5a9ae #fafafa #bcbec0 #45494e #1e2125 #989ba0 #fafafa",
    black: "#121318 #313335 #454749 #18191c #0c0d0e",
    chrome: "#454648 #fafafa #a2a3a5 #27282a #eee #444",
    shade: "#0006 #fff3 #fff0 #0001 #0005",
    birch: "#e0a867 #f6d29e #ecc089",
    brass: "#865415 #fce293 #cf992d #744910",
  };
  return (
    '<svg class="art" viewBox="-145 -90 290 180"><defs>' +
    Object.entries(gradients)
      .map(
        ([id, v]) =>
          '<linearGradient id="' +
          id +
          '" ' +
          (["chrome", "shade", "birch"].includes(id) ? "" : 'x2="0" y2="1"') +
          ">" +
          v
            .split(" ")
            .map(
              (c, i, a) =>
                '<stop offset="' +
                i / (a.length - 1) +
                '" stop-color="' +
                c +
                '"/>',
            )
            .join("") +
          "</linearGradient>",
      )
      .join("") +
    "</defs>" +
    (art[key] || jar) +
    "</svg>"
  );
}
