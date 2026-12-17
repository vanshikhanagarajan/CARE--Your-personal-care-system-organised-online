# CARE data sources and operations

## Phase 6 evidence

Use the local PRODUCT_VERIFICATION.md report (excluded from Git, see [publication scope](README.md#publication-scope)) for the active selection. The original seed provides identity. scripts/product-evidence.json and scripts/reviewed-variants.json supply review inputs. Run node --env-file=.env.local scripts/verify-demo.mjs to compare identities. scripts/phase6.mjs checks upstream evidence and regenerates the report even in preview mode. Review changes before adding --apply to write to Supabase. Keep server secrets local. Avoid rerunning the legacy importer.

Hosted checks found 16 original lists, 161 distinct linked ingredient IDs, 127 with function data and 15 distinct PubChem CIDs. PUG REST enrichment uses exact synonyms and independent identifier checks. The EU glossary supports names. The [historical Commission inventory](https://publications.europa.eu/resource/cellar/db30de80-11f8-4358-b1d6-e38d6cf96625.0005.03/DOC_1) supplies historical functions only. No live CosIng integration or current regulatory determination is claimed.

All nine image links credit Open Beauty Facts contributors. Preserve attribution, licence and share-alike obligations when reusing photos and review database rights separately. Brand and retail listings are evidence only. No permission to republish their photos or bulk redistribute their content is assumed.

## Historical demo selection before review

The active selection comes from supabase/seeds/demo_30.sql. All 30 owner-supplied variants are pending verification. No previous barcode, ingredient list, photo or provenance was transferred. The earlier products remain searchable by name and barcode. The import instructions and counts below document the earlier selection. Do not run the legacy importer to maintain the current demo. Use scripts/verify-demo.mjs with Node and --env-file=.env.local for a read-only comparison with the approved seed.

## Phase 4 catalogue and Phase 5 shelf

The hosted selection contains six products in each of the five CARE categories. See CATALOGUE_VERIFICATION.md for all 30 records and products_seed_30.json for the export. The original REFERENCE CSV is unchanged. The first run linked the existing NIVEA Creme and added 29 products. Two subsequent runs each skipped all 30. No account receives these automatically.

### Reproduce the import

Apply migration 004 once after 003 in a new environment. Both are already applied to the current project. From PowerShell at the workspace root run the first line to validate without writing or the second to import and regenerate both reports.

```powershell
.\.tools\node-v24.24.0-win-x64\node.exe --env-file=.env.local scripts/import-catalogue.mjs
.\.tools\node-v24.24.0-win-x64\node.exe --env-file=.env.local scripts/import-catalogue.mjs --apply
```

scripts/selection.mjs holds curated identifiers and classifications. Candidates were selected from Open Beauty Facts [country-filtered searches](https://openfoodfacts.github.io/documentation/docs/Product-Opener/v2/search/get-search/) and keyword results. Every run retrieves the barcode records, validates checksums, required data and category balance, and checks labels against the official EU annex. Existing ingredient text changes require review. This importer targets the selected cosmetic products, not accessories. For a non-cosmetic accessory set ingredient_applicability to not_applicable only with source evidence and record materials and instructions where supplied.

The JSON is a local derivative of Open Beauty Facts data under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/), individual contents DbCL, with CARE classifications and matched EU label names. It contains image links, no packaged images, no personal data and no compound synonym dataset. Preserve the embedded attribution and the source notices below. Review release obligations before public distribution. Source checked means cross-checked against the community record. It does not mean manufacturer verified. India is a source market tag on 29 products. The existing NIVEA Creme lists Morocco. No current retail availability is inferred. Six records have a size and one has a generic description. No reliable manufacturer instructions were available. All selected items had ingredient text. No hygiene accessory was selected.

Two classifications, toner and tooth powder, are refinements in src/lib/subcategories.ts and the export. Their stored category slugs remain their primary categories. All other selected products use the database subcategory directly.

### Ingredient evidence

632 product-to-label links contain 338 distinct case and whitespace normalized label strings. Exact glossary matching resolved 501 occurrences to 235 unique stored names. 131 occurrences remain unresolved. All original labels remain available. Product order is not a concentration estimate. No full CosIng functions dataset was imported. The UI displays functions when reference records supply them.

Three matches use independent CAS checks against the NIST Chemistry WebBook for [glycerin](https://webbook.nist.gov/cgi/cbook.cgi?ID=C56815), [citric acid](https://webbook.nist.gov/cgi/cbook.cgi?ID=C77929) and [sodium chloride](https://webbook.nist.gov/cgi/cbook.cgi?ID=C7647145), plus an exact PubChem name and CAS synonym, single CID and InChIKey. See PubChem [753](https://pubchem.ncbi.nlm.nih.gov/compound/753), [311](https://pubchem.ncbi.nlm.nih.gov/compound/311) and [5234](https://pubchem.ncbi.nlm.nih.gov/compound/5234). NIST Standard Reference Data has separate [rights](https://www.nist.gov/copyrights-disclaimers). Only identifier checks with source links were used. No NIST data tables were copied. PubChem synonyms were used for matching and omitted from this import's stored compound details and export.

### Scanner and demo account

Open http://localhost:3000/shelf while signed in. Select Load demo shelf, then Add all 30. This development-only server action uses the authenticated account and keeps existing entries. Remove an individual item with Remove and Confirm removal. No personal shelf entry is shared with the catalogue.

Use Scan barcode and allow camera access. The [ZXing browser reader](https://github.com/zxing-js/browser) uses a local video stream with the rear camera preferred. The underlying [JS library](https://github.com/zxing-js/library) is in maintenance mode. EAN-13 reading preserves UPC-A's leading zero and lookup checks the 12-digit equivalent. The reader accepts retail numeric results of 8–14 digits. Frames stay on the device. Confirm and add is required after scanning. Close camera releases the stream. Use the Barcode field and Look up if camera permission is unavailable. Camera access requires a [secure context](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia). Localhost works on the same device. Use HTTPS for deployment or a phone accessing another machine. A plain HTTP LAN IP is insufficient.

scripts/shelf-browser.mjs is an explicit Chrome integration test using two temporary Supabase accounts. Run with Node and --env-file=.env.local against the local development server. Simulated video, denied permission, leading-zero input, manual entry, filters, CRUD, persistence, duplicate protection, isolation and demo loading passed. A physical camera and real packaging still need manual testing.

## Access and separation

All GET routes below are under /api/catalogue and validate the Supabase session server-side. Use a signed-in CARE browser. Responses are private and non-cacheable. A success contains data. Errors contain error and an HTTP status (400 invalid input, 401 login required, 404 missing product, 422 incomplete barcode record, 429 limit, 502 upstream failure, 503 unavailable configuration/database/provider, 504 timeout).

| GET path | Behaviour |
| --- | --- |
| /search?q=creme&brand=NIVEA | Name keywords and/or brand, up to 20. Returns local hits first. |
| /barcode/42164104 | Exact local text barcode first, then external lookup. |
| /products/{uuid} | Stored product, market tags, image link, source records and ordered labels. |
| /products/{uuid}/ingredients | Raw text, availability, label order, resolved names and provenance. |
| /ingredients?name=GLYCERIN | Canonical or unique alias match and compound status. An unmatched candidate is not a confirmed identity. |

In development, run these from PowerShell in CARE. The inspector retrieves live data directly without storing it. Replace node with .\.tools\node-v24.24.0-win-x64\node.exe if it is not on PATH.

```powershell
node --env-file=.env.local scripts/inspect.mjs barcode 42164104
node --env-file=.env.local scripts/inspect.mjs search creme NIVEA
node --env-file=.env.local scripts/inspect.mjs ingredient glycerin
node --env-file=.env.local scripts/catalogue-test.mjs
```

Authentication and profile data stay separate. External requests contain only explicit lookup terms or barcodes and provider identification. Never send entire user profiles or shelf lists. No shelf or routine writes occur. Avoid logging lookup URLs in production. Only a verified account can trigger the server's fixed import paths. A trusted operator may run the CLI imports. No client-supplied product payload is accepted. Catalogue rows remain read-only for ordinary users. The server writer has a powerful key and must never be imported into browser code.

## Hosted setup

1. Apply supabase/migrations/202612170003_catalogue.sql once in Supabase SQL Editor after migrations 001 and 002. The publishable and secret application keys cannot run DDL. No reference schema or CSV import.
2. Keep the two existing public Supabase settings. Set SUPABASE_SECRET_KEY from Settings → API Keys → Secret keys and OPEN_BEAUTY_FACTS_USER_AGENT to CARE/0.1 (your contact email) in .env.local only. The email is sent to Open Beauty Facts for API identification. The server formats the header and fails closed without a contact. Never use a NEXT_PUBLIC_ prefix for either. Restart if configuration changes are not picked up.
3. The optional hosted check below imports one EU glossary entry and looks up one real barcode, which is stored on a miss. It uses service-role access for catalogue verification only. It does not test an end-user login.

```powershell
node --env-file=.env.local --conditions=react-server scripts/hosted-catalogue.mjs
```

## Open Beauty Facts

[Product Opener API](https://openfoodfacts.github.io/documentation/docs/Product-Opener/api/) · [Barcode](https://openfoodfacts.github.io/documentation/docs/Product-Opener/v2/products/get-product-by-code/) · [Search limitations](https://openfoodfacts.github.io/openfoodfacts-server/api/ref-cheatsheet/) · [Open Beauty Facts data and terms](https://world.openbeautyfacts.org/data)

The server uses https://world.openbeautyfacts.org/api/v2/product/{code}.json with selected fields. For keyword search, the shared API documents the legacy /cgi/search.pl endpoint with search_terms, action=process, search_simple=1 and json=1. V2 does not provide plain-text search. Legacy search may change. CARE filters name and brand after retrieval. No search-as-you-type. Reads require identification, no contributor login.

Preserve digit strings and original ingredient text. Structured text entries take precedence, with a conservative separator parser as fallback. Nested punctuation and numerical locants are retained where possible. Order does not establish concentration. Unresolved labels remain in product_ingredients with null ingredient_id. Missing names are rejected. Missing markets, ingredient lists, images and uncertain category tags stay empty or null. Category matches are heuristics, not source classifications. Images are links only. This community database may be outdated or incomplete, including for local reformulations. A database hit is not refreshed automatically. The first saved record wins, including when partial.

Attribute **Open Beauty Facts contributors** with a link to the product and [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Individual contents use [DbCL](https://opendatacommons.org/licenses/dbcl/1-0/). Images require separate [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) credit, change notices and compatible sharing, with possible third-party packaging rights. Before public use, review the obligation to offer the adapted database or changes under ODbL and keep notices accessible. Do not publish a combined export unless all source terms are compatible. Separate provenance tables alone do not waive share-alike. Keep private user records outside any release.

## PubChem

[PUG REST tutorial](https://pubchem.ncbi.nlm.nih.gov/docs/pug-rest-tutorial) · [Usage limits](https://pubchem.ncbi.nlm.nih.gov/docs/dynamic-request-throttling) · [Data sources](https://pubchem.ncbi.nlm.nih.gov/sources/) · [Licensing](https://pubchem.ncbi.nlm.nih.gov/docs/downloads) · [Citations](https://pubchem.ncbi.nlm.nih.gov/docs/citation-guidelines)

Use https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/ with name/{name}/cids/JSON, cid/{cid}/property/IUPACName,MolecularFormula,MolecularWeight,InChI,InChIKey/JSON and cid/{cid}/synonyms/JSON. Multiple CIDs stay ambiguous. Common mixture, extract, polymer and fragrance patterns are skipped. Only a single CID with a matching canonical synonym, independently stored CAS synonym and InChIKey qualifies for storage. No indiscriminate synonym-to-alias import. A CID alone is insufficient. There is no safety score. Cite NCBI PubChem, CID, record URL and retrieval date. Contributor licensing varies. Check original rights before reusing or redistributing synonyms and annotations.

The server has a five-minute, 128-entry per-process request cache, shared in-flight requests, 12-second timeouts, and rolling limits of 90 barcode and 9 search requests per minute, plus 4 PubChem requests per second and 200 per minute. Busy responses fail without retry storms. The local API caps authenticated traffic at 120 requests per minute per process. Use a shared limiter before multi-worker deployment behind one IP. Process restarts clear these counters.

## European Commission and INCI

[CosIng](https://ec.europa.eu/growth/tools-databases/cosing/) · [Commission glossary](https://single-market-economy.ec.europa.eu/sectors/cosmetics/cosmetic-ingredient-database/cosing-glossary-ingredients_en) · [Decision (EU) 2025/1175](https://eur-lex.europa.eu/eli/dec_impl/2025/1175/oj/eng) · [Official XHTML](https://publications.europa.eu/resource/cellar/e1a01393-5d26-11f0-a9d0-01aa75ed71a1.0006.03/DOC_1) · [EUR-Lex reuse](https://eur-lex.europa.eu/content/legal-notice/legal-notice.html?locale=en) · [Commission rights notice](https://commission.europa.eu/legal-notice_en)

The official numbered EU label glossary is accessible through the Publications Office. The direct EUR-Lex HTML request returned 202 without content. CARE extracts names and entry references from the official annex and normalizes whitespace. Credit the European Union and decision, preserve dates and references, identify modifications, and verify third-party exceptions. The original Official Journal controls. The Commission's general CC BY 4.0 policy for its own content does not automatically license third-party nomenclature. A glossary entry supports a label name in the existing inci_name field, not certification of an INCI assignment or regulatory approval.

No supported public full CosIng inventory API or licensed bulk file with all requested metadata was verified. No internal endpoints are used. INCI is nomenclature. For legitimately obtained reference records, supply a UTF-8 JSON array outside version control. Each object requires inci_name, source, origin (URL), source_url, retrieved_at (ISO timestamp with offset) and license. Optional strings are common_name, cas_number and ec_number. Optional arrays of strings are aliases, functions and regulatory_references. Include only documented synonyms, review name collisions and rights first. Imports attach provenance, update exact normalized matches, and relink labels. Conflicting aliases remain unresolved. Review conflicting identifiers before import. Imports commit in batches of 200, so an interruption may leave earlier batches committed.

```powershell
node --env-file=.env.local scripts/import-reference.mjs --eu --name=GLYCERIN
node --env-file=.env.local scripts/import-reference.mjs --eu
node --env-file=.env.local scripts/import-reference.mjs "C:\path\to\licensed.json"
```

Dry run is the default. Append --apply only for a reviewed selection. No bulk import, product seeding, safety evaluation or routine generation is part of this verification.

## Historical Phase 3 evidence before the 30-product import

- Open Beauty Facts live reads passed. Barcode 42164104 returned NIVEA Creme with 21 labels. 4005900890504 returned Nivea Soft with no ingredient list. 9999999999994 returned no product. The NIVEA and creme search returned 14 filtered results at test time.
- PubChem returned glycerin CID 753, formula C3H8O3, identifiers and synonyms. It remained a candidate without independent CAS. A 1 ms request deadline produced the expected timeout. The local database test explicitly associated the inspected compound and its glycerol synonym in isolation.
- The EU download validated 30,418 rows including GLYCERIN entry 11096. A selected row was imported in PostgreSQL. Full CosIng remains unavailable to the integration.
- PGlite ran all migrations. The authenticated role was denied catalogue ingestion. Service-role inserts, repeat IDs, ingredient linking, alias lookup, source rows and atomic writes passed. These tests are distinct from hosted Supabase checks.
- Hosted migration 003 passed. The hosted check persisted one reference and one product, verified duplicate handling and checked the database-first path. The PubChem candidate was not promoted.
- scripts/catalogue-browser.mjs passed all five authenticated HTTP routes, invalid inputs (400), unknown barcode (404), logout and signed-out rejection (401). It verified a regular authenticated account could not invoke care_ingest or see other profiles. Run explicitly with Node and --env-file=.env.local on a development project only. It creates and removes its own temporary Supabase account and requires Chrome and localhost:3000.
