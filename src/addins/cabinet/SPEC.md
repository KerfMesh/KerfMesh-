# Cabinet Studio 0.1.0

Open **Apps → Cabinet Studio**. Select a case preset, then edit dimensions, stock, shelf properties and rates. View the inside, front, door swing or sheet layouts. The starting case uses a 1000 × 900 × 500 mm envelope and 18 mm board. It produces nine panels, eight shelf pins and 11.22 m of edge allowance. Save .kmcab to preserve parameters and reopen from Apps. Projects use v1 with a 64 KB limit.

All pieces use the same thickness including the full back. Sides enclose the decks. Shelves allow 2 mm in width and 10 mm in depth. Door leaves share three equal horizontal reveals. The sheet layout uses largest-first guillotine packing. The CSV records original sizes, physical origins including trim and rotation. Grain lock keeps panel length along stock length. Confirm joinery, grain, hardware offsets, drilling and stock before manufacture.

The centre load and self-weight act on a simple span. Board mass excludes hardware. Calculations are illustrative. Use **Use in Interior Designer → Export cabinet preset**, then import the .kmlib file through the Interior Library. This generates a new independent preset. The transfer covers exterior size, finish and estimated board mass. Interior uses its own illustrative drawer, hinge and costing model.

[Tests](../../../tests/studies72.test.ts) check manual takeoffs, quotes, grain, oversize stock, shelf response, preset import and project validation.
