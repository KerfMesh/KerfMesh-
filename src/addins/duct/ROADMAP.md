# Duct Planner · 20-feature roadmap

- [x] P0 · [ChatGPT 3D route preview](SPEC.md#chatgpt-route-preview) with an editable site drawing handoff.

- [x] [Mobile result handling](../../../tests/duct-mobile.test.mjs) and [review package](../../../plugins/kerfmesh-duct-planner/README.md).
- [ ] Check native Android and iOS with the staged connection before release.

**2 January 2027 · 0.27.1** — Start with a contractor who needs a price during a site visit. Let them enter a measured length or reuse an existing drawing. Keep the next action close to the drawing, with supplier details collapsed. Leave advanced design tools out of the initial mobile view.

Numbers identify the original proposals. Delivery follows dependencies. The D numbers refer to the [platform roadmap](../../../ROADMAP.md#duct-planner). This sequence brings the single-run part of D09 and D10 forward. It leaves their full manufacturing and revision requirements open.

## P0 · Price a job and handle site changes

| ID | Feature | State and next acceptance check | Reuse |
|---|---|---|---|
| 1 | Automatic quote from a drawing | **Available for the trunk and outlets.** Reconcile a committed shop drawing to ₹10,452.31 at the sample rates. Exclude previews and block incomplete prices. Check the ₹6,853.60 mixed-size example against the [independent arithmetic](../../../tests/duct-network-price.test.ts). | D09, D10 |
| 2 | Business-branded PDF and WhatsApp sharing | **First release.** Business name, scope, quantities, exclusions and totals on one A4 page. Check the phone share sheet with WhatsApp on real devices. Keep download available. Add logo and expiry later. | D10, account save checks |
| 6 | Quick price without drawing | **Available.** Check the [live preview](SPEC.md#guest-calculators) on any of the eight public guides and continue with the same inputs. By length accepts sheet or pipe. Verify a 5 m rectangular example at ₹8,437 with 20% margin and 18% tax. | D09, section calculation |
| 7 | Supplier rates and private gross margin | **Project rates available.** Reopen the project, change a rate and confirm the customer PDF omits costs and margin. Next add named, dated supplier rate cards with explicit review before replacing project rates. | D09, COST-01 |
| 8 | Automatic fittings and accessories | **Current geometry covered.** Reconcile elbows, supports, hood panels and selected outdoor items once. Include tees, wyes and transitions with separate fitting rates. | D02, D04, D09 |
| 3 | T and Y branches | **Available.** Attach up to eight straight outlets to horizontal spans. Parent IDs and measured attachment points preserve trunk length once. Nested branches remain open. | D03, D04 |
| 4 | Different sizes in one route | **Available within a profile family.** Preview 300 mm transitions and independently sized outlets in plan and 3D. Check the net stock, local sizes and total in the export. Cross-profile adapters remain open. | D03, D04, D09 |
| 5 | Automatic routing around beams and columns | **Available for horizontal destinations.** Preview a checked path around columns and staggered obstacles or under a beam. Preserve placed spans. Complex paths may need manual waypoints. | D01, D04, E32 |

**Next field check** — [Try a mixed route](SPEC.md#branches-local-sizes-and-automatic-routes) with a fabricator and compare actual fitting allowances, available sizes and support positions. The quote covers an estimate. Compare calculated duty with measured pressure and the installed fan before accepting the design.

## P1 · Engineer the network, prepare the shop and manage revisions

| ID | Feature | Dependency and acceptance check | Reuse |
|---|---|---|---|
| 9 | Multiple hoods on one network | **Available.** [Attach up to nine hoods](SPEC.md#hoods-and-air) and check three collars, drops, combined demand and shared stock. Verify fabrication allowances on site. | D02, D04 |
| 10 | Size from CFM or m³/h | **Available.** [Preview sizes](../../../tests/duct-sizing.test.ts) at target velocity. Equivalent CFM and metric inputs give the same result. Check locks, short spans, fit and no match. | D05, E14 |
| 11 | Pressure loss per branch | **Available for specified flows.** [Pressure checks](../../../tests/duct-pressure.test.ts) cover 14.25 Pa and a branched example at 45.85 Pa. Missing required data blocks the critical path and CSV. Verify coefficients independently. | D05, E14 |
| 12 | Airflow balancing and velocity view | **Available.** [Compare open and design flows](SPEC.md#balance-velocity-and-fan-curves), pressure trim and section speeds. Tested through nine outlets. Confirm against measured flows. | D05, E14 |
| 13 | Manufacturer blower comparison | **First catalogue available.** [Three S&P curves](SPEC.md#catalogue-limits) with operating flow, pressure, shaft watts and no-match handling. Confirm mounting effects and local motor options with the supplier. | D06, E11 |
| 15 | Shop drawings with seams and bends | **Review drawings available.** [Developed dimensions and fold layers](SPEC.md#fabrication-and-cutting). Verify allowances, direction and corner details against shop samples. | D07, D11 |
| 14 | Sheet cutting and waste optimization | **Available for rectangular envelopes.** [Stock comparison](../../../tests/duct-cutting.test.ts) checks kerf, trim, rotation and complete placement. Freeform nesting remains open. | D08, E34 |
| 16 | Import a PDF floor plan | **Available.** [Trace a local page](SPEC.md#pdf-floor-plans) after a second measurement agrees within 2%. Test scale against field dimensions. | D01, E27 |
| 17 | Quote revisions and price differences | **Available.** [Freeze and compare quotes](SPEC.md#quote-revisions-and-offline-sync) by quantity, effective rate, margin and tax. Customer PDFs omit internal differences. | D09, D10 |
| 18 | Offline phone editing and sync | **Available by opt-in.** [Offline reload and conflict checks](../../../tests/duct_sync.py) exercise a saved browser copy. Verify device storage and field connectivity on actual phones. | Project recovery, document service |

## P2 · Track delivery and profitability

| ID | Feature | Dependency and acceptance check | Reuse |
|---|---|---|---|
| 19 | Part QR codes and delivery checks | After 15 and 17, link an opaque part ID to a revision. Handle duplicate scans, wrong jobs, partial deliveries and manual code entry. Keep pricing out of the code. | D14, E34 |
| 20 | Estimated versus actual installation cost | After 17, compare purchased material, labour, transport and waste with the accepted quote. Reconcile variance and gross margin to a completed job, privately. | D09, D10, E34 |

## Release checks

- At 320 and 390 px, complete the primary task without horizontal scrolling. Keep touch actions at least 44 px high. Offer manual entry with no camera or AR requirement.
- Reuse the input registry, undo, project migration, pricing, renderer and existing save rules. Load heavy tools only when opened. Compare bundle sizes, idle frames and release of 3D resources.
- Check sample and missing prices, blocked geometry, project round trips and customer privacy on every new priced component. Document assumptions and exclusions. Separate preliminary estimates from validated fabrication and engineering outputs.
- For field trials, record time to a first usable price, manual corrections to the takeoff, and successful share or download. Start with observed sessions. Do not collect project data or add persistent guest IDs.
