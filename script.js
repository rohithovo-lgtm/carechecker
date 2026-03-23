const API_KEY = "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"; // Regenerate at console.groq.com — never share this publicly

async function analyzeSymptoms() {
  const symptoms = document.getElementById("symptoms").value.trim();
  const age = document.getElementById("age").value.trim();
  const gender = document.getElementById("gender").value;
  const conditions = document.getElementById("conditions").value.trim();
  const duration = document.getElementById("duration").value.trim();

  if (!symptoms) {
    alert("Please describe your symptoms before analyzing.");
    return;
  }
  if (!age) {
    alert("Please enter your age.");
    return;
  }

  setLoading(true);
  hideResult();

  const userContext = `
Age: ${age}
Gender: ${gender || "Not specified"}
Pre-existing conditions: ${conditions || "None"}
Duration of symptoms: ${duration || "Not specified"}
Symptoms: ${symptoms}
  `.trim();

  const prompt = `A user has submitted the following health information:

${userContext}

Provide a structured triage assessment in the following EXACT JSON format (no markdown, no backticks, only raw JSON):

{
  "riskLevel": "Low" | "Medium" | "High",
  "summary": "A 2-3 sentence plain-language explanation of what might be happening.",
  "possibleCauses": ["cause 1", "cause 2", "cause 3"],
  "recommendedActions": ["action 1", "action 2", "action 3"],
  "doctorAlert": true | false,
  "doctorReason": "Reason why doctor visit is needed (only if doctorAlert is true, else empty string)",
  "clarificationNeeded": false,
  "clarificationQuestion": ""
}

Rules:
- If symptoms are vague or incomplete, set clarificationNeeded to true and ask a specific clarifying question.
- Always use plain, simple English. No medical jargon.
- Be honest but not alarmist. Be responsible.
- For High risk, always set doctorAlert to true.`;

  try {
    const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${API_KEY}`
      },
      body: JSON.stringify({
        model: "llama-3.3-70b-versatile",
        max_tokens: 1000,
        messages: [
          { role: "system", content: "You are CareCheck, an AI-powered medical symptom triage assistant. Always respond with raw JSON only — no markdown, no backticks, no explanation outside the JSON." },
          { role: "user", content: prompt }
        ]
      })
    });

    if (!response.ok) {
      const err = await response.json();
      throw new Error(err.error?.message || "API request failed");
    }

    const data = await response.json();
    const rawText = data.choices[0]?.message?.content || "";

    let result;
    try {
      result = JSON.parse(rawText);
    } catch {
      const match = rawText.match(/\{[\s\S]*\}/);
      if (match) {
        result = JSON.parse(match[0]);
      } else {
        throw new Error("Could not parse response. Please try again.");
      }
    }

    renderResult(result);

  } catch (err) {
    alert("Error: " + err.message);
  } finally {
    setLoading(false);
  }
}

function renderResult(data) {
  window.lastResult = data;
  const section = document.getElementById("resultSection");
  const icon = document.getElementById("resultIcon");
  const badge = document.getElementById("riskBadge");
  const body = document.getElementById("resultBody");

  // Handle clarification request
  if (data.clarificationNeeded) {
    icon.textContent = "❓";
    badge.textContent = "Clarification Needed";
    badge.className = "risk-badge risk-medium";
    body.innerHTML = `
      <h3>We need a bit more detail</h3>
      <p>${data.clarificationQuestion}</p>
      <p style="margin-top:1rem; color: var(--muted); font-size:0.9rem;">Please update your symptoms description above with this information and analyze again.</p>
    `;
    showResult();
    return;
  }

  // Risk icon & badge
  const riskMap = {
    Low:    { icon: "✅", cls: "risk-low" },
    Medium: { icon: "⚠️", cls: "risk-medium" },
    High:   { icon: "🚨", cls: "risk-high" }
  };
  const risk = riskMap[data.riskLevel] || riskMap["Medium"];

  icon.textContent = risk.icon;
  badge.textContent = data.riskLevel + " Risk";
  badge.className = "risk-badge " + risk.cls;

  // Body HTML
  let html = `<p>${data.summary}</p>`;

  if (data.possibleCauses?.length) {
    html += `<h3>Possible Causes</h3><ul>`;
    data.possibleCauses.forEach(c => { html += `<li>${c}</li>`; });
    html += `</ul>`;
  }

  if (data.recommendedActions?.length) {
    html += `<h3>Recommended Actions</h3><ul>`;
    data.recommendedActions.forEach(a => { html += `<li>${a}</li>`; });
    html += `</ul>`;
  }

  if (data.doctorAlert && data.doctorReason) {
    html += `<div class="alert-box">🏥 <strong>Doctor Consultation Advised:</strong> ${data.doctorReason}</div>`;
  }

  body.innerHTML = html;
  showResult();
}

function showResult() {
  const section = document.getElementById("resultSection");
  section.classList.remove("hidden");
  section.scrollIntoView({ behavior: "smooth", block: "start" });
}

function hideResult() {
  document.getElementById("resultSection").classList.add("hidden");
}

function resetForm() {
  document.getElementById("symptoms").value = "";
  document.getElementById("age").value = "";
  document.getElementById("gender").value = "";
  document.getElementById("conditions").value = "";
  document.getElementById("duration").value = "";
  hideResult();
  document.getElementById("checker").scrollIntoView({ behavior: "smooth" });
}

function setLoading(state) {
  const btn = document.getElementById("analyzeBtn");
  const txt = document.getElementById("btnText");
  const loader = document.getElementById("btnLoader");
  btn.disabled = state;
  txt.classList.toggle("hidden", state);
  loader.classList.toggle("hidden", !state);
}