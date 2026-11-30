# Sensing Altadena research page

Edit only the `sensing_altadena` record in `manifest.json`. The title, subtitle,
year, ongoing status, sidebar and original fire image asset are preserved.

## Sections

The overview and metadata remain at the top. The overview combines the original
introductory paragraph with the two existing methodology paragraphs, pending
the user’s exact revised text; the standalone methodology section is removed. Group labels identify the current
work and the earlier research without duplicating content.

### Current Research

- Current Prototype: the single interactive visualization, with its existing
  interaction toggle, caption and external launch link.
- 01 / Data Collection: Human Sensors. Dataset description, 10-row preview and
  View Full Dataset link move together. The public CSV and its privacy
  exclusions are unchanged.
### Early Research & Development

- 02 / Field Research: Observing the Aftermath. Scientist and fire_field images.
  The supplied four-paragraph field description appears above the photographs
  and Initial Design Concept diagram.
- 03 / Initial Prototype: Scanning the Invisible. Blender demonstration,
  simulation limitation, and both scientific references stay together.
  The original MOV remains unchanged; the English description is still needed.
- 04 / Research Development: From Physical Traces to Human Observations.
  Existing sensory-observation text remains; the user's transitional description
  can replace it when supplied.
- 05 / Ongoing Research remains hidden until content is supplied.

## Dataset publication

The original Desktop CSV remains outside this repository. The user approved the
reviewed public projection: `assets/data/altadena_human_observations_public.csv`.
It contains 120 records and 13 original columns, excluding speaker, lat, lon,
location_text, and notes. Source links and confidence labels remain, so it is
not anonymous. Both preview and full viewer load this same public CSV.

Do not replace it with the unreviewed raw file. Review future additions before
publishing, retaining the original separately.

The preview displays 10 rows per page and the real total loaded from the CSV.
The full viewer uses the same CSV with search, sortable column headers,
exact-value filters drawn from the actual column values, column visibility,
and 25-row pagination. No sample or invented observations are shipped.

## Media and permissions

The field photograph contains an identifiable person and residential exterior.
Public display permissions should be confirmed before deployment. No deployment
has been performed as part of this edit.

The supplied visualization returned HTTP 200 with no X-Frame-Options or
frame-ancestors restriction in its response headers. Browser interaction still
needs verification when browser access is available. The launch link remains
available independently of embedding.

Research citations are reproduced exactly as supplied. The EarthArXiv link is
labeled Read Preprint; no journal publication or additional findings are claimed.
