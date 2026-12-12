# December learning review

The review is for Australian government staff who are new to AI or have limited
access to it. Each round takes one learner task and makes at most two small,
related improvements. A fictional situation, a specific decision and feedback
that explains the decision are enough for an account-free activity.

## Schedule

The initial round was manual on 4 December. The local systemd user timer runs
at 08:00 and 20:00 Canberra time from 5 to 14 December 2026 inclusive. The final
slot is for the handover. The machine needs to be awake and online with the
user manager and existing Codex sign-in available. Missed slots do not queue
for catch-up. The review can start up to 45 minutes after a scheduled time and
has a 75-minute limit.

The worker uses a separate worktree from the one with the unfinished recursive
self-improvement changes. The primary checkout stays on its current commit.
The worker updates from the existing GitHub remote using fast-forward only,
keeps a dated entry here, and runs the app checks before committing and pushing
to `origin/main`. A failed push leaves the checked commit for retry. Dirty or
divergent work is preserved for inspection.

On the review machine:

```sh
systemctl --user list-timers aisi-december-review-202612.timer
journalctl --user -u aisi-december-review-202612.service
systemctl --user disable --now aisi-december-review-202612.timer
systemctl --user stop aisi-december-review-202612.service
```

Use only public information, nothing OFFICIAL, and never use government
networks or accounts. Test with temporary roots and fictional fixtures.
Record source destinations, checks actually run and remaining limits.

## Next topics

- Follow the offline route from Getting started through prompting, context and
  checking. Check whether learners can use the same review habit in each case.
- Review introductory model terms and one glossary journey. Look for terms used
  before they are explained and checks that depend on jargon.
- Try getting started, search and question feedback with the keyboard and a
  narrow screen. Prioritise barriers that can be demonstrated.
- Walk through what to do when a learning account or permitted tool is
  unavailable. Check links and account-free alternatives.
- Review the first-project brief, expected result and one observable check.
  Use the public starter without launching an agent.
- Tackle changed or due content from the offline inventory. Verify primary
  sources before changing factual claims, leaving source gaps explicit.
- Walk through Finish session from the perspective of someone sharing the
  device. Check that local actions and manual sign-out are clear.

## 4 December — an offline first chatbot exercise

The Getting started chatbot route previously made the online option the second
step. The revised route asks learners to compare an authored invitation with
its facts, identify a detail to correct and compare their reasoning with the
explanation. Live chat is an optional follow-up using the same facts.
The systemd-launched Codex pilot spotted that the linked lesson still put the
live step before comparison. The lesson now uses the same sequence as the guide.

Inspected the getting-started guide, web-chat lesson and its browser path.
The browser check follows the route before acknowledgement and opens the
explanation. The only requests are for bundled logos. The editorial audit
shows 49 in-date, five changed and one unreviewed record. Earlier review dates
and hashes remain for the guide, lesson and programme.

Verification uses the Omarchy host, 80 unit and HTTP tests, JavaScript syntax
checks and isolated Chromium smoke. The existing fixture HTTP 404 cleanup
warning occurred. Novice comprehension and live learner access remain open.

Setup checked the existing GitHub remote and OpenAI's
[Codex non-interactive mode](https://learn.chatgpt.com/docs/non-interactive-mode)
and [scheduled tasks](https://learn.chatgpt.com/docs/automations?surface=app)
documentation. The pilot completed using the installed Codex CLI and existing
ChatGPT sign-in. This verified one worker invocation, separately from app tests.
Systemd validated the two user units and listed the first timed run at 08:00
on 5 December. The calendar lists 20 slots and ends at 20:00 on 14 December.

## 5 December 2026, 08:00 AEDT — check a survey claim with supplied evidence

Inspected the Getting started chatbot route and the authored web-chat,
prompting, context and checking exercises and their links in
`content/session_guides.json`, `content/lessons.json` and `catalogue.py`.
Read the shared renderer in `web/app.js` and related smoke checks on 5 December.
No external sources were opened. The checking exercise put the optional live
step before the evidence comparison in its numbered steps. Learners can now
correct 80% to 60% of the 20 respondents, check claims about skills and savings
against the fictional evidence, and reveal a worked answer before trying a
chatbot. The reflection asks why “all visitors” still overstates the corrected
result. Revision 6 retains the 13 November source review date and fingerprint.

The offline inventory moved from 49 in-date, five changed and one unreviewed
to 48 in-date, six changed and one unreviewed. The changed records cover
Getting started, context, checking, AI basics, web-chat and the programme.
HELM remains unreviewed. The 24 content tests, four JavaScript syntax checks,
fictional survey arithmetic check and diff whitespace check passed. Full
unit/HTTP discovery reported 69 tests with three socket permission errors.
Browser smoke stopped at hub startup. A separate launch with a temporary
state root confirmed the sandbox refused creation of the loopback socket.
Browser layout, novice comprehension and live learner access remain
unverified in this round.

## 5 December 2026, 20:00 AEDT — check the first-project preview against its brief

The Getting started build route now gives learners a check they can finish
without an account, coding or an agent. After acknowledging the rules, they
create a fresh fictional library project, read its brief and compare it with
the local preview. The time is visible, but the Activities section contains a
placeholder. Learners can name the three missing activities and compare their
answer with the guide. Editing the webpage is optional.

On 5 December, inspected the build route in `content/session_guides.json`,
the first-project lab in `catalogue.py`, the authored brief and starter HTML
in `templates.py`, and the guide and preview path in `web/session.js`,
`web/app.js` and `server.py`. No external pages were opened. This wording
pass increments the guide to revision 6 and retains its 13 November source
review date and fingerprint.

The before-and-after offline inventories each reported 48 in-date, six
changed and one unreviewed record. HELM remains unreviewed. All 24 content
tests, four JavaScript syntax checks and a local fixture comparison passed.
Full unit/HTTP discovery reported 69 tests and three socket permission errors.
Browser smoke was attempted with temporary state and stopped without a result.
A separate temporary-root
startup probe confirmed the sandbox refused loopback socket creation.
The native file opening, browser layout and novice comprehension still need
verification on the learning device.

## 6 December 2026, 08:00 AEDT — verify sign-out before sharing a laptop

Finish session now asks learners what to check when a fictional learner sees
zero Labs-held keys and closes a browser window after using a signed-in learning
website. They can answer and compare with the explanation without an account.
The real checklist asks learners to check sign-in status in each service or
tool and ask the facilitator before handover if they cannot verify it.

On 6 December, inspected the authored guide in `content/session_guides.json`,
the status display and checklist in `web/session.js`, key status and forgetting
in `configuration.py` and `server.py`, the shared-device and credential guidance
in `docs/DEPLOYMENT.md` and `docs/CREDENTIALS.md`, and the existing handover
smoke checks. No external sources were opened. This wording pass increments
the guide to revision 3 and retains its 13 November source review date and
fingerprint.

The inventory moved from 48 in-date, six changed and one unreviewed to 47
in-date, seven changed and one unreviewed. HELM remains unreviewed. All 80
unit and HTTP tests passed, with the HTTP 404 cleanup warning. Four JavaScript
syntax checks and a local renderer check using fictional content passed.
The isolated browser smoke suite stopped at startup. A separate temporary-root
hub launch reported a permission error creating the loopback socket, and an
isolated Chromium launch reported a socket-option permission error. Browser
layout, novice comprehension and actual sign-out remain unverified.

## 6 December 2026, 20:00 AEDT — distinguish context from training

AI basics now uses a fictional library notice to help learners explain why
a chatbot can repeat a supplied start time without changing the model’s learned
numbers. Learners can compare all three answers and follow a direct link to
the Training glossary entry. The exercise requires no account.

On 6 December, inspected the lesson and glossary in `content/lessons.json`,
the diagram, quiz and glossary route in `web/app.js`, and the existing browser
checks in `scripts/smoke.mjs`. No external sources were opened. The wording
pass increments `lesson:ai-basics` to revision 6 and retains its 14 November
source review date and fingerprint.

The offline inventory still reports 47 in-date, seven changed and one
unreviewed record. HELM remains unreviewed. All 24 content tests, four
JavaScript syntax checks, a local quiz and glossary-link data check, and the
diff whitespace check passed. Full unit/HTTP discovery reported 69 tests
and three socket permission errors. The isolated browser smoke command
produced no result and was stopped. A separate probe confirmed the sandbox
refused socket creation. Browser navigation, narrow layout and novice
comprehension remain unverified in this round.

## 7 December 2026, 08:00 AEDT — finish chatbot practice without tool access

The Getting started fallback now gives learners a concrete way to continue
when a chatbot is unavailable or asks for a sign-in they cannot use. They can
open the fictional invitation in Labs, name an unsupported detail such as
online reservations, and compare their answer with the explanation. The
exercise needs no account, internet connection or coding.

On 7 December, inspected the fallback in `content/session_guides.json`, its
renderer in `web/session.js`, and the supplied facts, sample and explanation
in `content/lessons.json` and `web/app.js`. Also inspected the existing
offline route smoke checks in `scripts/smoke.mjs`. No external sources were
opened. This wording pass increments `guide:first-session` to revision 7
and retains its 13 November source review date and fingerprint.

The offline inventory remained at 47 in-date, seven changed and one
unreviewed record. HELM remains unreviewed. All 24 content tests, four
JavaScript syntax checks, a local renderer and invitation evidence check,
and the diff whitespace check passed. Full unit/HTTP discovery reported
69 tests with three socket permission errors. Isolated browser smoke stopped
at hub startup, and a separate temporary-root run confirmed that the sandbox
refused loopback socket creation. Browser navigation, narrow layout and
novice comprehension remain unverified.

## 7 December 2026, 20:00 AEDT — find an offline lesson with the Search button

The header search field previously relied on Enter. It now has a visible
Search button, so learners can type “checking” and submit with touch, a
pointer or the keyboard. The Checking result leads to a fictional survey
exercise with evidence and a worked answer that learners can use without
a tool account.

On 7 December, inspected the header and styles in `web/index.html` and
`web/style.css`, submission and result routing in `web/app.js`, the Checking
exercise in `catalogue.py`, and existing search and narrow-screen coverage in
`scripts/smoke.mjs`. Added a 320-pixel smoke check for keyboard submission,
results focus and the Checking link. No external pages were opened.

The offline inventory was identical before and after the interface edit,
with 47 in-date, seven changed and one unreviewed record. HELM remains
unreviewed. All 24 content tests, five JavaScript syntax checks, a local
markup and lesson-data check, and the diff whitespace check passed. Full
unit/HTTP discovery reported 69 tests with three socket permission errors.
Isolated Chromium smoke stopped at hub startup. A separate temporary-root
launch confirmed that the sandbox refused loopback socket creation. The
keyboard flow, narrow layout and novice comprehension still need verification.

## 8 December 2026, 08:00 AEDT — correct a fictional notice using supplied evidence

Prompting and Context now follow the same sequence as Checking. Learners read
a flawed sample, correct it from the supplied facts and compare their answer
with the explanation before any optional chatbot practice. In Prompting they
restore the Friday booking deadline and the $5 price for later visits. In
Context they use the organiser’s explicit replacement notice to choose the
10 am start and leave the end time and parking as open questions. Both
exercises can be completed in Labs without an account.

On 8 December, inspected the Getting started exercise links in
`content/session_guides.json`, the four everyday exercises and lesson links
in `catalogue.py` and `content/lessons.json`, and the shared practice renderer
and its smoke coverage in `web/app.js` and `scripts/smoke.mjs`. No external
pages were opened. This wording pass increments Prompting to revision 6 and
Context to revision 7. Both retain their 13 November source review dates and
fingerprints.

The offline inventory moved from 47 in-date, seven changed and one unreviewed
record to 46 in-date, eight changed and one unreviewed. HELM remains unreviewed.
All 24 content tests, five JavaScript syntax checks, a local check of the lesson
links, rendered steps and worked answers, and the diff whitespace check passed.
Full unit/HTTP discovery reported 69 tests with three socket permission errors.
Isolated browser smoke stopped at hub startup. A separate temporary-root launch
confirmed that the sandbox refused loopback socket creation. Browser navigation,
narrow layout and novice comprehension remain unverified.

## 8 December 2026, 20:00 AEDT — check what a benchmark measured

Interpreting benchmarks and model claims now gives learners fictional library
opening-hours scores and asks whether they can use them to choose a model
for summarising a notice. Learners can reveal an answer in Dig deeper and
identify a relevant measure, such as whether summaries preserve dates and
times. The check works without an account, a project or a live leaderboard.
The original online comparison remains optional.

On 8 December, inspected the lesson, its benchmark diagram and section
renderer in `web/app.js`, and the HELM resource card and renderer in
`content/resources.json` and `web/programme.js`. Read
[Stanford’s 2022 HELM overview](https://crfm.stanford.edu/2022/11/17/helm.html),
which describes coverage gaps, multiple measures and consistent comparison
conditions. The [HELM landing page](https://crfm.stanford.edu/helm/) returned
no readable lines in the source reader. Current suites, dates, model coverage
and results remain unverified. Lesson revision 4 retains the 15 November
source review date and fingerprint. The HELM resource stays unreviewed.

The offline inventory moved from 46 in-date, eight changed and one unreviewed
record to 45 in-date, nine changed and one unreviewed. All 24 content tests,
five JavaScript syntax checks, a local check of the rendered fictional exercise
and native answer disclosure, and the diff whitespace check passed. Full
unit/HTTP discovery reported 69 tests with three socket permission errors.
Isolated Chromium smoke stopped at hub startup. A separate temporary-root
launch confirmed that loopback socket creation was refused. Browser keyboard
use, narrow layout and novice comprehension remain unverified.

## 9 December 2026, 08:00 AEDT — check which details are public

The Permissions & responsible exploration question now gives learners two
facts from a fictional library report and its internal work copy. Learners
can choose the checked public report, identify the published attendance
figure of 24, and compare their reasoning with the feedback. The provisional
budget stays out of the summary because it was never published. The question
works without a live report, an account or a tool launch.

On 9 December, inspected the lesson in `catalogue.py`, the permission
diagram and quiz feedback renderer in `web/app.js`, and the public-only
rules in `docs/PROGRAMME.md`. No external pages were opened. The wording
pass increments `lesson:responsible-use` to revision 6 and retains its
24 November source review date and fingerprint.

The offline inventory moved from 45 in-date, nine changed and one unreviewed
record to 44 in-date, ten changed and one unreviewed. HELM remains unreviewed.
All 24 content tests, five JavaScript syntax checks, a local check of the
fictional question and answer feedback, and the diff whitespace check passed.
Full unit/HTTP discovery reported 69 tests with three socket permission
errors. Isolated browser smoke stopped at hub startup. A separate
temporary-root launch confirmed that loopback socket creation was refused.
Browser interaction, narrow layout and novice comprehension remain unverified.

## 9 December 2026, 20:00 AEDT — check a synthetic clip’s caption

The media lesson now gives learners a fictional published garden notice and
a caption for an AI-generated clip. Learners can check the date, spot the
unsupported crowd claim and compare three choices with feedback. They can
complete the check in Labs without an account, a clip or a generation tool.

On 9 December, inspected the lesson in `content/lessons.json`, the media
diagram and quiz renderer in `web/app.js`, and the quiz and narrow-layout
checks in `scripts/smoke.mjs`. No external pages were opened. Lesson revision
4 retains the 15 November source review date and fingerprint. Provider
claims and link availability were outside this wording pass.

The offline inventory moved from 44 in-date, ten changed and one unreviewed
record to 43 in-date, eleven changed and one unreviewed. HELM remains
unreviewed. All 24 content tests, five JavaScript syntax checks, a local
check of the fictional evidence and three answer explanations, and the
diff whitespace check passed. Full unit/HTTP discovery reported 69 tests
with three socket permission errors. Isolated Chromium smoke stopped at hub
startup. A separate temporary-root launch confirmed that loopback socket
creation was refused. Browser interaction, narrow layout and novice
comprehension remain unverified.

## 10 December 2026, 08:00 AEDT — check where a model will run

The Understanding open models exercise now gives learners a fictional model
card and runner settings. They can identify the setting that places the run
on a hosted service and reveal why downloadable weights alone do not tell
them where the model will run. The exercise works in Labs without an account,
project or download. The publisher-card worksheet is optional online practice.

On 10 December, inspected the lesson in `content/lessons.json`, the worksheet
in `docs/OPEN_MODELS.md`, the diagram in `web/programme.js`, the disclosure
renderer in `web/app.js` and the lesson checks in `scripts/smoke.mjs`. No
external pages were opened. This wording pass increments `lesson:open-models`
to revision 6 and retains its 24 November source review date and fingerprint.
Publisher claims, live links and real runner behaviour were outside this pass.

The offline inventory moved from 43 in-date, eleven changed and one unreviewed
record to 42 in-date, twelve changed and one unreviewed. HELM remains unreviewed.
All 24 content tests, five JavaScript syntax checks, a local render check of
the fictional evidence and answer disclosure, and the diff whitespace check
passed. Full unit/HTTP discovery reported 69 tests with three socket permission
errors. Isolated Chromium smoke stopped at hub startup. A separate temporary-root
launch confirmed that loopback socket creation was refused. Browser interaction,
narrow layout and novice comprehension remain unverified.

## 10 December 2026, 20:00 AEDT — trace a remembered detail

The Memory lesson’s practical comparison previously needed two assistant
sessions. Learners can now compare a fictional earlier chat, a saved note
loaded in a fresh chat and the fresh answer. They can identify where the old
1 pm time came from and reveal what to check after correcting the note.
The exercise works in Labs without an account, project or tool launch.

On 10 December, inspected the Memory lesson and question in `catalogue.py`,
the diagram and section disclosure in `web/app.js`, and existing quiz and
narrow-layout coverage in `scripts/smoke.mjs`. No external pages were opened.
This wording pass increments `lesson:memory` to revision 5 and retains its
22 November source review date and fingerprint. Real memory storage and
loading behaviour were outside this pass.

The offline inventory moved from 42 in-date, twelve changed and one
unreviewed record to 41 in-date, thirteen changed and one unreviewed.
HELM remains unreviewed. All 24 content tests, five JavaScript syntax checks,
a local check of the rendered fictional example and answer disclosure, and
the diff whitespace check passed on Omarchy 4.5.0. Full unit/HTTP discovery
reported 69 tests with three socket permission errors. Isolated Chromium
smoke stopped at hub startup. A separate temporary-root launch confirmed that
loopback socket creation was refused. Keyboard interaction, narrow layout
and novice comprehension remain unverified.

## 11 December 2026, 08:00 AEDT — check style and facts separately

The Identity lesson’s style exercise previously required a project and an
assistant. Learners can now compare two authored drafts with a fictional seed
swap notice, choose the draft that uses short, plain sentences and verify the
10 am start and free entry in both drafts. Dig deeper explains both checks.
The permission question now introduces its fictional guidance file directly.
The activity can be completed in Labs without an account or tool launch.

On 11 December, inspected the lesson in `catalogue.py`, its identity diagram,
product strip and disclosure renderer in `web/app.js`, and the existing
lesson coverage in `scripts/smoke.mjs`. No external pages were opened.
Revision 6 retains the 22 November source review date and fingerprint.
Tool-specific instruction-file loading was outside this wording pass.

The offline inventory moved from 41 in-date, thirteen changed and one
unreviewed record to 40 in-date, fourteen changed and one unreviewed.
HELM remains unreviewed. On Omarchy 4.5.0, the first unit/HTTP run passed
80 tests. After the final question wording edit, the rerun reported 69 tests
and three socket permission errors. All 24 content tests, five JavaScript
syntax checks, a local render check of the drafts, permission question and
answer disclosure, and the diff whitespace check passed. Isolated browser
smoke was stopped without a result. A separate hub launch with temporary
state confirmed that loopback socket creation was refused. Browser keyboard
interaction, narrow layout and novice comprehension remain unverified.

## 11 December 2026, 20:00 AEDT — identify a reusable source check

The Tools, MCP & skills question now gives learners a fictional library notice
scenario. They can choose an instruction to compare the summary’s start time
and booking details with the current notice, then read why another connection
or a saved example leaves the comparison step unresolved. The question and
all three explanations are available in Labs without an account or tool launch.

On 11 December, inspected the lesson in `catalogue.py`, its diagram and
question renderer in `web/app.js`, and the existing feedback and layout
checks in `scripts/smoke.mjs`. No external pages were opened. Revision 7
retains the 24 November source review date and fingerprint. Live skill
loading, MCP behaviour and source availability were outside this wording pass.

The offline inventory moved from 40 in-date, fourteen changed and one
unreviewed record to 39 in-date, fifteen changed and one unreviewed.
HELM remains unreviewed. All 24 content tests, five JavaScript syntax checks,
a local render and question-data check, and the diff whitespace check passed.
Full unit/HTTP discovery reported 69 tests with three socket permission
errors. Isolated Chromium smoke stopped at hub startup. A separate hub launch
with temporary state confirmed that loopback socket creation was refused.
Browser interaction, narrow layout and novice comprehension remain unverified.

## 12 December 2026, 08:00 AEDT — recover a detail dropped from a chat summary

AI basics now explains tokens in plain language when introducing the context
window. In a fictional chat, learners compare the original notice with a short
summary and identify the missing Friday booking deadline. Dig deeper shows
what to put back and what to check in a reminder. The lesson links directly to
the Token glossary entry. The check works in Labs without an account, project
or tool launch.

On 12 December, inspected the AI basics lesson and Token glossary entry in
`content/lessons.json`, the simplified model diagram, section renderer and
glossary route in `web/app.js`, and the existing lesson and glossary checks
in `scripts/smoke.mjs`. No external pages were opened. Revision 7 retains
the 14 November source review date and fingerprint. Real context limits
and chat summarisation were outside this wording pass.

The offline inventory held at 39 in-date, 15 changed and one unreviewed
record. HELM remains unreviewed. On Omarchy 4.5.0, all 24 content tests,
five JavaScript syntax checks, a local render check of the evidence,
answer disclosure and glossary target, and the diff whitespace check
passed. Full unit/HTTP discovery reported 69 tests with three socket
permission errors. Isolated Chromium smoke was stopped without a result.
A separate hub launch with temporary state confirmed that loopback socket
creation was refused. Keyboard interaction, narrow layout and novice
comprehension remain unverified.

## 12 December 2026, 20:00 AEDT — count input tokens across a retry

The Models, tokens & where work happens question previously asked learners
which records to inspect without giving them a usage record. Learners can now
use a fictional library notice scenario to add the two 200-token inputs and
keep the 40 output tokens separate. The question and feedback for all three
answers are available in Labs without an account, project or tool launch.

On 12 December, inspected the lesson in `catalogue.py`, the cloud diagram,
lesson renderer and answer handler in `web/app.js`, and existing lesson and
quiz coverage in `scripts/smoke.mjs`. No external pages were opened. This
wording pass increments `lesson:models-costs` to revision 7 and retains its
15 November source review date and fingerprint. Real billing, rates and retry
behaviour were outside this pass.

The offline inventory moved from 39 in-date, 15 changed and one unreviewed
record to 38 in-date, 16 changed and one unreviewed. HELM remains unreviewed.
All 24 content tests, five JavaScript syntax checks, a local Node check of the
rendered question and all three feedback choices, and the diff whitespace
check passed. Full unit/HTTP discovery reported 69 tests with three socket
permission errors. Isolated Chromium smoke stopped at hub startup. A separate
hub launch with temporary state confirmed that loopback socket creation was
refused. Browser interaction, narrow layout and novice comprehension remain
unverified.
