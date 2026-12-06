# Tech Copilot

Hands-free job log for residential furnace and AC work. It is a phone web app: start a job, talk through what you find, snap a nameplate, ask a question, and leave with notes you can paste onto an invoice.

Live app: <https://jim-avatech.github.io/tech-copilot/>

The field book — accounts, contacts, properties, equipment, jobs, and appointments — lives in IndexedDB on the device. Copilot logs hang off the job. The tables are documented in [docs/data-model.md](docs/data-model.md) so they can move to Postgres later. Settings can export or import the whole book, and reset the built-in demo customers. A v1 copilot-only job list is imported once and kept.

## On a phone

1. Open the URL in Safari or Chrome. Add it to the Home Screen if you want it full screen.
2. **Today** lists the day's appointments. Tap **Start** to open the copilot for that visit. **Unscheduled job** and **Try a demo job** are still there.
3. Optional: Settings → paste a free [Gemini API key](https://aistudio.google.com/apikey). The key never leaves this browser. Free-tier requests may be used by Google, so try it on non-customer jobs first.
4. Say readings out loud (temperatures, pressures, amps, volts, superheat, subcool, static, flame microamps). The log keeps the raw transcript and a structured timeline.
5. Tap **Nameplate** and photograph the data plate. Specs, typical failure points, and a checklist show up. Anything inferred is marked **Interpreted**. The unit is saved on that property.
6. Ask a short question (“what should flame current be”, “what’s the next step”). The answer is on screen and spoken.
7. **End** builds the summary. Copy, share, or export. The job stays on the customer's account.

Customers is searchable by name, phone, or address. Schedule is a day or week list.

**Try a demo job** plays a scripted no-heat call (fouled flame sensor) with no microphone and no API key.

If the browser has no speech APIs, type notes and questions instead. Spoken answers always have text on screen.

### iPhone speech

Safari’s Web Speech API is the flaky part. Recognition often stops after a pause or after the app speaks; tap the mic to start it again. The silent switch mutes spoken answers. iOS only allows speech after a tap, which Start job and the demo button provide. A standalone Home Screen icon can be worse than a Safari tab — if listening dies, open the site in Safari.

## Develop

```bash
npm install
npm test
npm run dev
```

Dev server: `http://localhost:5173/tech-copilot/`. Add `?fast=1` to speed the demo.

```bash
npm run build
npm run test:e2e
```

End-to-end tests run the demo at a 390×844 phone viewport in Chromium and WebKit.

## Layout

Speech-to-text, text-to-speech, and the language model each sit behind a small interface in `src/providers`. v1 uses the browser Web Speech API, `speechSynthesis`, and Gemini (`gemini-3.8-flash`) called from the browser. Swap the implementations when a paid realtime voice model is worth it.

The structured log is extracted on device (`src/logic/extract.ts`) so the timeline updates without a network round trip. Gemini reads nameplate photos and answers questions when a key is saved. Without a key, answers come from the on-device field guide and are labeled as general guidance.

GitHub Actions (`.github/workflows/pages.yml`) builds `main` and publishes the `gh-pages` branch, which GitHub Pages serves.
