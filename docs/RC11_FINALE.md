# RC11 | Finale checklist and mentor report

**Use synthetic pages.** Start with the [phone or laptop installation](RC11_INSTALL.md) and [print kit](../public/demo/rc9/printable-evidence.pdf). Keep individual images available on the presenting device for file import. Put one page on a matte, dark surface under even light. A real camera needs paper or a second display. Import is a separate fallback.

## Six checks before choosing the live build

Record the commit, device, browser, mode, outcome and failures. Leave skipped checks open. If one of the consent or evidence checks fails, stop that path.

- [ ] **Start by ear.** Tap the large voice button, hear the choices and grant cloud consent and microphone access. Say “My electricity bill has gone up. Could you help me check it?” Confirm a relevant audible answer. Try “take a photo”. The camera must still be off until you press **Start guided camera**.
- [ ] **Recover a bad photo.** Deny once in rehearsal and confirm the phone camera and image choices remain. Restore permission in browser site settings. Cover the lens for several seconds, then uncover it. Move the phone briefly. Listen for light or stability help without constant repetition. Hold still over a full page. If framing is uncertain, press **Take photo now**. Retake once and cancel once. The camera indicator should go off. No image should be sent by either action.
- [ ] **Review one fact at a time.** Send the previous bill with **Send photo to Gemini**. Wait for the readback. Tap **Confirm by voice**, wait for listening and say “Confirm the previous bill”. Try the unreadable sample, then verify ₹400 remains. Add the current bill and confirm the period. Expect ₹2,350, up ₹1,950. Ask “What changed?” Expect energy up ₹1,455, arrears up ₹500, other charges down ₹5 and fixed charges unchanged. An increase alone cannot establish an error.
- [ ] **Control the action.** Say “Prepare the draft” and “Review demo submission”. Say “yes” once. There must be no receipt. Refuse, review again, then explicitly say “Submit to demo service”. Expect a timestamped DEMO receipt and no government filing. Repeating the request must return the same reference. Say “Save my case” and confirm. After restarting the same server and opening a fresh session, say “Check saved demo status”. It must recheck the ledger without requiring the reference to be typed.
- [ ] **Prepare the pension case.** In a new case say “My pension hasn’t arrived. I have a notice. Why?” The cause stays unknown until supported. Read and confirm the sample notice, household record and mismatched bank page. Check the spoken explanation of the name difference and inactive record. Add the corrected page and confirm paperwork readiness. Ask to prepare the draft and inspect the bilingual application. Save, start fresh, say “Resume my pension case” and approve. There is one saved slot. Saving this pension case replaces the previous browser copy. The separate DEMO ledger remains. A no-notice case should advise remote clarification first.
- [ ] **Test independence.** Repeat with TalkBack, then with the screen covered after permissions. Try Telugu and Hindi. Test repeated guidance, pause, cancellation, denied microphone, poor connectivity and retry. Count every point that requires a sighted helper, reading, manual navigation or typing. Record whether the default speech, local guidance and automatic listening all work. Do not count simulated speech or an assisted test as independent use.

## Commands the citizen can try

| Action | English | తెలుగు | हिन्दी |
| --- | --- | --- | --- |
| Open photo choices | Take a photo | ఫోటో తీయండి | कैमरा खोलें |
| Approve older bill after readback | Confirm the previous bill | గత నెల బిల్లు అని నిర్ధారించండి | पिछला बिल की पुष्टि करें |
| Approve new bill after readback | Confirm the current bill | ఈ నెల బిల్లు అని నిర్ధారించండి | इस महीने का बिल की पुष्टि करें |
| Approve notice or record | Confirm the document | పత్రాన్ని నిర్ధారించండి | दस्तावेज़ की पुष्टि करें |
| Ask to keep a copy | Save my case | కేసు భద్రపరచండి | मामला सहेजें |
| Recheck saved receipt | Check saved demo status | భద్రపరచిన డెమో స్థితి | सहेजे गए डेमो की स्थिति |
| Ask to resume pension | Resume my pension case | పెన్షన్ కేసు కొనసాగించండి | पेंशन मामला फिर शुरू करें |

Photo review uses **Confirm by voice** or the period selector and **Confirm**. Save and resume each require a separate tap to approve. Commands are deliberately narrow where an action has consequences. Natural questions still use contextual interpretation in a configured cloud session.

## Stage route if time is short

1. **Open with the citizen.** “A pension notice or a bill can leave a person who cannot read dependent on someone else. We want them to understand the next step and keep control of what gets sent.”
2. **Show recovery first.** Cover the lens. Let the app speak. Uncover, hold steady, then pause at the unsent frame. Explain that the phone checks the preview locally. Make the single send decision visible. Use a previously rehearsed file for the other bill if time is short and name the input method.
3. **Show independent reasoning.** Ask what changed. Explain the ₹1,950 using the printed components. Ask for review, show that “yes” has no effect, then use the exact DEMO command. “This receipt came from our local test service. No complaint went to the government.”
4. **Show the second outcome.** If time permits, open a separately prepared synthetic pension case and identify it as saved. Demonstrate the mismatched record and replacement. “Ready means the requested papers appear to match. The office still makes the decision.”
5. **Close with the architecture.** “Speech and vision give us proposals. Our software checks the evidence, remembers corrections, calculates the change and requires permission. The same capture, consent and recovery tools serve both journeys.” Show [the diagrams](RC11_ARCHITECTURE.md) when asked. Use only genuine Wispr Flow development evidence.

### One retry, then a fallback

| Failure | Immediate recovery |
| --- | --- |
| No document edges or unstable focus | Use the manual shutter, then the phone camera or an explicitly approved file. Never describe a file as a camera capture. |
| Permission denied | Use the picker or grant site permission on loopback. Keep voice details separate from document evidence. |
| Unreadable or provider busy | Check prior values, retry once and return to spoken figures if necessary. Never present a guess as extracted. |
| Audio fails | Check media volume and foreground tab. Try **Read last reply** or **Hear instructions again**. Label any typed or assisted portion. |
| Gemini or network outage | Use limited local calculations with reported amounts. For unavailable live AI, show a clearly labelled real rehearsal recording if one exists. |
| Receipt fails | Check the safe diagnostic and status before retrying the same reviewed request. Keep the same session. A fresh session can produce a different reference. Never manufacture a success. |
| Server or build fails | Open the preserved RC10 instance with its own private folder. Announce the change. RC10 has the native picker and lacks RC11 guided preview. |

## What changed after mentor feedback

| Concern | RC11 behavior | Evidence still needed |
| --- | --- | --- |
| Incorrect capture | Lighting and detail hints, stability requirement, manual shutter, retake before send, spoken recovery after extraction | Real low light, cropped pages, angled shots and glare |
| Direction and auto capture | Conservative four-edge checks and held stability window. No invented left, right or distance commands | Real rear camera, different desk surfaces and slow hands |
| Independent control | Spoken session choices, camera shortcuts, explicit document review, save and resume prompts, reference-free saved lookup, localized guidance | Unassisted runs and TalkBack, especially OS permission and file dialogs |
| What is custom | Measured preview, contextual plan checks, revisions, calculations, evidence conflicts, receipt publication and pension readiness | Real provider accuracy, timing and failure behavior |
| Scale | Shared media and state, specialized rules and catalogs. Service registry and production adapters are proposals | Load tests, source governance and authorized integrations |
| Laptop reliability | Platform file URLs, file flushing and Windows directory-sync handling, disposable receipt and pension key checks | Final laptop permissions and power-loss behavior |

## Independence audit and remaining dependencies

- **Launch and permissions.** English opens by default on a new profile. The language picker, local consent readout and named controls are available before cloud access. On a phone without a local voice, a screen reader or reading may still be needed to choose a mode. The OS controls its own dialogs.
- **Intake, corrections and follow-ups.** No mandatory service menu. The shared conversation tracks reported facts separately from accepted documents. It can switch language during the case. Voice recognition errors and speech delays still require real tests.
- **Photo, review and retry.** The camera offers voice cues and manual controls. A shutter never authorizes a guided upload. Rejection or an unclear image can lead to another attempt. The citizen may need a tap, a tactile landmark or TalkBack for permissions, choosing a file, sending and initiating spoken review. Camera hints are heuristics.
- **Electricity.** The app reads the comparison and requests explicit DEMO approval. A stored reference can be checked without typing only if the summary was saved after receipt on this origin. For an unsaved reference after restart, manual entry remains. Official escalation may require another channel.
- **Pension.** A documented reason and outstanding paper are explained. A matching record is a screening result. Printing and OS sharing can require help. Restoring a case needs the original private key, browser profile and permission. Older approvals stay inactive.
- **Recovery and privacy.** Use **Cancel**, **Stop voice** or leave the page to end capture. The Case view is still needed for print, deletion and advanced diagnostics. Shared devices expose the local summary to anyone using the same browser profile. Use synthetic data and clear the saved copy after rehearsal.

**Release decision** — RC11 is a candidate. G1, G2 and G3 remain open until real handset evidence exists. The [longer acceptance plan](RC10_ANDROID_ACCEPTANCE.md) still applies with port 8111 and the new camera steps. This checklist adds no government claims, accessibility certification or prediction of judging results.
