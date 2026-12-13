import { demoFingerprint, demoIssue } from './demo-store.mjs';

const commandPatterns = {
  review: /^(?:review demo submission|review the demo submission|డెమో అభ్యర్థనను సమీక్షించండి|डेमो शिकायत की समीक्षा करें)$/iu,
  submit: /^(?:submit to (?:the )?demo service|send to (?:the )?demo service|డెమో సేవకు పంపండి|डेमो सेवा में भेजें)$/iu,
  refuse: /^(?:(?:no[, ]+)?(?:please )?(?:do not|don['’]t|never) (?:submit|send|file)(?: it| anything| the complaint)?|cancel demo submission|मत भेजो|नहीं[, ]+मत भेजिए|వద్దు[, ]+పంపవద్దు|పంపవద్దు|డెమోకు పంపవద్దు|डेमो में मत भेजें)$/iu,
  status: /^(?:check demo status|demo status|డెమో స్థితి|डेमो स्थिति)$/iu
};
const holdMs = 5 * 60 * 1000;

export function demoIntent(text) {
  const command = text.normalize('NFKC').trim().replace(/[\p{P}\s]+$/u, '').trim();
  return Object.entries(commandPatterns).find(([, pattern]) => pattern.test(command))?.[0] ?? null;
}

const messages = {
  needsDraft: ['ముందు బిల్లు వివరాలు నిర్ధారించి ముసాయిదా సిద్ధం చేయండి.',
    'पहले बिल की जानकारी जाँचकर मसौदा तैयार करें।', 'Confirm the bill details and prepare a draft first.'],
  needsReview: ['డెమో అభ్యర్థనను ముందు సమీక్షించండి.', 'पहले डेमो शिकायत की समीक्षा करें।', 'Review the demo submission first. Say “review demo submission”.'],
  refused: ['సరే. కొత్త డెమో అభ్యర్థన పంపలేదు.', 'ठीक है। नई डेमो शिकायत नहीं भेजी गई।', 'Okay. No new demo request was sent.'],
  demoReceived: ['డెమో సేవ అభ్యర్థనను స్వీకరించింది. డెమో రిఫరెన్స్ తెరపై ఉంది. ప్రభుత్వానికి ఏదీ పంపలేదు. తర్వాత చూడాలంటే “కేసు భద్రపరచండి” అనండి.',
    'डेमो सेवा में शिकायत दर्ज हुई। डेमो नंबर स्क्रीन पर है। सरकार को कुछ नहीं भेजा गया। बाद में देखने के लिए “मामला सहेजें” कहें।',
    'The demo service received the request. The demo reference is on screen. Nothing was sent to the government. To check it later, say “save my case”.'],
  duplicate: ['ఇదే అభ్యర్థనకు ఉన్న డెమో రిఫరెన్స్ చూపిస్తున్నాను. కొత్తది పంపలేదు.',
    'उसी शिकायत का डेमो नंबर स्क्रीन पर है। नई शिकायत नहीं भेजी गई।',
    'That request already has a demo receipt. The original reference is on screen.'],
  noReceipt: ['ఈ కేసుకు డెమో రసీదు ఇంకా లేదు.', 'इस मामले की डेमो रसीद नहीं मिली।', 'There is no demo receipt for this case yet.'],
  unavailable: ['డెమో సేవ అందుబాటులో లేదు. మళ్లీ ప్రయత్నించండి.',
    'डेमो सेवा अभी उपलब्ध नहीं है। फिर कोशिश करें।', 'The demo service is unavailable. You can retry.']
};
const pick = (lang, list) => list[lang === 'te-IN' ? 0 : lang === 'hi-IN' ? 1 : 2];

export function applyDemoIntent(dialogue, command, { baseline, analysis, store, sessionId, now, signal }) {
  const { language, draft, caseState } = dialogue;
  const say = key => pick(language, messages[key]);
  const failed = (error, operation) => {
    dialogue.demoIssue = demoIssue(error, operation);
    return say('unavailable');
  };
  dialogue.demoIssue = null;
  const ready = draft && draft.revision === caseState?.revision && !dialogue.numericPending &&
    baseline?.amountDelta != null && !analysis?.mismatches.length;
  const fields = { previousAmount: baseline?.values.previousAmount, currentAmount: baseline?.values.currentAmount,
    provider: analysis?.provider };
  const fingerprint = ready ? demoFingerprint(draft, fields) : null;
  if (command === 'refuse') {
    dialogue.demoReview = null;
    return say('refused');
  }
  if (command === 'status') {
    try {
      const saved = dialogue.demoReceipt && store.status(dialogue.demoReceipt.reference);
      if (saved && dialogue.receiptRevision !== caseState.revision) return pick(language, [
        'ఈ డెమో రసీదు పాత వివరాలకు మాత్రమే. మారిన వివరాలు పంపలేదు.',
        'यह डेमो रसीद पहले की जानकारी की है। बदली हुई जानकारी नहीं भेजी गई है।',
        'The demo receipt covers the earlier details. The revised case has not been sent.'
      ]);
      return saved ? pick(language, [
        'డెమో సేవలో అభ్యర్థన నమోదైంది. ప్రభుత్వానికి పంపలేదు.',
        'डेमो में शिकायत दर्ज है। सरकार को नहीं भेजी गई।',
        'The demo service has your request. Nothing was sent to the government.'
      ]) : say('noReceipt');
    } catch (error) { return failed(error, 'read'); }
  }
  if (!ready) return say('needsDraft');
  if (command === 'review') {
    dialogue.demoReview = { fingerprint, revision: caseState.revision, expires: +now + holdMs };
    const { previousAmount, currentAmount } = fields;
    return pick(language, [
      `గత బిల్లు ${previousAmount} రూపాయలు, ఈ బిల్లు ${currentAmount} రూపాయలు. రీడింగులు, ఛార్జీలు సరిచూడమని అడుగుతున్నాం. ఇది డెమో సేవలో మాత్రమే నమోదవుతుంది. పంపాలంటే “డెమో సేవకు పంపండి” అనండి.`,
      `पिछला बिल ${previousAmount} रुपये, इस बार ${currentAmount} रुपये। रीडिंग और शुल्क की जाँच माँगी गई है। शिकायत सिर्फ डेमो में दर्ज होगी। भेजने के लिए कहें, “डेमो सेवा में भेजें।”`,
      `Please review the two bill amounts: ₹${previousAmount} and ₹${currentAmount}. The request asks for a check of readings and charges. It will be recorded in the demo service only. Say “submit to demo service” to send.`
    ]);
  }
  const prior = dialogue.demoReceipt;
  if (prior && dialogue.demoFingerprint === fingerprint) return say('duplicate');
  const grant = dialogue.demoReview;
  if (!grant || grant.fingerprint !== fingerprint || grant.revision !== caseState.revision || grant.expires <= +now) {
    dialogue.demoReview = null;
    return say('needsReview');
  }
  signal?.throwIfAborted();
  try {
    const result = store.submit({ sessionId, fingerprint, revision: caseState.revision, ...fields, amountDelta: baseline.amountDelta });
    dialogue.demoReceipt = result.receipt;
    dialogue.receiptRevision = caseState.revision;
    dialogue.demoFingerprint = fingerprint;
    dialogue.demoReview = null;
    return say(result.duplicate ? 'duplicate' : 'demoReceived');
  } catch (error) { return failed(error, 'submit'); }
}
