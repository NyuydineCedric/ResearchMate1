# ResearchMate

A research workspace for students: plan projects, write and cite in a Word-style editor, build
questionnaires, analyse survey data and get AI help. Each account has a separate SQLite workspace.

This is a ground-up rebuild of the original ResearchMate AI. The Python/SQLite backend is
kept (and extended); the frontend is now **React** with one folder per page.

---

## Quick start

You need **Python 3.10+** and **Node 20+**.

```bash
# 1. Backend dependencies
python -m venv .venv
.venv/Scripts/python -m pip install -r requirements.txt     # Windows
# .venv/bin/pip install -r requirements.txt                 # macOS / Linux

# 2. Frontend dependencies
cd frontend && npm install && cd ..

# 3. (Optional) AI features
copy .env.example .env        # macOS/Linux: cp .env.example .env
# then put your key in .env:  GEMINI_API_KEY=...

# 4. Run
.\run.ps1                     # Windows
./run.sh                      # macOS / Linux
```

Open **http://localhost:5173**. Everything except the AI features works without an API key.

| Command | What it does |
| --- | --- |
| `.\run.ps1` / `./run.sh` | Development: API on `:8000`, Vite with hot reload on `:5173` |
| `.\run.ps1 -Production` / `./run.sh --production` | Builds the React app, then serves **everything from one process** at http://127.0.0.1:8000 |

### Already using the old version?

Copy your existing `backend/analyze.db` into this project's `backend/` folder. The first account
created after the upgrade adopts that existing workspace; later accounts receive separate data.

---

## Project structure

```
ResearchMate/
├─ backend/
│  ├─ server.py                 HTTP API + SQLite + Gemini (stdlib http.server)
│  └─ tests/                    unittest API and feature tests
├─ frontend/
│  ├─ index.html
│  ├─ vite.config.js            dev proxy: /api -> :8000
│  └─ src/
│     ├─ main.jsx · App.jsx     providers + routes (every page is lazy-loaded)
│     ├─ styles/                tokens.css (design tokens), base.css, fonts.css
│     ├─ api/                   one module per resource + a small fetch client
│     ├─ context/               Auth, Settings, Projects, Toast providers
│     ├─ hooks/                 useFetch, useConfirm, useLocalStorage, useBeforeUnload…
│     ├─ utils/                 format, csv, citations, richText (sanitiser), files…
│     ├─ components/
│     │  ├─ layout/             AppShell, Sidebar, navigation config
│     │  ├─ shared/             ProjectFormModal, ProjectSelect (used by several pages)
│     │  └─ ui/                 Button, Modal, Field, Tabs, Panel, Toast, Markdown… (each: .jsx + .css)
│     └─ pages/
│        ├─ Landing/ · Auth/    Public landing, sign-up and login pages
│        ├─ Dashboard/          Dashboard.jsx · Dashboard.css
│        ├─ Projects/           Projects · ProjectCard (+ css each)
│        ├─ Editor/             Editor · Ribbon · DocumentPaper · SavedDocuments
│        │                      WritingAssistantDialog · ExportDialog · useEditorCommands…
│        ├─ References/         References · ReferenceCard · ReferenceFormModal
│        ├─ Questionnaire/      Questionnaire · QuestionEditor · AiGeneratePanel
│        │                      ResponsesPanel · ResultsSummary · ResponseFormModal
│        ├─ Analysis/           Analysis · DatasetImport · OverviewTab · VariablesTab
│        │                      PreviewTab · QualityTab · DistributionChart · DataTable
│        ├─ Assistant/          Assistant · ConversationList · ChatThread
│        ├─ Settings/           Settings.jsx · Settings.css
│        └─ NotFound/
├─ .env.example · requirements.txt
└─ run.ps1 · run.sh
```

Every page folder owns its components **and** its CSS, with an `index.js` that re-exports the
page. Nothing page-specific leaks into a global stylesheet.

---

## What's new compared with the original

### Interface
- A new visual identity: **a highlighter on paper**. The yellow marker is used only for
  "you are here / this needs attention" (active nav, active tab, due-soon deadlines, text
  selection) so it keeps its meaning.
- **Dark mode** (follows your system, or choose in Settings), compact density, and a layout
  that works on phones (slide-in menu, wrapping ribbon, page auto-fits the screen).
- Self-hosted fonts, so the app looks the same offline.
- Real empty states, loading skeletons, inline form errors, toasts, and proper confirm dialogs
  instead of `window.confirm`.
- A public product landing page and responsive sign-up/login screens, with protected workspace routes.

### Accounts and workspace privacy
- Passwords are stored as scrypt hashes; sessions use server-validated, HttpOnly cookies and expire
  after 14 days.
- Each account uses a separate SQLite workspace database. The first account created after upgrading
  an existing install adopts its current workspace data; later accounts start with isolated data.
- Sign-up immediately creates an account. Email verification and password recovery are not included yet.

### Features that were missing
- **Edit and delete** projects, documents, datasets and AI conversations (the original could
  only create them).
- Project **search, status filter and sorting**; progress is one slider that saves as you let go.
- Research Library: discover papers through **OpenAlex, Crossref and Semantic Scholar**; look up DOI metadata; manage project-linked references; review BibTeX/RIS imports; and export styled bibliographies.
- Questionnaires: **reorder, duplicate** and remove questions, one-option-per-line editing,
  a per-question **results summary** with bars, and a participant preview that enforces
  *required* questions.
- Analysis: **drag-and-drop import**, and clearer overview / variables / preview / quality views.
- AI assistant: answers are **rendered as Markdown** (lists, tables, code), with copy buttons,
  suggested prompts and a saved conversation list you can delete from.
- Editor: **recovery copy** of unsaved work with a "restore draft" prompt, `Ctrl/Cmd + S`,
  an unsaved-changes warning, page-size / orientation / margin settings, zoom, focus mode,
  separate page sheets with automatic paragraph flow, and a live word / character / page count.
- AI writing: **long projects are generated in resumable sections** with a target page count
  and progress controls, rather than relying on one oversized model response.
- AI-written Markdown headings, lists, tables and emphasis are converted into document formatting
  when inserted, instead of appearing with literal `#` and `**` markers.
- AI editing: the assistant receives the document's rich HTML structure, so it can apply changes
  to actual headings and paragraphs rather than just their plain text. Preview the sanitized
  result before applying it. The assistant can also generate illustrations for insertion;
  images are stored locally and embedded into formatted exports.
- The writing assistant accepts optional sample documents (text-based PDF, DOCX, TXT, or
  Markdown). Their extracted text guides writing requests and long projects for that dialog
  session; uploaded files are not retained.

### Safety and correctness
- **`.env.example` said `GOOGLE_API_KEY`, but the backend only read `GEMINI_API_KEY`.**
  Following the example silently disabled AI. Both are accepted now.
- `httpx` is imported by the backend but was never listed in `requirements.txt`; it only
  worked because another package happened to install it.
- Pasting into the editor is **sanitised** (scripts, iframes, event handlers and unknown tags
  are removed), and saved documents go through the same allow-list.
- CSV exports are protected against **spreadsheet formula injection** (a survey answer like
  `=HYPERLINK(...)` is neutralised) and include a UTF-8 BOM so Excel reads accents correctly.
- Optimistic UI (progress, chat messages) **rolls back** if the server rejects the change.
- The backend can now serve the built frontend, with a path-traversal-safe static handler.

### Research Library & Citation Manager
- Search public academic indexes or fetch DOI metadata from Crossref. Search terms and DOI lookups are sent to those providers; returned metadata is presented for review before saving.
- Store PDF papers in the account's private SQLite workspace (up to 6 MB and 500 pages per PDF), read them in the browser, and save page-linked highlights and notes.
- Select APA 7, MLA 9, Harvard, Chicago, IEEE or Vancouver citations. The editor records inserted references and refreshes the bibliography from those citations when saving or exporting.
- Import and export BibTeX and RIS. Confirm imported metadata against the published source and your university's style guide.
- The Literature Review Assistant analyzes extracted text from selected PDFs. Selected paper text is sent to Google Gemini; responses must include page citations that match the supplied PDF pages. Scanned PDFs without selectable text can still be read and annotated but are not available for AI analysis.

### Questionnaire Design & Data Collection
- Generate draft questions with Gemini using a selected project's research brief and latest methodology draft; review and edit the result before saving.
- Build short- and long-answer, multiple-choice, checkbox, dropdown, Likert, linear-scale, Yes/No and date questions. Reorder questions, map them to objectives and variables, and add answer-based branching.
- Run AI review for clarity, neutrality, repetition, relevance and objective coverage. Findings are suggestions, not institutional approval or a substitute for supervisor review.
- Publish an account-free respondent link or QR code. Optional password protection, response limits, deadlines, anonymous/identified responses, consent confirmation and browser-level duplicate prevention are supported.
- Review response summaries, export CSV/Excel/PDF reports, and synchronize collected responses into a project-linked dataset for the existing Analysis module.
- Copy a print-ready questionnaire into the Document Editor as a separate draft, then edit, print or export it without changing the saved questionnaire.

---

## Tests

```bash
cd backend && python -m unittest discover -s tests
```

Backend tests cover the original behaviour plus authentication, per-account data isolation,
project edits, deletes, AI features, dataset formats and exports.

The React app was also exercised end to end in a real browser (project, reference, document,
questionnaire and dataset flows, paste sanitising, draft recovery, export, dark mode and a
mobile viewport) while building it.

---

## Good to know

- **Local by default.** The server binds to `127.0.0.1`. Accounts work locally, but this HTTP
  development server is not an internet-ready deployment by itself. For hosting, use a properly
  configured HTTPS reverse proxy and set `AUTH_COOKIE_SECURE=true`; protect and back up the
  database files on the server.
- Existing project data remains in `backend/analyze.db` and is assigned to the first account
  created after the account upgrade. Additional account workspaces are stored in
  `backend/analyze-users/`.
- **Long-project generation is incremental.** A 500-page target requires many model requests,
  so generation can take a long time and needs a configured Gemini API key. Pause between
  sections and resume while the document remains open.
- **Image generation needs a configured Gemini image model.** `GEMINI_IMAGE_MODEL` defaults
  to `gemini-3.1-flash-lite-image`; generated image data is stored in the local SQLite database.
  The provider may charge for image requests.
- **Citations are drafts.** They are built from what you type; always check them against your
  course's required style. AI output can contain invented facts or sources.
- The editor uses the browser's `execCommand`, which is deprecated but still supported
  everywhere. Replacing it with a library such as TipTap is the natural next step for richer
  editing and more robust pagination.
- `backend/server.py` is still a single ~2,000-line file. It is tested and works, so I left
  it alone; splitting it into `routes/`, `db/` and `ai/` modules would be a good next refactor.
- `run.ps1` was extended from the original, but I could only run the bash equivalent
  (`run.sh`) while building this. If the PowerShell script misbehaves on your machine, the
  plain commands work too: `python backend/server.py` and `npm run dev` in `frontend/`.
#   R e s e a r c h M a t e 1  
 