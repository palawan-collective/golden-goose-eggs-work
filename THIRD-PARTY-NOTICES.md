# Third-party notices

## Map data and road geometry

San Vicente map tiles and the road shape of the jeepney and shuttle lines come
from [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors,
available under the Open Data Commons Open Database License (ODbL) 1.0. The
route shapes were computed once with the OSRM demo server
(`router.project-osrm.org`) and are stored in `public/site/transport-model.js`
as data, not fetched at runtime. The map keeps the required
"© OpenStreetMap contributors" credit, and the Getting around sheet footers
say where the road lines come from. Anybody re-publishing this data must keep
the same attribution.

## Lucide icons

The inline icon set in `public/site/app-map-explore-today.js` (`LUCIDE_ICONS`, `EXTRA_ICONS` and
`LUCIDE_MORE_ICONS`) is taken from [Lucide](https://lucide.dev). The shape data
was copied from the `lucide-static` package and stripped to the inner SVG
markup, so the icons are redistributed as part of this repository rather than
installed as a dependency. The notices below therefore apply to this project.

### ISC License

Copyright (c) 2026 Lucide Icons and Contributors

Permission to use, copy, modify, and/or distribute this software for any
purpose with or without fee is hereby granted, provided that the above
copyright notice and this permission notice appear in all copies.

THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES
WITH REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF
MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR ANY
SPECIAL, DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES
WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER IN AN
ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF
OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THIS SOFTWARE.

### Feather-derived icons (MIT)

The following Lucide icons are derived from the Feather project and are
therefore under the MIT licence below. Icons used in this project that appear
in this list include: `alert-triangle` (shipped as `triangle-alert`),
`arrow-left`, `arrow-right`, `arrow-up-left`, `arrow-up-right`, `calendar`,
`check`, `chevron-down`, `chevron-right`, `clock`, `compass`, `external-link`,
`info`, `key`, `link`, `moon`, `music`, `navigation`, `plus`, `search`,
`shopping-bag`, `target`, `trash-2`, `upload`, `x`.

> The MIT License (MIT) (for the icons listed above)
>
> Copyright (c) 2013-present Cole Bemis
>
> Permission is hereby granted, free of charge, to any person obtaining a copy
> of this software and associated documentation files (the "Software"), to deal
> in the Software without restriction, including without limitation the rights
> to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
> copies of the Software, and to permit persons to whom the Software is
> furnished to do so, subject to the following conditions:
>
> The above copyright notice and this permission notice shall be included in all
> copies or substantial portions of the Software.
>
> THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
> IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
> FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
> AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
> LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
> OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
> SOFTWARE.
