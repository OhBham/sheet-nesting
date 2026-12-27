/* NestCut: 2D sheet nesting optimizer for a one-person sheet-metal shop.
   Plain JS, no dependencies. Data persists in localStorage; seeded demo data
   is used on first run. Packing is rectangles only, 90 degree rotation,
   shelf packing. True polygon nesting is out of scope. */
'use strict';

var STORAGE_KEY = 'nestcut-data-v1';

/* Materials, prices per sq ft, and standard sheet sizes. Prices are
   editable placeholders, not live supplier quotes. */
var MATERIALS = [
  'Aluminum 5052-H32',
  'Aluminum 6061-T6',
  'Mild Steel A36',
  'Stainless 304',
  'Copper C110',
  'Brass C260'
];

var SHEET_SIZES = [
  { id: 's48x96', label: '4x8 ft', w: 48, h: 96 },
  { id: 's60x120', label: '5x10 ft', w: 60, h: 120 },
  { id: 's48x120', label: '4x10 ft', w: 48, h: 120 },
  { id: 's36x96', label: '3x8 ft', w: 36, h: 96 },
  { id: 's24x48', label: '2x4 ft', w: 24, h: 48 }
];

var PALETTE = ['#2563eb', '#d97706', '#15803d', '#b91c1c', '#7c3aed', '#0e7490', '#be185d', '#65a30d'];
var EPS = 1e-9;

/* ------------------------------------------------------------------ */
/* Seed data                                                           */
/* ------------------------------------------------------------------ */

function seedData() {
  return {
    parts: [
      { id: 'p01', name: 'Aluminum Mounting Bracket', material: 'Aluminum 5052-H32', thickness: 0.125, lengthIn: 3, widthIn: 3, qty: 50 },
      { id: 'p02', name: 'Steel Gusset Bracket', material: 'Mild Steel A36', thickness: 0.125, lengthIn: 4, widthIn: 4, qty: 30 },
      { id: 'p03', name: 'Aluminum Console Panel', material: 'Aluminum 5052-H32', thickness: 0.063, lengthIn: 12, widthIn: 18, qty: 10 },
      { id: 'p04', name: 'Copper Bus Bar', material: 'Copper C110', thickness: 0.25, lengthIn: 1, widthIn: 12, qty: 20 },
      { id: 'p05', name: 'Copper Heat Sink Plate', material: 'Copper C110', thickness: 0.125, lengthIn: 4, widthIn: 6, qty: 12 },
      { id: 'p06', name: 'Aluminum Mounting Plate', material: 'Aluminum 6061-T6', thickness: 0.125, lengthIn: 6, widthIn: 8, qty: 15 },
      { id: 'p07', name: 'Stainless Cover Plate', material: 'Stainless 304', thickness: 0.063, lengthIn: 8, widthIn: 10, qty: 8 },
      { id: 'p08', name: 'Brass Nameplate', material: 'Brass C260', thickness: 0.032, lengthIn: 2, widthIn: 6, qty: 25 },
      { id: 'p09', name: 'Copper Grounding Strap', material: 'Copper C110', thickness: 0.032, lengthIn: 0.5, widthIn: 18, qty: 30 },
      { id: 'p10', name: 'Steel Mounting Bracket', material: 'Mild Steel A36', thickness: 0.125, lengthIn: 2, widthIn: 3, qty: 40 }
    ],
    prices: {
      'Aluminum 5052-H32': 2.80,
      'Aluminum 6061-T6': 3.10,
      'Mild Steel A36': 1.60,
      'Stainless 304': 3.40,
      'Copper C110': 20.00,
      'Brass C260': 8.00
    },
    remnants: [
      { id: 'r01', material: 'Aluminum 5052-H32', thickness: 0.125, lengthIn: 24, widthIn: 36, source: 'Leftover from 4x8 sheet, bracket job' },
      { id: 'r02', material: 'Aluminum 6061-T6', thickness: 0.125, lengthIn: 12, widthIn: 48, source: 'Leftover from 4x8 sheet, plate job' },
      { id: 'r03', material: 'Mild Steel A36', thickness: 0.125, lengthIn: 18, widthIn: 24, source: 'Leftover from 4x8 sheet, gusset job' },
      { id: 'r04', material: 'Copper C110', thickness: 0.062, lengthIn: 12, widthIn: 24, source: 'Leftover from 2x4 copper sheet' }
    ]
  };
}

/* ------------------------------------------------------------------ */
/* Storage                                                             */
/* ------------------------------------------------------------------ */

var memoryFallback = null;

function validDb(d) {
  if (!d || !Array.isArray(d.parts) || !Array.isArray(d.remnants)) return false;
  if (!d.prices || typeof d.prices !== 'object') return false;
  var okPart = function (p) {
    return p && typeof p.id === 'string' && p.id !== '' && typeof p.name === 'string' && p.name !== '' &&
      MATERIALS.indexOf(p.material) >= 0 &&
      isFinite(p.thickness) && p.thickness > 0 &&
      isFinite(p.lengthIn) && p.lengthIn > 0 && isFinite(p.widthIn) && p.widthIn > 0 &&
      isFinite(p.qty) && p.qty >= 1 && Math.floor(p.qty) === p.qty;
  };
  var okRem = function (r) {
    return r && typeof r.id === 'string' && r.id !== '' && MATERIALS.indexOf(r.material) >= 0 &&
      isFinite(r.thickness) && r.thickness > 0 &&
      isFinite(r.lengthIn) && r.lengthIn > 0 && isFinite(r.widthIn) && r.widthIn > 0;
  };
  var okPrices = Object.keys(d.prices).every(function (k) {
    return isFinite(d.prices[k]) && d.prices[k] >= 0;
  });
  return d.parts.every(okPart) && d.remnants.every(okRem) && okPrices;
}

function loadDb() {
  try {
    var raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      var parsed = JSON.parse(raw);
      if (validDb(parsed)) return parsed;
    }
  } catch (e) { /* localStorage unavailable, fall through */ }
  var seeded = seedData();
  saveDb(seeded);
  return seeded;
}

function saveDb(data) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch (e) {
    memoryFallback = data; /* keep working in-memory if storage is blocked */
  }
}

var db = loadDb();

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

function $(id) { return document.getElementById(id); }
function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}
function round2(n) { return Math.round((Number(n) + 1e-9) * 100) / 100; }
function money(n) { return '$' + Number(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
function num(n) { return Number(n).toLocaleString('en-US'); }
function pct(n) { return (Number(n) * 100).toFixed(1) + '%'; }
function clamp(n, lo, hi) { return Math.max(lo, Math.min(hi, n)); }
function uid(prefix) { return prefix + Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36); }
function download(filename, text, mime) {
  var blob = new Blob([text], { type: mime || 'text/plain;charset=utf-8' });
  var url = URL.createObjectURL(blob);
  var a = document.createElement('a');
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click();
  document.body.removeChild(a);
  setTimeout(function () { URL.revokeObjectURL(url); }, 500);
}
function csvCell(v) {
  var s = String(v == null ? '' : v);
  return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}

/* ------------------------------------------------------------------ */
/* Packing math (pure functions, no DOM)                               */
/* ------------------------------------------------------------------ */

/* One piece per part unit: { partId, name, l, w } in inches. */
function expandPieces(parts) {
  var out = [];
  parts.forEach(function (p) {
    for (var i = 0; i < p.qty; i++) {
      out.push({ partId: p.id, name: p.name, l: p.lengthIn, w: p.widthIn, thickness: p.thickness });
    }
  });
  return out;
}

/* Largest pieces first so shelves fill well. Deterministic order. */
function sortPieces(pieces) {
  return pieces.slice().sort(function (a, b) {
    var ma = Math.max(a.l, a.w), mb = Math.max(b.l, b.w);
    if (mb !== ma) return mb - ma;
    var aa = a.l * a.w, ab = b.l * b.w;
    if (ab !== aa) return ab - aa;
    return a.name < b.name ? -1 : (a.name > b.name ? 1 : 0);
  });
}

/* Both 90 degree orientations of a piece. A square has one. */
function orientationsFor(piece) {
  var list = [{ w: piece.l, h: piece.w, rotated: false }];
  if (piece.l !== piece.w) list.push({ w: piece.w, h: piece.l, rotated: true });
  return list;
}

/* Does this piece fit on an empty sheet at all, in either orientation?
   The gap counts on the right and bottom edges of the footprint. */
function fitsEmptySheet(piece, sheetW, sheetH, gap) {
  return orientationsFor(piece).some(function (o) {
    return o.w + gap <= sheetW + EPS && o.h + gap <= sheetH + EPS;
  });
}

/* Pack as many pieces as fit on ONE sheet. Returns placements and the
   pieces that did not fit this sheet (they go on the next sheet). */
function packOneSheet(pieces, sheetW, sheetH, gap) {
  var shelves = []; /* { x, y, h }: h includes the gap, x advances past it */
  var placed = [];
  var leftover = [];
  var usedH = 0;
  pieces.forEach(function (piece) {
    var orientations = orientationsFor(piece);
    var best = null;
    shelves.forEach(function (shelf, si) {
      orientations.forEach(function (o) {
        var fw = o.w + gap, fh = o.h + gap;
        if (fh <= shelf.h + EPS && shelf.x + fw <= sheetW + EPS) {
          var leftoverW = sheetW - (shelf.x + fw);
          if (!best || leftoverW < best.leftoverW - EPS ||
              (Math.abs(leftoverW - best.leftoverW) <= EPS && fh < best.fh)) {
            best = { shelfIndex: si, o: o, fw: fw, fh: fh, leftoverW: leftoverW };
          }
        }
      });
    });
    if (best) {
      var shelf = shelves[best.shelfIndex];
      placed.push({ partId: piece.partId, name: piece.name, x: shelf.x, y: shelf.y,
        w: best.o.w, h: best.o.h, rotated: best.o.rotated });
      shelf.x += best.fw;
      return;
    }
    /* New shelf below the ones so far. Shortest footprint height first,
       so the shelf wastes as little vertical room as possible. */
    var chosen = null;
    orientations.forEach(function (o) {
      var fw = o.w + gap, fh = o.h + gap;
      if (fw <= sheetW + EPS && usedH + fh <= sheetH + EPS) {
        if (!chosen || fh < chosen.fh - EPS ||
            (Math.abs(fh - chosen.fh) <= EPS && fw < chosen.fw)) {
          chosen = { o: o, fw: fw, fh: fh };
        }
      }
    });
    if (chosen) {
      var newShelf = { x: chosen.fw, y: usedH, h: chosen.fh };
      shelves.push(newShelf);
      usedH += chosen.fh;
      placed.push({ partId: piece.partId, name: piece.name, x: 0, y: newShelf.y,
        w: chosen.o.w, h: chosen.o.h, rotated: chosen.o.rotated });
    } else {
      leftover.push(piece);
    }
  });
  return { placements: placed, leftover: leftover };
}

/* Pack all pieces across as many sheets as needed. Pieces that cannot fit
   on an empty sheet at all are reported as unplaced, not packed. When
   maxSheets is set (nesting onto a single remnant you already own), packing
   stops after that many sheets and the rest are unplaced for lack of room. */
function packPieces(pieces, sheetW, sheetH, gap, maxSheets) {
  var unplaced = [];
  var fitting = pieces.filter(function (pc) {
    var ok = fitsEmptySheet(pc, sheetW, sheetH, gap);
    if (!ok) unplaced.push({ partId: pc.partId, name: pc.name, l: pc.l, w: pc.w, thickness: pc.thickness, reason: 'tooBig' });
    return ok;
  });
  var sheets = [];
  var remaining = fitting;
  var guard = 0;
  var limit = (typeof maxSheets === 'number' && maxSheets > 0) ? maxSheets : Infinity;
  while (remaining.length && guard < 500 && sheets.length < limit) {
    guard++;
    var one = packOneSheet(remaining, sheetW, sheetH, gap);
    if (!one.placements.length) {
      remaining.forEach(function (pc) {
        unplaced.push({ partId: pc.partId, name: pc.name, l: pc.l, w: pc.w, thickness: pc.thickness, reason: 'tooBig' });
      });
      remaining = [];
      break;
    }
    sheets.push({ placements: one.placements });
    remaining = one.leftover;
  }
  remaining.forEach(function (pc) {
    unplaced.push({ partId: pc.partId, name: pc.name, l: pc.l, w: pc.w, thickness: pc.thickness, reason: 'noRoom' });
  });
  return { sheets: sheets, unplaced: unplaced };
}

/* Area helpers. All areas in square feet. */
function sheetAreaSqFt(w, h) { return w * h / 144; }
function partAreaSqFt(p) { return p.lengthIn * p.widthIn / 144; }
function placementAreaSqFt(pl) { return pl.w * pl.h / 144; }

function sheetsUsedArea(sheets) {
  var total = 0;
  sheets.forEach(function (s) {
    s.placements.forEach(function (pl) { total += placementAreaSqFt(pl); });
  });
  return total;
}

function utilization(sheets, sheetW, sheetH) {
  if (!sheets.length) return 0;
  return sheetsUsedArea(sheets) / (sheets.length * sheetAreaSqFt(sheetW, sheetH));
}

/* Spread the full sheet cost across nested parts by area, so the scrap
   each part causes is priced into it. Line totals are rounded to the cent,
   then the rounding drift (at most a few cents) is put on the biggest line,
   so the line totals always add up to the total cost exactly. Cost each is
   the line total divided by qty, rounded to the cent, so multiplying it
   back by qty can differ from the line by a cent or two on odd quantities.
   The line total is the authoritative number. */
function allocateCosts(totalCost, placedByPart) {
  var totalArea = 0;
  placedByPart.forEach(function (row) { totalArea += row.areaEach * row.qty; });
  var rows = placedByPart.map(function (row) {
    var rawEach = totalArea > 0 ? totalCost * row.areaEach / totalArea : 0;
    return {
      partId: row.partId, name: row.name, qty: row.qty, areaEach: round2(row.areaEach),
      materialOnly: round2(row.areaEach * row.pricePerSqFt),
      lineTotal: round2(rawEach * row.qty)
    };
  });
  var sum = 0;
  rows.forEach(function (r) { sum += r.lineTotal; });
  var drift = round2(totalCost - sum);
  /* Only when there was nested area to allocate. With zero nested area
     every line is zero and there is nothing to spread the drift over. */
  if (drift !== 0 && rows.length && totalArea > 0) {
    var biggest = rows[0];
    rows.forEach(function (r) { if (r.lineTotal > biggest.lineTotal) biggest = r; });
    biggest.lineTotal = round2(biggest.lineTotal + drift);
  }
  rows.forEach(function (r) {
    r.costEach = r.qty > 0 ? round2(r.lineTotal / r.qty) : 0;
  });
  return rows;
}

/* Does a part fit inside a remnant in either orientation? (No gap.)
   The thickness has to match: a remnant is one real offcut at one
   thickness, and a part cut from thinner or thicker stock is not the
   part that was asked for. */
function fitsRemnant(part, remnant) {
  if (Math.abs(part.thickness - remnant.thickness) > 1e-9) return false;
  return (part.lengthIn <= remnant.lengthIn && part.widthIn <= remnant.widthIn) ||
    (part.widthIn <= remnant.lengthIn && part.lengthIn <= remnant.widthIn);
}

/* ------------------------------------------------------------------ */
/* Nest run (pure given db + choices)                                  */
/* ------------------------------------------------------------------ */

function sheetChoiceFromValue(value) {
  if (value && value.indexOf('remnant:') === 0) {
    var rem = null;
    db.remnants.forEach(function (r) { if (r.id === value.slice(8)) rem = r; });
    if (rem) {
      return { kind: 'remnant', label: 'Remnant ' + rem.lengthIn + 'x' + rem.widthIn + ' in, ' + rem.thickness + '" thick',
        w: rem.lengthIn, h: rem.widthIn, remnant: rem };
    }
  }
  var size = SHEET_SIZES[0];
  SHEET_SIZES.forEach(function (s) { if (s.id === value) size = s; });
  return { kind: 'standard', label: size.label + ' sheet', w: size.w, h: size.h, size: size };
}

function runNest(material, sheetValue, gap) {
  var sheet = sheetChoiceFromValue(sheetValue);
  var parts = db.parts.filter(function (p) { return p.material === material; });
  var price = db.prices[material] || 0;
  var sheetArea = sheetAreaSqFt(sheet.w, sheet.h);
  var sheetCost = round2(sheetArea * price);
  var sheets = [];
  var unplaced = [];
  if (sheet.kind === 'remnant') {
    /* A remnant is one real offcut at one thickness: only parts of that
       thickness can be cut from it. Parts of another thickness are
       reported as not fitting, not silently packed onto it. */
    var eligible = [];
    parts.forEach(function (p) {
      if (Math.abs(p.thickness - sheet.remnant.thickness) < 1e-9) eligible.push(p);
    });
    var packedRem = packPieces(sortPieces(expandPieces(eligible)), sheet.w, sheet.h, gap, 1);
    packedRem.sheets.forEach(function (s) { s.thickness = sheet.remnant.thickness; sheets.push(s); });
    unplaced = packedRem.unplaced;
    parts.forEach(function (p) {
      if (Math.abs(p.thickness - sheet.remnant.thickness) >= 1e-9) {
        for (var i = 0; i < p.qty; i++) {
          unplaced.push({ partId: p.id, name: p.name, l: p.lengthIn, w: p.widthIn,
            thickness: p.thickness, reason: 'thickness' });
        }
      }
    });
  } else {
    /* One sheet holds one thickness, so each thickness group gets its own
       sheets. Packing two thicknesses onto one sheet would answer "how
       many sheets" wrong: a 0.125 in sheet cannot also be the 0.063 in one. */
    var byThickness = {};
    parts.forEach(function (p) {
      var key = String(p.thickness);
      if (!byThickness[key]) byThickness[key] = [];
      byThickness[key].push(p);
    });
    Object.keys(byThickness).sort(function (a, b) { return parseFloat(a) - parseFloat(b); }).forEach(function (key) {
      var group = byThickness[key];
      var packed = packPieces(sortPieces(expandPieces(group)), sheet.w, sheet.h, gap);
      packed.sheets.forEach(function (s) { s.thickness = group[0].thickness; sheets.push(s); });
      packed.unplaced.forEach(function (u) { unplaced.push(u); });
    });
  }
  var totalCost = round2(sheets.length * sheetCost);
  var usedArea = sheetsUsedArea(sheets);
  /* Scrap area and value stay unrounded here so the identity holds: the
     material value of the used area plus the scrap value equals the total
     cost exactly. Rounding happens only where the numbers are displayed. */
  var scrapArea = sheets.length * sheetArea - usedArea;
  var byPart = {};
  sheets.forEach(function (s) {
    s.placements.forEach(function (pl) {
      if (!byPart[pl.partId]) {
        var part = null;
        db.parts.forEach(function (p) { if (p.id === pl.partId) part = p; });
        byPart[pl.partId] = { partId: pl.partId, name: pl.name, qty: 0,
          areaEach: part ? partAreaSqFt(part) : 0, pricePerSqFt: price };
      }
      byPart[pl.partId].qty++;
    });
  });
  var placedRows = Object.keys(byPart).map(function (k) { return byPart[k]; });
  return {
    material: material, sheet: sheet, gap: gap, pricePerSqFt: price,
    sheets: sheets, unplaced: unplaced, parts: parts,
    sheetArea: sheetArea, sheetCost: sheetCost, totalCost: totalCost,
    usedArea: usedArea, scrapArea: scrapArea,
    scrapValue: round2(scrapArea * price),
    util: utilization(sheets, sheet.w, sheet.h),
    costs: allocateCosts(totalCost, placedRows)
  };
}

/* ------------------------------------------------------------------ */
/* UI: views, rendering, modals                                        */
/* ------------------------------------------------------------------ */

var currentView = 'nest';
var partColor = {};
function colorFor(partId) {
  if (!partColor[partId]) {
    var idx = 0;
    db.parts.forEach(function (p, i) { if (p.id === partId) idx = i; });
    partColor[partId] = PALETTE[idx % PALETTE.length];
  }
  return partColor[partId];
}

var VIEW_TITLES = {
  nest: 'Nest',
  parts: 'Parts',
  remnants: 'Remnants',
  compare: 'Compare sheet sizes',
  materials: 'Materials & prices'
};

function switchView(name) {
  currentView = name;
  var btns = document.querySelectorAll('.nav-btn');
  btns.forEach(function (b) { b.classList.toggle('active', b.getAttribute('data-view') === name); });
  document.querySelectorAll('.view').forEach(function (v) { v.classList.remove('active'); });
  $('view-' + name).classList.add('active');
  $('viewTitle').textContent = VIEW_TITLES[name];
  renderCurrent();
}

function materialOptions(selected, onlyWithParts) {
  return MATERIALS.filter(function (m) {
    return !onlyWithParts || db.parts.some(function (p) { return p.material === m; });
  }).map(function (m) {
    return '<option value="' + esc(m) + '"' + (m === selected ? ' selected' : '') + '>' + esc(m) + '</option>';
  }).join('');
}

function rebuildSelects() {
  var nestMat = $('nestMaterial');
  var prevMat = nestMat.value || 'Aluminum 5052-H32';
  nestMat.innerHTML = materialOptions(prevMat, true);
  var mat = nestMat.value;
  var sheetSel = $('nestSheet');
  var prevSheet = sheetSel.value;
  var html = '<optgroup label="Standard sheets">' +
    SHEET_SIZES.map(function (s) {
      return '<option value="' + s.id + '"' + (prevSheet === s.id ? ' selected' : '') + '>' +
        esc(s.label) + ' (' + s.w + 'x' + s.h + ' in)</option>';
    }).join('') + '</optgroup>';
  var rems = db.remnants.filter(function (r) { return r.material === mat; });
  if (rems.length) {
    html += '<optgroup label="Remnants (' + esc(mat) + ')">' +
      rems.map(function (r) {
        var v = 'remnant:' + r.id;
        return '<option value="' + v + '"' + (prevSheet === v ? ' selected' : '') + '>' +
          'Remnant ' + r.lengthIn + 'x' + r.widthIn + ' in, ' + r.thickness + '&quot; thick (' + esc(r.source || 'no source') + ')</option>';
      }).join('') + '</optgroup>';
  }
  sheetSel.innerHTML = html;
  $('compareMaterial').innerHTML = materialOptions($('compareMaterial').value || mat, true);
  var pf = $('partMaterialFilter');
  var prevPf = pf.value || 'all';
  pf.innerHTML = '<option value="all"' + (prevPf === 'all' ? ' selected' : '') + '>All materials</option>' +
    MATERIALS.map(function (m) {
      return '<option value="' + esc(m) + '"' + (prevPf === m ? ' selected' : '') + '>' + esc(m) + '</option>';
    }).join('');
}

function renderCurrent() {
  if (currentView === 'nest') renderNest();
  else if (currentView === 'parts') renderParts();
  else if (currentView === 'remnants') renderRemnants();
  else if (currentView === 'compare') renderCompare();
  else if (currentView === 'materials') renderMaterials();
}

function renderAll() {
  partColor = {};
  rebuildSelects();
  renderCurrent();
}

/* ---------- Nest view ---------- */

function gaugeClass(u) {
  if (u >= 0.75) return 'good';
  if (u >= 0.5) return 'mid';
  return 'poor';
}

function drawSheet(canvas, placements, sheetW, sheetH) {
  var CW = 860;
  var scale = CW / sheetW;
  var CH = Math.max(120, Math.round(sheetH * scale));
  canvas.width = CW;
  canvas.height = CH;
  var ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, CW, CH);
  ctx.strokeStyle = '#1f2937';
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, CW - 2, CH - 2);
  placements.forEach(function (pl) {
    var x = pl.x * scale, y = pl.y * scale, w = pl.w * scale, h = pl.h * scale;
    var color = colorFor(pl.partId);
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.22;
    ctx.fillRect(x, y, w, h);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x + 0.75, y + 0.75, Math.max(0, w - 1.5), Math.max(0, h - 1.5));
    if (w >= 56 && h >= 20) {
      ctx.fillStyle = '#1f2937';
      ctx.font = '12px sans-serif';
      var label = pl.name;
      /* Shorten at a word boundary so a long name reads cleanly. */
      while (label.length > 1 && ctx.measureText(label).width > w - 8) {
        var cut = label.lastIndexOf(' ');
        label = cut > 0 ? label.slice(0, cut) : label.slice(0, -1);
      }
      ctx.fillText(label, x + 4, y + 16);
      var dims = pl.w + ' x ' + pl.h + (pl.rotated ? ' (rot.)' : '');
      if (h >= 36 && ctx.measureText(dims).width <= w - 8) ctx.fillText(dims, x + 4, y + 32);
    }
  });
}

function renderNest() {
  var material = $('nestMaterial').value;
  var sheetValue = $('nestSheet').value;
  var gap = clamp(parseFloat($('gapInput').value) || 0, 0, 1);
  if (!material) {
    $('statSheets').textContent = '–';
    $('statUtil').textContent = '–';
    $('statCost').textContent = '–';
    $('statScrap').textContent = '–';
    $('nestSummary').textContent = 'Add a part first, then nest it here.';
    $('sheetsContainer').innerHTML = '';
    $('unplacedCard').hidden = true;
    $('costBody').innerHTML = '';
    return;
  }
  var res = runNest(material, sheetValue, gap);
  $('statSheets').textContent = String(res.sheets.length);
  $('statUtil').textContent = pct(res.util);
  $('statCost').textContent = money(res.totalCost);
  $('statScrap').textContent = money(res.scrapValue);
  var totalPieces = res.parts.reduce(function (a, p) { return a + p.qty; }, 0);
  var placedPieces = 0;
  res.sheets.forEach(function (s) { placedPieces += s.placements.length; });
  var plural = res.sheets.length !== 1;
  var summary = placedPieces + ' of ' + totalPieces + ' ' + material + ' parts nested on ' +
    res.sheets.length + ' ' + res.sheet.label + (plural && res.sheet.kind === 'standard' ? 's' : '') + ' (' + res.sheet.w + 'x' + res.sheet.h +
    ' in) at ' + money(res.pricePerSqFt) + ' per sq ft. ' +
    pct(res.util) + ' of the ' + (plural ? 'sheets' : 'sheet') + ' is used, ' + res.scrapArea.toFixed(2) +
    ' sq ft is scrap worth ' + money(res.scrapValue) + '.';
  if (res.sheet.kind === 'remnant') {
    summary += ' Nesting on a remnant you already own, so no new sheet to buy. Costs above value the remnant at the material price.';
  }
  $('nestSummary').textContent = summary;

  var container = $('sheetsContainer');
  container.innerHTML = '';
  res.sheets.forEach(function (sheet, i) {
    var used = 0;
    sheet.placements.forEach(function (pl) { used += placementAreaSqFt(pl); });
    var u = used / res.sheetArea;
    var card = document.createElement('div');
    card.className = 'card sheet-card';
    var head = document.createElement('div');
    head.className = 'sheet-head';
    head.innerHTML = '<h2>Sheet ' + (i + 1) + ' of ' + res.sheets.length + '</h2>' +
      '<span class="sheet-meta">' + sheet.placements.length + ' parts, ' +
      used.toFixed(2) + ' of ' + res.sheetArea.toFixed(2) + ' sq ft used' +
      (sheet.thickness != null ? ' &middot; ' + sheet.thickness + '&quot; thick' : '') + '</span>';
    card.appendChild(head);
    var gauge = document.createElement('div');
    gauge.className = 'gauge';
    gauge.innerHTML = '<div class="gauge-track"><div class="gauge-fill ' + gaugeClass(u) +
      '" style="width:' + Math.round(u * 100) + '%"></div></div>' +
      '<span class="gauge-label">' + pct(u) + ' used</span>';
    card.appendChild(gauge);
    var canvas = document.createElement('canvas');
    canvas.className = 'sheet-canvas';
    card.appendChild(canvas);
    var seen = {};
    var legendItems = [];
    sheet.placements.forEach(function (pl) {
      if (!seen[pl.partId]) {
        seen[pl.partId] = true;
        legendItems.push(pl);
      }
    });
    var legend = document.createElement('div');
    legend.className = 'legend';
    legend.innerHTML = legendItems.map(function (pl) {
      return '<span><span class="swatch" style="background:' + colorFor(pl.partId) + '"></span>' +
        esc(pl.name) + ' (' + pl.w + 'x' + pl.h + ' in)</span>';
    }).join('');
    card.appendChild(legend);
    container.appendChild(card);
    drawSheet(canvas, sheet.placements, res.sheet.w, res.sheet.h);
  });
  if (!res.sheets.length) {
    var emptyMsg = res.parts.length
      ? 'No parts fit this sheet. Check the list below, or pick a bigger sheet.'
      : 'No parts in this material to nest. Add parts on the Parts view.';
    container.innerHTML = '<div class="card"><p class="hint">' + emptyMsg + '</p></div>';
  }

  var unplacedCard = $('unplacedCard');
  if (res.unplaced.length) {
    var counts = {};
    res.unplaced.forEach(function (pc) {
      var key = pc.partId + '|' + pc.reason;
      counts[key] = counts[key] || { name: pc.name, l: pc.l, w: pc.w, thickness: pc.thickness, n: 0, reason: pc.reason };
      counts[key].n++;
    });
    $('unplacedList').innerHTML = Object.keys(counts).map(function (k) {
      var c = counts[k];
      var why = c.reason === 'noRoom'
        ? 'No room left on this remnant:'
        : (c.reason === 'thickness' ? 'Wrong thickness for this remnant:' : 'Too big for this sheet:');
      var tail = c.reason === 'noRoom'
        ? ' (x' + c.n + '). Nest the rest on a full sheet.'
        : (c.reason === 'thickness'
          ? ' (x' + c.n + ', ' + c.thickness + '&quot; thick). This remnant is ' + res.sheet.remnant.thickness + '&quot; thick.'
          : ' (x' + c.n + '). Pick a bigger sheet or a remnant.');
      return '<li><span class="sev out">' + why + '</span> ' + esc(c.name) + ' ' +
        c.l + 'x' + c.w + ' in' + tail + '</li>';
    }).join('');
    unplacedCard.hidden = false;
  } else {
    unplacedCard.hidden = true;
  }

  $('costBody').innerHTML = res.costs.map(function (c) {
    var part = null;
    db.parts.forEach(function (p) { if (p.id === c.partId) part = p; });
    var size = part ? part.lengthIn + ' x ' + part.widthIn : '';
    return '<tr><td>' + esc(c.name) + '</td><td class="num">' + c.qty + '</td><td class="num">' +
      size + '</td><td class="num">' + c.areaEach.toFixed(3) + '</td><td class="num">' +
      money(c.materialOnly) + '</td><td class="num">' + money(c.costEach) + '</td><td class="num">' +
      money(c.lineTotal) + '</td></tr>';
  }).join('');
}

/* ---------- Parts view ---------- */

function renderParts() {
  var q = ($('partSearch').value || '').toLowerCase();
  var mat = $('partMaterialFilter').value || 'all';
  var rows = db.parts.filter(function (p) {
    if (mat !== 'all' && p.material !== mat) return false;
    if (q && p.name.toLowerCase().indexOf(q) < 0) return false;
    return true;
  });
  $('partsBody').innerHTML = rows.map(function (p) {
    return '<tr><td>' + esc(p.name) + '</td><td>' + esc(p.material) + '</td><td class="num">' +
      p.thickness + '&quot;</td><td class="num">' + p.lengthIn + '</td><td class="num">' + p.widthIn +
      '</td><td class="num">' + p.qty + '</td><td class="num">' + partAreaSqFt(p).toFixed(3) +
      '</td><td><button type="button" class="small" data-edit-part="' + p.id + '">Edit</button> ' +
      '<button type="button" class="small danger" data-del-part="' + p.id + '">Delete</button></td></tr>';
  }).join('');
}

/* ---------- Remnants view ---------- */

function renderRemnants() {
  $('remnantBody').innerHTML = db.remnants.map(function (r) {
    var fits = db.parts.filter(function (p) { return p.material === r.material && fitsRemnant(p, r); });
    var fitText = fits.length ? fits.map(function (p) { return esc(p.name); }).join(', ') : 'None of the current parts';
    return '<tr><td>' + esc(r.material) + '</td><td class="num">' + r.thickness + '&quot;</td><td class="num">' +
      r.lengthIn + '</td><td class="num">' + r.widthIn + '</td><td class="num">' +
      sheetAreaSqFt(r.lengthIn, r.widthIn).toFixed(2) + '</td><td>' + esc(r.source || '') +
      '</td><td>' + fitText + '</td><td><button type="button" class="small" data-edit-remnant="' +
      r.id + '">Edit</button> <button type="button" class="small" data-nest-remnant="' + r.id +
      '">Nest on this</button> <button type="button" class="small danger" data-del-remnant="' +
      r.id + '">Delete</button></td></tr>';
  }).join('');
}

/* ---------- Compare view ---------- */

function renderCompare() {
  var material = $('compareMaterial').value;
  if (!material) {
    $('compareBody').innerHTML = '';
    return;
  }
  var price = db.prices[material] || 0;
  var parts = db.parts.filter(function (p) { return p.material === material; });
  var totalPieces = parts.reduce(function (a, p) { return a + p.qty; }, 0);
  /* Same thickness rule as the Nest view: each thickness group packs its
     own sheets, so the sheet counts here match the Nest view exactly. */
  var groups = {};
  parts.forEach(function (p) {
    var key = String(p.thickness);
    if (!groups[key]) groups[key] = [];
    groups[key].push(p);
  });
  var groupList = Object.keys(groups).map(function (k) { return groups[k]; });
  var rows = SHEET_SIZES.map(function (size) {
    var allSheets = [];
    var unplacedCount = 0;
    var placed = 0;
    groupList.forEach(function (group) {
      var packed = packPieces(sortPieces(expandPieces(group)), size.w, size.h, 0.125);
      packed.sheets.forEach(function (s) { allSheets.push(s); });
      unplacedCount += packed.unplaced.length;
      packed.sheets.forEach(function (s) { placed += s.placements.length; });
    });
    var area = sheetAreaSqFt(size.w, size.h);
    var sheetCost = round2(area * price);
    var totalCost = round2(allSheets.length * sheetCost);
    return {
      size: size, sheets: allSheets.length, util: utilization(allSheets, size.w, size.h),
      sheetCost: sheetCost, totalCost: totalCost,
      avgCost: placed ? round2(totalCost / placed) : 0,
      allFit: unplacedCount === 0, unplaced: unplacedCount, placed: placed
    };
  });
  var best = null;
  rows.forEach(function (r) {
    if (totalPieces > 0 && r.allFit && r.placed === totalPieces) {
      if (!best || r.totalCost < best.totalCost ||
          (r.totalCost === best.totalCost && r.sheets < best.sheets)) best = r;
    }
  });
  $('compareBody').innerHTML = rows.map(function (r) {
    var bestCell = '';
    if (best === r) bestCell = '<span class="pill ok">Best</span>';
    else if (!r.allFit) bestCell = '<span class="pill out">' + r.unplaced + ' do not fit</span>';
    return '<tr><td>' + esc(r.size.label) + ' (' + r.size.w + 'x' + r.size.h + ' in)</td><td class="num">' +
      r.size.w * r.size.h / 144 + '</td><td class="num">' + r.sheets + '</td><td class="num">' +
      pct(r.util) + '</td><td class="num">' + money(r.sheetCost) + '</td><td class="num">' +
      money(r.totalCost) + '</td><td class="num">' + money(r.avgCost) + '</td><td>' + bestCell + '</td></tr>';
  }).join('');
}

/* ---------- Materials view ---------- */

function renderMaterials() {
  $('materialBody').innerHTML = MATERIALS.map(function (m) {
    var partCount = db.parts.filter(function (p) { return p.material === m; }).length;
    var remCount = db.remnants.filter(function (r) { return r.material === m; }).length;
    return '<tr><td>' + esc(m) + '</td><td class="num">' + money(db.prices[m] || 0) +
      ' / sq ft</td><td>' + partCount + ' part' + (partCount === 1 ? '' : 's') + ', ' +
      remCount + ' remnant' + (remCount === 1 ? '' : 's') + '</td><td><button type="button" class="small" data-edit-price="' +
      esc(m) + '">Edit price</button></td></tr>';
  }).join('');
}

/* ---------- Modals ---------- */

function openModal(html) {
  $('modalBox').innerHTML = html;
  $('modalBackdrop').classList.remove('hidden');
}
function closeModal() {
  $('modalBackdrop').classList.add('hidden');
  $('modalBox').innerHTML = '';
}
function openConfirm(message, onYes) {
  openModal('<h2>Are you sure?</h2><p>' + esc(message) + '</p>' +
    '<div class="modal-actions"><button type="button" id="confirmCancel">Cancel</button>' +
    '<button type="button" id="confirmYes" class="danger">Delete</button></div>');
  $('confirmCancel').addEventListener('click', closeModal);
  $('confirmYes').addEventListener('click', function () { closeModal(); onYes(); });
}

function field(label, inner, full) {
  return '<div class="field' + (full ? ' full' : '') + '"><label>' + label + '</label>' + inner + '</div>';
}
function textInput(id, value, extra) {
  return '<input type="text" id="' + id + '" value="' + esc(value == null ? '' : value) + '"' + (extra || '') + '>';
}
function numInput(id, value, extra) {
  return '<input type="number" id="' + id + '" value="' + esc(value == null ? '' : value) + '"' + (extra || '') + '>';
}
function materialSelect(id, selected) {
  return '<select id="' + id + '">' + MATERIALS.map(function (m) {
    return '<option value="' + esc(m) + '"' + (m === selected ? ' selected' : '') + '>' + esc(m) + '</option>';
  }).join('') + '</select>';
}

function openPartModal(part) {
  var isNew = !part;
  part = part || { id: uid('p'), name: '', material: 'Aluminum 5052-H32', thickness: 0.125, lengthIn: '', widthIn: '', qty: 1 };
  openModal('<h2>' + (isNew ? 'Add part' : 'Edit part') + '</h2><form id="partForm">' +
    '<div class="form-grid">' +
    field('Part name', textInput('fName', part.name, ' required'), true) +
    field('Material', materialSelect('fMaterial', part.material)) +
    field('Thickness (in)', numInput('fThickness', part.thickness, ' step="0.001" min="0.001" required')) +
    field('Length (in)', numInput('fLength', part.lengthIn, ' step="0.01" min="0.1" required')) +
    field('Width (in)', numInput('fWidth', part.widthIn, ' step="0.01" min="0.1" required')) +
    field('Quantity', numInput('fQty', part.qty, ' step="1" min="1" required')) +
    '</div><p class="form-error" id="formError"></p>' +
    '<div class="modal-actions"><button type="button" id="formCancel">Cancel</button>' +
    '<button type="submit" class="primary">' + (isNew ? 'Add part' : 'Save changes') + '</button></div></form>');
  $('formCancel').addEventListener('click', closeModal);
  $('partForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var next = {
      id: part.id,
      name: $('fName').value.trim(),
      material: $('fMaterial').value,
      thickness: parseFloat($('fThickness').value),
      lengthIn: parseFloat($('fLength').value),
      widthIn: parseFloat($('fWidth').value),
      qty: parseInt($('fQty').value, 10)
    };
    if (!next.name || !(next.thickness > 0) || !(next.lengthIn > 0) || !(next.widthIn > 0) || !(next.qty >= 1) || next.qty !== Math.floor(next.qty)) {
      $('formError').textContent = 'Fill in every field: positive numbers where a number belongs, and a whole number for quantity.';
      return;
    }
    var i = -1;
    db.parts.forEach(function (p, idx) { if (p.id === next.id) i = idx; });
    if (i >= 0) db.parts[i] = next; else db.parts.push(next);
    saveDb(db);
    closeModal();
    renderAll();
  });
}

function openRemnantModal(rem) {
  var isNew = !rem;
  rem = rem || { id: uid('r'), material: 'Aluminum 5052-H32', thickness: 0.125, lengthIn: '', widthIn: '', source: '' };
  openModal('<h2>' + (isNew ? 'Add remnant' : 'Edit remnant') + '</h2><form id="remForm">' +
    '<div class="form-grid">' +
    field('Material', materialSelect('fMaterial', rem.material)) +
    field('Thickness (in)', numInput('fThickness', rem.thickness, ' step="0.001" min="0.001" required')) +
    field('Length (in)', numInput('fLength', rem.lengthIn, ' step="0.01" min="0.1" required')) +
    field('Width (in)', numInput('fWidth', rem.widthIn, ' step="0.01" min="0.1" required')) +
    field('Source', textInput('fSource', rem.source, ' placeholder="Leftover from 4x8 sheet, bracket job"'), true) +
    '</div><p class="form-error" id="formError"></p>' +
    '<div class="modal-actions"><button type="button" id="formCancel">Cancel</button>' +
    '<button type="submit" class="primary">' + (isNew ? 'Add remnant' : 'Save changes') + '</button></div></form>');
  $('formCancel').addEventListener('click', closeModal);
  $('remForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var next = {
      id: rem.id,
      material: $('fMaterial').value,
      thickness: parseFloat($('fThickness').value),
      lengthIn: parseFloat($('fLength').value),
      widthIn: parseFloat($('fWidth').value),
      source: $('fSource').value.trim()
    };
    if (!(next.thickness > 0) || !(next.lengthIn > 0) || !(next.widthIn > 0)) {
      $('formError').textContent = 'Length, width, and thickness must all be positive numbers.';
      return;
    }
    var i = -1;
    db.remnants.forEach(function (r, idx) { if (r.id === next.id) i = idx; });
    if (i >= 0) db.remnants[i] = next; else db.remnants.push(next);
    saveDb(db);
    closeModal();
    renderAll();
  });
}

function openPriceModal(material) {
  openModal('<h2>Edit price: ' + esc(material) + '</h2><form id="priceForm">' +
    '<div class="form-grid">' +
    field('Price per sq ft ($)', numInput('fPrice', db.prices[material], ' step="0.01" min="0" required'), true) +
    '</div><p class="form-error" id="formError"></p>' +
    '<div class="modal-actions"><button type="button" id="formCancel">Cancel</button>' +
    '<button type="submit" class="primary">Save price</button></div></form>');
  $('formCancel').addEventListener('click', closeModal);
  $('priceForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var v = parseFloat($('fPrice').value);
    if (!(v >= 0)) {
      $('formError').textContent = 'Enter a price of zero or more.';
      return;
    }
    db.prices[material] = round2(v);
    saveDb(db);
    closeModal();
    renderAll();
  });
}

/* ---------- Export / import / reset ---------- */

function currentNestForExport() {
  var material = $('nestMaterial').value;
  if (!material) return null;
  var gap = clamp(parseFloat($('gapInput').value) || 0, 0, 1);
  return runNest(material, $('nestSheet').value, gap);
}

function exportNestCsv() {
  var res = currentNestForExport();
  if (!res) return;
  var lines = ['sheet,part,length_in,width_in,x_in,y_in,rotated'];
  res.sheets.forEach(function (s, i) {
    s.placements.forEach(function (pl) {
      lines.push([i + 1, csvCell(pl.name), pl.w, pl.h, pl.x, pl.y, pl.rotated ? 'yes' : 'no'].join(','));
    });
  });
  download('nestcut-nest.csv', lines.join('\n'), 'text/csv;charset=utf-8');
}

/* ---------- Init (DOM only; skipped in the Node smoke test) ---------- */

function initUI() {
  document.querySelectorAll('.nav-btn').forEach(function (b) {
    b.addEventListener('click', function () { switchView(b.getAttribute('data-view')); });
  });
  $('nestMaterial').addEventListener('change', function () { rebuildSelects(); renderNest(); });
  $('nestSheet').addEventListener('change', renderNest);
  $('gapInput').addEventListener('change', renderNest);
  $('nestBtn').addEventListener('click', renderNest);
  $('partSearch').addEventListener('input', renderParts);
  $('partMaterialFilter').addEventListener('change', renderParts);
  $('compareMaterial').addEventListener('change', renderCompare);
  $('addPartBtn').addEventListener('click', function () { openPartModal(null); });
  $('addRemnantBtn').addEventListener('click', function () { openRemnantModal(null); });
  document.addEventListener('click', function (e) {
    var t = e.target;
    var editPart = t.getAttribute('data-edit-part');
    var delPart = t.getAttribute('data-del-part');
    var editRem = t.getAttribute('data-edit-remnant');
    var delRem = t.getAttribute('data-del-remnant');
    var nestRem = t.getAttribute('data-nest-remnant');
    var editPrice = t.getAttribute('data-edit-price');
    if (editPart) {
      var part = null;
      db.parts.forEach(function (p) { if (p.id === editPart) part = p; });
      if (part) openPartModal(part);
    } else if (delPart) {
      var doomed = null;
      db.parts.forEach(function (p) { if (p.id === delPart) doomed = p; });
      if (doomed) openConfirm('Delete "' + doomed.name + '"? This cannot be undone.', function () {
        db.parts = db.parts.filter(function (p) { return p.id !== delPart; });
        saveDb(db);
        renderAll();
      });
    } else if (editRem) {
      var rem = null;
      db.remnants.forEach(function (r) { if (r.id === editRem) rem = r; });
      if (rem) openRemnantModal(rem);
    } else if (delRem) {
      openConfirm('Delete this remnant? This cannot be undone.', function () {
        db.remnants = db.remnants.filter(function (r) { return r.id !== delRem; });
        saveDb(db);
        renderAll();
      });
    } else if (nestRem) {
      var target = null;
      db.remnants.forEach(function (r) { if (r.id === nestRem) target = r; });
      if (target) {
        switchView('nest');
        $('nestMaterial').value = target.material;
        rebuildSelects();
        $('nestSheet').value = 'remnant:' + target.id;
        renderNest();
      }
    } else if (editPrice) {
      openPriceModal(editPrice);
    }
  });
  $('exportCsvBtn').addEventListener('click', exportNestCsv);
  $('exportJsonBtn').addEventListener('click', function () {
    download('nestcut-data.json', JSON.stringify(db, null, 2), 'application/json');
  });
  $('importJsonBtn').addEventListener('click', function () { $('importFile').click(); });
  $('importFile').addEventListener('change', function (e) {
    var file = e.target.files && e.target.files[0];
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var parsed = JSON.parse(reader.result);
        if (!validDb(parsed)) throw new Error('bad data');
        db = parsed;
        saveDb(db);
        renderAll();
      } catch (err) {
        window.alert('That file is not valid NestCut data.');
      }
      e.target.value = '';
    };
    reader.readAsText(file);
  });
  $('resetBtn').addEventListener('click', function () {
    openConfirm('Reset all data back to the seeded demo? Your parts, remnants, and prices will be replaced.', function () {
      db = seedData();
      saveDb(db);
      renderAll();
    });
  });
  $('modalBackdrop').addEventListener('click', function (e) {
    if (e.target === $('modalBackdrop')) closeModal();
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') closeModal();
  });
  renderAll();
}

if (typeof document !== 'undefined' && document.getElementById) {
  initUI();
}
