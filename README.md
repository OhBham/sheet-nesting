# NestCut: 2D Sheet Nesting Optimizer for a Small Fab Shop

A single-page tool for a one-person sheet-metal cutting shop to answer the
question that decides whether a job makes money: **how many sheets do these
parts need, how much of each sheet gets used, and what does each part
actually cost?**

You enter parts (name, size, quantity, material, thickness), pick a sheet,
and NestCut packs the parts onto as few sheets as it can, draws each sheet
to scale, and prices every part with the scrap it causes included. It also
keeps a library of leftover remnants, compares standard sheet sizes, and
lets you nest straight onto a remnant instead of a fresh sheet.

## Live demo

Try it here: https://ohbham.github.io/sheet-nesting/

The demo runs entirely in your browser with sample data. Nothing is uploaded anywhere.

## Why I built this

I work as a Customer Success Manager at Amazon Vendor Services, managing 20 vendor accounts and an $850M+ portfolio, and I am also building a one-person sheet-metal manufacturing venture with cutting outsourced through SendCutSend while I work toward my own plasma table. In a shop like that, nesting is where the margin lives. I buy remnants cheap and nest tight, because a small shop leaves real money in scrap when parts are laid out sloppy. I built NestCut to see, before I order anything, how many sheets a job really needs and what each part costs once the scrap is priced in.

## Who it is for

A one-person fabrication shop that buys material in sheets, cuts parts to
order, and wants every sheet to pay for itself. The seeded demo data is
modeled on a Puget Sound shop cutting aluminum 5052-H32 and 6061-T6, mild
steel, stainless 304, copper C110, and brass C260.

## How to run it

No build step, no server, no dependencies. Two options:

1. **Open it directly:** download or clone this repo and open `index.html`
   in any modern browser.
2. **GitHub Pages:** in the repo, go to Settings → Pages, set the source to
   the `main` branch (root folder), and open the published URL.

Your data is stored in the browser's localStorage, so it persists between
visits on the same machine. Use **Export JSON** to back it up or move it to
another machine, and **Import JSON** to restore it. **Reset demo data**
restores the seeded example parts, remnants, and prices.

## Screenshots

![NestCut nest view](screenshots/nestcut-nest.png)

## Features

- **Nest**: pick a material and a sheet (or a saved remnant), set the part
  spacing, and see every sheet drawn to scale with each part labeled,
  a utilization gauge per sheet, total sheets, overall utilization,
  material cost, and scrap value. Parts too big for the sheet are flagged.
  Parts are grouped by thickness, since one sheet holds one thickness;
  parts that do not match a remnant's thickness are listed instead of
  being packed onto it.
- **Cost per part**: every part priced two ways: material only (zero
  scrap) and cost with scrap, where the full sheet cost is spread across
  nested parts by area. The gap between the two is what bad nesting costs.
- **Parts**: search, filter by material, add / edit / delete parts with
  size, quantity, material, and thickness.
- **Remnants**: a library of leftover offcuts with size, material, and
  source. Each remnant shows which current parts fit inside it, and any
  remnant can be picked as the sheet to nest onto.
- **Compare sheet sizes**: the same parts packed onto every standard
  sheet size side by side: sheets needed, utilization, total cost, and
  average cost per part, with the cheapest fully fitting size marked best.
- **Materials & prices**: price per square foot per material, all
  editable. Every cost in the app follows from these prices.
- **Exports**: nest summary CSV (one row per placed part, with sheet,
  position, size, and rotation, ready to hand to the cutter) and full-data
  JSON export / import.

## How nesting works

NestCut uses **shelf packing**: pieces are sorted largest first, then laid
left to right on a shelf. When a piece no longer fits the shelf, a new shelf
starts below. Each piece may rotate 90 degrees, and the packer picks the
orientation that wastes the least room. Parts are packed sheet by sheet
until everything fits or a part is found too big for the sheet at all.

One sheet holds one thickness. When you nest a material, parts are grouped
by thickness and each group gets its own sheets, because a 0.125 in sheet
cannot also be the 0.063 in sheet. Nesting onto a remnant only takes parts
of that remnant's thickness; parts of another thickness are listed as not
fitting instead of being packed onto it.

This is rectangles only. Real laser nesting also handles odd shapes,
shared cut lines, and grain direction; none of that is in here. True polygon
nesting is out of scope on purpose: rectangles cover the flat-pattern parts
this shop cuts most (brackets, plates, panels, bus bars), and the shelf
packer is simple enough to trust and to verify by hand.

**Part spacing** is the gap left between parts on the sheet (default 0.125
in, about a kerf plus a little clearance). It counts on the right and bottom
edge of each part's footprint, so a bigger spacing means fewer parts per
sheet and the utilization number drops honestly.

**Utilization** is nested part area divided by total sheet area. **Scrap
value** is the unused sheet area priced at the material price. A remnant
nest is valued the same way, with a note that you already own the remnant,
so no new sheet needs buying.

## Data model

- **Part:** name, material, thickness in inches, length and width in
  inches (flat pattern size, before bending), quantity.
- **Remnant:** material, thickness in inches, length and width in inches,
  source note (which job the offcut came from).
- **Material price:** price per square foot, per material. One price per
  material, not per thickness; edit it to match what you actually pay.

## Demo data note

The seeded parts, remnants, and prices are realistic example data for a
demo, not a real shop's records. Material prices are editable placeholders:
aluminum around $2.80 to $3.10 per sq ft, mild steel $1.60, stainless $3.40,
brass $8.00, copper $20.00 (copper is expensive and volatile, and quotes on
it are only good for 7 days). Check prices against your real supplier
prices before quoting a paying job.

## Built with

Plain HTML, CSS, and JavaScript: no frameworks, no build step, no external
fonts or libraries, so the page works offline and on GitHub Pages as-is.
Sheet layouts are drawn on `<canvas>` by hand.

Built with AI assistance (Muse) as a portfolio project. Max Parmacek
reviewed the scope and the domain details; the nesting math and the seeded
data are his shop's real materials and part types.
