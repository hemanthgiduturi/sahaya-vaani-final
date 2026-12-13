import { assess } from './electricity.mjs';

const pick = (lang, te, hi, en) => lang === 'te-IN' ? te : lang === 'hi-IN' ? hi : en;

// Secondary, key-free intent hints. No evidence, authorization or camera access here.
export function billFollowUp(text) {
  if (/can(?:not|.t) read|read (?:it|this|the bill) for me|(?:have|got|holding) (?:both|the|my|two) bills?|take a photo|చదవలే|బిల్లులు ఉన్నాయి|पढ़ नहीं|बिल हैं/iu.test(text)) return 'capture';
  if (/reach .*government|official (?:receipt|submission)|(?:what|where|who).*(?:send|sent|receive)|real (?:submission|complaint)|ప్రభుత్వానికి|सरकार को/iu.test(text)) return 'demo_scope';
  if (/charged? me twice|double (?:bill|charg)|already paid|paid (?:it|this)|ఇప్పటికే కట్ట|पहले ही (?:दिया|भर)/iu.test(text)) return 'payment_review';
  if (/(?:bill|this|that|it).{0,18}\b(?:correct|wrong|accurate|right|mistake)\b|overcharg|mistake in|బిల్లు (?:సరైన|తప్పు)|बिल (?:सही|गलत)/iu.test(text)) return 'accuracy';
  if (/meter .*(?:fault|broken)|(?:never|didn.t|did not) use|మీటర్ లోపం|मीटर खराब/iu.test(text)) return 'meter_discrepancy';
  if (/\barrears\b|బకాయి|లు బాకీ|बकाया/iu.test(text)) return 'arrears';
  if (/billing (?:days|period|cycle)|how many days|ఎన్ని రోజులు|कितने दिन/iu.test(text)) return 'period';
  if (/\b(?:units?|kwh|consumption|usage)\b|యూనిట|వాడకం|यूनिट|खपत/iu.test(text)) return 'usage';
  if (/how much .*(?:go up|increase|more|higher|change)|ఎంత పెరిగ|कितना बढ़/iu.test(text)) return 'difference';
  if (/^(?:is|was) (?:my |the )?(?:current|previous|last month.s|this month.s) bill\b|how much (?:was|is)|amount (?:of|on)|previous bill amount|current bill amount|బిల్లు ఎంత|बिल कितना/iu.test(text)) return 'summary';
  if (/^(?:please )?(?:submit|send)(?: it| my complaint)?[.!?\s]*$|what (?:happens|comes) next|what now|how (?:can|do) i (?:send|submit)|తర్వాత ఏంటి|आगे क्या/iu.test(text)) return 'next_steps';
  if (/caused|went up|tripled/iu.test(text)) return 'cause';
  return null;
}

export function photoInvitation(dialogue, vision) {
  const { language, caseState: state } = dialogue;
  if (!vision) return pick(language,
    'ఇప్పుడు ఫోటో చదవలేను. మీకు తెలిసిన మొత్తం చెప్పండి. తెలియకపోతే “తెలియదు” అనండి.',
    'अभी फ़ोटो नहीं पढ़ सकता। रकम बताइए या कहें “पता नहीं”।',
    'Photo reading is unavailable right now. Tell me an amount you know or say “I don’t know”.');
  dialogue.offeredCamera = true;
  const showCurrent = !state.bills.current && (state.bills.previous || state.skipped.includes('previousAmount') ||
    (assess(state).values.previousAmount != null && assess(state).values.currentAmount == null));
  const which = showCurrent ? pick(language, 'ఈ నెల బిల్లు', 'इस महीने का बिल', 'this month’s bill')
    : pick(language, 'గత బిల్లు', 'पिछला बिल', 'the previous bill');
  if (state.bills.previous && state.bills.current) return pick(language,
    'మరొక ఫోటో చూపించాలంటే “ఫోటో తీయండి” అనండి.',
    'दूसरी फ़ोटो दिखाने के लिए “कैमरा खोलें” कहें।',
    'To show a replacement or a meter photo, say “take a photo”.');
  return pick(language,
    `నేను చదివి వినిపిస్తాను. “ఫోటో తీయండి” అని చెప్పి ${which} చూపించండి. లేదా మీకు తెలిసిన మొత్తం చెప్పండి.`,
    `मैं पढ़कर सुना सकता हूँ। “कैमरा खोलें” कहें और ${which} दिखाएँ। या जो रकम पता है वह बताइए।`,
    `I can read it aloud. Say “take a photo” or tap Start guided camera and show ${which}. Or tell me the amount if you know it.`);
}

export function demoExplanation(dialogue) {
  return pick(dialogue.language,
    'డెమోలో రెండు బిల్లు మొత్తాలు, తేడా, అందుబాటులో ఉంటే సంస్థ పేరు నమోదవుతాయి. ఫోటోలు పంపము. ప్రభుత్వానికి ఏదీ పంపము.',
    'डेमो में दोनों रकम, अंतर और उपलब्ध होने पर कंपनी का नाम दर्ज होता है। फ़ोटो नहीं भेजते। सरकार को कुछ नहीं जाता।',
    'The demo records the two amounts, their difference and the provider if known. It receives no photos. Nothing goes to the government.');
}

export function draftNext(dialogue) {
  const lang = dialogue.language;
  if (dialogue.demoReceipt && dialogue.receiptRevision === dialogue.caseState.revision && !dialogue.demoReview) return pick(lang,
    'డెమో రసీదు ఉంది. “డెమో స్థితి” అనండి.', 'डेमो रसीद मौजूद है। “डेमो स्थिति” कहें।',
    'There’s a demo receipt. Say “check demo status” to look it up.');
  if (dialogue.demoReview) return pick(lang,
    'ఇంకా పంపలేదు. డెమోలో మాత్రమే పంపాలంటే “డెమో సేవకు పంపండి” అనండి. వద్దంటే “పంపవద్దు” అనండి.',
    'अभी नहीं भेजा है। सिर्फ डेमो में भेजने के लिए “डेमो सेवा में भेजें” या रोकने के लिए “डेमो में मत भेजें” कहें।',
    'Nothing new was sent. Say “submit to demo service” to proceed, “don’t submit” to stop, or ask another question.');
  return pick(lang,
    'డెమోలో పంపే ముందు “డెమో అభ్యర్థనను సమీక్షించండి” అనండి.',
    'डेमो में भेजने से पहले कहें, “डेमो शिकायत की समीक्षा करें।”',
    'To review what would go to the demo service, say “review demo submission”.');
}
