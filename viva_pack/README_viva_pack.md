# INVESTRA AI — College Viva Project Handover Pack

This folder contains a complete, ground-truth handover pack generated strictly from the actual INVESTRA AI repository (`_legacy_vite_app/` + `backend/`). No source files were modified, and no secrets are included.

## File Index

| File | What It Covers |
|---|---|
| [01_overview.md](./01_overview.md) | Project name, purpose, 6+ main features with routes & files, real vs sample vs simulated vs rule-based table, live URLs, and full route list. |
| [02_tech_stack.md](./02_tech_stack.md) | Exact package versions from `package.json` (frontend & backend), backend/DB/auth checklist, external APIs, and Vercel hosting. |
| [03_architecture_and_data_flow.md](./03_architecture_and_data_flow.md) | Folder tree, ASCII data-flow diagrams (market snapshot/live overlay, workspace/MongoDB/localStorage, auth/email), state management, routing, and build pipeline. |
| [04_data_sources.md](./04_data_sources.md) | Provenance & as-of dates for market data (`2026-11-30`), news, lexicon, finfluencers, and dashboard charts; complete list of active & purged `localStorage` keys. |
| [05_features_explained.md](./05_features_explained.md) | Step-by-step walkthrough of every feature: what the user sees, files/functions, reads/writes, and known limitations. |
| [06_algorithms_and_formulas.md](./06_algorithms_and_formulas.md) | Exact formulas, thresholds, worked numeric examples from real snapshot data, and short code excerpts (<30 lines each). |
| [07_how_to_run_and_deploy.md](./07_how_to_run_and_deploy.md) | Exact CLI commands (install, dev, build, preview, fetch/refresh-data, self-checks, backend tests), env var names, `vercel.json`, and redeploy steps. |
| [08_security_privacy_limitations.md](./08_security_privacy_limitations.md) | Data storage & isolation, what is NOT stored, third-party data sharing, security controls, disclaimers, and future scope. |
| [09_viva_qa.md](./09_viva_qa.md) | 30 likely viva questions + 10 tricky "gotcha" questions with short, honest, code-backed answers. |
| [10_problems_found.md](./10_problems_found.md) | Honest audit of bugs, inconsistencies, and deployment risks found in the code, plus a 25-item accuracy verification spot-check. |
| [project_all_in_one.md](./project_all_in_one.md) | Single concatenated document combining files `01` through `10` (under 60,000 characters) for easy one-file upload or printing. |
