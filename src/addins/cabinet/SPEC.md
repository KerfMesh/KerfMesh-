# Cabinet Studio 0.4.0

Open **Apps → Cabinet Studio**. Select a case preset, then edit dimensions, stock, shelf properties and rates. View the inside, front, door swing or sheet layouts. The starting case uses a 1000 × 900 × 500 mm envelope and 18 mm board. It produces nine panels, eight shelf pins and 11.22 m of edge allowance. Save .kmcab to preserve parameters and reopen from Apps. Projects use v1 with a 64 KB limit.

All pieces use the same thickness including the full back. Sides enclose the decks. Shelves allow 2 mm in width and 10 mm in depth. Door leaves share three equal horizontal reveals. The sheet layout compares 30 guillotine layouts and includes the original largest-first layout. The CSV records original sizes, physical origins including trim and rotation. Grain lock keeps panel length along stock length. Confirm joinery, grain, hardware offsets, drilling and stock before manufacture.

The centre load and self-weight act on a simple span. Board mass excludes hardware. Calculations are illustrative. Use **Use in Interior Designer → Export cabinet preset**, then import the .kmlib file through the Interior Library. This generates a new independent preset. The transfer covers exterior size, finish and estimated board mass. Interior uses its own illustrative drawer, hinge and costing model.

[Tests](../../../tests/studies72.test.ts) check manual takeoffs, quotes, grain, oversize stock, shelf response, preset import and project validation.

## Sheet review

Sheets shows the selected count, previous count and area lower bound for allocated pieces. Five ordering rules, three rectangle selection rules and two first-cut axes are compared. Prefer fewer sheets, then fewer cuts, then the largest intact offcut, then lower kerf loss. This bounded search is deterministic and limited to 64 pieces. It cannot guarantee optimality. Missing pieces suppress the quote, stock saving and sequence export. The existing file format retains dimensions, grain and rates and recalculates the plan at open.

Within the selected plan, step through full-length cuts on rectangular blanks. Coordinates measure from the untrimmed top-left. A cut on X runs parallel to Y. Material loss is measured from the indicated edge toward increasing coordinates and clipped at the far edge. Trim, kerf, placed panels and remaining rectangles reconcile with gross stock area. Offcuts have no financial credit. Planning exports exclude external trim operations, equipment setup, cutter compensation, clamping, grain matching across parts and machine constraints. They are not machine instructions.

[Independent replay](../../../tests/fixtures/stock-check.ts) uses endpoint intervals and consumes every terminal blank exactly once. Run `node --import tsx scripts/panel-audit.mjs 12000` to check 388,973 generated panels, including deliberate oversize requests. Of 10,800 fully placeable cases, 6,520 used fewer sheets than the original method in the recorded run. These are synthetic cases, not production savings. [Tests](../../../tests/panel77.test.ts) cover exact fits, fractional kerf, grain, edge clipping, incomplete jobs, CSV offsets and the default cabinet's two-sheet result.

## Shelf loads and sheet quotes

Shelf loads compares the same simple span unloaded, at the quarter points, at midspan and with a uniformly spread payload. Each case includes the board weight once and uses the Shelf tab's payload independently. The table reports left and right reactions for the whole end, peak sag and peak moment. Report JSON adds the load positions, maximum sag locations and equilibrium residuals. No pin load distribution, creep, material verification or capacity check is implied.

Compare stock uses a worker to repeat the panel search on the current cut list. Set a sheet size in Stock and a price in Rates, then keep that option before changing either. Retain up to four options while this view is open. The remaining examples scale the current price by gross area and round to paise per sheet. The comparison covers the same thickness, grain setting, trim and kerf. It ranks complete options by board cost and then unused gross area. Incomplete rows have no price or apply action. Export comparison retains the basis and missing panels in CSV. Apply sets length, width and price together through Inputs. Undo restores all three. Save persists the selected values in the existing project format. Verify stock availability, grain and quotes separately.

## Kitchen run

The current case is grouped with a paired 900 × 2050 × 600 mm pantry and 900 × 740 × 380 mm wall unit. All three use the same material, thickness, reveal, trim, kerf, stock and grain. The optimizer compares combined nesting to the sum of separate optimized plans. The layout with fewer sheets wins and ties use the combined plan. This is a bounded search. Kitchen CSV records placed dimensions, trim-adjusted sheet coordinates, turn and tape per labelled part. Oversize stock blocks the quote and download. Shared hardware rates and three labour allowances are included. The normal Save restores the case and common parameters. The default case report remains a single-unit estimate.
