# AISI AI Labs architecture

Status: local learning preview, reviewed 27 September 2026. This is not a
multi-user service, government work platform or completed departmental image.

## Purpose and trust boundary

APS professional development with ONLY public information. Nothing OFFICIAL
or non-public. NEVER connect the device to government networks, accounts or
internal systems. The app explains this boundary; it cannot enforce it.

```text
Omarchy desktop entry → launch.py → loopback Python server (server.py)
                                     ↕ same-origin HTTP + mutation token
                                local browser interface (web/)
                                     ↓ explicit launch, argv allowlist
                            Ghostty / AI CLI / desktop application
                                     ↓ tool-owned permissions and network
                              public learning services
```

The browser interface is privileged: it can request approved local launches.
Generated project HTML is opened as a file, never served from the hub origin.
Project folders are working directories, NOT security sandboxes. Tools run as
the learner's Linux user and can have wider filesystem/network access.

## Component map

| Component | Responsibility |
| --- | --- |
| `launch.py` | Start/reuse this checkout's loopback service, safe targeted restart, open Omarchy webapp |
| `revision.py` | Fingerprint runtime source and curated JSON without reading learner state |
| `server.py` | HTTP boundary, acknowledgement, project validation, tool launches, progress |
| `catalogue.py` | Curated tool allowlist, activities, lessons, public references |
| `content/` | Supplemental lessons, web/media profiles, benchmark/research directory, per-item editorial records and learning changelog |
| `content_review.py` | Offline fingerprints, review dates and coverage checks; no claim of factual verification |
| `templates.py` | Authored public starter files and briefs |
| `policy.py` | Programme rules and acknowledgement version |
| `configuration.py` | Ephemeral keys, persistent non-secret model overrides, CLI adapters |
| `storage.py` | Unique private temporary file + atomic replacement for JSON state |
| `feedback.py`, `web/feedback.js` | Explicit local comments and facilitator email-report preparation |
| `maintenance.py` | Read-only Mise inventory; opt-in allowlisted public release checks |
| `documentation.py` | Explicit allowlist of documents presented in the app |
| `web/app.js` | Hash routing, labs, tools, learning diagrams, authored simulations |
| `web/programme.js` | Rules, settings, model preferences, inventory, document renderer |
| `web/session.js` | Optional first-session route and temporary manual handover checklist |
| `web/style.css`, `web/icon.svg` | Local visual assets; no CDN or frontend build |
| `logos.py`, `web/logos/` | Explicit product-to-SVG mappings and bundled assets/provenance; text fallback for unmatched tools |
| `tests/`, `scripts/smoke.mjs` | Unit/HTTP tests and isolated Chromium integration checks |

`programme.js` and `session.js` load before `app.js`; their functions use shared app globals only
after bootstrap. Preserve that ordering. Templates escape untrusted text with
`esc`; do not insert project names, provider responses or model IDs as raw HTML.
Keep dependencies minimal; the backend uses Python's standard library only.

The `web-chats` route retains its stable identifier but is labelled Web & media.
Creative profiles reuse its guarded external navigation; ComfyUI points to docs,
not a local installation. `keep-current` renders `RESOURCES` from bootstrap and
participates in search. These are curated local records, never embedded external
pages, scraped rankings or automatic feeds. Resource buttons share the existing
acknowledgement/destination confirmation; source citations open labelled online
links. `resource:<id>` records join the exact editorial coverage check. No new
API-key adapters, model calls or installation commands are introduced.

`#omarchy-help` is an offline orientation page available from a persistent
header link and the sidebar invitation, including before acknowledgement.
Its single content source is `content/omarchy_help.json` (`OMARCHY_HELP` in
bootstrap), tracked as `help:omarchy`. Search includes the guide. Keyboard
labels are inert text: no simulated keypresses, desktop dispatchers, config
reads or shell commands run when viewing it. The version note is an editorial
baseline, not detection of the current image. Recheck installed defaults,
active bindings and the official manual when preparing a new laptop image.

## Data and lifecycle

The offline routes #first-session and #finish-session use the single curated
content/session_guides.json source, provided by bootstrap as session_guides.
They are reachable before acknowledgement and from persistent header links,
the launchpad/Learn starting route and search. They do not launch tools or
create projects automatically; existing project/action gates still apply.

Finish-session ticks live only in a JavaScript Set for the current tab,
survive in-tab navigation and reset on reload. They are not stored in browser
storage or sent to the server, and do not affect learning bookmarks. The
explicit Forget keys held by Labs button reuses /api/configuration/forget;
it does not require acknowledgement. On failure it makes no removal claim.
Successful forgetting does not auto-tick a step or verify external sign-out.
No new logout, process termination, revocation, reset or deletion API exists.
Guide links and strings render as escaped, locally curated content. Guide
fingerprints are included as guide:<id> in the editorial inventory.

The first-session identifier remains stable but is labelled Getting started.
Its single setup step and three paths (chat, desktop, build) replace the timed
five-step route. #first-session presents the choices and #first-session/<path>
shows and focuses the selected route. Unknown path IDs leave the choices
available. No path selection is stored.
The desktop and chatbot offline activities do not require acknowledgement;
project creation and external destinations retain their existing gates.
The chatbot route uses the existing web-chat lesson for its offline comparison
and presents live chat as an optional follow-up.
The chatbot exercise copies only its authored practice prompt on explicit
request; failure leaves the prompt selectable. The web directory links back to
the exercise and never sends the prompt to a provider. The home page labels the
first project as most recently created, not last used; it adds no activity
tracking. The project-files action uses the existing allowlisted launch route.
Mobile navigation opens on request and closes on route changes.

Learn uses three suggested groups in web/app.js, with each stable lesson ID
listed exactly once (checked by the browser suite). These are navigation groups,
not locked prerequisites or assessment levels. The new ai-basics, agentic-commerce and agent-incidents lessons live in content/lessons.json.
ai-basics's glossary array is the canonical source for #glossary, #glossary/<term>
and search. Each glossary entry keeps a concise beginner definition up front and
includes a detail field rendered inside a native details/summary disclosure
(Dig deeper: <term>) so learners can inspect technical mechanics and boundaries
on demand. The generation note cites original diffusion papers for repeated
denoising as one image-generation method, without a universal architecture claim.
The training section and glossary definition explain parameters as
learned numbers before the optional technical detail. Lesson sections also
accept an optional third string ([title, body,
detail]) rendered as a native section-detail disclosure. The chat-agents diagram (#agent-diagram) contrasts one chat turn with an offline
agent cycle of goal, tool, result and check. A failed check returns to the goal,
and the same five authored steps stay under the cycle.
Each agent-loop step includes a learner checkpoint: define the expected result,
decide before tool execution, inspect returned evidence, compare the result, and
review the work. Checkpoints join the persistent step announcement. The guardrail
introduction places its six requests at the same permission checkpoint, before
execution, in a different fictional task. These are authored offline examples;
passing their checks does not establish a real tool's safety. The agentic-commerce
lesson renders an offline interactive four-layer protocol and mandate walkthrough
(#commerce-diagram) comparing within-mandate checkout and out-of-mandate cart
rejection across MCP, A2A, ACP, UCP, AP2, FIDO passkeys, Visa Intelligent
Commerce and Mastercard Agent Pay with no real payment calls. A scale on that
walkthrough places the fictional cart against the $50 cap: inside, past the
line, or not yet signed. The rejected ending still shows $0 settled. Commerce
activity pulses run once per selected step; only connections into active layers
pulse. Completed and rejected connections stay static. Existing step controls
pace the walkthrough, and reduced motion disables pulses. Its caption distinguishes
layer connections from live traffic and the simulation from spend enforcement.
The image-video
diagram is three steps: a public storyboard, optional generation, and a review.
Its caption says generation is a choice and a provenance label is not proof.
The leaderboard diagram is unchanged. The chat-agents lesson
also renders "You're the guardrail" (#guardrail-game) from `guardRequests` in
web/app.js: six fictional requests, an Allow / Ask / Block choice each, feedback,
a score and a recap. State lives in memory only and resets with Play again.
The agent-incidents
lesson renders a five-mode offline interactive incident explainer
(#incident-diagram) from one incidentCases object in web/app.js. It covers the July 2026
evaluation sandbox escape and Hugging Face intrusion, the June–September 2026
OpenAI agent access to the Medicare statistics portal, the 2024–2025 Hugging Face
pickle/Spaces/smolagents advisories, 2025 MCP tool poisoning / GitHub private-repo
exfiltration and 2025 EchoLeak (CVE-2025-32711). Each stage carries an evidence
label (stated by the organisation, reported by news outlets, the source's inference,
not disclosed, or Labs advice) and links to the case sources for that stage. Each
case ends with a three-option Break the path check (local state only, not saved)
and its own source list. External links open in a new tab with noopener, noreferrer
and no referrer. Example payloads are labelled as illustrative, not real logs.
The July 2026 mode is a two-zone map: evaluation sandbox, network boundary and
Hugging Face. An Activity marker shows the active place and the boundary bar shows
held, crossed or contained. The Medicare mode is a day-scaled SVG timeline with an
ordered event list. Play the stages works in every mode. Playback stops on manual choice, mode change
or route change, and the crossing motion is disabled when the reader prefers
reduced motion. The other modes keep the shared stage strip. The lesson's review fingerprint covers
lessons.json only; the walkthrough in web/app.js needs manual source review, and
tests/test_content.py blocks phrases removed as unsupported.
A case with a `replay` array (currently the Hugging Face, Medicare, Invariant Labs GitHub MCP and EchoLeak
cases; `replayAgent` names the agent) also offers "Watch it as the agent": a labelled
message feed (Dramatised, Quoted, Reported, Not shown here), each line linked to
the case sources. Nothing plays until the reader presses Play; Pause, Skip to the
end and Restart are available. New lines are appended to a `role="log"` list so
a screen reader hears only the new line. Opening the replay waits for Play in
both motion modes. Under reduced motion, Play shows every line at once without
a playback timer. Browser checks cover all four cases, keyboard play and pause,
restart focus and cancellation on view, mode or route change. The replay saves
nothing, and
`tests/test_content.py` checks its labels, sources and wording rules.
Speakers come from `replaySpeakers`; government speakers have initials only.
The `board` and `reasoning` speakers carry agents' own words and may only be
`quoted` from a published source (tested); the `agent` speaker stays
dramatised. Agent-side speakers and the Labs note get an original inline-SVG
robot from `robotAvatars` (agent, steered, board, reasoning, labs; a case can
set `replayRobot`). Organisations keep their logos and government speakers
keep initials. The newest robot blinks unless reduced motion is set.
Term routes focus a validated existing ID; no user text is inserted
into selectors or HTML. Related links return to the original lesson IDs.

Step changes in the agent loop, commerce walkthrough, incident stages and the
guardrail game are announced through one persistent `#announcer` live region
in `index.html`, via `announce()`. Those diagrams rebuild their markup with
`innerHTML` on each step, so they carry no live regions of their own; a live
region inserted along with its content is often not read out. The replay feed
keeps its own `role="log"` because it appends lines rather than re-rendering.

The prompting, context and checking lessons reuse the existing exercise record
for everyday public-tool practice. Copy buttons carry a validated lesson ID and
read that lesson’s prompt, which includes its source facts. #web-chats/<lesson-id>
and #web-tool/<tool-id>/<lesson-id> keep return links to a known exercise;
unknown exercise IDs fall back to web-chat. No
external destination or learner state is accepted from the route. Existing
lesson IDs, project data and launch gates are unchanged.

Optional lesson fields: exercise holds authored facts, a prompt, steps, checks,
a flawed sample, explanation and reflection; worked_example holds context,
before/after text, a question and explanation; next_links holds internal label/
destination pairs. The browser renders escaped text and native details/summary
disclosures. There are no new input stores, model calls or backend APIs. Revealing
an explanation is local UI state and resets on navigation. No exercise, quiz or
reflection responses are collected. Lesson reading estimates exclude activities.

The terminal lesson in catalogue.py owns command_practice: seven ordered command,
meaning, expected-result and fixture-output records. terminalCommandGuide() in
web/app.js renders that same source in the terminal lesson and the desktop path's
native disclosure in web/session.js. Text, code and button attributes are escaped.
Fill buttons only populate/focus the practice input; Run buttons and form submission
call the existing browser-only simulator. Successful cd produces no simulated
stdout; separate Practice note feedback explains silence. At its root the
simulation explicitly reports its boundary rather than implying a real shell
cannot leave a project. No new API, execution capability or persistence exists.
The browser suite runs the ordered commands against their expected output and
checks errors, input-only actions, keyboard controls and zero network requests.

Default data root: `~/.local/share/aisi-labs-2/`. Display branding is independent
of this stable identifier. `--data-dir` gives tests a temporary isolated root.

- `projects/<id>/`: user files and `.aisi-project.json`; never overwrite a previous attempt.
- `playground/`: working directory for tool launches outside a project.
- `progress.json`: Linux-account-wide learning bookmarks, not scored assessments.
- `models.json`: non-secret model overrides for four supported launch adapters.
- `server.log`, `launch.log`, `launch.lock`: diagnostics and launcher coordination.
- Memory only: API keys, acknowledgement and random mutation token.

Closing the window does not stop the hub. Restart forgets keys/acknowledgement
but preserves projects, progress and model preferences. Concurrent state writes
use locks; JSON replaces use unique mode-0600 temporary files. Preserve corrupt
state and report it instead of silently resetting a learner's work. This is not
a database transaction spanning an entire project creation.

The server captures a source fingerprint before importing the application
modules. Health exposes that startup fingerprint, checkout root and process ID.
Opening the launcher compares it with the current Python sources and content
JSON. It reuses a current service and safely restarts a stale or legacy service.
A browser refresh alone does not reload Python modules or catalogues; reopen
the launcher after an update. Restart verification requires the same user,
exact default server arguments and a matching interpreter executable through
/proc. It accepts a different Python installation but refuses ambiguous,
unrelated or custom-port/data-root processes. These checks do not authenticate
against hostile processes sharing the Linux account.

## HTTP boundary

The optional #feedback page stores explicit category/comment submissions as
private per-record JSON files in DATA/feedback/. It attaches no project, page,
usage or device data. Feedback text is absent from bootstrap. POST /api/feedback
and /api/feedback/review retain Host/Origin/token/body-size controls and are
available before acknowledgement. Categories and the message limit are supplied
as non-sensitive bootstrap options. A draft receipt makes identical retries
idempotent; mismatched retries refuse to overwrite. The collection is bounded,
corrupt/linked records are preserved and reported, and exports never prune it.
Facilitator review explicitly loads a plain-text report for copy/download and
manual email. It has no reviewer authentication or email connection. Shared
Linux-account visibility and public-only limits are displayed. See
docs/FEEDBACK.md for the retention and manual handover process.

Bind `127.0.0.1` only. GET requests validate Host and reject cross-site fetches;
mutations require exact Origin and a per-process token. Static files and API
routes are allowlisted. POST bodies are capped at 8192 bytes; connections have
a 15-second timeout. CSP prohibits external scripts, frames and remote assets.
Do not expose this standard-library development server to a LAN or reverse proxy.

Logo requests are exact allowlisted `/logos/<name>.svg` routes, not general
directory access. Images are decorative beside visible product names, loaded
from the hub only, and checked for active/external SVG content in tests. A
capturing error listener restores a text badge if loading fails; no inline
event handlers or third-party asset requests are introduced. CLI and chatbot
logo mappings are distinct, so GitHub Copilot is not used for Microsoft Copilot.
A third `org` mapping serves marks for organisations named in the incident
walkthrough (`incidentOrgs()` in `web/app.js`). It deliberately has no
government entries: government bodies appear as text, never as a crest.
A `product` mapping covers products named in lesson text that have no tool or
web-chat entry (currently Ollama and the Model Context Protocol). `lessonProducts` in `web/app.js` lists, per
lesson, the products shown in its "Named in this lesson" strip; a unit test
checks each name appears in that lesson's text. An entry with an empty key
(OpenClaw) shows initials only. `nameStrip()` renders both the
lesson strip and the incident organisation strip.
Product captions and Reported replay labels have computed-colour contrast
checks in the browser suite. Product strips and all four replays are checked
at 320, 390 and 1440 pixels, including horizontal overflow within the feed.
All eight desktop entries have local icons. Terminal uses Ghostty (the actual
launcher); Files uses an authored generic folder because xdg-open selects the
system default. SVG tests allow the passive masks/filters in native VS Code
artwork, never scripts, external images or embedded HTML.

POST routes: `/api/acknowledge`, `/api/projects`, `/api/checks`, `/api/progress`,
`/api/launch`, `/api/configuration/key`, `/api/configuration/forget`,
`/api/configuration/model`, `/api/maintenance`. Bootstrap returns catalogue,
state and key-presence booleans, NEVER key values. The acknowledgement gate
covers creating projects, launching tools, setting keys/models and online checks.
Reading guides, forgetting keys and local version inspection do not need it.

These controls reduce browser-origin attacks. They do not isolate hostile
processes, extensions or people sharing the same Linux account. There is no
user authentication, per-learner authorisation, input classification or DLP.

## Tool configuration and credentials

Launches are argument arrays with a fixed command allowlist; never `shell=True`.
Model overrides use validated single arguments (`--model`, ID), independent of
whether a hub key is set. Empty means no override, not a claim of the newest
model. Native settings/account entitlements still matter. No model catalogues
are fetched using learner credentials.

For three key adapters, construct a child environment, scrub known conflicting
provider variables and insert only the matching key. The secret is not in argv,
browser storage, API responses or hub-written files. Direct independent Ghostty
launch bypasses `uwsm-app` for these launches because that daemon does not forward
per-launch environment. Key-enabled child output is not logged by the hub.
Codex has a separate official-API provider and no-daemon flag. See CREDENTIALS.

This is not a vault: a same-user process, swap or crash dump may expose secrets;
external tools may save their own credentials. Forgetting only affects future
launches. Native authentication/environment on launches without hub keys is not
sanitised. Never equate “no key in Labs” with “no credentials in the tool”.

Grok currently has a model adapter but native authentication only. Do not add
XAI_API_KEY injection without testing existing browser auth, endpoint overrides,
leader-process environment reuse and key rotation/forgetting on pinned versions.

## Maintenance and release strategy

Web-chat entries are fixed HTTPS links in content/web_chats.json, not subprocess
launchers. The UI first requires the programme acknowledgement, then displays
the destination and an explicit external-navigation link with noopener/noreferrer.
It carries no prompt, key or project; provider browser cookies may still apply.
There is no iframe, prefetch, provider login or model call in this integration.

The same directory holds hosted-chat, model-library and reference-only entries.
Each has an offline #web-tool/<id> profile with authored exercises, limitations,
openness/hosting distinctions, attributed concerns and primary-source links.
DeepSeek is reference-only with a null destination: both cards and the dialog
guard refuse a launch. This is an educational UI decision, not an OS/network
block. Device restrictions may apply even on the separate learning network.
Profiles are fingerprinted as chat:<id> units; keep source-review limits explicit.
Optional risk_checks contain plain-text titles/bodies and cited source pairs,
rendered as an escaped checklist. Hugging Face uses this for repository-code,
file-format, scanner, demo-hosting and licence boundaries; no model is executed.

Bootstrap also provides per-item content review metadata. Lesson
questions use options, a zero-based correct index and aligned option_feedback
strings. Feedback is escaped plain text; the general feedback remains a fallback.
Answer selection is page-local, permits retries and uses aria-pressed plus
explicit text, not colour alone. It sends no answer or score to the server.
The context question supplies fictional notice excerpts with an explicit
replacement statement, so source priority can be judged from the evidence.
The separate Explored bookmark retains its existing persisted semantics.

The Omarchy help priority_shortcuts array references stable shortcut IDs in
groups. Fullscreen and close render first, without duplicating them in the
remaining tables. This is display-only guidance, not a desktop command adapter.

Existing stable lesson IDs are preserved. New JSON lessons are appended by
catalogue.py, while original
lessons remain there as their canonical source. The offline editorial audit
covers lesson text, chats, labs, registered documents and starter templates;
diagrams/interactions also require manual review. See docs/CONTENT_MAINTENANCE.md
and skills/aisi-learning-review/SKILL.md. Review dates are never automatically
refreshed; original content starts as an explicitly unreviewed inventory baseline.

Local inventory executes only `mise ls --json`, never AI bootstrap wrappers.
Versions describe active Mise records, not a guaranteed next launched binary.
The online check is explicit and limited to four official npm package metadata
endpoints. It sends no keys, project contents or local version list; no redirects
or environment proxies are followed. Responses are size/time bounded. Offline
failures and unknown versions stay visible. No software is installed by the hub.

See `docs/MAINTENANCE.md` for owners, cadence, tested manifests and rollback.
Testing, content review and image/network acceptance are separate release gates.

## Configuration access guide

Configuration onboarding has one plain-data source, content/setup_guidance.json,
loaded by catalogue.py and exposed as bootstrap.setup_guidance independently of
configuration.status(). Key save/forget responses therefore do not replace the
guide. content_review.py fingerprints it as guide:tool-access. web/programme.js
renders the guide and provider disclosures using escaped text; fixed provider IDs
resolve console destinations from that data through the existing acknowledgement
and external-site confirmation. Never accept a destination URL from user input.
Reading, expanding or navigating the guide makes no provider request. There is
no account provisioning, billing integration, credential validation or automatic
test prompt. Existing key scopes, native launch adapters and persistence remain
unchanged. Keep provider guide IDs aligned with configuration.PROVIDERS.

## Verification

The explicitly requested November 2026 weekend maintenance schedule uses
`scripts/weekend_review.py` and local systemd user units, separate from the hub.
It does not run when a learner opens the app. Its date window, bounded scope,
existing-account access, checks and cancellation commands are documented in
`docs/WEEKEND_REVIEW_2026-11-27.md`. It is not deployment approval or a general
automatic updater. The learning programme and learner state are unchanged.

Run `python3 -m unittest discover -s tests -v`, JavaScript syntax checks, and
`node scripts/smoke.mjs`. Tests use fake credentials, temporary state, mocked
processes and mocked external release metadata. Browser checks do not launch
real AI tools or call models. Real authentication, tool permissions, accessibility,
old hardware and network separation require the acceptance tests in DEPLOYMENT.
