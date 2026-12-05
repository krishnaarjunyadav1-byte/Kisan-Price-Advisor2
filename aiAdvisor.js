// "Ask in simple words" AI box. Reads the existing form, calls /api/advise.
// Falls back to a simple rule-based tip if offline or if the API fails.
const $ = (id) => document.getElementById(id);

const stack = document.querySelector(".results-stack");
if (stack) {
  const card = document.createElement("section");
  card.className = "card ai-card";
  card.innerHTML = `
    <h2 class="card-title">Ask Kisan Sahayak (AI)</h2>
    <p class="helper-text">Ask in simple words. Example: "Should I sell my wheat now?"</p>
    <div class="ai-chips">
      <button type="button" class="ai-chip">Should I sell now?</button>
      <button type="button" class="ai-chip">Is this offer fair?</button>
      <button type="button" class="ai-chip">Should I store my crop?</button>
    </div>
    <textarea id="ai-question" class="input-control" rows="2" maxlength="300"
      placeholder="Type your question here"></textarea>
    <button type="button" id="ai-ask-btn" class="btn-primary">Ask AI</button>
    <div id="ai-answer" class="ai-answer" role="status" aria-live="polite"></div>`;
  const verdict = $("verdict-section");
  verdict ? verdict.after(card) : stack.prepend(card);

  const q = $("ai-question");
  const btn = $("ai-ask-btn");
  const out = $("ai-answer");

  const optText = (id) => {
    const el = $(id);
    return el && el.selectedIndex >= 0 ? el.options[el.selectedIndex].textContent.trim() : "";
  };

  function buildContext() {
    const grade = document.querySelector("#grade-options input:checked");
    const unit = document.querySelector(".unit-btn.active")?.dataset.unit || "quintal";
    const verdictText = ($("verdict-section")?.innerText || "").replace(/\s+/g, " ").slice(0, 500);
    return [
      `Crop: ${optText("crop-select")}`,
      `District/Mandi: ${optText("mandi-select")}`,
      `Quantity: ${$("quantity-input")?.value || "not given"} ${unit}`,
      `Grade: ${grade ? (grade.closest("label")?.innerText || "").split("\n")[0] : "not given"}`,
      `Buyer offer per quintal: ${$("offer-input")?.value || "not given"}`,
      `App verdict summary: ${verdictText}`,
    ].join("\n");
  }

  // Simple rule-based backup so the farmer always gets something useful.
  function fallbackAdvice() {
    const crop = optText("crop-select") || "your crop";
    const offer = $("offer-input")?.value;
    return [
      `Compare the trader's offer with the fair price range shown above for ${crop}.`,
      offer
        ? "If the offer is below the fair range, do not accept it. Ask at least two other buyers."
        : "Enter the trader's offer above to see if it is fair.",
      "Take a written slip (parchi) with rate and weight before you unload.",
    ].join(" ");
  }

  function show(text, note) {
    out.textContent = text;
    if (note) {
      const small = document.createElement("p");
      small.className = "ai-note";
      small.textContent = note;
      out.appendChild(small);
    }
  }

  async function ask() {
    const question = q.value.trim();
    if (!question) {
      show("Please type a question first.");
      return;
    }
    if (!navigator.onLine) {
      show(fallbackAdvice(), "Offline: showing basic advice, not AI.");
      return;
    }
    btn.disabled = true;
    show("Thinking...");
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 12000);
      const res = await fetch("/api/advise", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question, context: buildContext() }),
        signal: ctrl.signal,
      });
      clearTimeout(timer);
      if (!res.ok) throw new Error("bad status");
      const data = await res.json();
      show(data.answer, "AI advice. Always confirm the rate at your local mandi.");
    } catch (e) {
      show(fallbackAdvice(), "AI not reachable: showing basic advice.");
    } finally {
      btn.disabled = false;
    }
  }

  btn.addEventListener("click", ask);
  card.querySelectorAll(".ai-chip").forEach((c) =>
    c.addEventListener("click", () => {
      q.value = c.textContent;
      ask();
    })
  );
}
