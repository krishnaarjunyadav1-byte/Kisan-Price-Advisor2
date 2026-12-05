# Kisan Price Advisor — Bihar Mandi Fair Price & Sell-vs-Hold Guide

**Hackathon Prototype for PromptWars x Quad Patna**  
**Theme:** Fair Pricing in the Selling Stage of the Crop Cycle

Kisan Price Advisor is a lightweight, offline-first web application built for farmers in Bihar using budget Android smartphones over patchy or dropping mobile internet connections. It gives farmers an instant, clear benchmark before selling crops at local mandis or farm-gate buyers.

---

## Key Features

1. **Fair Price Estimator & Mandi Comparator**
   - **Inputs:** Crop type across **14 Bihar crops** — Grains & Pulses (Paddy, Wheat, Maize, Lentil/Masoor, Chickpea/Chana), Fruits & Bihar Specialties (Shahi Litchi, Mango, Banana, Guava, Makhana), and Vegetables (Potato, Onion, Tomato, Cauliflower) — quantity (`quintals` or `kg`), **20 Bihar districts/mandis** (Patna, Gaya, Muzaffarpur, Purnia, Nalanda, Rohtas, Bhagalpur, Darbhanga, Vaishali, Samastipur, Begusarai, Madhubani, Katihar, Saran, East Champaran, West Champaran, Saharsa, Bhojpur, Aurangabad, Sitamarhi), quality/moisture grade (`Basic`, `Standard (FAQ)`, `Premium`) with an **offline visual quality guide** showing what each crop grade looks like, and optional local buyer offer (`₹/quintal`).
   - **Outputs:**
     - Estimated fair price range (`₹/quintal`, `₹/kg`, and total lot value in `₹`).
     - Side-by-side comparison against **3 nearby Bihar mandis** and **indicative MSP reference rates** (clearly labeled as sample/indicative reference data).
     - **Fair Deal Verdict** (`Below Fair Value`, `Fair (Room to Negotiate)`, `Fair Offer`, `High Value Offer`, or `Fair Benchmark Ready`) with plain-English reasoning and total rupee impact.

2. **Sell Now vs. Hold / Store Advisor**
   - Combines **crop perishability**, **moisture/storage risk**, **seasonal price trends**, and the **current buyer offer** to recommend whether to sell immediately or hold safely if dry storage is available.

3. **Mandi Negotiation & Weighing Checklist**
   - Interactive 5-point checklist covering electronic scale verification, written parchi before unloading, arbitrary moisture/dust cuts, instant UPI/bank/cash settlement, and a crop-specific quality check.

4. **Low-Bandwidth & Offline-First Resilience**
   - **Zero external dependencies or CDNs:** No web fonts, heavy chart libraries, or icon packs—the entire app payload is lightweight for slow 2G/3G connections.
   - **Service Worker (`sw.js`):** Precaches all HTML, CSS, JS, and Bihar reference datasets so the app continues working even with zero connectivity.
   - **LocalStorage Persistence (`src/storage/offlineStore.js`):** Saves active inputs, checklist ticks, offline test preference, and the last 5 saved buyer quote comparisons.
   - **Live Status Badge + Offline Demo Toggle:** Displays `"Synced • Offline Cache Ready"` vs `"Offline / Cached Reference Mode"` automatically on network changes, with a `"Simulate Offline"` button to demonstrate offline functionality immediately.
   - **Cached Preset Scenarios:** 1-tap sample scenarios (e.g., *Paddy • Patna*, *Maize • Purnia*, *Potato • Nalanda*, *Wheat • Rohtas*) for instant offline testing.

---

## Project Structure

```text
kisan-price-advisor/
├── index.html                   # Mobile-first, semantic HTML shell
├── styles.css                   # High-contrast, thumb-friendly outdoor UI styles
├── manifest.webmanifest         # Lightweight PWA manifest for Android home screen
├── sw.js                        # Cache-first Service Worker for offline reliability
├── package.json                 # Scripts for local preview and Node unit tests
├── README.md                    # Documentation & live data integration guide
├── src/
│   ├── data/
│   │   └── biharMarketData.js   # Sample Bihar crops, mandis, MSP & preset scenarios
│   ├── engine/
│   │   ├── priceCalculator.js   # Fair range, nearby mandi comparison & deal verdict
│   │   └── sellHoldAdvisor.js   # Sell vs. Hold logic & tailored mandi checklist
│   ├── storage/
│   │   └── offlineStore.js      # Safe localStorage persistence with fallback defaults
│   └── ui/
│       ├── app.js               # DOM wiring, offline status badge & history
│       ├── formatters.js        # Indian Rupee formatting & HTML escaping
│       └── qualityVisuals.js    # Crop & grade-specific inline SVG quality guide
└── tests/
    └── advisor.test.js          # Automated unit tests (Node built-in test runner)
```

---

## Plugging In Live AGMARKNET / e-NAM Data

All market benchmarks are isolated in [`src/data/biharMarketData.js`](src/data/biharMarketData.js) so live feeds can be connected without changing any UI or calculation logic:

1. **Fetch from AGMARKNET / Data.gov.in / e-NAM API** in a thin sync module (or backend proxy with an API key) when `navigator.onLine` is `true`.
2. **Hydrate `CROPS[cropId].baseModalPerQuintal` and `MANDIS[mandiId].cropModifiers`** (or override `computeMandiBenchmark` in [`src/engine/priceCalculator.js`](src/engine/priceCalculator.js) to read daily `{ min, modal, max }` records directly per `(mandiId, cropId)` pair).
3. **Cache the synced snapshot in `localStorage` or IndexedDB** alongside `DATASET_METADATA.lastSyncedAt` so farmers keep the latest synced rates whenever mobile signal drops in rural areas.

---

## Running Locally & Testing

### 1. Run Unit Tests
Requires Node.js v18+ (zero `npm install` needed):
```bash
npm test
```

### 2. Run Local Web Server
```bash
npm start
# Or: python3 -m http.server 4173
```
Then open `http://localhost:4173` in your browser.

### 3. Deploy Immediately
Because this project uses standard ES modules with zero build step required, you can deploy the folder directly to **Vercel**, **Netlify**, **Cloudflare Pages**, or **GitHub Pages** as a static site (root directory `.`).

---

## AI Advisor (Gemini)

The **"Ask Kisan Sahayak"** box sends the farmer's question plus form context (crop, district, quantity, grade, buyer offer) to a serverless function, [`api/advise.js`](api/advise.js), which calls the Gemini API. The API key lives only in the server environment variable `GEMINI_API_KEY` and is never shipped to the browser. If the phone is offline or the API fails, the app falls back to simple rule-based advice. The system prompt forbids inventing mandi prices or MSP numbers.

**Deploy on Vercel:** import the repo (Framework: Other, root `.`), add `GEMINI_API_KEY` under *Settings → Environment Variables* (optional: `GEMINI_MODEL`), then redeploy.

## Login / Sign up (demo)

[`src/ui/auth.js`](src/ui/auth.js) adds a mobile-number login. Accounts are stored only in the browser's `localStorage` with salted SHA-256 password hashes, and "Continue as guest" keeps the app usable without an account. This is a **demo**; a production version would use Firebase Auth or Supabase with phone OTP.

## Data honesty

Prices and MSP values are **sample / indicative** and are labelled as such in the UI. Live data can be connected from Agmarknet / data.gov.in (see above).

## Offer Check, WhatsApp Share, Read Aloud

[`src/ui/quickWins.js`](src/ui/quickWins.js) compares the trader's offer with the fair range and shows a plain-language message ("You may lose about ₹X"). **Share on WhatsApp** opens a pre-filled message with the result, and **Read aloud** speaks the result using the browser's built-in Web Speech API for farmers who find reading hard. No extra libraries or network calls.
