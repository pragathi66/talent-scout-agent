const sampleJD = `Role: Senior AI Product Engineer
Location: Bengaluru or remote India
Experience: 5+ years
Compensation: up to 65 LPA

We are building an AI-powered recruiting agent that parses job descriptions, discovers matching candidates, generates personalized outreach, and ranks the shortlist by match quality and genuine candidate interest.

Required skills: TypeScript, React, Node.js, Python, LLMs, agents, RAG, vector search, PostgreSQL, AWS.

Nice to have: recruiting or HRTech experience, ranking systems, evaluation, strong product thinking, and comfort speaking directly with recruiters.

The person should own full-stack product features, integrate AI workflows, design explainable scoring, and ship production-ready systems with a small team.`;

const sampleCandidates = `name,title,location,remote,experience,skills,industries,seniority,summary,availability,compensation,openness
Priya Sharma,AI Product Engineer,Bengaluru India,true,6,"TypeScript; React; Node.js; Python; LLMs; RAG; PostgreSQL","AI; SaaS",senior,"Built AI workflows and recruiter-facing dashboards for a B2B SaaS team",2,52,86
Kabir Menon,ML Engineer,Hyderabad India,true,5,"Python; LLMs; Vector Search; Evaluation; AWS","AI; Recruiting",mid,"Ships retrieval and scoring systems for candidate intelligence products",4,46,78
Rhea Kapoor,Recruiting Automation Lead,Mumbai India,true,7,"Recruiting; Talent Mapping; Outreach; CRM; Analytics; Prompting","Recruiting; HRTech",senior,"Automated sourcing campaigns and recruiter workflows with AI tools",3,34,82`;

const jdInput = document.querySelector("#jdInput");
const candidateInput = document.querySelector("#candidateInput");
const candidateFile = document.querySelector("#candidateFile");
const runButton = document.querySelector("#runButton");
const sampleButton = document.querySelector("#sampleButton");
const candidateSampleButton = document.querySelector("#candidateSampleButton");
const clearCandidatesButton = document.querySelector("#clearCandidatesButton");
const exportButton = document.querySelector("#exportButton");
const candidateList = document.querySelector("#candidateList");
const candidateDetail = document.querySelector("#candidateDetail");
const emptyState = document.querySelector("#emptyState");
const parsedPanel = document.querySelector("#parsedPanel");
const tracePanel = document.querySelector("#tracePanel");
const summaryBand = document.querySelector("#summaryBand");
const healthStatus = document.querySelector("#healthStatus");
const inputHint = document.querySelector("#inputHint");
const stages = [...document.querySelectorAll(".stage")];

let latestResult = null;
let selectedCandidateId = null;

jdInput.value = sampleJD;

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function clampPercent(value) {
  return `${Math.max(0, Math.min(100, Number(value) || 0))}%`;
}

function setStage(activeName) {
  const order = ["parse", "discover", "engage", "rank"];
  const activeIndex = order.indexOf(activeName);
  stages.forEach((stage) => {
    const index = order.indexOf(stage.dataset.stage);
    stage.classList.toggle("is-active", index === activeIndex);
    stage.classList.toggle("is-done", index < activeIndex || activeName === "done");
  });
}

function chips(items, variant = "") {
  if (!items?.length) return `<span class="chip">No signal found</span>`;
  return items.map((item) => `<span class="chip ${variant}">${escapeHtml(item)}</span>`).join("");
}

function scoreMeter(label, value, className = "") {
  return `
    <div class="mini-score">
      <label>${escapeHtml(label)} <span>${value}</span></label>
      <div class="meter ${className}" style="--value: ${clampPercent(value)}"><span></span></div>
    </div>
  `;
}

function breakdownRow(label, value) {
  return `
    <div class="breakdown-row">
      <div class="breakdown-label">${escapeHtml(label)}</div>
      <div class="meter" style="--value: ${clampPercent(value)}"><span></span></div>
      <div class="breakdown-label">${value}</div>
    </div>
  `;
}

function renderSummary(summary) {
  summaryBand.classList.remove("error");
  summaryBand.innerHTML = `
    <div class="summary-grid">
      <div class="summary-metric">
        <strong>${summary.totalCandidates}</strong>
        <span>Profiles scanned</span>
      </div>
      <div class="summary-metric">
        <strong>${summary.highMatch}</strong>
        <span>High match</span>
      </div>
      <div class="summary-metric">
        <strong>${summary.highInterest}</strong>
        <span>High interest</span>
      </div>
      <div class="summary-recommendation">${escapeHtml(summary.recommendation)}</div>
      <div class="summary-recommendation">Source: ${escapeHtml(summary.candidateSource || "sample candidate pool")}</div>
    </div>
  `;
}

function renderParsedJD(parsedJD) {
  const locationText = parsedJD.locations.length ? parsedJD.locations.join(", ") : "Any India location";
  parsedPanel.hidden = false;
  parsedPanel.innerHTML = `
    <div class="parsed-title">
      <div>
        <strong>${escapeHtml(parsedJD.roleTitle)}</strong>
        <span>${escapeHtml(parsedJD.seniority)} - ${escapeHtml(parsedJD.workMode)} - ${escapeHtml(locationText)}</span>
      </div>
      <span>${parsedJD.experience.min}+ years${parsedJD.compensationLpa ? ` - ${parsedJD.compensationLpa} LPA` : ""}</span>
    </div>
    <div class="chips">${chips(parsedJD.requiredSkills, "primary")}</div>
  `;
}

function renderTrace(agentTrace) {
  tracePanel.hidden = false;
  tracePanel.innerHTML = `
    <div class="trace-title">
      <div>
        <p class="eyebrow">Agent trace</p>
        <h3>Reasoning run</h3>
      </div>
      <span>${agentTrace.length} steps</span>
    </div>
    <div class="trace-list">
      ${agentTrace
        .map(
          (step, index) => `
            <div class="trace-step">
              <div class="trace-marker">${index + 1}</div>
              <div>
                <strong>${escapeHtml(step.stage)} <span>${escapeHtml(step.status)}</span></strong>
                <p>${escapeHtml(step.detail)}</p>
                <div class="trace-evidence">
                  ${(step.evidence || []).map((item) => `<span>${escapeHtml(item)}</span>`).join("")}
                </div>
              </div>
            </div>
          `
        )
        .join("")}
    </div>
  `;
}

function renderCandidates(candidates) {
  candidateList.innerHTML = candidates
    .map(
      (candidate) => `
        <button class="candidate-card ${candidate.id === selectedCandidateId ? "is-selected" : ""}" type="button" data-id="${candidate.id}">
          <div class="candidate-head">
            <div>
              <h3 class="candidate-name">${escapeHtml(candidate.name)}</h3>
              <p class="candidate-title">${escapeHtml(candidate.title)}</p>
            </div>
            <span class="rank-badge">#${candidate.rank}</span>
          </div>
          <div class="candidate-meta">
            <span>${escapeHtml(candidate.location)}</span>
            <span>${candidate.experienceYears} yrs</span>
            <span>${candidate.availabilityWeeks} wk notice</span>
            <span>${candidate.targetCompLpa} LPA target</span>
          </div>
          <div class="score-row">
            ${scoreMeter("Match", candidate.matchScore, "match")}
            ${scoreMeter("Interest", candidate.interestScore, "interest")}
          </div>
        </button>
      `
    )
    .join("");
}

function evidenceList(title, items, fallback) {
  const safeItems = items?.length ? items : [fallback];
  return `
    <div>
      <h3>${escapeHtml(title)}</h3>
      <ul>
        ${safeItems.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}
      </ul>
    </div>
  `;
}

function renderDetail(candidate) {
  emptyState.hidden = true;
  candidateDetail.hidden = false;

  candidateDetail.innerHTML = `
    <div class="detail-hero">
      <h2>${escapeHtml(candidate.name)}</h2>
      <p>${escapeHtml(candidate.title)} - ${escapeHtml(candidate.location)}</p>
      <div class="detail-tags">${chips(candidate.skills.slice(0, 6))}</div>
      <div class="detail-scores">
        <div class="score-tile"><strong>${candidate.combinedScore}</strong><span>Rank score</span></div>
        <div class="score-tile"><strong>${candidate.matchScore}</strong><span>Match</span></div>
        <div class="score-tile"><strong>${candidate.interestScore}</strong><span>Interest</span></div>
      </div>
    </div>

    <div class="detail-body">
      <section class="detail-section">
        <h3>Profile readout</h3>
        <p>${escapeHtml(candidate.summary)}</p>
      </section>

      <section class="detail-section">
        <h3>Score breakdown</h3>
        <div class="breakdown">
          ${breakdownRow("Skills", candidate.breakdown.skills)}
          ${breakdownRow("Seniority", candidate.breakdown.seniority)}
          ${breakdownRow("Location", candidate.breakdown.location)}
          ${breakdownRow("Industry", candidate.breakdown.industry)}
          ${breakdownRow("Signals", candidate.breakdown.signals)}
          ${breakdownRow("Availability", candidate.breakdown.availability)}
          ${breakdownRow("Compensation", candidate.breakdown.compensation)}
        </div>
      </section>

      <section class="detail-section">
        <h3>Explainability</h3>
        ${evidenceList("Matched skills", candidate.evidence.matchedSkills, "No direct skill matches")}
        ${evidenceList("Adjacent skills", candidate.evidence.adjacentSkills, "No adjacent skill evidence")}
        ${evidenceList("Risks", candidate.evidence.risks, "No major risk found")}
      </section>

      <section class="detail-section">
        <h3>Simulated outreach</h3>
        <div class="transcript">
          ${candidate.engagement
            .map(
              (message) => `
                <div class="message ${message.speaker === "Recruiter agent" ? "agent" : "candidate"}">
                  <strong>${escapeHtml(message.speaker)} <span>${escapeHtml(message.intent)}</span></strong>
                  <p>${escapeHtml(message.message)}</p>
                </div>
              `
            )
            .join("")}
        </div>
      </section>
    </div>
  `;
}

function selectCandidate(id) {
  selectedCandidateId = id;
  const candidate = latestResult?.candidates.find((item) => item.id === id);
  if (!candidate) return;
  renderCandidates(latestResult.candidates);
  renderDetail(candidate);
}

function setBusy(isBusy) {
  runButton.disabled = isBusy;
  sampleButton.disabled = isBusy;
  runButton.innerHTML = isBusy
    ? `<span class="button-icon" aria-hidden="true">...</span>Running`
    : `<span class="button-icon" aria-hidden="true">AI</span>Run agent`;
}

function setError(message) {
  summaryBand.classList.add("error");
  summaryBand.innerHTML = `<p>${escapeHtml(message)}</p>`;
  tracePanel.hidden = true;
}

async function runAgent() {
  const jd = jdInput.value.trim();
  if (jd.length < 40) {
    setError("Add a fuller job description before running the agent.");
    return;
  }

  setBusy(true);
  setStage("parse");
  inputHint.textContent = "Parsing requirements and normalizing role signals.";

  try {
    await new Promise((resolve) => setTimeout(resolve, 180));
    setStage("discover");
    inputHint.textContent = "Scanning candidate profiles and recent intent signals.";

    const response = await fetch("/api/analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        jd,
        candidatesText: candidateInput.value.trim()
      })
    });

    if (!response.ok) {
      const payload = await response.json().catch(() => ({}));
      throw new Error(payload.error || "The agent could not analyze this JD.");
    }

    await new Promise((resolve) => setTimeout(resolve, 180));
    setStage("engage");
    inputHint.textContent = "Simulating outreach and interest assessment.";

    const result = await response.json();
    await new Promise((resolve) => setTimeout(resolve, 180));
    setStage("rank");

    latestResult = result;
    selectedCandidateId = result.candidates[0]?.id || null;
    renderSummary(result.summary);
    renderParsedJD(result.parsedJD);
    renderTrace(result.agentTrace || []);
    renderCandidates(result.candidates);
    if (selectedCandidateId) renderDetail(result.candidates[0]);
    exportButton.disabled = !result.candidates.length;

    await new Promise((resolve) => setTimeout(resolve, 120));
    setStage("done");
    inputHint.textContent = "Shortlist ready.";
  } catch (error) {
    setError(error.message);
    inputHint.textContent = "Analysis stopped.";
  } finally {
    setBusy(false);
  }
}

async function checkHealth() {
  try {
    const response = await fetch("/api/health");
    const payload = await response.json();
    healthStatus.textContent = `Engine ready - ${payload.candidates} profiles`;
    healthStatus.classList.add("ready");
  } catch {
    healthStatus.textContent = "Engine offline";
  }
}

function exportShortlist() {
  if (!latestResult) return;
  const payload = {
    parsedJD: latestResult.parsedJD,
    agentTrace: latestResult.agentTrace,
    shortlist: latestResult.candidates.map((candidate) => ({
      rank: candidate.rank,
      name: candidate.name,
      title: candidate.title,
      matchScore: candidate.matchScore,
      interestScore: candidate.interestScore,
      combinedScore: candidate.combinedScore,
      matchedSkills: candidate.evidence.matchedSkills,
      risks: candidate.evidence.risks,
      outreach: candidate.engagement
    }))
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "talent-scout-shortlist.json";
  link.click();
  URL.revokeObjectURL(url);
}

candidateList.addEventListener("click", (event) => {
  const card = event.target.closest(".candidate-card");
  if (card) selectCandidate(card.dataset.id);
});

runButton.addEventListener("click", runAgent);
sampleButton.addEventListener("click", () => {
  jdInput.value = sampleJD;
  jdInput.focus();
});
candidateSampleButton.addEventListener("click", () => {
  candidateInput.value = sampleCandidates;
  candidateInput.focus();
});
clearCandidatesButton.addEventListener("click", () => {
  candidateInput.value = "";
  candidateInput.focus();
});
candidateFile.addEventListener("change", async () => {
  const [file] = candidateFile.files;
  if (!file) return;
  candidateInput.value = await file.text();
  candidateFile.value = "";
});
exportButton.addEventListener("click", exportShortlist);

checkHealth();
