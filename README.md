# SKSSF Azaan Timings Generator

Generates the SKSSF Campus Wing Deralakatte "Azaan Timings" poster for December 2026.
Pure HTML, CSS and vanilla JavaScript with the Canvas API. No server, no internet, no external services.

## Use it
1. Open `index.html` in any modern browser (double-click it).
2. Pick a Gregorian date in December 2026. This selects the prayer timings.
3. Type the Hijri date manually. It only appears in the first white box.
4. Press **GENERATE POSTER**, check the preview, then press **DOWNLOAD IMAGE**.

The file downloads as `SKSSF_Azaan_Timings_December_2026.png`, just the poster, with no page elements around it.

## Files
- `index.html`, `style.css`, `script.js`: the app.
- `assets/original-poster.png`: the original poster template (1254 x 1254 px).
- `assets/poster-data.js`: the same poster embedded as base64. The app draws from this copy
  because browsers refuse to export a canvas that used an image loaded from `file://`.
- `assets/Roboto-Bold-subset.ttf` and `assets/font-data.js`: bundled Roboto Bold (SIL OFL), matching the poster's prayer labels.

## Notes
- The poster template is 1254 x 1254 px, so that is the default export size. A 1536 x 1536 export is also available (upscaled, so no extra detail).
- Timetable data lives at the top of `script.js` (`TIMETABLE`). Each row is a range of days, e.g. 01-03, with the exact printed values. Dots become colons, and Fajr and Sunrise are AM, the rest PM.
- The Gregorian box shows the day number by default (the poster already prints "2026 DECEMBER" above it). You can switch it to a full date like 02-12-2026.
- Long Hijri text shrinks automatically to fit the white box.
- The "1443" and the Arabic month name are part of the original poster image and are not changed by the app.

## Changing the template
If you replace the poster, the pixel coordinates for the six bars and two white boxes are at the top of `script.js`
(`BARS`, `PILLS`, `BASE`). Re-create `assets/poster-data.js` from the new image:
`"window.POSTER_DATA_URI=\"data:image/png;base64,...\";"`.
