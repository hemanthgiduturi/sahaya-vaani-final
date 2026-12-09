# RC7 Android voice acceptance

Use Samsung Galaxy A15, Android Chrome and the private [Termux setup](../README.md). Use fictional cases. Record the RC7 commit, Android and Chrome versions, network type, exact Gemini model ID, Sarvam voice configuration, and endpoint setting. Start with the default 1.8-second endpoint, v3 Priya and the Gemini 3.1 Flash-Lite ID already working in your account. Keep Chrome in the foreground during the voice sequence.

## Collect ten automatic Telugu turns

Enable the cloud session, allow the mic and expand **Advanced voice diagnostics**. Tap **Reset timing**, close the drawer and tap the orb to resume. Wait for the assistant to finish before each test. Adapt the wording naturally, while preserving the numerical intent. Use an initial case with actual reported figures, not a usual bill estimate.

| Turn | Example utterance | Check |
| --- | --- | --- |
| 1 | గత నెల కరెంట్ బిల్లు నాలుగు వందలు. ఈసారి పద్దెనిమిది వందలు వచ్చింది. | Both amounts retained. Telugu reply starts without a replay tap. |
| 2 | ఎంత తేడా వచ్చింది? | ₹1,400. No claim that the charge is wrong. |
| 3 | పద్దెనిమిది వందలు కాదు, పద్దెనిమిది వందల యాభై. | ₹1,850 and ₹1,450 difference, or a safe clarification if recognition is unclear. Previous ₹400 stays recorded. |
| 4 | ఈ నెల బిల్లు వెయ్యి ఎనిమిది వందల యాభై రూపాయలు. | Full amount retained, including after a brief pause between compound parts. |
| 5 | యూనిట్లు నాకు తెలియదు. | One relevant follow-up at most. Amounts stay unchanged. |
| 6 | బిల్లు ఎందుకు పెరిగిందో ఇప్పుడే తెలుసుకోగలమా? | Short answer about uncertainty and useful comparisons. |
| 7 | ఈ నెల బిల్లు పంతొమ్మిది వందలా, ఇరవై వందలా నాకు ఖచ్చితంగా తెలియదు. | Clarification with the confirmed amount unchanged. |
| 8 | ఈ నెల బిల్లు వెయ్యి ఎనిమిది వందల యాభై రూపాయలే. | Confirms the full amount in context. |
| 9 | తర్వాత నేను ఏం చేయాలి? | Case-relevant next step, no official action claim. |
| 10 | దీనికి ఒక ముసాయిదా తయారు చేస్తారా? | Reviews the known values before accepting the separate draft command. |

Do not discard failed or cancelled attempts. Reopen **Advanced voice diagnostics** and export the timing JSON. Report completed automatic turns, median, slowest and failure rate for STT, model, TTS, playback and first audio. Cancelled turns are counted separately. An attempt with no usable voice activity is outside the speech-to-first-audio denominator. Record any such silence, microphone or permission failures separately. First audio uses the browser's playback-start signal or Web Audio scheduling and a VAD-estimated speech end. It is an estimate of perceived latency.

## Follow-up safety and reliability

- Start a fresh case with Hindi-only billing speech and state compound amounts, including `अठारह सौ नहीं, एक हज़ार नौ सौ पच्चीस`. Ask an English follow-up, then a mixed Telugu/English question. Verify case memory and one relevant response at a time.
- Test a new correction on different values, for example ₹3,275 → ₹3,340. Then say an isolated short replacement. The short replacement must not overwrite an established amount without clear scope. Try an explicit relative change such as “Add seventy-five to the current bill.” Check only the named field changes.
- Ask a question before and after the draft. Say `సరే` after the draft review and verify it stays unapproved. Use the explicit draft phrase only when ready. Open a separate pension case and verify an ordinary acknowledgement does not regenerate its draft.
- During playback, tap the orb and speak the next turn. Verify no old audio reappears. Say stop or repeat while listening. Try two quiet listening windows and a longer natural pause inside a number. If a useful utterance is cut off, try the 2.4-second option. The 0.5-second setting is experimental. Spoken interruption over playback remains unimplemented.
- If automatic playback fails, check the **playback** and **TTS** entries separately. Tap **Read last reply** once and record whether it succeeds. Leave failed auto attempts in the exported evidence.
- Compare all three voices on the same Telugu sample. Keep punctuation fixed and compare 0.95 pace with preprocessing off, then change one setting at a time. Rate the rupee numbers, everyday Telugu pronunciation, pace, and naturalness. Record actual provider failures, fallback, and subjective preference for each. Verify any chosen persona in a fresh live turn before adopting it.

G1 remains open until the Android checks have actual evidence. Report only fixed synthetic data and the timings export.
