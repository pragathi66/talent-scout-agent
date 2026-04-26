# Talent Scout Agent

AI-powered talent scouting and engagement prototype for the Catalyst problem statement.

The app takes a job description, parses hiring requirements, discovers matching candidates from a sample talent pool, simulates personalized outreach, estimates genuine candidate interest, and returns a ranked shortlist scored on:

- Match Score: how well the candidate fits the job description.
- Interest Score: how likely the candidate is to respond positively after outreach.

## Quick Start

No package install is required.

```bash
node server.js
```

Open:

```text
http://localhost:3000
```

If port `3000` is busy:

```bash
PORT=3001 node server.js
```

On Windows PowerShell:

```powershell
$env:PORT=3001; node server.js
```

## Deploy

This repo includes `render.yaml` for a simple Render web service deployment.

1. Push the project to GitHub.
2. Create a new Render Blueprint from the repo.
3. Render will run `node server.js`.
4. Use the Render URL as the Project site URL in the submission form.

## What The Prototype Does

1. Recruiter pastes a job description.
2. Recruiter optionally pastes or imports a bulk candidate pool as CSV, JSON, or profile blocks.
3. The agent extracts role title, seniority, experience, work mode, location, compensation, skills, industries, and responsibilities.
4. The agent scans either the pasted candidate pool or the sample pool in `data/candidates.json`.
5. Each candidate receives an explainable Match Score.
6. The engagement simulator generates a recruiter outreach conversation and estimates Interest Score.
7. The agent trace records each reasoning step with the evidence used.
8. The app ranks candidates by a combined score and shows explainability, risks, score breakdown, and simulated outreach.
9. The recruiter can export the shortlist as JSON.

## Architecture

```mermaid
flowchart LR
  A["Recruiter JD"] --> B["Browser UI"]
  B --> C["POST /api/analyze"]
  C --> D["JD Parser"]
  D --> E["Candidate Discovery"]
  E --> F["Match Scorer"]
  F --> G["Engagement Simulator"]
  G --> H["Interest Scorer"]
  H --> I["Agent Trace"]
  I --> K["Ranker"]
  K --> B
  J["data/candidates.json"] --> E
```

### Main Files

- `server.js`: local HTTP server, API routes, parsing, scoring, ranking, and simulated engagement logic.
- `public/index.html`: recruiter workflow UI.
- `public/app.js`: frontend state, API calls, rendering, JSON export.
- `public/styles.css`: responsive app styling.
- `data/candidates.json`: sample candidate profiles with skills, motivations, concerns, recent signals, openness, compensation, and availability.

## Candidate Input

The candidate box accepts:

- CSV copied from a spreadsheet.
- JSON array of candidate objects.
- Plain profile blocks separated by a blank line or `---`.

Leave the candidate box empty to use the built-in sample pool.

### CSV Example

```csv
name,title,location,remote,experience,skills,industries,seniority,summary,availability,compensation,openness
Priya Sharma,AI Product Engineer,Bengaluru India,true,6,"TypeScript; React; Node.js; Python; LLMs; RAG; PostgreSQL","AI; SaaS",senior,"Built AI workflows and recruiter-facing dashboards for a B2B SaaS team",2,52,86
Kabir Menon,ML Engineer,Hyderabad India,true,5,"Python; LLMs; Vector Search; Evaluation; AWS","AI; Recruiting",mid,"Ships retrieval and scoring systems for candidate intelligence products",4,46,78
```

### Profile Block Example

```text
Name: Priya Sharma
Title: AI Product Engineer
Location: Bengaluru India
Experience: 6 years
Skills: TypeScript, React, Node.js, Python, LLMs, RAG
Summary: Built AI workflows and recruiter-facing dashboards.

---

Name: Kabir Menon
Title: ML Engineer
Location: Hyderabad India
Experience: 5 years
Skills: Python, LLMs, Vector Search, Evaluation, AWS
Summary: Ships retrieval and scoring systems.
```

## Scoring Logic

### Match Score

Weighted score from 0 to 100:

- Skills: 43%
- Seniority and experience: 16%
- Location and work mode: 11%
- Industry overlap: 10%
- Recent candidate signals: 9%
- Availability: 6%
- Compensation fit: 5%

The skill scorer supports direct matches and adjacent matches. For example, `RAG` can receive partial credit from `Vector Search`, `LLMs`, or `Evaluation`.

### Interest Score

Weighted score from 0 to 100:

- Candidate openness: 42%
- Match Score: 24%
- Motivation alignment: 18%
- Availability: 10%
- Compensation fit: 6%
- Concern penalty: subtracted for risks like compensation mismatch, remote mismatch, or "not actively looking".

### Final Ranking

```text
Combined Score = Match Score * 0.62 + Interest Score * 0.38
```

## Sample Input

```text
Role: Senior AI Product Engineer
Location: Bengaluru or remote India
Experience: 5+ years
Compensation: up to 65 LPA

We are building an AI-powered recruiting agent that parses job descriptions,
discovers matching candidates, generates personalized outreach, and ranks the
shortlist by match quality and genuine candidate interest.

Required skills: TypeScript, React, Node.js, Python, LLMs, agents, RAG,
vector search, PostgreSQL, AWS.

Nice to have: recruiting or HRTech experience, ranking systems, evaluation,
strong product thinking, and comfort speaking directly with recruiters.
```

## Sample Output

For the sample input above, the top five ranked candidates are:

| Rank | Candidate | Title | Match | Interest | Combined |
| --- | --- | --- | ---: | ---: | ---: |
| 1 | Dev Malhotra | Founding Engineer | 81 | 86 | 83 |
| 2 | Aarav Mehta | Senior ML Engineer | 82 | 78 | 80 |
| 3 | Tara Shah | AI Product Engineer | 79 | 80 | 79 |
| 4 | Neha Iyer | Full Stack Product Engineer | 70 | 77 | 73 |
| 5 | Ishaan Kapoor | MLOps Engineer | 71 | 71 | 71 |

The UI also shows:

- Agent trace for the Parse, Discover, Engage, and Rank steps.
- Parsed JD requirements.
- Candidate score breakdown.
- Matched and missing skills.
- Recent intent signals.
- Risk flags.
- Simulated recruiter outreach and candidate replies.

## Demo Walkthrough

Suggested 3 to 5 minute demo video flow:

1. Open `http://localhost:3000`.
2. Show the sample JD already loaded in the text area.
3. Show that the candidate pool can be left empty for built-in samples, or filled with bulk CSV/JSON/profile blocks.
4. Click `Run agent`.
5. Walk through the parsed role signals: seniority, work mode, experience, compensation, and skills.
6. Show the agent trace for Parse, Discover, Engage, and Rank.
7. Show the ranked shortlist and explain Match Score vs Interest Score.
8. Open the top candidate, Dev Malhotra, and explain why he ranks first.
9. Show the simulated outreach transcript and how candidate interest is scored.
10. Select a lower ranked candidate to show explainability and risk differences.
11. Click `Export shortlist` to produce a JSON recruiter handoff.

## Submission Checklist

- Working prototype: run locally with `node server.js`.
- Source code: include this project in a public Git repository.
- README: this file.
- Architecture diagram: included above.
- Scoring logic: included above.
- Sample input and output: included above.
- Demo video: record the walkthrough and submit the video link.
- Project site URL: use a local URL for judging, or deploy the static app plus Node API to a service that supports Node.

## Notes

This prototype uses a deterministic local agent so the demo works without paid APIs or external services. In a production version, the same architecture can connect the parser, candidate enrichment, and outreach copy steps to live sourcing APIs and an LLM service, while keeping the scoring rubric auditable for recruiters.
