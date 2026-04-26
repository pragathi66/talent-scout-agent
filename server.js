import { createReadStream } from "node:fs";
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const rootDir = fileURLToPath(new URL(".", import.meta.url));
const publicDir = join(rootDir, "public");
const port = Number(process.env.PORT || 3000);

const candidates = JSON.parse(
  await readFile(join(rootDir, "data", "candidates.json"), "utf8")
);

const SKILL_ALIASES = {
  Python: ["python", "py"],
  TypeScript: ["typescript", "ts"],
  JavaScript: ["javascript", "js"],
  React: ["react", "react.js", "frontend", "front-end"],
  "Node.js": ["node.js", "nodejs", "node"],
  FastAPI: ["fastapi"],
  "OpenAI API": ["openai", "responses api", "chatgpt", "gpt"],
  LLMs: ["llm", "llms", "large language model", "generative ai", "genai"],
  Agents: ["agent", "agents", "agentic", "workflow agent", "ai agent"],
  RAG: ["rag", "retrieval augmented", "retrieval-augmented"],
  "Vector Search": ["vector search", "embeddings", "embedding", "semantic search"],
  Evaluation: ["evaluation", "evals", "quality scoring"],
  Ranking: ["ranking", "relevance", "recommendation", "recommendations"],
  NLP: ["nlp", "natural language"],
  PostgreSQL: ["postgresql", "postgres", "sql"],
  MongoDB: ["mongodb", "mongo"],
  Prisma: ["prisma"],
  Redis: ["redis"],
  Kafka: ["kafka", "event streaming"],
  AWS: ["aws", "cloud"],
  Docker: ["docker", "containers"],
  Kubernetes: ["kubernetes", "k8s"],
  MLOps: ["mlops", "model deployment"],
  "CI/CD": ["ci/cd", "continuous integration", "deployment pipeline"],
  Monitoring: ["monitoring", "observability"],
  Airflow: ["airflow", "orchestration"],
  Spark: ["spark"],
  XGBoost: ["xgboost", "gradient boosting"],
  "System Design": ["system design", "architecture"],
  UX: ["ux", "user experience"],
  "Design Systems": ["design systems", "component library"],
  Accessibility: ["accessibility", "a11y"],
  Testing: ["testing", "tests", "qa"],
  Recruiting: ["recruiting", "recruiter", "hiring"],
  HRTech: ["hrtech", "hr tech"],
  "Talent Mapping": ["talent mapping", "sourcing map", "candidate discovery"],
  "Boolean Search": ["boolean search", "boolean sourcing"],
  Outreach: ["outreach", "engagement", "sequence"],
  CRM: ["crm", "ats", "applicant tracking"],
  Analytics: ["analytics", "metrics", "reporting"],
  SQL: ["sql", "queries"],
  Prompting: ["prompting", "prompt engineering"],
  "Product Strategy": ["product strategy", "product thinking"],
  "LinkedIn Recruiter": ["linkedin recruiter", "linkedin"]
};

const RELATED_SKILLS = {
  LLMs: ["OpenAI API", "Agents", "RAG", "Evaluation"],
  Agents: ["LLMs", "OpenAI API", "RAG"],
  RAG: ["LLMs", "Vector Search", "Evaluation"],
  "Vector Search": ["RAG", "LLMs"],
  Ranking: ["NLP", "Evaluation", "Analytics"],
  Recruiting: ["Talent Mapping", "Outreach", "CRM", "LinkedIn Recruiter"],
  Outreach: ["Recruiting", "CRM", "Talent Mapping"],
  React: ["TypeScript", "UX", "Design Systems"],
  "Node.js": ["TypeScript", "PostgreSQL", "AWS"],
  Python: ["FastAPI", "NLP", "MLOps"],
  MLOps: ["Docker", "Kubernetes", "Monitoring", "CI/CD"]
};

const INDUSTRY_ALIASES = {
  AI: ["ai", "artificial intelligence", "llm", "agent"],
  Recruiting: ["recruiting", "hiring", "talent acquisition", "sourcing"],
  HRTech: ["hrtech", "hr tech", "people tech"],
  SaaS: ["saas", "b2b"],
  Fintech: ["fintech", "finance"],
  Marketplace: ["marketplace", "two-sided"],
  "E-commerce": ["ecommerce", "e-commerce", "commerce"],
  Healthtech: ["healthtech", "health care", "healthcare"],
  Edtech: ["edtech", "education"],
  "Developer Tools": ["developer tools", "devtools"]
};

const CITY_NAMES = [
  "Bengaluru",
  "Bangalore",
  "Hyderabad",
  "Mumbai",
  "Pune",
  "Chennai",
  "Delhi",
  "Delhi NCR",
  "Kolkata",
  "Goa",
  "India"
];

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon"
};

function compactWhitespace(value) {
  return String(value || "").replace(/\s+/g, " ").trim();
}

function normalizedText(value) {
  return ` ${compactWhitespace(value).toLowerCase()} `;
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function containsAlias(text, alias) {
  const normalized = normalizedText(text);
  const cleanAlias = normalizedText(alias).trim();
  if (!cleanAlias) return false;
  if (/^[a-z0-9+#./-]+$/i.test(cleanAlias)) {
    return new RegExp(`(^|[^a-z0-9+#])${escapeRegExp(cleanAlias)}([^a-z0-9+#]|$)`, "i").test(normalized);
  }
  return normalized.includes(` ${cleanAlias} `);
}

function unique(values) {
  return [...new Set(values.filter(Boolean))];
}

function splitList(value) {
  if (Array.isArray(value)) return value.map(compactWhitespace).filter(Boolean);
  if (typeof value !== "string") return [];
  return value
    .split(/[,;|]/)
    .map(compactWhitespace)
    .filter(Boolean);
}

function numberFrom(value, fallback) {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  const match = String(value ?? "").match(/\d+(?:\.\d+)?/);
  return match ? Number(match[0]) : fallback;
}

function booleanFrom(value, fallback = true) {
  if (typeof value === "boolean") return value;
  const text = normalizedText(value);
  if (/(false|no|onsite|on-site|office)/i.test(text)) return false;
  if (/(true|yes|remote|hybrid)/i.test(text)) return true;
  return fallback;
}

function detectSkills(text) {
  const found = [];
  for (const [skill, aliases] of Object.entries(SKILL_ALIASES)) {
    if (aliases.some((alias) => containsAlias(text, alias))) {
      found.push(skill);
    }
  }
  return found;
}

function detectIndustries(text) {
  const found = [];
  for (const [industry, aliases] of Object.entries(INDUSTRY_ALIASES)) {
    if (aliases.some((alias) => containsAlias(text, alias))) {
      found.push(industry);
    }
  }
  return found;
}

function inferSeniority(text) {
  const lower = normalizedText(text);
  if (/(principal|staff|architect|head of|director)/i.test(lower)) return "principal";
  if (/(senior|sr\.?|lead|founding)/i.test(lower)) return "senior";
  if (/(junior|entry|graduate|intern)/i.test(lower)) return "junior";
  return "mid";
}

function roleTitleFromText(jdText) {
  const lines = jdText.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  const labelled = lines.find((line) => /^(role|title|position|job)\s*[:|-]/i.test(line));
  if (labelled) return compactWhitespace(labelled.replace(/^(role|title|position|job)\s*[:|-]\s*/i, ""));

  const hiringLine = lines.find((line) => /(hiring|looking for|seeking|need)/i.test(line));
  if (hiringLine) {
    const match = hiringLine.match(/(?:hiring|looking for|seeking|need)\s+(?:an?\s+)?([^.,;]+)/i);
    if (match?.[1]) return compactWhitespace(match[1]);
  }

  return compactWhitespace(lines[0] || "Open role").slice(0, 80);
}

function inferExperienceRange(text, seniority) {
  const years = [...text.matchAll(/(\d{1,2})\s*\+?\s*(?:years|yrs|yoe)/gi)]
    .map((match) => Number(match[1]))
    .filter(Number.isFinite);

  if (years.length > 0) {
    const min = Math.min(...years);
    const max = Math.max(...years);
    return { min, max: max === min ? null : max };
  }

  const defaults = {
    junior: 1,
    mid: 3,
    senior: 5,
    principal: 9
  };
  return { min: defaults[seniority] || 3, max: null };
}

function inferWorkMode(text) {
  const lower = normalizedText(text);
  if (/remote/i.test(lower)) return "remote";
  if (/hybrid/i.test(lower)) return "hybrid";
  if (/(onsite|on-site|office)/i.test(lower)) return "onsite";
  return "flexible";
}

function inferLocations(text) {
  const found = CITY_NAMES.filter((city) => containsAlias(text, city));
  return unique(found.map((city) => (city === "Bangalore" ? "Bengaluru" : city)));
}

function inferCompensation(text) {
  const match = text.match(/(?:up to|budget|comp|salary|ctc)?\s*(\d{2,3})\s*(?:lpa|lakhs?|lakh|lac)/i);
  return match ? Number(match[1]) : null;
}

function extractResponsibilities(text) {
  const sentences = text
    .split(/[\n.]/)
    .map(compactWhitespace)
    .filter((sentence) => sentence.length > 24);

  const important = sentences.filter((sentence) =>
    /build|own|ship|design|lead|integrate|automate|discover|engage|rank|score|evaluate/i.test(sentence)
  );

  return important.slice(0, 5);
}

function parseJobDescription(jdText) {
  const seniority = inferSeniority(jdText);
  const detectedSkills = detectSkills(jdText);
  const roleTitle = roleTitleFromText(jdText);

  const fallbackSkills = [];
  if (/ai|agent|llm|genai/i.test(jdText)) fallbackSkills.push("LLMs", "Agents");
  if (/full.?stack|product engineer|founding engineer/i.test(jdText)) {
    fallbackSkills.push("TypeScript", "React", "Node.js");
  }
  if (/data|ml|machine learning/i.test(jdText)) fallbackSkills.push("Python", "Evaluation");
  if (/recruit|talent|sourcing/i.test(jdText)) fallbackSkills.push("Recruiting", "Outreach", "Talent Mapping");

  const requiredSkills = unique([...detectedSkills, ...fallbackSkills]).slice(0, 10);
  const industries = detectIndustries(jdText);

  return {
    roleTitle,
    seniority,
    experience: inferExperienceRange(jdText, seniority),
    workMode: inferWorkMode(jdText),
    locations: inferLocations(jdText),
    compensationLpa: inferCompensation(jdText),
    requiredSkills,
    industries,
    responsibilities: extractResponsibilities(jdText),
    sourceQuality: {
      skillSignals: requiredSkills.length,
      industrySignals: industries.length,
      responsibilitySignals: extractResponsibilities(jdText).length
    }
  };
}

function candidateSkillScore(candidateSkills, requiredSkills) {
  if (requiredSkills.length === 0) {
    return { score: 68, matched: [], adjacent: [], missing: [] };
  }

  const candidateSet = new Set(candidateSkills);
  const matched = [];
  const adjacent = [];
  const missing = [];
  let weightedMatches = 0;

  for (const skill of requiredSkills) {
    if (candidateSet.has(skill)) {
      matched.push(skill);
      weightedMatches += 1;
      continue;
    }

    const related = RELATED_SKILLS[skill] || [];
    const adjacentMatch = related.find((relatedSkill) => candidateSet.has(relatedSkill));
    if (adjacentMatch) {
      adjacent.push(`${skill} via ${adjacentMatch}`);
      weightedMatches += 0.65;
      continue;
    }

    missing.push(skill);
  }

  return {
    score: Math.round((weightedMatches / requiredSkills.length) * 100),
    matched,
    adjacent,
    missing
  };
}

function seniorityScore(candidate, parsedJD) {
  const minYears = parsedJD.experience.min || 0;
  const candidateYears = candidate.experienceYears || 0;
  const levelOrder = { junior: 1, mid: 2, senior: 3, principal: 4 };
  const requestedLevel = levelOrder[parsedJD.seniority] || 2;
  const candidateLevel = levelOrder[candidate.seniority] || 2;

  const yearsScore = candidateYears >= minYears ? 100 : Math.round((candidateYears / Math.max(minYears, 1)) * 100);
  const seniorityDelta = candidateLevel - requestedLevel;
  const levelScore = seniorityDelta >= 0 ? Math.max(78, 100 - seniorityDelta * 7) : Math.max(45, 100 + seniorityDelta * 18);

  return Math.round(yearsScore * 0.62 + levelScore * 0.38);
}

function locationScore(candidate, parsedJD) {
  if (parsedJD.workMode === "remote") return candidate.remote ? 100 : 72;
  if (parsedJD.workMode === "flexible") return candidate.remote ? 92 : 84;
  if (parsedJD.locations.length === 0) return parsedJD.workMode === "onsite" && !candidate.remote ? 88 : 78;

  const sameCity = parsedJD.locations.some((location) =>
    normalizedText(candidate.location).includes(normalizedText(location).trim())
  );

  if (sameCity) return 100;
  if (parsedJD.workMode === "hybrid" && candidate.remote) return 76;
  return 48;
}

function industryScore(candidate, parsedJD) {
  if (parsedJD.industries.length === 0) return 72;
  const overlaps = candidate.industries.filter((industry) => parsedJD.industries.includes(industry));
  return Math.min(100, 45 + overlaps.length * 28);
}

function signalScore(candidate, parsedJD, jdText) {
  const searchText = `${candidate.recentSignals.join(" ")} ${candidate.summary} ${candidate.motivators.join(" ")}`;
  const skillHits = parsedJD.requiredSkills.filter((skill) => containsAlias(searchText, skill)).length;
  const industryHits = parsedJD.industries.filter((industry) => containsAlias(searchText, industry)).length;
  const jdHits = ["agent", "recruiting", "sourcing", "ai", "product", "ranking"].filter(
    (word) => containsAlias(jdText, word) && containsAlias(searchText, word)
  ).length;

  return Math.min(100, 42 + skillHits * 12 + industryHits * 10 + jdHits * 7);
}

function availabilityScore(candidate) {
  if (candidate.availabilityWeeks <= 2) return 100;
  if (candidate.availabilityWeeks <= 4) return 88;
  if (candidate.availabilityWeeks <= 6) return 74;
  return 58;
}

function compensationScore(candidate, parsedJD) {
  if (!parsedJD.compensationLpa) return 78;
  if (candidate.targetCompLpa <= parsedJD.compensationLpa) return 100;
  if (candidate.targetCompLpa <= parsedJD.compensationLpa * 1.15) return 76;
  if (candidate.targetCompLpa <= parsedJD.compensationLpa * 1.3) return 54;
  return 30;
}

function motivatorAlignment(candidate, parsedJD, jdText) {
  const combined = normalizedText(`${jdText} ${parsedJD.responsibilities.join(" ")} ${parsedJD.roleTitle}`);
  const hits = candidate.motivators.filter((motivator) =>
    motivator
      .split(/\s+/)
      .filter((word) => word.length > 4)
      .some((word) => combined.includes(word.toLowerCase()))
  ).length;

  return Math.min(100, 50 + hits * 18);
}

function concernPenalty(candidate, parsedJD) {
  let penalty = 0;
  const concernText = normalizedText(candidate.concerns.join(" "));

  if (/remote/.test(concernText) && parsedJD.workMode === "onsite") penalty += 16;
  if (/compensation|equity/.test(concernText) && parsedJD.compensationLpa && candidate.targetCompLpa > parsedJD.compensationLpa) {
    penalty += 18;
  }
  if (/mentorship/.test(concernText) && parsedJD.seniority === "principal") penalty += 6;
  if (/not actively looking/.test(concernText)) penalty += 14;
  if (/not a full-stack|pure engineering/.test(concernText) && /engineer/i.test(parsedJD.roleTitle)) penalty += 18;

  return Math.min(42, penalty);
}

function scoreCandidate(candidate, parsedJD, jdText) {
  const skill = candidateSkillScore(candidate.skills, parsedJD.requiredSkills);
  const seniority = seniorityScore(candidate, parsedJD);
  const location = locationScore(candidate, parsedJD);
  const industry = industryScore(candidate, parsedJD);
  const signals = signalScore(candidate, parsedJD, jdText);
  const availability = availabilityScore(candidate);
  const compensation = compensationScore(candidate, parsedJD);

  const matchScore = Math.round(
    skill.score * 0.43 +
      seniority * 0.16 +
      location * 0.11 +
      industry * 0.1 +
      signals * 0.09 +
      availability * 0.06 +
      compensation * 0.05
  );

  const motivators = motivatorAlignment(candidate, parsedJD, jdText);
  const penalty = concernPenalty(candidate, parsedJD);
  const interestScore = Math.max(
    5,
    Math.min(
      100,
      Math.round(candidate.openness * 0.42 + matchScore * 0.24 + motivators * 0.18 + availability * 0.1 + compensation * 0.06 - penalty)
    )
  );

  const combinedScore = Math.round(matchScore * 0.62 + interestScore * 0.38);

  return {
    matchScore,
    interestScore,
    combinedScore,
    breakdown: {
      skills: skill.score,
      seniority,
      location,
      industry,
      signals,
      availability,
      compensation,
      motivators,
      concernPenalty: penalty
    },
    evidence: {
      matchedSkills: skill.matched,
      adjacentSkills: skill.adjacent,
      missingSkills: skill.missing,
      strongestSignals: candidate.recentSignals.slice(0, 2),
      risks: candidate.concerns.slice(0, 2)
    }
  };
}

function scoreLabel(score) {
  if (score >= 82) return "High";
  if (score >= 64) return "Medium";
  return "Low";
}

function joinedList(items, fallback = "the core requirements") {
  if (!items.length) return fallback;
  if (items.length === 1) return items[0];
  return `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`;
}

function simulateEngagement(candidate, parsedJD, score) {
  const topSkills = joinedList(score.evidence.matchedSkills.slice(0, 3), "your relevant background");
  const concern = candidate.concerns[0] || "timeline and role scope";
  const motivator = candidate.motivators[0] || "the problem space";
  const role = parsedJD.roleTitle || "this role";

  const firstReplyByStyle = {
    enthusiastic: `This is very aligned with what I want next, especially ${motivator}. I would like to understand the team scope and timeline.`,
    curious: `This sounds relevant, especially because of the ${topSkills} overlap. I am open to learning more if the role has real ownership.`,
    practical: `Thanks for the context. The role looks worth a conversation if expectations around scope, process, and compensation are clear.`,
    skeptical: `I am not actively looking, but the overlap is interesting. I would need to see strong evidence that the role is senior enough.`,
    direct: `The problem is interesting. I would like details on responsibilities, interview steps, and flexibility before deciding.`
  };

  const finalIntent =
    score.interestScore >= 82
      ? `I am interested. Please share the next step and I can speak this week.`
      : score.interestScore >= 64
        ? `I am open to an intro call if the scope and ${concern} are addressed.`
        : `I will pass for now unless the role scope changes materially.`;

  return [
    {
      speaker: "Recruiter agent",
      intent: "Personalized outreach",
      message: `Hi ${candidate.name.split(" ")[0]}, I found your profile while looking for ${role}. Your work across ${topSkills} stood out, and the role focuses on ${joinedList(parsedJD.responsibilities.slice(0, 2), "building a high-impact product workflow")}. Would you be open to a short conversation?`
    },
    {
      speaker: candidate.name,
      intent: "Initial interest signal",
      message: firstReplyByStyle[candidate.responseStyle] || firstReplyByStyle.curious
    },
    {
      speaker: "Recruiter agent",
      intent: "Objection handling",
      message: `Helpful. The strongest fit I see is ${topSkills}. I would position the conversation around ${motivator}, and I would clarify ${concern} before asking you to invest more time.`
    },
    {
      speaker: candidate.name,
      intent: `${scoreLabel(score.interestScore)} intent`,
      message: finalIntent
    }
  ];
}

function shortlistSummary(ranked) {
  const top = ranked[0];
  const highMatch = ranked.filter((candidate) => candidate.matchScore >= 80).length;
  const highInterest = ranked.filter((candidate) => candidate.interestScore >= 80).length;

  return {
    totalCandidates: ranked.length,
    highMatch,
    highInterest,
    recommendation: top
      ? `${top.name} ranks first because the profile combines ${top.evidence.matchedSkills.slice(0, 3).join(", ") || "strong role"} fit with ${scoreLabel(top.interestScore).toLowerCase()} engagement intent.`
      : "No candidates found."
  };
}

function buildAgentTrace(parsedJD, ranked, poolSource = "candidate pool") {
  const top = ranked[0];
  const topThree = ranked.slice(0, 3);
  const parsedSkills = parsedJD.requiredSkills.slice(0, 5);

  return [
    {
      stage: "Parse JD",
      status: "Complete",
      detail: `Extracted ${parsedJD.roleTitle}, ${parsedJD.seniority} seniority, ${parsedJD.workMode} work mode, and ${parsedJD.experience.min}+ years.`,
      evidence: [
        `${parsedJD.requiredSkills.length} skill signals`,
        `${parsedJD.industries.length || "No"} industry signals`,
        parsedSkills.length ? `Top skills: ${parsedSkills.join(", ")}` : "Fallback skill inference used"
      ]
    },
    {
      stage: "Discover",
      status: "Complete",
      detail: `Scanned ${ranked.length} candidate profiles from the ${poolSource} and normalized profile signals.`,
      evidence: [
        `${ranked.filter((candidate) => candidate.matchScore >= 70).length} candidates above 70 match`,
        `${ranked.filter((candidate) => candidate.evidence.matchedSkills.length >= 4).length} candidates with 4+ direct skill matches`,
        `${ranked.filter((candidate) => candidate.remote).length} remote-friendly candidates`
      ]
    },
    {
      stage: "Engage",
      status: "Complete",
      detail: "Generated simulated recruiter conversations and converted replies into interest signals.",
      evidence: [
        `${ranked.filter((candidate) => candidate.interestScore >= 80).length} high-interest candidates`,
        `${ranked.filter((candidate) => candidate.breakdown.concernPenalty > 0).length} candidates with risk penalties`,
        top ? `${top.name} shows ${scoreLabel(top.interestScore).toLowerCase()} intent` : "No candidate intent available"
      ]
    },
    {
      stage: "Rank",
      status: "Complete",
      detail: "Ranked candidates using 62% match weight and 38% interest weight.",
      evidence: top
        ? [
            `Top recommendation: ${top.name}`,
            `Top 3: ${topThree.map((candidate) => candidate.name).join(", ")}`,
            `Winning score: ${top.combinedScore}`
          ]
        : ["No candidates ranked"]
    }
  ];
}

function splitCsvLine(line) {
  const cells = [];
  let current = "";
  let inQuotes = false;

  for (const char of line) {
    if (char === "\"") {
      inQuotes = !inQuotes;
    } else if (char === "," && !inQuotes) {
      cells.push(current.trim());
      current = "";
    } else {
      current += char;
    }
  }

  cells.push(current.trim());
  return cells;
}

function parseCsvCandidates(text) {
  const lines = text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  if (lines.length < 2 || !lines[0].includes(",")) return [];

  const headers = splitCsvLine(lines[0]).map((header) => header.toLowerCase().trim());
  if (!headers.some((header) => ["name", "full name", "candidate"].includes(header))) return [];

  return lines.slice(1).map((line) => {
    const cells = splitCsvLine(line);
    return headers.reduce((profile, header, index) => {
      profile[header] = cells[index] || "";
      return profile;
    }, {});
  });
}

function parseProfileBlocks(text) {
  return text
    .split(/\n\s*(?:---+|\n)\s*\n/g)
    .map((block) => block.trim())
    .filter(Boolean)
    .map((block) => {
      const profile = {};
      const looseLines = [];

      for (const line of block.split(/\r?\n/).map((item) => item.trim()).filter(Boolean)) {
        const match = line.match(/^([a-zA-Z ]{2,24})\s*:\s*(.+)$/);
        if (match) {
          profile[match[1].toLowerCase().trim()] = match[2].trim();
        } else {
          looseLines.push(line);
        }
      }

      if (!profile.name && looseLines.length) profile.name = looseLines.shift();
      if (!profile.title && looseLines.length) profile.title = looseLines.shift();
      if (!profile.summary && looseLines.length) profile.summary = looseLines.join(" ");

      return profile;
    });
}

function rawCandidateProfiles(body) {
  if (Array.isArray(body.candidates)) return body.candidates;

  const text = String(body.candidatesText || body.candidatesRaw || "").trim();
  if (!text) return [];

  try {
    const parsed = JSON.parse(text);
    if (Array.isArray(parsed)) return parsed;
    if (Array.isArray(parsed.candidates)) return parsed.candidates;
    if (parsed && typeof parsed === "object") return [parsed];
  } catch {
    // Fall through to CSV/profile block parsing.
  }

  const csvProfiles = parseCsvCandidates(text);
  if (csvProfiles.length) return csvProfiles;

  return parseProfileBlocks(text);
}

function pickField(source, names, fallback = "") {
  for (const name of names) {
    if (source[name] !== undefined && source[name] !== null && String(source[name]).trim() !== "") {
      return source[name];
    }
  }
  return fallback;
}

function normalizeCandidate(candidate, index) {
  const source = Object.fromEntries(
    Object.entries(candidate || {}).map(([key, value]) => [key.toLowerCase().trim(), value])
  );
  const name = compactWhitespace(pickField(source, ["name", "full name", "candidate"], `Candidate ${index + 1}`));
  const title = compactWhitespace(pickField(source, ["title", "role", "headline"], "Candidate"));
  const location = compactWhitespace(pickField(source, ["location", "city"], "India"));
  const summary = compactWhitespace(
    pickField(source, ["summary", "bio", "profile", "about"], `${name} is a ${title} based in ${location}.`)
  );
  const combinedText = `${name} ${title} ${location} ${summary} ${pickField(source, ["skills"], "")}`;
  const skills = unique([...splitList(pickField(source, ["skills", "skill"], "")), ...detectSkills(combinedText)]);
  const industries = unique([...splitList(pickField(source, ["industries", "industry"], "")), ...detectIndustries(combinedText)]);

  return {
    id: compactWhitespace(pickField(source, ["id"], `custom-${index + 1}`)),
    name,
    title,
    location,
    remote: booleanFrom(pickField(source, ["remote", "work mode", "workmode"], ""), true),
    experienceYears: numberFrom(pickField(source, ["experienceyears", "experience years", "experience", "years", "yoe"], ""), 3),
    skills: skills.length ? skills : ["Recruiting"],
    industries: industries.length ? industries : ["SaaS"],
    seniority: compactWhitespace(pickField(source, ["seniority", "level"], inferSeniority(combinedText))).toLowerCase(),
    summary,
    availabilityWeeks: numberFrom(pickField(source, ["availabilityweeks", "availability weeks", "availability", "notice"], ""), 4),
    targetCompLpa: numberFrom(pickField(source, ["targetcomplpa", "target comp lpa", "target comp", "compensation", "salary", "ctc"], ""), 40),
    openness: Math.max(1, Math.min(100, numberFrom(pickField(source, ["openness", "interest"], ""), 72))),
    responseStyle: compactWhitespace(pickField(source, ["responsestyle", "response style", "style"], "curious")).toLowerCase(),
    motivators: splitList(pickField(source, ["motivators", "motivation"], "career growth, applied AI")),
    concerns: splitList(pickField(source, ["concerns", "risks"], "")),
    recentSignals: splitList(pickField(source, ["recentsignals", "recent signals", "signals"], "")),
    profileUrl: compactWhitespace(pickField(source, ["profileurl", "profile url", "url", "linkedin", "github"], ""))
  };
}

function candidatePoolFromBody(body) {
  const rawProfiles = rawCandidateProfiles(body);
  if (!rawProfiles.length) {
    return { pool: candidates, source: "sample candidate pool" };
  }

  const pool = rawProfiles.map(normalizeCandidate).filter((candidate) => candidate.name);
  if (!pool.length) {
    throw new Error("Candidate input was found, but no valid candidates could be parsed.");
  }

  return { pool, source: "pasted candidate pool" };
}

function analyzeJD(jdText, candidatePool = candidates, poolSource = "sample candidate pool") {
  const parsedJD = parseJobDescription(jdText);
  const ranked = candidatePool
    .map((candidate) => {
      const score = scoreCandidate(candidate, parsedJD, jdText);
      return {
        ...candidate,
        ...score,
        engagement: simulateEngagement(candidate, parsedJD, score)
      };
    })
    .sort((a, b) => b.combinedScore - a.combinedScore)
    .map((candidate, index) => ({ ...candidate, rank: index + 1 }));

  return {
    parsedJD,
    summary: {
      ...shortlistSummary(ranked),
      candidateSource: poolSource
    },
    agentTrace: buildAgentTrace(parsedJD, ranked, poolSource),
    candidates: ranked
  };
}

async function readJsonBody(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const raw = Buffer.concat(chunks).toString("utf8");
  if (!raw) return {};
  return JSON.parse(raw);
}

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload, null, 2);
  res.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(body)
  });
  res.end(body);
}

function sendError(res, statusCode, message) {
  sendJson(res, statusCode, { error: message });
}

function serveFile(req, res) {
  const requestedUrl = new URL(req.url, `http://${req.headers.host}`);
  const requestedPath = requestedUrl.pathname === "/" ? "/index.html" : requestedUrl.pathname;
  const decodedPath = decodeURIComponent(requestedPath);
  const filePath = normalize(join(publicDir, decodedPath));

  if (!filePath.startsWith(publicDir)) {
    sendError(res, 403, "Forbidden");
    return;
  }

  const stream = createReadStream(filePath);
  stream.on("open", () => {
    const type = MIME_TYPES[extname(filePath)] || "application/octet-stream";
    res.writeHead(200, { "Content-Type": type });
    stream.pipe(res);
  });
  stream.on("error", () => {
    sendError(res, 404, "Not found");
  });
}

const server = createServer(async (req, res) => {
  try {
    if (req.method === "GET" && req.url === "/api/health") {
      sendJson(res, 200, { ok: true, candidates: candidates.length });
      return;
    }

    if (req.method === "POST" && req.url === "/api/analyze") {
      const body = await readJsonBody(req);
      const jdText = compactWhitespace(body.jd || "");
      if (jdText.length < 40) {
        sendError(res, 400, "Please provide a job description with at least 40 characters.");
        return;
      }

      const { pool, source } = candidatePoolFromBody(body);
      sendJson(res, 200, analyzeJD(jdText, pool, source));
      return;
    }

    if (req.method === "GET") {
      serveFile(req, res);
      return;
    }

    sendError(res, 405, "Method not allowed");
  } catch (error) {
    sendError(res, 500, error.message || "Unexpected server error");
  }
});

server.listen(port, () => {
  console.log(`Talent Scout Agent running at http://localhost:${port}`);
});
