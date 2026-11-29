# Editing Sensing Altadena research content

Edit only the `researchSections` array on `sensing_altadena` in `manifest.json`.
The six numbered sections are already defined. `showEmptyResearchSections` is
currently `true` on Sensing Altadena so empty sections show their headings while
editing. Set it to `false` to hide empty sections again. The existing status and sidebar still
come from the project's `year`, `status`, and `metadata` properties.

Each section accepts:

- `text`: plain text; use `\n\n` for paragraph spacing.
- `media`: ordered objects with `type`, `src`, and optional `alt` and `caption`.
  Supported types are `image`, `video`, `youtube`, and `pdf`. Use paths from the
  site root, such as `assets/images/fire.png`, or a supplied HTTPS URL.
- `useProjectMedia`: reuses the existing main project media without duplicating
  its content in the manifest. Currently enabled only for the overview.

Section 03 also accepts `dataset`:

- `introduction`: supplied dataset introduction.
- `csv`: path to an uploaded UTF-8 CSV whose first row contains column headings.
- `fullDatasetUrl`: optional full dataset link; otherwise the CSV path is used.
- `source`: supplied source information.
- `methodology`: supplied collection methodology.

The table searches all cells, sorts by clicking column headings, and displays
25 rows per page. Quoted fields, escaped quotes, and multiline cells are supported.
Only upload data intended for public display; CSV contents are served to visitors.

Section 06 accepts `visualization`:

- `src`: path or URL of the supplied HTML visualization.
- `title`: accessible iframe title; defaults to the section heading.
- `caption`: optional supplied caption.

HTML runs in an iframe with scripts and same-origin access enabled to support
its own data and assets. Use trusted project HTML. Fullscreen is offered when
supported; opening the visualization in a new tab is always available. External
sites must permit iframe embedding.

No descriptions or research results are generated automatically. Changing these
sections affects only the Sensing Altadena detail page, not its gallery cards or
preview media.
