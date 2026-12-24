# Woodshed

A phone app for learning guitar scales and songs. Plain HTML, CSS and JavaScript with no build step.

- **Scales:** seven scales in every key, shape by shape, with tab, playback and a backing groove to jam over.
- **Songs:** a starter list and similar bands, your own additions, and where you are with each song. Tabs open on Songsterr.
- **Player:** opens Guitar Pro and MusicXML files, with speed, looping and gradual speed-up. Files stay on the phone.

Run it with `python3 -m http.server` and test the scale shapes with `npm test`.
After changing any file, bump `CACHE` in `sw.js` so installed phones update.

Tab display and playback: [alphaTab](https://github.com/CoderLine/alphaTab) (MPL-2.0), with the Bravura music font (OFL) and Sonivox sound bank (Apache-2.0). Licences are in `vendor/alphatab`. Text is set in Geist (OFL).
