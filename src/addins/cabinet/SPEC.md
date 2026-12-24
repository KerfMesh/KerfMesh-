# Cabinet Studio 0.2.0

Open **Apps → Cabinet Studio**. Select a case preset, then edit dimensions, stock, shelf properties and rates. View the inside, front, door swing or sheet layouts. The starting case uses a 1000 × 900 × 500 mm envelope and 18 mm board. It produces nine panels, eight shelf pins and 11.22 m of edge allowance. Save .kmcab to preserve parameters and reopen from Apps. Projects use v1 with a 64 KB limit.

All pieces use the same thickness including the full back. Sides enclose the decks. Shelves allow 2 mm in width and 10 mm in depth. Door leaves share three equal horizontal reveals. The sheet layout compares 30 guillotine layouts and includes the original largest-first layout. The CSV records original sizes, physical origins including trim and rotation. Grain lock keeps panel length along stock length. Confirm joinery, grain, hardware offsets, drilling and stock before manufacture.

The centre load and self-weight act on a simple span. Board mass excludes hardware. Calculations are illustrative. Use **Use in Interior Designer → Export cabinet preset**, then import the .kmlib file through the Interior Library. This generates a new independent preset. The transfer covers exterior size, finish and estimated board mass. Interior uses its own illustrative drawer, hinge and costing model.

[Tests](../../../tests/studies72.test.ts) check manual takeoffs, quotes, grain, oversize stock, shelf response, preset import and project validation.

## Sheet review

Sheets shows the selected count, previous count and area lower bound for allocated pieces. Five ordering rules, three rectangle selection rules and two first-cut axes are compared. Prefer fewer sheets, then fewer cuts, then the largest intact offcut, then lower kerf loss. This bounded search is deterministic and limited to 64 pieces. It cannot guarantee optimality. Missing pieces suppress the quote, stock saving and sequence export. The existing file format retains dimensions, grain and rates and recalculates the plan at open.

Within the selected plan, step through full-length cuts on rectangular blanks. Coordinates measure from the untrimmed top-left. A cut on X runs parallel to Y. Material loss is measured from the indicated edge toward increasing coordinates and clipped at the far edge. Trim, kerf, placed panels and remaining rectangles reconcile with gross stock area. Offcuts have no financial credit. Planning exports exclude external trim operations, equipment setup, cutter compensation, clamping, grain matching across parts and machine constraints. They are not machine instructions.

[Independent replay](../../../tests/fixtures/stock-check.ts) uses endpoint intervals and consumes every terminal blank exactly once. Run `node --import tsx scripts/panel-audit.mjs 12000` to check 388,973 generated panels, including deliberate oversize requests. Of 10,800 fully placeable cases, 6,520 used fewer sheets than the original method in the recorded run. These are synthetic cases, not production savings. [Tests](../../../tests/panel77.test.ts) cover exact fits, fractional kerf, grain, edge clipping, incomplete jobs, CSV offsets and the default cabinet's two-sheet result.
