// Quick wins: "You may lose Rs X" card, Share on WhatsApp, Read aloud.
// Works on top of the existing page: it only READS the form and the verdict text,
// so it does not touch app.js. If the fair price cannot be read, the loss line is hidden.
const $ = (id) => document.getElementById(id);

const verdict = $("verdict-section");
if (verdict) {
  const card = document.createElement("section");
  card.className = "card qw-card";
  card.setAttribute("aria-label", "Offer check, share and listen");
  card.innerHTML = `
    <h2 class="card-title">Offer Check &amp; Share</h2>
    <div id="qw-loss" class="qw-loss" role="status" aria-live="polite"></div>
    <div class="qw-actions">
      <button type="button" id="qw-wa" class="qw-btn qw-wa">Share on WhatsApp</button>
      <button type="button" id="qw-speak" class="qw-btn qw-speak">Read aloud</button>
    </div>
    <p class="qw-note">Based on sample / indicative prices. Confirm at your local mandi.</p>`;
  verdict.after(card);

  const lossBox = $("qw-loss");
  const waBtn = $("qw-wa");
  const speakBtn = $("qw-speak");

  const num = (s) => parseFloat(String(s).replace(/,/g, ""));
  const rupees = (n) => "₹" + Math.round(n).toLocaleString("en-IN");
  const clean = (t) => String(t || "").replace(/\s+/g, " ").trim();
  const optText = (id) => {
    const el = $(id);
    return el && el.selectedIndex >= 0 ? el.options[el.selectedIndex].textContent.trim() : "";
  };

  function quantityInQuintal() {
    const v = num($("quantity-input")?.value);
    if (!isFinite(v) || v <= 0) return 0;
    const unit = document.querySelector(".unit-btn.active")?.dataset.unit || "quintal";
    return unit === "kg" ? v / 100 : v;
  }

  // Best effort: find a "Rs low - Rs high" range that is per quintal in the verdict text.
  function readFairRange() {
    const text = clean(verdict.innerText);
    const re = /₹\s?([\d,]+(?:\.\d+)?)\s*(?:-|–|—|to)\s*₹?\s?([\d,]+(?:\.\d+)?)([^₹]{0,24})/gi;
    let m;
    while ((m = re.exec(text))) {
      if (/quintal|qtl|\/q\b/i.test(m[3])) {
        const low = num(m[1]);
        const high = num(m[2]);
        if (low > 0 && high >= low) return { low, high };
      }
    }
    return null;
  }

  function summaryText() {
    const crop = optText("crop-select");
    const place = optText("mandi-select");
    const qty = $("quantity-input")?.value;
    const unit = document.querySelector(".unit-btn.active")?.dataset.unit || "quintal";
    const offer = $("offer-input")?.value;
    const body = clean(verdict.innerText).slice(0, 380);
    const lines = [
      "Kisan Price Advisor (Bihar)",
      `Crop: ${crop}${place ? " | " + place : ""}`,
      qty ? `Quantity: ${qty} ${unit}` : "",
      offer ? `Trader offer: ₹${offer} per quintal` : "",
      body ? "Result: " + body : "",
      "Sample data. Confirm the rate at your local mandi.",
      location.href.split("#")[0],
    ];
    return lines.filter(Boolean).join("\n");
  }

  function updateLoss() {
    const offer = num($("offer-input")?.value);
    const qtl = quantityInQuintal();
    const range = readFairRange();
    lossBox.className = "qw-loss";
    if (!isFinite(offer) || offer <= 0) {
      lossBox.textContent = "Enter the trader's offer to check if it is fair.";
      return;
    }
    if (!range) {
      lossBox.textContent = "Fair price not ready yet. Choose crop and district.";
      return;
    }
    const gap = range.low - offer;
    if (gap > 0) {
      lossBox.classList.add("bad");
      const total = qtl > 0 ? ` For ${+qtl.toFixed(2)} quintal, you may lose about ${rupees(gap * qtl)}.` : "";
      lossBox.textContent = `Offer is ${rupees(gap)} per quintal below the fair range.${total} Do not accept in a hurry.`;
    } else if (offer > range.high) {
      lossBox.classList.add("good");
      lossBox.textContent = "Offer is above the fair range. This is a good price. Take a written slip (parchi).";
    } else {
      lossBox.classList.add("ok");
      lossBox.textContent = "Offer is inside the fair range. You can still ask for a little more.";
    }
  }

  waBtn.addEventListener("click", () => {
    const url = "https://wa.me/?text=" + encodeURIComponent(summaryText());
    window.open(url, "_blank", "noopener,noreferrer");
  });

  // Read aloud (Web Speech API, free, works offline on many phones)
  if ("speechSynthesis" in window) {
    let speaking = false;
    const stop = () => {
      speechSynthesis.cancel();
      speaking = false;
      speakBtn.textContent = "Read aloud";
    };
    speakBtn.addEventListener("click", () => {
      if (speaking) return stop();
      const text = [lossBox.textContent, clean(verdict.innerText).slice(0, 380)].filter(Boolean).join(". ");
      if (!text) return;
      const u = new SpeechSynthesisUtterance(text);
      u.lang = "en-IN";
      u.rate = 0.9;
      u.onend = u.onerror = stop;
      speaking = true;
      speakBtn.textContent = "Stop";
      speechSynthesis.speak(u);
    });
  } else {
    speakBtn.hidden = true;
  }

  // Refresh whenever the verdict or the form changes
  new MutationObserver(updateLoss).observe(verdict, { childList: true, subtree: true, characterData: true });
  ["offer-input", "quantity-input", "crop-select", "mandi-select"].forEach((id) => {
    $(id)?.addEventListener("input", () => setTimeout(updateLoss, 60));
    $(id)?.addEventListener("change", () => setTimeout(updateLoss, 60));
  });
  document.querySelectorAll(".unit-btn").forEach((b) => b.addEventListener("click", () => setTimeout(updateLoss, 60)));
  setTimeout(updateLoss, 300);
}
