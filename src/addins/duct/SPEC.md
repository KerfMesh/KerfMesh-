# Duct Planner 0.27.1

## ChatGPT route preview

The [read-only integration](../../../site/README.md#chatgpt-duct-planner-preview) shares the site drawing checks and renderer. Supply one to twelve indoor spans from the blower side. Use absolute directions and metre lengths to the nearest millimetre. Begin horizontally. A roof elevation requests a separate connection through the roof. Total length includes it. Speed uses volumetric flow divided by the nominal section area.

Use a diameter or both rectangular dimensions in millimetres. Defaults are 400 × 250 mm and 750 m³/h. The run is centred in a clear room, 150 mm below the ceiling at its highest horizontal segment. Missing room dimensions are estimated. The example is preliminary. Check obstructions, opening, fan duty and attachment requirements separately.

The widget validates results from MCP Apps notifications and ChatGPT compatibility events. Mobile controls use at least 44 CSS pixels. Reset fits the duct and supports to the available viewport. If the host supplies no route, the card points to the preview link in the reply. It rebuilds the editor link, never following a supplied URL. Rotation, top view, reset and zoom change the camera only. A versioned fragment carries inputs without project, account or price data. Existing files, site links and offline copies take precedence. No automatic save. The standalone renderer has a 96 KiB gzip budget and ships separately from the normal workspace.

## Guest calculators

Type directly or tap the **unit ±** capsule. Pick an entry unit, then use **Whole** or **Decimal** to choose a step and tap − or +. The panel shows the value in the field's original unit before **Apply**. **Cancel** keeps the old value. For example, entering 550 cm and adding 0.1 cm gives 5.501 m. The existing airflow selector sets the displayed flow unit. Length, pressure, velocity and airflow conversions in the panel are for entry only.

Start on the [Duct Planner guide](https://kerfmesh.com/duct-planner/) or a linked tool. Edit dimensions or rates to update the preview and result together. **Reset** brings back the worked example. **Continue in Duct Planner** opens a new editable study with those inputs. The main guide also offers a separate blank site drawing.

The [live previews](quick-result.ts) use the same study results as the displayed numbers. The duct illustration uses separate scales for length and section. The flat blank shows the fold positions and one seam. Orange marks extra stock. The blower plot marks the requested duty and, when a model qualifies, its operating point. Use the drawings as visual aids only. Open the planner for fabrication details.

Expand **Thickness, seam and stock** for sheet allowances or **Labour and delivery** for extra charges. An invalid input pauses the drawing and disables the handoff. Reset restores both. Each [built page](../../../scripts/build-calculators.mjs) loads one calculator module with an 11 KiB gzip budget including the calculator stylesheet. The worked example remains usable with scripts disabled.

- **[Kitchen exhaust airflow](https://kerfmesh.com/kitchen-exhaust-airflow-calculator/)** multiplies hood length in metres by a specified linear exhaust rate in L/s per metre. The default 250 is illustrative. Use the listed hood and project requirements. **Check blower options** carries the resulting demand to the next calculator. Both tools restrict flow to the planner range.
- **[Blower selection](https://kerfmesh.com/blower-selection-calculator/)** reuses the [fan comparison](#balance-velocity-and-fan-curves) at the specified total static pressure and density. It reports the least surplus qualifying model or no match. Confirm suitability and current data with the supplier. The fresh run uses the calculated airflow and applicable hood length or air density. The original linear rate or pressure remains a read-only reference during this session. Route pressure and the example fan are independent. No blower is automatically fitted, no loss is counted twice and the file schema is unchanged.
- **Area** shows the developed blank, straight sheet area and steel mass. **Sheet cost** uses the same profile and prices the stock with the selected allowance, by area or weight.
- **Sizing** checks round duct speed and the first stocked diameter meeting the target. Changing CFM to m³/h preserves demand. The editor opens in metric units with the measured diameter. Apply a suggested diameter separately.
- **Hood** uses automatic top and opening dimensions for the chosen rim and rise. **Estimate** starts with round pipe, square duct and one adapter. Enter labour and delivery as separate charges. Review other allowances in the editor.

No account or storage is needed to calculate. The planner link carries visible inputs, including any prices, in its URL fragment. This stays out of the HTTP request but can be seen in browser history and shared links. Avoid sharing private rates. Incorrect or incomplete fragments fall back to the feature example. Saved files and offline or site launches take priority. Saving and syncing still use the normal account checks.


## Quote revisions and offline sync

[Open the sample quote](https://kerfmesh.com/?app=kerfmesh.duct&feature=sheet-cost&revisions=1). Expand **Quote revisions & offline sync** in Duct Planner. Use **Quick price** or **Quote this drawing** to adjust inputs. Supply all required rates before issuing. The current draft uses the existing committed drawing and pricing engine.

- **Issue R1** freezes customer totals, scope, quantities, private costs and margin. Existing versions remain unchanged. Choose an earlier revision and compare it with a draft or another revision. Private comparison groups matching names and units, including added and removed items. Effective unit cost divides line cost by net quantity and rounds to paise, including any material allowances. Review tax and margin separately. Downloading the selected revision uses only its customer data, issue date and number. No automatic delivery occurs.
- **Prepare offline** while signed in on a private device. Wait for confirmation, then bookmark **Open device copy**. Use that link in the same browser profile for offline editing. Issue revisions locally, even without connectivity. Account checks, PDF exports, PDF imports and online services may need a connection. The offline cache covers the core planner and quote workflow. Browser storage can be cleared or evicted.
- **Enable sync** opts this job into account storage, including private rates, the room snapshot and revisions. Cloud uploads run after edits settle and on reconnection while the job is open. Reopen a waiting job to resume. Use **Sync now** to retry after signing in or check the current version. **My jobs** lists copies on this device and cloud versions for the signed-in account. Load the desired job and open it in a new tab. Changes from another device are never silently applied over the active drawing.
- On conflict, open the remote copy separately or choose **Sync as new job** to preserve both branches. Bookmark the new copy. **Pause sync** stops new uploads. **Remove device copy** clears the selected browser record, including unsynced revisions. A cloud copy remains. Sign-out leaves device copies available offline. Keep private files and links on trusted devices. Standard .kmduct downloads remain design-only and compatible with file v12.

Limits are 20 revisions per job and 50 cloud jobs per account. Keep job data below 270,000 serialized characters and requests below 300,000 bytes. History is a pricing record. Recovering past 3D geometry requires a separate project file.

## Fabrication and cutting

[Open a three-hood job](https://kerfmesh.com/?app=kerfmesh.duct&site=fabrication). Choose **Fabrication & cutting** below a placed run in Site drawing or in By length, Hood sheets or Transition. The flat preview and exports use matching blank IDs.

- **Drawings** shows one blank at a time. Set the inside radius, K factor, fold direction, outside flange leg and applicable closing seam in mm under **Bends & seams**. Up folds flanges inwards. Zero leg leaves plain faces. Use **All drawings SVG** or **All drawings DXF** for the entire job. Check the scale in the receiving program. The DXF separates CUT, BEND_UP, BEND_DOWN, SEAM, DIM and NOTES. Drawings use millimetres with local dimensions from the top left.
- Rectangular wraps make three 90° bends and leave the combined closure at the right edge. For turn θ in radians, thickness t and inside radius R, allowance is θ(R + Kt). Deduct twice the outside setback (R + t) tan(θ/2) less that allowance. Roll round sheet using the nominal circumference. Sloping hood walls get top returns and rectangular transitions get returns at both ends. Verify roll allowance, corner relief, seam process, hole location, bend deductions and a physical test piece before cutting.
- The drawing includes sheet spans, drops, outdoor straights, hood plates, caps and supported reducers. It excludes purchased tube, round reducer patterns, elbow takeouts, branch openings, T/Y developments and attachment details. Check centreline lengths against actual fittings. Resolve site conflicts first. This is a shop review, with no machine instructions.
- **Cut sheets** compares largest-first placement with the SDK's bounded search. The sample uses 26 blanks, 1250 × 2500 mm sheet, 5 mm edge trim and 2 mm kerf. It goes from seven sheets to six. Change stock under **Sheet settings**. Lock rotation for directional stock. The preview, **Cut SVG** and **Cut CSV** use sheet coordinates from the upper left after positioning trim. Rotation is clockwise. Verify the material, gauges and supplier prices on your job.
- The optimizer groups by material, gauge and rate, testing rectangular bounds around each developed shape. It rejects oversize parts, missing or duplicated IDs, overlaps, forbidden turns and kerf conflicts. For up to 192 blanks, batches of 64 compete against the whole group's first fit. The result can use more stock than ideal freeform nesting. Waste includes unused sheet, trim, kerf, openings and profile offcuts. Unpriced groups suppress total costs. Comparison uses full sheets independently of the customer quote. Existing duct seam edits still affect estimates.

## PDF floor plans

[Import a PDF](https://kerfmesh.com/?app=kerfmesh.duct&site=pdf) or choose **PDF plan** in Site drawing. Try the sample, or pick an unlocked local file. Select a page, rotate in quarter turns and zoom for small details. Use a flat undistorted drawing.

1. Enter a known length in metres and tap its two ends. Measure a different dimension to check scale. A mismatch above 2% blocks application. Prefer a perpendicular check to catch uneven scaling.
2. Tap the back-left room corner or reuse A. Check the room outline against the drawing. The room extends to the right and down. Use **Room** to adjust its size.
3. Apply to see the clipped underlay. Trace manually using ordinary pipe and obstacle tools. Hide or show it in Plan. Use **PDF plan → Remove plan** to clear it. Only the traced geometry and two length settings go into project data. Reimport to see the image in another session.

The local PDF.js worker opens only on demand. Choose a file up to 20 MiB and 100 pages. Pages up to 200 inches per side are rasterized at up to 2048 pixels per side and 3 million pixels total. The 25-second processing limit and Cancel release the worker. Embedded scripts, forms, annotations and external resources are excluded. Some fonts, scanned pages or specialized image formats may be missing. Verify the rendered page and measurements on site. There is no automatic extraction of walls or ducts.

File version 12 reads versions 1–11. New fields use the input registry, project validation and undo. Keep the original file for older app releases.

## Balance, velocity and fan curves

[Try the rooftop example](https://kerfmesh.com/?app=kerfmesh.duct&site=balance) or open **Site drawing → Hoods & air** on a placed pipe. The sample uses illustrative coefficients and includes the route through the roof. Check the real installation before using its results.

1. Enter design demands in **Outlets**. In **Losses** supply missing coefficients. The map needs flows and sizes. The balance and fan review also need a complete pressure calculation.
2. **Balance** holds the total flow fixed and estimates the split with no balancing resistance. It compares each open flow with its target. The largest path pressure sets the design duty. Each other outlet needs extra resistance equal to the pressure difference. Equivalent K is this difference divided by the velocity pressure at that outlet. Confirm a suitable method with the installer, including any restrictions for grease exhaust. These values are theoretical targets. The software does not specify a device position or change the installed equipment.
3. In **Velocity**, switch between **Design** and **Before balance**. The map uses the plan coordinates. Broken lines, arrows and numeric speeds identify sections above the target, including the separate portions before and after a junction. Rings mark vertical runs or drops. Transitions show the faster port. Stacked pipes can overlap in plan, so use the section table to resolve individual values. Change the velocity target or review proposed sizes in **Auto size**.
4. **Fan curves** compares the current design with the manufacturer data below. The square marks the design point, the dot marks predicted operation at the listed speed. Expand another row to inspect its curve. **Use** stages a rated model. **Apply changes** saves it to the project with Undo support. A connection is included only when drawn. **Place blower → Blower & outdoor costs → Compare fan curves** checks the proposed mounting route before placement. Enter your supplier price in this panel. The catalogue does not set prices.
5. Apply any staged edits before exporting. **Export balance CSV** and **Export blower CSV** use SI flow, pressure and shaft power and omit private pricing. Export follows the existing account rules. Project files retain the outlet demands and selected blower. Reopening or editing recalculates the analysis.

### Example and method

For 1,500 m³/h with the roof connection, the design path to B2 requires 139.10 Pa. Holding total flow fixed gives the following estimates.

| Outlet | Open m³/h | Design m³/h | Add Pa | Equivalent K |
|---|---:|---:|---:|---:|
| Main | 744.21 | 750 | 31.75 | 1.203 |
| B1 | 491.27 | 400 | 55.75 | 3.043 |
| B2 | 264.52 | 350 | 0 | 0 |

Starting at the last junction, compute each leg’s resistance from the local pressure loss divided by squared flow. Shared upstream losses cancel at the junction. For two parallel quadratic resistances the flows divide in proportion to the inverse square roots of their resistances. Combine those loads, then sweep from the fan to the outlets to recover flows. This assumes constant friction and fitting factors. Unknown or degenerate resistances suppress the open prediction. Verify the design with field measurements. See the [independent branch and continuity checks](../../../tests/duct-balance.test.ts).

### Catalogue limits

The [S&P USA STXD catalogue, March 2022, PDF pages 11–12](https://www.solerpalau-usa.com/documents/Catalog/cat-stxd-stxde.pdf#page=11) supplies three fixed-speed rows, size 10 at 1000 and 1600 rpm and size 12 at 1500 rpm. These are Type A ratings with free inlet, free outlet and birdscreen. The comparison treats the critical path estimate as required fan static pressure. Verify the pressure basis, discharge, inlet effects and any accessory losses with the supplier. Confirm actual motor availability, installation, replacement air, electrical controls, fire protection and service suitability separately.

- Assume the catalogue reference density is 1.2 kg/m³. At fixed speed scale pressure and brake power by the air density ratio, keeping volume fixed. The displayed watts are shaft power. Motor nameplate hp and electrical consumption are separate. See [AMCA Publication 201-23](https://www.amca.org/assets/resources/public/Standards%20for%20Member%20Download/amca-201-23.pdf).
- Interpolate volume and brake horsepower between adjacent static pressure samples. Intersect each fan segment with the [system curve](https://www.amca.org/educate/articles-and-technical-papers/amca-inmotion-articles/straightening-out-fan-curves.html), using design pressure × (flow / design flow)². This assumes balanced outlets and quadratic scaling of all losses, including the other-loss allowance. Check fixed losses and changing filter resistance separately.
- Rank eligible models by spare flow at design pressure. The model must cover demand, have both a supported duty and intersection, and stay within motor power at the intersection. No extrapolation beyond rated points. A saved model can remain priced when the check fails. Check the warning after edits. The separate single-run quick check uses the next pressure step and can be more conservative.
- In the example, the closest row is STXD 10 at 1600 rpm. At 139.10 Pa it can supply about 1,704 m³/h. At fixed speed its predicted intersection is 1,604.2 m³/h at 159.09 Pa, about 164 W shaft power. Review flow control to achieve the design total. These figures illustrate the [calculation](../../../tests/duct-duty.test.ts) and do not certify a fan for purchase.

## Hoods and air

[Open the three-hood example](https://kerfmesh.com/?app=kerfmesh.duct&site=air). The example uses illustrative design flows and loss coefficients. Verify them for the actual installation.

1. In **Site drawing**, place a pipe. Add any tees and wyes with **Branch / size**. Open **Hoods & air → Outlets**. Enter the demand at Main and at each B outlet. Demand belongs to the outlet even if there is no hood. Main uses the existing Demand field. The first span carries the sum. Toggle between CFM and m³/h without changing the stored flow.
2. Tap **+ Hood** at an outlet. Up to eight branch hoods can share a run with the main hood. Expand the dimensions to set length, depth and rim level. Blank branch dimensions inherit the main settings. Style, rise and sheet rates are shared. A grill table belongs to the main hood only. Inspect drop clearance, room bounds and collisions in Plan or 3D. Angled rectangular collars rotate with the branch. Conservative bounds may flag close fits for manual review. The quote counts each drop, bend and canopy once. Removing a branch also removes its hood, demand and lock.
3. In **Auto size**, set a target velocity and lock any fixed sizes. Review the proposed drawing, then **Apply sizes**. One Undo reverses the edit. For a run with the same cross section between transitions, use the largest flow along that span. Choose the smallest listed diameter from 100 through 800 mm that meets the target. Square and rectangular sheet use 25 mm width increments from 100 to 1600 mm. Rectangular height stays fixed. Group risers and spans without room for a transition with their preceding span. Inlet gaps adjust to keep measured centrelines fixed. A conflict, an unavailable size or an invalid fit blocks the entire proposal.
4. Open **Losses**. Supply missing fitting coefficients. Zero explicitly omits a loss. Blank junction and transition coefficients stay unknown. Review each path, apply any changes and use **Export pressure CSV** for the committed SI results and assumptions. The editor and calculation modules load only when opened.

**Example check.** Main 750, B1 400 and B2 350 m³/h give 1,500 m³/h at the inlet. At a target of 5 m/s the preview selects 355, 280, 180 and 160 mm for S1, S2, B1 and B2. The largest path loss stays on B2, changing from 98.37 to 32.44 Pa. Installed length stays 8.075 m.

### Pressure method and limits

Convert CFM to m³/h using 60 × 0.3048³. Walk from the fan toward the outlets, subtracting each demand at its measured takeoff. Split friction at each change in flow. For each straight length L with hydraulic diameter D, use Darcy factor f and velocity pressure q = ρv²/2. Straight loss is f(L/D)q. A fitting contributes Kq. A transition replaces 300 mm of straight stock. Common sections including the blower connection contribute once to each path using their combined flow. The critical path is the maximum complete path loss.

| Input | Velocity reference |
|---|---|
| T or Y junction | Branch |
| Straight through a junction | Remaining main flow |
| Transition | Smaller port |
| Elbow | Duct on the fan side of the turn |
| Terminal | Outlet, once per path |

One coefficient per fitting type applies across this drawing. Allow for other equipment in **Other losses**, a single Pa allowance per path. Match each input to the geometry and reference velocity in its source. Different hood or filter losses, pressure recovery and balancing require separate engineering review. A pressure estimate does not validate fan duty or certify capture, installation or fire safety. Check the [independent calculations](../../../tests/duct-pressure.test.ts), [ASHRAE duct design methods](https://handbook.ashrae.org/Handbooks/F21/SI/f21_ch21/f21_ch21_si.aspx) and [NIST unit conventions](https://www.nist.gov/system/files/documents/2017/05/09/fs376-b.pdf#page=15). No fitting database is bundled.

For projects before version 11, existing outlets start without branch hoods, locks or assigned branch flows. Supply these flows before sizing or calculating pressure. Keep originals for older app releases.

## Branches, local sizes and automatic routes

[Try the T/Y example](https://kerfmesh.com/?app=kerfmesh.duct&site=network) or [preview a column detour](https://kerfmesh.com/?app=kerfmesh.duct&site=detour). Example links initialize a new project. Opening a saved file takes precedence over a link.

1. In **Site drawing**, place a horizontal pipe. Tap **Branch / size** and select the main span by number, direction and length.
2. For a **T / Y branch**, pick a 90° tee or a forward 45° wye and a side looking along that span. Enter the distance from its start, the centreline branch length and the outlet dimensions. Review **Plan** or **3D** before applying. Select an existing B number to edit or remove it. A branch stays at its measured distance when the main run moves. Remove it before deleting its parent.
3. For **Change size**, enter the new diameter or sides. A change uses a nominal 300 mm concentric transition at the start of a horizontal span and needs at least 100 mm of straight outlet. Later spans inherit the new size until the next change. **Inherit previous size** removes the override. A branch has its own size at the junction. The hood follows the terminal size and the blower uses the inlet.
4. In **Column**, place a column or add an overhead beam. Use **Elbow** to set a horizontal destination beyond the obstacle. Tap a blocked direction or choose **Route around obstacle**. Review each proposed leg, including any change in height, then tap **Apply route**. Cancel leaves the drawing intact. One Undo reverses the whole change.
5. In **Quote this drawing → Private costs**, set a price per tee, wye and transition as needed. Junctions are add-ons to straight material. Each transition replaces 300 mm of straight material and its price includes that material. Installation uses full centreline length. Stock and waste are aggregated once. New fitting rates start unpriced, and the customer quote stays unavailable until required prices and drawing conflicts are resolved.

**Scope.** There are up to 24 main spans and eight straight outlets attached to horizontal main spans. Each outlet has one parent, so a loop or a branch of a branch cannot be drawn. Main spans and outlets share one profile family, material and rate basis. Check the common rates against each size. Changes use registered study parameters, validation and undo. The version 10 migration reads versions 1–9 with no outlets, inherited sizes and the site beam disabled. Keep an original copy if you need an older app to reopen it.

**Routing limits.** The search first checks a direct path and simple lanes. It can then try staggered lanes or a vertical detour, subject to clearance, room, support and span limits. The destination and placed sections stay fixed. A route requiring backward travel or a combination of different search planes may need manual waypoints. Imported room obstacles are included. Conservative envelopes can rule out tight fits.

**Review before fabrication.** A T or Y is shown as intersecting duct surfaces. Junction cut patterns, takeouts and structural sizing require separate checks. Branch flow and losses need independent verification. On mixed-size or branched routes the blower selector retains pricing and suppresses the single-run duty recommendation.


## Quoting a site visit

See the [20-feature roadmap](ROADMAP.md). In **Site drawing**, place at least one pipe and finish any blower edit. Tap **Quote this drawing** outside the camera view. Only the committed drawing contributes to quantities. Review bends, supports, hood panels, priced outdoor equipment and any installation charge. Dotted previews, loose bench equipment and unmodelled connections do not enter the total. A blocked drawing or an unpriced required item prevents export.

For **By length → Quick price**, select the section and rate basis, then enter length and supplier rate. No drawing is required. The default sheet-cost example is 400 × 250 mm over 5 m. At ₹800/m², 6.5 m² plus 10% waste costs ₹5,720. With 20% gross margin the pre-tax amount is ₹7,150. At 18% tax the total is ₹8,437. These are illustrative rates.

**Private costs** shows supplier amounts and optional extra labour and delivery. Verify sample prices and avoid double charging installation. Quantities show net usage, while pricing includes the existing waste allowance. Gross margin is a percentage of the pre-tax selling price. Divide private cost by one minus the margin fraction and round to paise, then calculate tax on that sale and round again. Margin allows 0–95%, with at most two decimal places. Labour, delivery and tax are shared with Estimate. Its discount and contingency are separate.

Enter a business name and review **Customer quote**. **Download PDF** creates a local, image-based A4 page. **Share PDF** uses the device share menu when file sharing is available. Choose WhatsApp there or attach the downloaded PDF manually. The PDF contains the business name, date, scope, quantities, selling totals and exclusions. Keep the project file, private panel and working reports internal. The hosted site requires sign-in for file output. A customer quote is preliminary, with no fabrication approval, customer database or archived revision.

Version 9 adds the business name and gross margin to the project. Older supported files open with KerfMesh and zero margin. Changes use the study input registry and undo history.

## Camera rendering

In **Camera**, rotation updates share one drawing per display frame. Pan, zoom and roll use the overlay transform. On devices without WebGL the software preview reuses its colour and depth buffers at the current canvas size. A new camera alignment is required if the viewport changes during corner matching.

## Mobile 3D and recovery

In **3D**, rotate with one finger or pinch with two. The preview draws the latest pose once per display frame and updates the dotted paths with the same pose. Returning to the page refreshes the drawing. The **Plan** button returns to the measured view.

For a local backup, open **Apps → Device recovery → Enable for this workspace**. Hosted saves require sign-in. Check the time and the **This workspace** label. Each automatic update checks the data that the browser returns after the write. If recovery pauses, keep the drawing open. Use **Retry last copy** after restoring access or freeing space. If another tab changed or removed the original, choose **Save separate copy**. **Download current project** exports the open drawing. **Download stored copy** exports the selected recovery snapshot. Device storage can be cleared, so keep a separate .kmduct file.

## Touch editing

In **Site drawing**, choose **Column** and tap the plan to place it. Drag to preview the centre distances from the left and back walls. Lift to apply both coordinates in one edit. Use **Undo** to restore the previous position. The blower side view accepts a horizontal drag and keeps the reach in the preview until **Use this plan**.

In **Duct run**, select **Set inlet** or **Set outlet** and tap the plan. The coordinate changes on release. Scrolling, touching with a second finger, rotating the screen or leaving the page during an edit cancels the pending gesture. The 3D view keeps its separate two-finger controls.

## Outdoor blowers

[Open the rooftop example](https://kerfmesh.ideallily8192.chatgpt.site/?app=kerfmesh.duct&site=blower). The example uses the shop, a 4 m roof elevation and a 0.75 m inlet height above the roof. Replace the sample values with site measurements.

1. In **Site drawing**, place the first pipe. Choose **Place blower**. The connection starts at the beginning of S1 so the opposite end remains available for a hood.
2. Choose **Through roof**, **Wall to roof** or **Outside wall**. Select an exit wall where applicable. Enter roof height above the kitchen floor for a rooftop placement. Drag sideways in the side view or enter the reach. The wall-to-roof preset uses equal distances outside and inside the wall. The outside-wall inlet follows S1 height. A roof opening is vertically above the start. A wall opening is projected from it.
3. Check the side view, plan and 3D. **Use this plan** accepts one undoable edit. **Edit blower** changes or removes it. Cancel keeps the original. Change the first pipe offset to relocate the opening.

Open **Blower & outdoor costs**. Enter required airflow and any additional pressure losses. Use Compare fan curves to review a model or choose one manually for pricing. Check the supplier data for the actual application and installation.

- Three reference rows from the [S&P USA STXD performance tables, sizes 10 and 12](https://www.solerpalau-usa.com/documents/Catalog/cat-stxd-stxde.pdf) compare flow at the next published pressure at or above the estimate. Values beyond the table remain unverified. Use the detailed curve view for the estimated operating point. This is a preliminary comparison only. It does not verify grease service, power supply, mounting or local approval.
- **Supplier curve** approximates performance from shutoff pressure and free airflow with a quadratic curve. Replace the example inputs before relying on the result.
- Enter the selected blower price, the rate per outdoor support and one stand price in INR. Empty or zero rates stay unpriced. Rates are stored separately by blower. For budgeting, each span beyond the opening contributes its length divided by the selected interval, rounded up separately. The initial 1.8 m interval is editable and requires field verification. Indoor hanger counts stay separate. Check structural loads and fixing locations independently. The CSV records quantities, rates, amounts and duty.

Version 8 keeps the .kmduct suffix and 64,000-byte limit. Versions 1–6 open with the blower off. Version 7 keeps its route with new prices unset. The opening size is optional (zero means unknown). The nominal fit check excludes insulation and installation allowances. Only the selected exit can cross the boundary. Outdoor runs and bends contribute to centreline pricing and CSV. The subtotal excludes the connector, discharge and any unpriced rows. The stand and outlet illustrate placement. No outdoor obstacle survey, cut detailing, certified equipment selection, load checks or site approval is implied.

## Drawing with the assistant

In an empty drawing try “Create a plan for a 6 by 4 by 3 m room, rectangular duct 400 x 250 mm, go 3 m right then 2 m front”. For a placed run try “Put the blower on the terrace via the back wall and roof height 4 m”. Use **Apply changes** after review. Switch between Plan and 3D in Site drawing. Existing runs are protected against replacement by a new multi-span request.

The local grammar accepts up to six ordered spans per new route. Normal editing supports 24. Dimensions omitted from the request use the current project. Dictate uses browser recognition where available, with an editable transcript and keyboard fallback. The voice service may process audio outside the browser. KerfMesh does not save recordings. Provider translation is optional and remains subject to the same input review.

## Workflow guide

[Open the guided workflow](https://kerfmesh.ideallily8192.chatgpt.site/?app=kerfmesh.duct&guide=duct). A normal first visit or empty site launch opens the guide. Saved files, calculator links, practice examples and assistant launches go directly to their tools. Use **Guide** for manual replay. Dismissal saves only a seen flag in local browser storage. With storage blocked, dismissal lasts for this page session.

Reading the steps and the worked example has no effect on the study. **All steps** jumps to any topic. Opening a tool uses the existing mode command when a mode switch is necessary and exposes the related drawing panel or parameter group. **Resume** returns to the step during this session. **Skip guide** or **Finish** resets the position for replay.

Use **Section** and **Rates** for duct material and pricing. The worked sheet example uses the straight-duct calculator, zero seam, 5 m of 400 × 250 mm duct and 10% extra at ₹800/m². Its 6.50 m² net and 7.15 m² billable produce ₹5,720. **Hood sheets / Sheet** sets the separate canopy stock and rate. The site total prices drawn geometry. **Estimate** uses its own run lengths and scope. Check for unpriced site items before sending a quote.

## Site drawing

[Practise joints](https://kerfmesh.ideallily8192.chatgpt.site/?app=kerfmesh.duct&site=join) with one editable 1.5 m tube already placed, [start empty](https://kerfmesh.ideallily8192.chatgpt.site/?app=kerfmesh.duct&site=start) or [open the full shop](https://kerfmesh.ideallily8192.chatgpt.site/?app=kerfmesh.duct&site=shop). These are separate new drawings. Opening a project file always restores its own data. No link starts a camera session.

- **Pipe shape** shows Round pipe, Square, Rectangle and Round sheet. Type a dimension or use − and + in 25 mm steps. The profile applies throughout. The inlet dimensions apply until a local size change.
- In **Site drawing → Pipe**, enter diameter or side in millimetres beside length in metres. A rectangle keeps width and height together. Use the four arrows to choose a wall for the first section, then press **Add pipe**. Back is the upper edge of the plan and Front is the lower edge. Choosing a wall changes the heading without placing a pipe.
- **Elbow** shows the heading of the open pipe and names each destination in the room. The smaller Left 90° and Right 90° labels follow the direction of travel along the pipe. When S1 runs towards the right wall, a left turn heads towards the back wall and a right turn heads towards the front wall. Turning the camera leaves the room directions fixed.
- In **Plan** and **3D**, set **Next pipe length** in metres. Tap the dotted path, its label or a horizontal direction icon to immediately add one measured section. **Straight** extends the run. **Left** and **Right** include the elbow. The end dot marks the measured reach. If projections overlap, rotate the view. A vertical pipe shows the permitted horizontal wall directions.
- **×** marks a blocked direction for the current length. Tap to check the reason, change the length, then tap again or use **Add**. The estimate only changes on a successful placement. The curved arrow beside Add undoes the last project edit.
- **Add** remains available for manual placement. Tap empty plan space to preview a direction or use the Up and Down controls to set a vertical span. Camera controls retain preview before Add. The 3D cube opens grouped rotation, zoom and view buttons. Use the frame icon to reset the camera. Drag to rotate, pinch to zoom or slide two fingers to pan.
- **Flip last elbow** moves the free horizontal end to the other side in one undoable edit, keeping the span length. An obstruction or room boundary can prevent the flip. Detach equipment before extending a finished run. Use **Resize an existing pipe** to adjust placed lengths.
- **Duct run** and **By length** offer profile editing and standalone camera preview. Use Join pipes in Site drawing for a connected layout. It shares the profile and retains its own spans.

Open **Site drawing** to create a connected exhaust layout. **Try shop example** fills an empty 6 × 4 × 3 m room with a 250 mm round section, four horizontal spans around a column, five candidate support pairs, a vertical drop, a hood and a grill table. Undo restores the previous settings. The example is illustrative.

1. Set **Room**. The origin is the back-left floor corner. X points right, Z points towards the front and Y points up. Set the first centre from the left, rear edge gap to the back wall, clear gap above the duct and maximum support interval. Check the room dimensions before matching.
2. Select **Place in camera**. Choose **Scan room in AR**. Mark back left, back right and front left on the ceiling, then any clear point on the floor. If a corner is hidden, aim at a nearby tracked edge and tap **Force selection**. The back edge sets the direction, and the third point projects onto the perpendicular through the first mark. Forced marks are approximate. The floor point sets height only. Review the dimensions, then use the scanned size or keep the drawing size. Linked rooms keep their existing dimensions. For a known layout, **Match existing floor** still accepts three floor corners. The measured width and independent front-left position must each agree within 120 mm. This rejection threshold is a consistency check only. Measurements are never scaled to force a fit. Exit and match again if the scene drifts. **Use aimed length** projects a stable surface mark onto the nearest plan axis for review. Check the proposed length before placing.
3. Without AR, face the back wall and rotate the preview to the same perspective. Choose **Match room corners**. Tap the back-left and back-right floor corners on video. The two taps adjust screen translation, rotation and scale only. Check the other corners. Select **Pin this view** to recognise the same view again during this camera session. This mode uses manual measurements.
4. Choose the common profile and measured span, then **Place first pipe**. Under **Elbow** choose a wall, ceiling or floor, check the next length and apply the joint. Choose **Column** and tap its position on the plan. Drag to move or type its measured centre and size. In the camera or 3D view this opens a small plan without closing the preview. Aim beyond it or enter the distance to a point beyond it. **Route around obstacle** previews new spans for review before one undoable edit. If blocked, join shorter sections around it. **Placed spans** in the parameter panel edits previous measurements.
5. Set the hood and bench dimensions. **Hood → Elbow down + connect hood** creates the vertical connection and matches the aperture to the selected profile. **Add grill table** centres the worktop under the hood. Plan, 3D and camera views share the same measured drawing.
6. **Save** downloads a version 10 .kmduct project after sign-in on the hosted site. **Apps → Open project** reopens the drawing. Choose **Site drawing → Place in camera** and align the corners again. Room coordinates and design parameters persist. Video, screen transforms and session poses are discarded. Versions 1–5 open with an empty site layout.

### Changes of elevation

Begin horizontally. Up suggests a rise within the available ceiling gap. If space is tight, check the proposed change before lowering the entire run. Leave at least one section height between overlapping levels. Down suggests the distance to the hood outlet where possible. Set the measured length before adding the elbow. The plan shows arrows and the schedule includes start and end height. For a rectangular riser, a change of plane that needs a quarter-roll transition is unavailable.

From a descending pipe choose **Hood → Connect hood to drop**. Only the remaining distance to the top outlet adds length. A rising pipe must turn horizontally before connecting back down. Detach equipment before extending a finished run. The top outlet is the only hood port. Check nominal short bends in 3D before fabrication.

### Scope and checks

A drawing holds one profile family with local sizes, up to 24 orthogonal spans across elevations, eight outlets, one editable column and one beam plus imported obstacles, and one optional hood and grill station. The site layout is separate from the automatic two-endpoint Duct run and its example beam. Shared room dimensions, inlet section, beam dimensions and rate changes affect both. Beam visibility is independent for each mode. The site outlet follows the duct, independent of the standalone Hood sheets aperture controls.

Supports use the existing spacing calculation on horizontal sections. Vertical supports require separate design. The 3D view shows two nominal rods and a rail at each candidate position. The mounting schedule lists the centre coordinates and nominal drop to the duct underside. Capacity, fasteners, bend takeouts, installation clearances, actual structural attachment points and cooking-system compliance require independent review. Geometry checks use conservative axis-aligned envelopes. Physical objects do not occlude the overlay.

The preliminary total uses nominal centreline metres, including the drop, and applies the project sheet or pipe rates, bend prices, support-set rates, installation allowance and hood plate costs. The grill table is a reference object with no price. Duct and hood blank quantities are shown in m². No fabrication allowance is inferred from screen scale. See [automated cases](../../../tests/duct100.test.ts).

Choose Duct Planner on the KerfMesh homepage. Use **Duct run** for the room layout, **By length** for a measured straight section, **Hood sheets** for canopy panels and **Transition** for parallel rectangular openings. Each mode has its own report. The modes share one study and undo history. The two straight duct modes share their profile and rates. Changing mode retains the room and measurements. Use Estimate to combine a measured run with components. The room route retains its independent estimate.

On phones, select a mode at the top and use **Edit dimensions & rates** to show or hide its settings. **Tools** contains the applicable presets, room import, CSV and report actions. The 2D route shows individual span lengths below the plan. **Place in camera** starts with a support check and an explicit start button on compatible devices.

## 3D preview and live placement

Select **3D preview** and drag to orbit, slide two fingers to pan, or pinch to zoom. Twist to turn the view around the vertical axis. These gestures work on a sheet run, a route or the open canopy. Top and Below expose the cutout. The 3D skin uses the dimensions behind the drawings. Round openings use 64 display edges. Estimates use exact circles. Routing shows nominal quarter bends where space permits, plus candidate suspension positions for clear routes. The display radius is at most 1.25 times section width, capped at 40% of each adjacent leg. Tight corners omit the sweep. All radii and support symbols are illustrative. The route solver and quotation retain the original centreline.

**Touch controls in the camera preview**. Drag one finger to rotate the 3D model. Slide two fingers together to reposition it, pinch or spread to zoom around their midpoint, and twist to turn the overlay on screen. These gestures also work on a room photo. Choose **Move** for one-finger movement or **Reset** for the initial view. Tap **Unpin view** before adjusting a pinned model. View changes leave dimensions and project coordinates intact.

**Return to a pinned view without AR**. Align the model in live video. Include several distinct stationary details across the frame, such as shelves, door frames or a sign. Hold still, tap **Pin this view** and wait for **View matched**. During a brief interruption, **Checking view** holds the last alignment for about half a second. Longer losses hide the overlay until the view matches again. Aim back from approximately the same spot and pause. KerfMesh shows the model again when it recognises the original view. Tap **Unpin view** to adjust the alignment or choose a different wall.

Matching estimates screen position, tilt and scale. Large viewpoint changes, blank surfaces, repeating tiles, moving objects and lighting changes can prevent a match or cause misalignment. Check the position visually. No physical depth, hidden surfaces or true 3D camera pose are inferred. The pin is local to this open live preview and clears when the camera stops, the view size changes or the preview closes. No video or reference features enter the project file.

**Using a phone without AR**. Allow camera access when prompted. If playback needs a gesture, tap **Play video**. Use **Retry camera** after changing permissions or closing a competing app. If an in-app browser blocks video, save the drawing before switching. Try **Open in new tab**, or choose **Copy link** and paste it into Chrome or Safari. A page that forbids the camera can still offer the system photo picker. The link opens the planner without unsaved edits. Reopen your saved project to continue.

**Take photo** or **Choose photo** lets you align the 3D preview manually over a still image when live video is unavailable. The picker accepts JPEG, PNG or WebP up to 20 MB. Images are temporary and stay out of project files. Use **Remove photo** to clear the backdrop or **Start camera** to replace it with live video. Enter real measurements by hand. Zoom and drag only change the preview. Use a live stream to pin a view.

**Normal camera** opens automatically after Preview in camera or Place in camera when tracking is unavailable. It is also selectable on an AR device. The preview uses the same solid as 3D preview, including routes, straight sections, hoods and transitions. Select Enter a straight length to switch to By length. Edit the length in metres and section in millimetres. The project updates through the existing Inputs history, including the section estimate. Undo restores earlier values. Keep using Section for the profile and Rates for the price basis.

Select Move to position the model with one finger. Rotate is the default. Use the curved arrows to match an inclined run and + or − to scale the view. Reset restores alignment. Without a pin, realign after moving the phone. This mode has no surface detection, world lock or camera-derived measurements. Stop camera leaves the manual editor available. If camera permission is denied, continue on a neutral background.

**Standalone tracked AR** is an experimental straight-run tool in **Duct run** and **By length**. It does not position the complete routed design. Choose the profile in Section. Set surface clearance in Duct run → Route. On a supported device open Preview in camera, read the dimensions, then tap Start live camera. The session needs immersive WebXR, hit testing, a DOM overlay and WebGL2. Other devices retain manual entry and a rotatable preview with a software fallback.

1. Hold the centre mark steady on a wall or the underside of a ceiling. Confirm the detected surface and tap **Mark start**.
2. Aim at the other end on the same flat surface. Review the green preview, then tap **Place section**. Walk around it, look away and return. Undo removes the pending start first or the last placed section. Add up to 24 sections with the same profile and clearance.
3. **Finish** offers the sum of straight lengths. Verify it independently, then accept it in By length or discard it. Only that accepted length and the mode enter the study, in a single undoable edit. Cancel, interruption or switching workspaces discards the transient geometry. No photos, room map or tracking poses are written into the study.

The tool projects the second mark onto the first surface and offsets the centreline by the gap plus half the normal size. A wall uses width normal to the wall, a ceiling uses height normal to the ceiling. A difference of over 60 mm from the plane, incompatible normals, floor hits and projected spans outside 0.1–15 m are rejected. These are input filters, not accuracy guarantees. Keep your path clear and check dimensions on site.

[Automated checks](../../../tests/duct95.test.ts) exercise pose-only rendering, missing poses, two views, session cleanup, dimensions, mesh area and undo. Real hardware validation is pending. Physical objects do not occlude the preview. No persistence across camera sessions, automatic reconnection, AR-anchored fittings or in-camera support checks are included. The [AR1 protocol](HOOD_CANOPY.md#live-3d-camera-placement) remains open.

## Measure and sketch

For **By length**, enter one length in metres. Check **Section** before accepting the estimate. Length alone cannot determine the diameter or side dimensions. Purchased pipe shows its elevation. Sheet shows its unrolled rectangle with nominal fold lines and one combined seam. Waste applies to material only. There are no elbows or hangers in this mode. Five metres of 300 × 200 mm sheet with a 25 mm seam at ₹800/m² costs ₹4,100 before installation.

For **Hood sheets**, enter rim length and vertical height in mm. Read the dimensioned front, right and plan views. Choose **Flat panels** to see true sheet heights, left and right edge lengths, top insets, outlet cut and cost. CSV lists the five faces. The JSON report includes the opening coordinates and the input settings.

* **Shape** starts with 1200 mm depth. Automatic sizing sets each end inset to the lesser of 300 mm and one sixth of length rounded down to mm. Total depth reduction is the lesser of 400 mm and one third of depth rounded down to mm. Wall keeps the back flush. Island splits the reduction equally. Box has no taper. Switch to Custom to edit from the displayed top size.
* **Outlet** starts with a centred rectangle limited to half the top dimensions, up to 400 × 300 mm. Wall shifts this towards the front by the smaller of 50 mm and one sixteenth of top depth. A manual rectangle or circle must remain entirely within the top. Positive offsets move right and towards the front. None leaves the top solid. Confirm these template choices against field measurements.
* **Sheet** prices gross faces including the cutout offcut, plus extra stock. Net skin excludes the opening. The material name is a label. Set actual thickness, density and supplier rate. No allowances for seams, bends, flanges, nesting scrap, internal components, installation or tax are implicit.

In [H1](HOOD_CANOPY.md) the 2700 mm rim and 400 mm rise give a front sheet height of 565.69 mm. Each end develops to 500 mm. The five panels total 4.997645 m² gross and 4.877645 m² net after the 0.12 m² opening. At the sample ₹800/m² that gives ₹3,998.12 with zero extra. See [numerical and history checks](../../../tests/duct94.test.ts). These are estimating dimensions. Validate a shop pattern separately.

## Transition and panel drawings

In **Transition**, enter inlet width and depth, outlet width and depth, and axial length in mm. Choose **Free** in both Alignment controls for two signed centre offsets, positive right and towards the back. Each pair of openings must be rectangular, parallel and untwisted. Use **Copy end sizes** to take one snapshot of a rectangular hood outlet and a square or rectangular duct. This copies sizes only. Length and alignment remain editable. Later changes to either source require another explicit copy.

For a straight edge choose **Left**, **Right**, **Front** or **Back** below the elevations. Lock one face on each axis. Selecting an opposing face replaces the active constraint on that axis. Centre puts the centres on the same axis. Free retains the current position. Undo restores the previous pair. Width and depth offsets recalculate on resize.

The T1 example narrows from 600 × 300 to 400 × 300 in 500 mm. Centred sides develop to 509.90 mm. Left alignment moves the outlet 100 mm left. The left sheet develops to 500 mm and the right to 538.52 mm. Right alignment mirrors them. Either costs ₹649.24 at the sample rate. The four faces share the Hood sheets rate card. The 3D preview stays open at both ends.

Use **Panel SVG** or **Panel DXF** to save the nominal developments with the existing account controls. The common drawing exporter writes millimetres and uses separate profile, cutout and notes layers in DXF. Views look at each outside face. The hood top has its back edge above the front. Negative insets extend beyond an edge. The diagram spaces panels apart for review and does not nest them. No tabs, bends, kerf, seams or fabrication approval. Check scale and units in the receiving tool before use.

[Focused checks](../../../tests/duct96.test.ts) cover T1, independent face area from the 3D mesh, negative offsets, a released lock, copy eligibility, reopening, circular cut entities and units. External CAD import and shop reconciliation are pending.

## Exhaust estimate

Select **Estimate → Scope**. By length uses the actual single-run length, including a length accepted from the camera. Pipe + sheet uses two separately measured spans. No run lets you estimate components alone. Add a canopy and an independent rectangular fitting as needed. The Estimate does not include the room route or its supports and elbows. No connection, service suitability or flow verification is implied.

* Under **Mixed run**, set the sheet shape, both spans and the amount of each span occupied by the purchased round-to-rectangular adapter. Enter zero takeout for net measurements. At least 1 mm of each straight must remain. The round adapter is one purchased item. The optional developed rectangular fitting is additional and never substitutes for it.
* **Section** and **Rates** share the current run inputs. Installation uses net straight metres. Material waste applies to purchased metres and developed area only. Hood and transition use their own shared Sheet settings. Known mass excludes the purchased adapter.
* Under **Charges**, labour and delivery increase the base once. Discount reduces that sum, contingency applies to the remainder, then tax applies to the adjusted amount. Percentages support two decimal places. All rates are local examples, with no tax assumed. An empty selection or missing positive material or fitting rate withholds the total.
* **Export CSV** lists each component, its quantity, billable unit, rate, amount, adjustments and total. **Export report** includes the inputs. Verify the draft before issuing a quotation. No supplier or customer receives anything automatically.

**Try a mixed example** sets a 2 m purchased pipe at ₹900/m, a 3 m square duct with 300 mm sides, no seam, ₹800/m² sheet and one ₹450 adapter. The areas and costs give 3.6 m² of sheet and ₹5,130 total. Add the default H1 canopy for ₹9,128.12. Undo restores each previous choice. See [estimate checks](../../../tests/duct97.test.ts).

## Quantity and drawing audit

Run `node --import tsx scripts/duct-audit.mjs 50000` for deterministic generated checks. The [audit](../../../scripts/duct-audit.mjs) reads the exported DXF line and circle groups independently, computes the displayed triangle areas with the known regular-polygon correction for circular openings, and compares the charged mixed quantities to integer mm and mm² calculations. It checks allocation totals on every case. The [boundary tests](../../../tests/duct98.test.ts) cover exact stock multiples and half-paisa arithmetic.

The 50,000-case run covered 225,000 faces and 6,250 round openings. Maximum area differences were below 0.0000002 m² for DXF and 0.000015 m² for corrected display meshes. This is internal numerical verification. Receiving CAD compatibility, supplier prices and fabrication fit need independent review.

## Validation on 25 December 2026

[KerfMesh v98](https://github.com/KerfMesh/KerfMesh-/commit/0801a8eea7d9769996e877a02cc6a92f77a0f3e0) opened at the public root with Duct run selected. The plan showed 1.201, 5 and 1.201 m, totalling 7.402 m. The build completed with zero Svelte diagnostics and passed the SDK packaging and smoke checks. Interior entry size was 30,361 bytes compressed, within its 30 KiB limit. The focused run passed 145 tests. The scheduled full regression was outside this run.

The [workspace exercise](../../../scripts/workspace-soak.mjs) used synthetic projects, two study views, undo and redo, checkpoint recovery, reopen and cleanup. Each cycle included Interior, Cabinet and Duct. The runs overlapped in time. Each started with the indicated revision.

| Starting revision | Duration in seconds | Cycles | Project checks | Longest cycle |
| --- | ---: | ---: | ---: | ---: |
| [v94](https://github.com/KerfMesh/KerfMesh-/commit/62796c08d11ca814a65704f3872a73bb9eb9be50) including hood and straight modes | 3078 | 615 | 1845 | 421 ms |
| v98 including transition and mixed estimates | 1450 | 483 | 1449 | 246 ms |

Both processes exited successfully. The 3,294 checks included 1,098 Duct reopen comparisons. The isolated storage was empty after each project. These are repeated lifecycle tests, with no customer data or production saves.

An offscreen Mesa OpenGL ES 3.2 check compiled the [spatial shaders](../../sdk/spatial.ts) and rendered the application meshes in 1,288 synthetic views. Cases included wall and ceiling runs, a hood, a rectangular fitting and the sample route. Each disappeared when the virtual camera turned away, returned to the same pixels at its original pose and occupied fewer pixels at greater distance. The browser test used the software fallback. Physical camera alignment, drift, occlusion and saved room relocalisation remain open.

## Room layout

**Planned extension** · [Hood and canopy design](HOOD_CANOPY.md) covers [live 3D pipe placement on walls and ceilings](HOOD_CANOPY.md#live-3d-camera-placement), canopy sizing, offset fittings, network calculations, costing and shop drawings. See the [delivery roadmap](../../../ROADMAP.md#duct-planner). The following sections describe the current preview.

Open **Apps → Duct Planner**. The sample places a 250 mm duct at 2.45 m in a 6 × 4 × 3 m room. The 400 × 2000 mm beam drops 650 mm. The direct run intersects it. Two 90° bends give a 7.402 m centreline with a 75 mm clearance band and a further millimetre of separation. Lower the run or move an endpoint to compare alternatives.

Import a local .kmspace file to use room dimensions, cut geometry and conservative furniture bounds. Import sets example endpoints and preserves the selected section. Check its clearance before import. The sample beam is disabled. Detach removes snapshot constraints and obstacles but retains dimensions. Import is undoable and independent of later room edits. Save the result as .kmduct and reopen it from Apps. The v5 project limit remains 64 KB. V4 retains the transition dimensions and locks. V3 opens with the same hood, length, task and room. V2 files retain the profile and price inputs. Existing v1 files open as round sheet with their previous diameter, thickness and rates.

The solver considers level paths with up to two elbows. It checks bounding volumes along the centreline. A blocked result only establishes that no candidate cleared. Flexible ducts, branches, penetrations, detailed fitting geometry, supports carrying actual loads and jurisdiction-specific approvals remain open. Sheet mass uses an example density of 7850 kg/m³ and a longitudinal seam. Blank lengths are centreline allowances. Check actual bend takeouts and connections separately.

Loss uses constant Darcy friction and local K coefficients. The illustrative fan curve uses shutoff pressure times one minus the squared ratio of flow to free flow. Diameter candidates depend only on a speed target. This model excludes leakage, transitions, elevation changes and networks. Estimates carry no regulatory or fabrication approval.

[Tests](../../../tests/studies72.test.ts) cover room transfer, beam routes, blockages, pressure terms and a reference fan intersection.

## Pipe and sheet pricing

Choose **Straight run** for a 5 m example in the initial room. Adjust inlet and outlet coordinates in **Route**, or tap the plan in Set inlet and Set outlet modes. Length follows the routed centreline, including detours. Each study has one profile and material.

| Section | Quantity | Price input |
| --- | --- | --- |
| Round pipe | Purchased length in metres. Enter the supplier mass per metre separately for support weight. | ₹/m |
| Round sheet | Circumference plus total seam, multiplied by length | ₹/m² or ₹/kg |
| Square sheet | Four times the side plus total seam, multiplied by length | ₹/m² or ₹/kg |
| Rectangular sheet | Twice the sum of width and height plus total seam, multiplied by length | ₹/m² or ₹/kg |

Use **Section** to set size, material label and thickness or pipe mass. **Rates** controls density and pricing. Changing a label leaves the physical properties and rates unchanged. Verify them against the supplier. For sheet mass use net m² × thickness in metres × density in kg/m³. The shared estimator converts ₹/kg into a rate per m² rounded to paise. Extra stock increases only the material purchase. Elbows and supports are priced individually. Optional installation uses the centreline length before waste. **Export estimate CSV** gives the cost breakdown. **Export CSV** gives quantities by segment. A blocked route or support withholds the estimate.

The [regression cases](../../../tests/duct93.test.ts) use example rates only. With 300 × 200 mm sheet duct, 25 mm combined seam and no waste, 5 m consumes 5.125 m². At ₹800/m² plus three ₹300 supports the estimate is ₹5,000. A square 300 mm section needs 6.125 m². At ₹900/m, 5 m of purchased pipe plus the same supports costs ₹5,400. Taxes, machine-specific allowances and exact fabrication lengths are outside this estimate.

Plan width and vertical clearance follow separate dimensions. Rectangular flow uses nominal width × height and hydraulic diameter 2wh/(w+h). Verify clear sizes, insulation, fitting coefficients and actual fan data independently. Nominal wall thickness is used in the mass estimate only.

## Ceiling support review

Each section starts with the number of supports required by Max spacing, centred in equal tributary lengths. The vertical lines from the top of the duct to the ceiling are checked against bounding boxes expanded by Clearance. Where needed the planner tries one through eight additional positions per section, redistributing all positions evenly on every trial. The first clear candidate updates the quote. A failure preserves the original conflicts for review and blocks the estimate and schedule download.

Choose Lower run in a fresh project. Three drops would put one inside the beam. Expect four drops, each carrying the estimated straight sheet weight of 1.25 m of duct. Set the beam width to 6 m and expect the ceiling check to fail despite a clear duct path. Export support schedule records section and drop index, room coordinates, drop distance, tributary length and nominal straight steel weight in newtons. Fittings, insulation, brackets, anchor geometry, ceiling capacity, load combinations and approved spacing rules require separate review.

## Local exhaust references and fittings

**Elbow schedule** identifies the adjoining straights, centre, bore, angle, coefficient and pressure loss for each turn. Change the route and compare the new fitting losses with the pressure balance. Save and reopen to regenerate the schedule. Both the fitting list and the following versioned comparison tables are included in the JSON report.

- [England Approved Document F, volume 1, 2021, Table 1.1](https://assets.publishing.service.gov.uk/media/61deba42d3bf7f054fcc243d/ADF1.pdf#page=16) covers five intermittent extract cases in L/s.
- [2021 IRC Table M1505.4.4](https://codes.iccsafe.org/content/IRC2021V3.0/chapter-15-exhaust-systems) covers four intermittent or continuous cases in cfm. Bath and toilet rows require separate fan listing evidence.

[Tests](../../../tests/engineering84.test.ts) check the published values, conversions, threshold equality, margins, unsupported routes, missing fan data and the separate listing requirement. Compare the applicable row with both demand and operating flow. A missing fan point or unresolved support prevents a positive comparison. These editions are explicit references only. They do not establish local adoption, measured performance, current law, Indian requirements or installation approval.
