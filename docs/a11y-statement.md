# Accessibility statement (draft)

This draft is for Matt Shaw to approve. It is not a published statement.

The web tool aims at WCAG 2.2 level AA. The PDF is real text in English (`en-GB`) and is not claimed as a conformant PDF. The HTML results are the accessible version. The PDF links back through the page the visitor is on.

## What this version includes

* One heading level 1 inside the tool, either in the optional hero or at the top of the tool.
* A progress navigation with `aria-current="step"`.
* Labels on fields, and errors next to the field plus a step summary.
* The postcode is not asked again on the consultation form.
* No SMS code and no cognitive test.
* Pin movement and map pan or zoom have buttons. Roof area can be typed instead of drawn.
* Charts have a data table and a text summary. Series use a solid fill and a hatch, not colour alone.
* Buttons are at least 44 by 44 CSS pixels. Body text is 1rem. Comfortaa is the only typeface.
* Primary buttons are `#52D11E` with `#3C3C3B` text. White on that green is about 2:1, so it is not used for tool text. Body text is `#3C3C3B` on white. Secondary text is `#575756`. `#8D8D8E` is used for borders and chart grid lines.
* The sticky summary sits at the bottom on narrow screens. Fields use `scroll-margin` so the summary is less likely to cover the focused control.
* `prefers-reduced-motion` is respected by not animating the tool.
* The tool sets no timeout and no cookie.
* A polite live region announces when indicative results change.

## Not yet done

Automated axe-core on the WordPress page, and a manual pass with NVDA and Firefox, keyboard only, and 400% zoom, need the staging page. They were not run in this build. Lighthouse was not run. Do not publish this statement until that pass is recorded and Matt approves the wording.
