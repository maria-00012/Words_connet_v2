# Words Connect — Developer Handover

Words Connect is a browser-based, teacher-led paraphrasing workshop. One teacher runs one workshop while students join from phones or computers. This README describes the current implementation, local setup, development commands, assessment workflow, data lifecycle, deployment, and the locations of the technical specifications.

## Live Application

**Production URL:** https://words-connet.onrender.com/

## 1. Project Overview

The application guides students through six workshop stages, from writing a kind message to practicing and assessing paraphrases. Students join a teacher's active session using its QR code or link. The teacher uses a separate portal and controls activity windows, assessment, publication, and session ending.

The runtime is intentionally small: one Node.js process serves the React application, Express HTTP API, and Socket.IO connection. Session, participant, activity, and result data are held in memory. **There is no database or persistent session storage.** A server restart loses the active workshop and its results.

Words Connect is not a learning-management system: it has no permanent student accounts, teacher accounts, multi-classroom support, or multi-session administration.

## 2. Main Features

### Teacher Portal

- The public root URL opens the student welcome experience by default.
- The welcome page has an **Enter Teacher Portal** card and passcode window.
- The displayed demo passcode is `2420`. It is hardcoded in the frontend and is a convenience gate only; it is not secure authentication. See [Important Limitations](#14-important-limitations-and-development-notes).
- After entry, the browser receives a session-scoped teacher capability from the backend. The capability is kept in that browser's `sessionStorage` for refresh and reconnect during the browser session.
- The teacher sees the same activity interface as students, with stage controls directly below it.

### Student Interface and QR Joining

- The teacher dashboard provides a student URL and QR code for the current session.
- A student opens the link, enters a display name, and joins through Socket.IO. The server assigns a session-scoped participant ID and display number.
- Reconnect credentials and join retry keys are stored in browser `sessionStorage`; these are not permanent accounts or a substitute for stored workshop data.
- Joining can be opened or closed by the teacher. Closing it blocks new participants but permits valid reconnects.
- Student and teacher sessions can run in separate browsers/devices at the same time.

### Six Workshop Stages

1. **The Wall:** students each post one message. Posts appear immediately and anonymously; the teacher can delete inappropriate messages.
2. **Paraphrase Lab:** an ungraded Bubble Pop Activity teaches synonyms, sentence structure, and meaning preservation.
3. **Paraphrase Pit Stop:** a fixed three-question multiple-choice quiz with immutable answers and teacher-controlled reveal.
4. **Remix Studio:** two independent writing exercises, each with its own submission gate and response.
5. **Assessment:** the teacher evaluates submitted writing through the backend Groq integration, reviews/corrects marks, and publishes results.
6. **Insights:** students see their own published results and the leaderboard; teachers review class and individual results and download CSV.

The Welcome page, six stages, and Homework are navigation entries. Once students enter the active workshop, navigation among activities is local to each browser. Activity gates, accepted submissions, scoring, and publication are authoritative on the server; the selected activity view is not broadcast as a synchronized slide deck.

### Homework

Homework is the final navigation item. It links to the external paraphrasing practice site in a new tab: [paraphrasing-lovat.vercel.app](https://paraphrasing-lovat.vercel.app/). It is not embedded and does not submit work to Words Connect.

### Interactive Demo / Preview

The **Explore Demo** card opens a visibly labeled Preview using local sample data. Preview supports all six stages and Homework, including local quiz, Remix, assessment, and Insights interactions. It does not create a real participant or session, send submissions to the backend, change session state, or call Groq. The public card is the normal entry point; in a Vite development build, `/?preview=1` also initializes the Preview directly.

## 3. Technology Stack

| Area | Technology |
|---|---|
| Frontend | React 19, Vite 7, Tailwind CSS 4 integration, shared global stylesheet |
| Backend | Node.js ES modules, Express 5, Socket.IO 4 |
| Validation | Zod for HTTP and socket payload validation |
| Assessment provider | Groq Chat Completions API, called by the backend only |
| Tests | Node.js built-in test runner (`node:test`) |
| Package management | npm workspaces, root `package-lock.json` |
| Deployment shape | One Node web service serving static frontend, API, and Socket.IO |

The root `package.json` declares Node.js `^20.20.0 || >=22.12.0`. Use a Node release in that range.

## 4. System Architecture

```mermaid
flowchart LR
  Student[Student browser]
  Teacher[Teacher browser]
  Preview[Local Preview state]
  Vite[Vite dev server]
  App[Express + Socket.IO]
  Memory[One in-memory SessionManager session]
  Groq[Groq API]

  Student --> Vite
  Teacher --> Vite
  Preview --> Vite
  Vite -->|/api and /socket.io proxy in development| App
  Student <-->|same-origin in production| App
  Teacher <-->|same-origin in production| App
  App <--> Memory
  App -->|backend assessment requests| Groq
```

### Frontend and backend communication

- `frontend/src/App.jsx` composes the mode and session providers and chooses the student join page when the URL contains `?join=<sessionId>`.
- `frontend/src/context/SessionContext.jsx` manages HTTP entry/join requests, Socket.IO connection, session snapshots, retries, reconnect, and client-side activity state.
- In development, Vite serves the UI at port `5173` and proxies `/api` and `/socket.io` to Express at port `3001` (`frontend/vite.config.js`).
- In production, `backend/src/server.js` attaches Socket.IO to the same HTTP server as Express. With `NODE_ENV=production`, Express serves `frontend/dist` and its SPA fallback. API, UI, and sockets share one public port.
- `GET /api/health` returns `{"status":"ok"}`.

The backend is authoritative for session identity, permissions, activity gates, accepted submissions, assessment results, and publication. Socket.IO is the realtime transport; it does not replace server validation.

### Modes and teacher access

The frontend has `student`, `teacher`, and `preview` modes. Student role is established by the server join flow; Preview is a separate local state path. Teacher capabilities are session-scoped server tokens, but the **passcode challenge itself is frontend-only**: `AppLayout.jsx` compares the entry against `2420` before requesting `POST /api/sessions/teacher-entry`. The backend endpoint does not verify that passcode. Details and implications are in Section 14.

### Navigation and controls

`AppLayout.jsx` renders `StageRenderer` and then, for teacher/Preview mode, `TeacherControlPanel`. `StageRenderer` is shared across student, teacher, and Preview. The session's server stage advances from Welcome to The Wall; the later activity tab selected in each browser is local. Teacher gates and actions still update server state and broadcast their resulting activity/session snapshots.

## 5. Project Directory Structure

```text
.
├── README.md
├── package.json                 # npm workspaces and root commands
├── package-lock.json
├── .env.example                 # safe local environment template
├── docs/                        # eight architecture/specification documents
├── frontend/
│   ├── index.html
│   ├── package.json
│   ├── vite.config.js
│   ├── src/
│   │   ├── App.jsx              # application composition and entry routing
│   │   ├── main.jsx
│   │   ├── context/             # ModeContext and SessionContext
│   │   ├── components/          # stage views, navigation, teacher controls
│   │   ├── data/                # stage definitions and fixed/sample content
│   │   ├── utils/resultsCsv.js
│   │   └── styles.css           # shared visual system and responsive rules
│   └── test/                    # frontend Node tests
└── backend/
    ├── package.json
    ├── src/
    │   ├── server.js            # Express, Socket.IO, routes, event handlers
    │   └── session/
    │       ├── sessionManager.js
    │       ├── wallService.js
    │       ├── quizService.js
    │       ├── remixService.js
    │       └── assessmentService.js
    └── test/                    # service and Socket.IO tests
```

`frontend/dist/` is generated by the build and ignored by Git. `.env` is local-only and ignored by Git; `.env.example` is tracked. There is no `render.yaml` or Dockerfile in the repository.

## 6. Local Installation and Setup

Commands below use a POSIX shell (Linux/macOS). Clone the configured repository and install workspaces from the repository root:

```sh
git clone https://github.com/maria-00012/Words_connet_v2.git
cd Words_connet_v2
npm ci
cp .env.example .env
```

Open `.env` in a local editor and replace the Groq placeholder if you need live Stage 5 assessment. Do not paste a real key into source files, chat, or documentation. The core workshop can start without a Groq key, but submitted writing cannot be assessed successfully until a valid key is configured.

Start both development servers:

```sh
npm run dev
```

Open <http://localhost:5173>. The backend listens on port `3001` by default. The root `dev` script uses `concurrently` and stops the paired processes together.

## 7. Environment Variables

The backend scripts load `../.env` from the backend workspace with Node's `--env-file-if-exists` option. On Render, define variables in the service environment instead; do not deploy a `.env` file.

| Variable | Required? | Purpose and default |
|---|---|---|
| `NODE_ENV` | Set for production | `production` enables static frontend serving and the production host default. `.env.example` sets `development`. |
| `PORT` | No locally; provided by Render | HTTP and Socket.IO port. Defaults to `3001` if unset. |
| `HOST` | No | Optional bind-host override. Defaults to `127.0.0.1` in development and `0.0.0.0` in production. |
| `GROQ_API_KEY` | Required for Groq assessment only | Backend credential used for Groq requests. Never expose it to frontend variables or commit it. |
| `GROQ_MODEL` | No | Groq model name; defaults to `openai/gpt-oss-20b`. |

There are no frontend `VITE_*` secrets or database connection variables. Without `GROQ_API_KEY`, assessment requests are safely marked unresolved and publication remains blocked when submitted work still needs assessment.

## 8. Development and Production Commands

| Task | Command | Notes |
|---|---|---|
| Install dependencies | `npm ci` | Clean install from the root lockfile and npm workspaces. `npm run install:all` is also defined and runs `npm install`. |
| Run frontend and backend | `npm run dev` | Vite plus backend Node watch process. |
| Run frontend tests | `npm test --workspace frontend` | Executes `node --test` in `frontend`. |
| Run backend tests | `npm test --workspace backend` | Executes Node tests with the root `.env` available if present. |
| Run backend tests (root alias) | `npm test` | Root alias runs the backend test suite only. |
| Build frontend | `npm run build` | Produces `frontend/dist/`. |
| Build and start production locally | `npm run build` then `NODE_ENV=production npm start` | Express serves the built app and API/socket on one server. |

`npm start` does not build the frontend automatically. Build first. The local production command uses the root `.env` and the shell's production setting; the process defaults to port `3001` unless `PORT` is set.

## 9. Teacher and Student Workflows

### Teacher

1. Open the app root URL, choose **Enter Teacher Portal**, and enter the displayed demo passcode.
2. The app requests a teacher capability and opens or reuses the one in-memory session in `LOBBY`.
3. Share the displayed QR code or student URL. Start the workshop when ready.
4. Use the local stage navigation and controls beneath each activity. Open/close activity submission gates as needed.
5. Close both writing gates, evaluate submissions, resolve any flagged results, inspect or correct criterion marks, then publish.
6. At Insights, optionally download the CSV. **End Workshop** ends the current session, clears its in-memory state, disconnects joined students, and the teacher browser requests a fresh session with a new ID. The server process remains running.

### Student

1. Scan the teacher's QR code or open the student joining URL.
2. Enter a display name to join, or reconnect with the same browser session credential if disconnected.
3. Wait for the teacher to start the workshop, then choose **Start Learning**.
4. Participate in the activities. Each server-backed submission is checked against its activity gate and cannot be edited after acceptance.
5. Open Insights to see a waiting state before publication; after publication, see personal scores/feedback and the public leaderboard.

### Preview

Choose **Explore Demo** on the public welcome page, explore stage navigation, then choose **Exit Demo** to return. All Preview interactions and sample results remain local to the browser.

## 10. Workshop Stage Descriptions

| Stage | Current behavior |
|---|---|
| Welcome | Word Universe welcome card, paraphrasing introduction, student waiting/start flow, Teacher Portal card, and Explore Demo card. |
| 1 — The Wall | One accepted 10–200-character message per student, immediately visible and anonymous. Teacher can delete; deletion does not allow a replacement and deleted posts cannot be Remix sources. |
| 2 — Paraphrase Lab | Three local bubble interactions: Synonyms; Change the Structure; Keep the Meaning. Fixed examples, no score or submission. Each learner explores independently. |
| 3 — Paraphrase Pit Stop | Mission: “I have a plan.” Three fixed questions, 1 point each; correct options are A, A, C. First accepted answers are immutable. Teacher closes the quiz before revealing answers/explanations. |
| 4 — Remix Studio | Message Remix uses a teacher-selected visible Wall post or the fixed kindness fallback; it freezes when the exercise first opens. Academic Transfer always uses “Education opens the door to endless opportunities.” The exercises have separate gates, submissions, and counts. |
| 5 — Assessment | Teacher-controlled Groq evaluation, result validation/retry, criterion-only mark correction, weighted score and publication. |
| 6 — Insights | Students wait until publication, then see personal score breakdown/feedback and leaderboard. Teacher views class results and individual result details and can download CSV. |
| Homework | Final nav item opens the external practice activity in a new tab. |

The current Pit Stop content is implemented in `frontend/src/data/pitStopQuestions.js`; its backend scoring/reveal key and explanations are in `backend/src/session/quizService.js`. Keep those answer keys synchronized when changing quiz content.

## 11. Assessment System and Groq Integration

The backend assessment coordinator is `backend/src/session/assessmentService.js`. After both Remix submission gates are closed, the teacher can run **Evaluate All**. The server builds assessment input from stored student submissions, including each submission's snapshotted `sourceText` and response. The Academic Transfer source snapshot is the current fixed sentence shown above.

### Rubric and final score

| Criterion | Maximum |
|---|---:|
| Meaning preservation | 4 |
| Vocabulary variation | 2 |
| Sentence restructuring | 2 |
| Completeness and appropriate tone | 2 |
| **Each written exercise** | **10** |

The Pit Stop is 0–3 points. The final score is out of 100:

```text
30 × (Pit Stop / 3) + 35 × (Message Remix / 10) + 35 × (Academic Transfer / 10)
```

### Evaluation and publication

- The backend calls the Groq Chat Completions endpoint. The key is read from `GROQ_API_KEY`; the model uses `GROQ_MODEL` or defaults to `openai/gpt-oss-20b`.
- Only submitted student work is sent, in batches of up to five. Missing work after its window closes receives a recorded zero and is not sent to Groq.
- The request asks for structured JSON and treats student source/response text as untrusted data. Results are matched by IDs, then checked for schema, identity, criterion bounds, sum, and feedback validity before storage.
- Failed/invalid batches are retried up to three attempts. Unresolved submitted assessments stay flagged and block publication; they are not converted to zero.
- Feedback is read-only. The teacher may edit criterion marks only; the exercise total is recalculated as their sum. A correction recomputes the final score and ranking.
- Students cannot see assessment details before the teacher publishes. After publication, each student sees their own results; the leaderboard is visible to participants.
- Preview assessment and Insights use local sample fixtures and do not call Groq.

## 12. Session Management and Data Lifecycle

`backend/src/session/sessionManager.js` owns a single session reference and its in-memory maps for participants, credentials, Wall messages, quiz answers, Remix submissions, and assessment results. There is no database, disk persistence, backup, or session recovery after restart. Browser `sessionStorage` holds scoped identity/reconnect credentials and idempotency data, not authoritative workshop records.

The lifecycle is `LOBBY` → `ACTIVE` → ended. Teacher entry creates a session if none exists or reuses the current one. The teacher starts the workshop and can independently manage student joining and activity gates. Valid reconnections preserve a participant identity and accepted submissions while that server session exists.

When the teacher ends a workshop, `SessionManager.endSession()` removes the current session from memory. Connected students receive the ended event, their browser session activity state is cleared, and their sockets are disconnected. The teacher client clears its local state and calls teacher entry again, creating a fresh session ID. The Node process stays up. A process restart also loses all data; there is no export archive or recovery mechanism.

## 13. Deployment on Render

Deploy as **one Node.js Web Service** from the repository root, not as a separate static frontend and backend. There is no Render blueprint in this repository; configure the service in Render's dashboard.

| Render setting | Value |
|---|---|
| Runtime | Node |
| Root directory | Repository root (default) |
| Build command | `npm ci && npm run build` |
| Start command | `npm start` |
| Health check path (optional) | `/api/health` |

Set service environment values:

- `NODE_ENV=production`
- `GROQ_API_KEY` with a valid Groq key, stored as a secret
- `GROQ_MODEL` only if selecting a model other than the application default

Render supplies `PORT`; the server reads it and binds to `0.0.0.0` in production by default. Do not set `HOST` unless deliberately overriding that behavior. The package's Node engine range is `^20.20.0 || >=22.12.0`; Render can select a compatible version using the package engine or its [Node version configuration](https://render.com/docs/node-version). See Render's [Node/Express Web Service guide](https://render.com/docs/deploy-node-express-app) for current dashboard steps.

After deploy, check `https://<your-service>/api/health`, open the public root as teacher, and test the QR link from another device/network. Any Render restart or redeploy clears the active in-memory session. Run one service instance only; multiple instances would each have separate, unsynchronized memory.

## 14. Important Limitations and Development Notes

### Security: teacher passcode is a demo gate

The displayed passcode `2420` is intentionally disclosed in the UI and checked in frontend code. It is included in browser-delivered code and is not sent to or validated by the backend. In addition, `POST /api/sessions/teacher-entry` is callable directly and issues a teacher capability without a passcode. Therefore this flow is **not a security boundary**. Do not treat it as authentication for sensitive or untrusted public deployment. A production deployment needing protected teacher access requires a server-validated authentication design.

Student QR joining is a separate name-entry flow and does not itself grant teacher identity. Once a teacher capability is issued, the server validates it for teacher-only socket actions and teacher snapshots.

### Operational limitations

- All authoritative workshop state is in memory. A restart, redeploy, or process replacement loses the workshop, submissions, and results.
- Only one session per server process is supported. Horizontal/multi-instance operation is not supported.
- Only CSV export is implemented. Do not rely on older documentation references to JSON export or an independent post-session clear control. End Workshop currently clears the session and immediately prepares a fresh teacher session.
- The teacher can change the activity view locally; activity selection is not synchronized as a presentation slide. Gates and submissions are synchronized.
- Groq assessment requires outbound network access and a valid backend key. Without it, submitted assessments remain unresolved and publication is blocked.
- Homework requires an internet connection when opened.
- The code has automated frontend and backend tests, but no claim is made here that a 30–50 participant load/soak test has been completed.

### Source of truth and documentation drift

The docs folder contains approved design and data contracts, but some status/content passages are historical. In particular, `05-ASSESSMENT-SPECIFICATION.md` retains the former university-clubs Pit Stop content while the application now uses “I have a plan.”; `02-SYSTEM-ARCHITECTURE.md` and parts of `03-USER-WORKFLOWS.md` describe teacher entry without the current frontend demo passcode; and roadmap statuses in `07-IMPLEMENTATION-ROADMAP.md` are not a reliable inventory of current completion. For implementation behavior, use the source and tests identified in this README, and reconcile the technical documents before using them as a change checklist.

When changing an activity's fixed content, update its frontend display/sample data, backend authority or assessment source where applicable, and tests together. Never expose Groq credentials to `frontend/` or commit `.env`.

## 15. Existing Technical Documentation

All eight documents are under [`docs/`](docs/):

| Document | Coverage |
|---|---|
| [01 — Project Overview](docs/01-PROJECT-OVERVIEW.md) | Purpose, scope, requirements, design decisions, and unresolved product questions. |
| [02 — System Architecture](docs/02-SYSTEM-ARCHITECTURE.md) | Client/server boundaries, modes, realtime design, session security, assessment, and deployment architecture. |
| [03 — User Workflows](docs/03-USER-WORKFLOWS.md) | Teacher/student/Preview journeys, quiz behavior, assessment/publication, and ending workflow. |
| [04 — Data Models and Events](docs/04-DATA-MODELS-AND-EVENTS.md) | Session/activity models, Socket.IO event contracts, and HTTP endpoints. |
| [05 — Assessment Specification](docs/05-ASSESSMENT-SPECIFICATION.md) | Quiz and writing rubric, score formula, Groq prompt constraints, validation, retries, and publication policy. Note: quiz wording in this document is out of date versus current code. |
| [06 — UI and Design Specification](docs/06-UI-AND-DESIGN-SPECIFICATION.md) | Shared stage layout, modes, responsive requirements, and per-stage interface details. |
| [07 — Implementation Roadmap](docs/07-IMPLEMENTATION-ROADMAP.md) | Original phased plan, acceptance criteria, tests, and historical completion statuses. |
| [08 — Risks and Test Plan](docs/08-RISKS-AND-TEST-PLAN.md) | Security, privacy, persistence, load, Groq, Preview, and rehearsal risks/tests. |

Treat these documents as design history and detailed intent, subject to the current-code notes in Section 14. This README is an onboarding summary, not a replacement for the detailed data contracts or assessment specification.
