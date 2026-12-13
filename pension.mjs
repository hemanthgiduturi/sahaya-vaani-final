import { readFileSync } from 'node:fs';
import { retrieveKnowledge } from './civic-knowledge.mjs';
import { publicPensionDocument } from './pension-evidence.mjs';

const catalog = JSON.parse(readFileSync(new URL('./data/pension-knowledge.v1.json', import.meta.url)));
const pick = (lang, values) => values[lang === 'te-IN' ? 0 : lang === 'hi-IN' ? 1 : 2];

const labels = {
  missing: ['పూర్తిగా రాలేదు', 'पूरी रकम नहीं मिली', 'Missing'],
  delayed: ['ఆలస్యమైంది', 'आने में देर हुई', 'Delayed'],
  partial: ['కొంత మాత్రమే వచ్చింది', 'कुछ रकम मिली', 'Partial'],
  unknown: ['తెలియదు', 'पता नहीं', 'Unknown'],
  determined: ['పత్రంలో ఉంది', 'दस्तावेज़ में लिखा है', 'Printed on the notice'],
  pension_notice: ['పెన్షన్ నోటీసు', 'पेंशन नोटिस', 'Pension notice'],
  household_record: ['కుటుంబ వివరాల పత్రం', 'परिवार का रिकॉर्ड', 'Household record'],
  bank_record: ['బ్యాంకు పత్రం', 'बैंक रिकॉर्ड', 'Bank record'],
  identity_record: ['గుర్తింపు పత్రం', 'पहचान पत्र', 'Identity record'],
  life_certificate: ['జీవించి ఉన్నట్లు ధ్రువపత్రం', 'जीवन प्रमाण पत्र', 'Life certificate'],
  other: ['ఇతర పత్రాల వివరాలు', 'दूसरे दस्तावेज़ों की जानकारी', 'Other document requirements'],
  bank_verification: ['బ్యాంకు వివరాల తనిఖీ', 'बैंक विवरण की जाँच', 'Bank details verification'],
  household_verification: ['కుటుంబ వివరాల తనిఖీ', 'परिवार के विवरण की जाँच', 'Household details verification'],
  identity_verification: ['గుర్తింపు వివరాల తనిఖీ', 'पहचान की जाँच', 'Identity verification'],
  life_verification: ['జీవించి ఉన్నట్లు తనిఖీ', 'जीवन प्रमाण की जाँच', 'Life verification'],
  payment_review: ['చెల్లింపు వివరాల తనిఖీ', 'भुगतान की जाँच', 'Payment review'],
  secretariat: ['గ్రామ లేదా వార్డు సచివాలయం', 'ग्राम या वार्ड सचिवालय', 'Village or ward secretariat'],
  bank: ['బ్యాంకు శాఖ', 'बैंक शाखा', 'Bank branch'],
  pension_office: ['పెన్షన్ కార్యాలయం', 'पेंशन कार्यालय', 'Pension office'],
  verification_officer: ['వివరాలు తనిఖీ చేసే అధికారి', 'सत्यापन अधिकारी', 'Verification officer'],
  welfare_assistant: ['సంక్షేమ సహాయకుడు', 'कल्याण सहायक', 'Welfare assistant'],
  branch_officer: ['బ్యాంకు శాఖ అధికారి', 'बैंक शाखा अधिकारी', 'Bank branch officer'],
  present_documents: ['కార్యాలయానికి పత్రాలు తీసుకురమ్మన్నారు', 'दस्तावेज़ लेकर आने को कहा है', 'Bring documents in person'],
  request_remote_review: ['దూరం నుంచే వివరాలు అడగమన్నారు', 'दूर से समीक्षा माँगने को कहा है', 'Request remote review'],
  contact_office: ['కార్యాలయాన్ని సంప్రదించమన్నారు', 'कार्यालय से संपर्क करने को कहा है', 'Contact the office'],
  READY: ['సిద్ధంగా ఉంది', 'तैयार है', 'Ready'],
  MISSING: ['ఇంకా జోడించలేదు', 'अभी नहीं जोड़ा', 'Missing'],
  UNCLEAR: ['స్పష్టంగా లేదు', 'साफ़ नहीं है', 'Unclear'],
  NEEDS_VERIFICATION: ['సరిచూడాలి', 'जाँच बाकी है', 'Needs verification']
};

const label = (key, lang) => labels[key] ? pick(lang, labels[key]) : null;

export function retrievePension(topics, criteria = {}) {
  return retrieveKnowledge(catalog, { ...criteria, topics });
}

export function pensionTopic(text) {
  if (/eligible|eligibility|అర్హత|पात्रता/i.test(text)) return 'eligibility';
  if (/how much|amount|రూపాయ|कितनी रकम|कितना पैसा/i.test(text)) return 'payment_amount';
  if (/paper|document|పత్ర|कागज़|दस्तावेज़/i.test(text)) return 'documents';
  if (/why|reason|కారణ|क्यों|वजह/i.test(text)) return 'cause';
  if (/status|pending|స్థితి|स्थिति/i.test(text)) return 'status';
  return 'next_steps';
}

export function createPensionJourney() {
  return { paymentStatus: null, paymentPeriod: null, notice: null, supporting: {}, unclear: false };
}

export function pensionField(dialogue) {
  if (!dialogue.pension.paymentStatus) return 'paymentStatus';
  if (!dialogue.pension.notice && !dialogue.caseState.fields.notice) return 'notice';
  return null;
}

export function setPensionFact(journey, field, value) {
  if (field === 'paymentPeriod' && value === 'unknown' && journey.paymentPeriod) return { ...journey, paymentPeriod: null };
  if (field === 'paymentStatus' && ['missing','delayed','partial','unknown'].includes(value) ||
      field === 'paymentPeriod' && /^20\d{2}-(?:0[1-9]|1[0-2])$/.test(value)) {
    if (journey[field] !== value) return { ...journey, [field]: value };
  }
  return journey;
}

export function fallbackPensionStatus(text) {
  if (/\b(?:part(?:ial|ly)?|only)\s+(?:of|got|received|paid|[0-9])|\bpartial\b|కొంత మాత్రమే|సగమే|कुछ रकम|आधी पेंशन/iu.test(text)) return 'partial';
  if (/\b(?:delayed|late)\b|ఆలస్య|देरी|देर से/iu.test(text)) return 'delayed';
  if (/\b(?:stopped|missing|never came|not received|has not arrived|did not (?:get|receive)|didn.t (?:get|receive))\b|రాలేదు|ఆగిపోయ|नहीं मिली|नहीं आई|बंद/iu.test(text)) return 'missing';
  return null;
}

export function acceptPensionDocument(journey, document) {
  if (document.type === 'pension_notice') return { ...journey, notice: document, unclear: false };
  return { ...journey, supporting: { ...journey.supporting, [document.type]: document }, unclear: false };
}

export function pensionAssessment(journey, facts) {
  const notice = journey.notice;
  const checks = [];
  const conflict = Boolean(notice && (facts.notice === 'unavailable' ||
    journey.paymentPeriod && notice.period && journey.paymentPeriod !== notice.period ||
    facts.instructionOffice && facts.instructionOffice !== 'unknown' && notice.office && facts.instructionOffice !== notice.office));
  if (!notice && (facts.notice === 'available' || journey.unclear)) {
    checks.push({ type: 'pension_notice', state: journey.unclear ? 'UNCLEAR' : 'MISSING' });
  }
  for (const type of notice?.required || []) {
    const document = journey.supporting[type];
    let state = type === 'other' ? 'NEEDS_VERIFICATION' : 'MISSING';
    if (document) {
      if (!notice.subject || !document.subject) state = 'UNCLEAR';
      else if (notice.synthetic !== document.synthetic || notice.subject !== document.subject ||
          document.accountState === 'inactive') state = 'NEEDS_VERIFICATION';
      else state = 'READY';
    } else if (type !== 'other' && journey.unclear) state = 'UNCLEAR';
    checks.push({ type, state });
  }
  const visit = notice?.action === 'present_documents' && Boolean(notice.office) && !conflict;
  const readiness = conflict || checks.some(check => check.state === 'NEEDS_VERIFICATION') ? 'NEEDS_VERIFICATION'
    : checks.some(check => check.state === 'UNCLEAR') ? 'UNCLEAR'
    : checks.some(check => check.state === 'MISSING') ? 'MISSING'
    : visit && checks.length ? 'READY' : 'NEEDS_VERIFICATION';
  return { paymentStatus: journey.paymentStatus, paymentPeriod: journey.paymentPeriod, noticePeriod: notice?.period ?? null,
    noticeStatus: notice ? 'readback_confirmed' : facts.notice, reason: notice?.reason ?? 'UNKNOWN',
    office: notice?.office ?? null, role: notice?.role ?? null, synthetic: notice?.synthetic ?? false,
    visit, readiness, checks, conflict, knowledgeVersion: catalog.version };
}

export function pensionReadback(document, lang) {
  const notices = [label(document.type, lang), document.date, document.period, label(document.reason, lang),
    label(document.action, lang), label(document.office, lang), label(document.role, lang),
    ...document.required.map(item => label(item, lang))].filter(Boolean).join('. ');
  const subject = document.subject ? pick(lang, [
    'పేరు కనిపించింది. పోలిక కోసం మాత్రమే వాడతాను.', 'नाम साफ़ दिखा। मैं उसे सिर्फ़ मिलान के लिए इस्तेमाल करूँगा।',
    'I could read the name and will use it privately for comparison.'
  ]) : '';
  const sample = document.synthetic ? pick(lang, ['ఇది డెమో పత్రం.', 'यह डेमो दस्तावेज़ है।', 'This is a demo document.']) : '';
  const account = document.accountState === 'inactive' ? pick(lang, [
    'బ్యాంకు ఖాతా పనిచేయడం లేదని ఈ పత్రంలో ఉంది.', 'इस कागज़ में खाता निष्क्रिय लिखा है।', 'This record marks the account inactive.'
  ]) : '';
  return [sample, notices + '.', subject, account, pick(lang, [
    'ఫోటోతో పోల్చి వివరాలు సరిగా ఉంటే నిర్ధారించండి.', 'फ़ोटो से मिलाकर पुष्टि करें।', 'Check the photo and confirm these details.'
  ])].filter(Boolean).join(' ');
}

// Explain the first unresolved item using only reviewed document properties.
function explainCheck(check, journey, lang) {
  if (!check) return '';
  const item = label(check.type, lang) + ' — ' + label(check.state, lang) + '.';
  if (check.type === 'other') return item + ' ' + pick(lang, [
    'ఏ పత్రం కావాలో కార్యాలయాన్ని అడగండి.', 'कार्यालय से पूछें कि कौन सा कागज़ चाहिए।',
    'Ask the office which document it means.'
  ]);
  const record = journey.supporting[check.type];
  const issue = [];
  if (record && journey.notice) {
    if (record.synthetic !== journey.notice.synthetic) issue.push(pick(lang, [
      'ఒక పత్రంపై మాత్రమే డెమో గుర్తు ఉంది.', 'सिर्फ़ एक कागज़ पर डेमो का निशान है।',
      'Only one page was identified as a sample.'
    ]));
    if (!record.subject || !journey.notice.subject) issue.push(pick(lang, [
      'రెండు పత్రాల్లోనూ పేరు స్పష్టంగా ఉందో చూడండి.', 'दोनों पन्नों पर नाम साफ़ है या नहीं जाँचें।',
      'I couldn’t compare the names. Check that the name is clear on both pages.'
    ]));
    else if (record.subject !== journey.notice.subject) issue.push(pick(lang, [
      'పత్రంలో, నోటీసులో చదివిన పేర్లు వేరుగా ఉన్నాయి.', 'कागज़ और नोटिस में पढ़े गए नाम अलग हैं।',
      'The names I read on the record and notice differ.'
    ]));
    if (record.accountState === 'inactive') issue.push(pick(lang, [
      'ఈ పత్రంలో ఖాతా పనిచేయడం లేదని ఉంది. బ్యాంకుతో సరిచూసుకోండి.',
      'रिकॉर्ड में खाता निष्क्रिय है। बैंक से जाँच करें।',
      'This record says the account is inactive. Check with the bank.'
    ]));
  }
  issue.push(pick(lang, [
    'సరైన పత్రం ఉంటే “ఫోటో తీయండి” అనండి.', 'सही कागज़ हो तो “कैमरा खोलें” कहें।',
    'If you have the right page, say “take a photo”.'
  ]));
  return [item, ...issue].join(' ');
}

export function guidePension(topic, dialogue) {
  const { language: lang, pension: journey } = dialogue;
  const assessment = pensionAssessment(journey, dialogue.caseState.fields);
  const records = retrievePension([topic]);
  const remote = pick(lang, [
    'ముందు మీ పెన్షన్ పత్రంలో ఉన్న అధికారిక సంప్రదింపును వాడండి. చెల్లింపు నెల, నమోదైన స్థితి, కారణం అడగండి.',
    'पहले पेंशन के कागज़ पर दिए आधिकारिक संपर्क से बात करें। भुगतान का महीना, दर्ज स्थिति और वजह पूछें।',
    'Start with the official contact on your pension record. Ask for the payment month, recorded status and reason.'
  ]);
  const reason = assessment.reason === 'UNKNOWN'
    ? pick(lang, ['కారణం ఇంకా తెలియదు.', 'वजह अभी पता नहीं है।', 'The reason is still unknown.'])
    : pick(lang, ['నోటీసులో ఉన్న కారణం', 'नोटिस में दी वजह', 'The notice lists']) + ' ' + label(assessment.reason, lang) + '.';
  const trouble = assessment.checks.find(check => check.state !== 'READY');
  const nextDoc = explainCheck(trouble, journey, lang);
  const paperworkReady = assessment.readiness === 'READY' ? pick(lang, [
    'నోటీసులో కోరిన పత్రాలు సిద్ధంగా కనిపిస్తున్నాయి.', 'नोटिस में माँगे गए कागज़ तैयार दिखते हैं।',
    'The paperwork listed on the notice appears ready.'
  ]) : '';
  let reply;
  if (topic === 'cause') reply = reason + ' ' + (journey.notice ? '' : remote);
  else if (['official_rule','eligibility','payment_amount'].includes(topic)) reply = pick(lang, [
    'మీ కేసుకు వర్తించే అర్హత లేదా మొత్తం నిర్ధారించలేను. అధికారిక చెల్లింపు రికార్డు అడగండి.',
    'आपके मामले की पात्रता या रकम की पुष्टि अभी नहीं है। आधिकारिक भुगतान रिकॉर्ड माँगें।',
    'Ask for the official payment record. Eligibility and the sanctioned amount need verification.'
  ]);
  else if (topic === 'status') {
    const check = assessment.paymentStatus === 'partial' ? pick(lang, [
      'మీకు కొంత వచ్చింది కాబట్టి ఆ నెలకు ఎంత మంజూరైంది, ఎంత జమైందో అడగండి.',
      'कुछ रकम मिली है। उस महीने की मंज़ूर और जमा रकम पूछें।',
      'For a partial payment, ask for the sanctioned amount and what was posted for that same month.'
    ]) : '';
    reply = check || remote;
  } else if (assessment.conflict) reply = pick(lang, [
    'మీరు చెప్పిన వివరాలు, నోటీసులో ఉన్న వివరాలు వేరు. ముందు ఏ నెలకు సంబంధించినదో లేదా ఏ కార్యాలయమో సరిచూద్దాం.',
    'आपकी जानकारी और नोटिस में अंतर है। पहले सही अवधि या कार्यालय की पुष्टि करें।',
    'Your report and the notice differ. Let’s confirm the period, notice and office before relying on it.'
  ]);
  else if (topic === 'documents') reply = nextDoc || (assessment.visit ? pick(lang, [
    'నోటీసులో కోరిన పత్రాలు కనిపించాయి. వెళ్లేముందు కార్యాలయంతో నిర్ధారించుకోండి.',
    'नोटिस में माँगे गए कागज़ दिखे। जाने से पहले कार्यालय से पुष्टि करें।',
    'The requested paperwork is present. Confirm the instructions with the office before travelling.'
  ]) : pick(lang, ['నోటీసు ఉంటే చూపించండి. ఏ పత్రాలు కావాలో అందులో చూద్దాం.',
    'नोटिस है तो दिखाएँ। उसी से देखें कौन से कागज़ चाहिए।', 'If you have a notice, show it so we can check which documents it asks for.']));
  else if (assessment.visit) reply = [
    pick(lang, ['నోటీసు ప్రకారం పత్రాలతో రావాలని ఉంది.', 'नोटिस में दस्तावेज़ लेकर आने को कहा है।', 'The notice asks you to bring documents in person.']),
    reason, label(assessment.office, lang) + '.', nextDoc || paperworkReady,
    pick(lang, ['వెళ్లేముందు ఇప్పటికీ రావాలా అని కార్యాలయాన్ని అడగండి.', 'जाने से पहले पूछें कि आना अभी भी ज़रूरी है या नहीं।', 'Contact the office first to confirm a visit is still needed.'])
  ].filter(Boolean).join(' ');
  else if (assessment.paymentStatus === 'delayed') reply = pick(lang, [
    'ఆ నెల చెల్లింపు ఇంకా పెండింగులో ఉందా, లేక ఇప్పటికే నమోదైందా అని మీ పెన్షన్ పత్రంలోని అధికారిక సంప్రదింపులో అడగండి.',
    'पेंशन के कागज़ पर दिए संपर्क से पूछें कि उस महीने का भुगतान लंबित है या दर्ज हो चुका है।',
    'Use the contact on your pension record to ask whether that month is still pending or already recorded as paid.'
  ]);
  else reply = remote;
  return { text: reply.trim(), records };
}

export function pensionIntake(dialogue, vision) {
  const lang = dialogue.language;
  const field = pensionField(dialogue);
  if (field === 'paymentStatus') return pick(lang, [
    'ఈసారి పెన్షన్ పూర్తిగా రాలేదా, ఆలస్యమైందా, లేక కొంతే వచ్చిందా?',
    'इस बार पेंशन बिल्कुल नहीं मिली, देर हुई, या कुछ रकम मिली?', 'Was the payment missing, late, or only partly paid?'
  ]);
  if (field === 'notice') return pick(lang, [
    'పెన్షన్ గురించి ఏదైనా నోటీసు వచ్చిందా?', 'क्या पेंशन के बारे में कोई नोटिस मिला?', 'Did you receive a notice about the payment?'
  ]);
  if (vision && dialogue.caseState.fields.notice === 'available' && !dialogue.pension.notice && !dialogue.offeredPensionPhoto) {
    dialogue.offeredPensionPhoto = true;
    return pick(lang, ['నోటీసు చదివించడానికి “ఫోటో తీయండి” అనండి లేదా కెమెరా బటన్ నొక్కండి.', 'नोटिस पढ़वाने के लिए “कैमरा खोलें” कहें या कैमरे का बटन दबाएँ।',
      'To have the notice read aloud, say “take a photo” or tap the camera.']);
  }
  return guidePension('next_steps', dialogue).text;
}

export function pensionDraft(dialogue) {
  const { caseState: state, pension } = dialogue;
  const assessment = pensionAssessment(pension, state.fields);
  const make = lang => {
    const office = assessment.visit ? label(assessment.office, lang) : null;
    const role = assessment.visit ? label(assessment.role, lang) : null;
    const status = label(assessment.paymentStatus || 'unknown', lang);
    const period = assessment.paymentPeriod || assessment.noticePeriod || label('unknown', lang);
    const duration = Number.isInteger(state.fields.missedMonths) ? String(state.fields.missedMonths)
      : state.fields.missedMonths === 'over_12' ? '12+' : null;
    const reason = label(assessment.reason, lang) || label('unknown', lang);
    const to = [office, role].filter(Boolean).join(' · ');
    const reported = lang === 'en-IN' ? 'Reported payment status: ' : 'చెప్పిన చెల్లింపు స్థితి: ';
    const periodLabel = assessment.paymentPeriod ? (lang === 'en-IN' ? 'Reported month: ' : 'చెప్పిన నెల: ')
      : assessment.noticePeriod ? (lang === 'en-IN' ? 'Month printed on notice: ' : 'నోటీసులో ఉన్న నెల: ')
      : (lang === 'en-IN' ? 'Payment month: ' : 'చెల్లింపు నెల: ');
    return [to, reported + status + '. ' + periodLabel + period + '.',
      duration && (lang === 'en-IN' ? 'Reported months affected: ' : 'చెప్పిన నెలల సంఖ్య: ') + duration + '.',
      (lang === 'en-IN' ? 'Reason printed on reviewed notice: ' : 'చూసిన నోటీసులో ఉన్న కారణం: ') + reason + '.',
      lang === 'en-IN'
        ? 'Please verify the sanctioned and posted amounts, recorded payment status and reason. Please advise how to resolve this remotely or which documents and visit, if any, are necessary.'
        : 'మంజూరైన మొత్తం, జమైన మొత్తం, చెల్లింపు స్థితి, కారణం పరిశీలించి తెలియజేయండి. వీలైతే దూరం నుంచే పరిష్కారం చెప్పండి. రావాల్సి ఉంటే కార్యాలయం, అవసరమైన పత్రాలు తెలియజేయండి.'
    ].filter(Boolean).join('\n');
  };
  const checklist = assessment.checks.map(({ type, state }) => [
    label(type, 'en-IN') + ' · ' + state, label(type, 'te-IN') + ' · ' + label(state, 'te-IN')
  ]);
  const qualifier = 'Prepared for review. Verify the notice and current instructions before travelling. Paperwork readiness does not establish eligibility.';
  const visitSlip = assessment.visit ? [
    'Visit brief / కార్యాలయ సందర్శన వివరాలు',
    make('en-IN').split('\n').slice(0, 2).join('\n'),
    make('te-IN').split('\n').slice(0, 2).join('\n'),
    ...checklist.flat(),
    'Request: review the status and record any remaining verification steps.',
    'అభ్యర్థన: చెల్లింపు స్థితి పరిశీలించి, ఇంకా ఏ వివరాలు సరిచూడాలో తెలియజేయండి.'
  ].join('\n') : '';
  return { revision: state.revision, date: new Date().toISOString().slice(0,10),
    title: ['పెన్షన్ చెల్లింపు పరిశీలనకు దరఖాస్తు', 'Pension payment review application'],
    english: make('en-IN'), telugu: make('te-IN'), checklist,
    details: assessment.synthetic ? 'SYNTHETIC DEMO / NOT OFFICIAL' : '',
    qualifier, qualifierTe: 'వెళ్లేముందు నోటీసు, తాజా సూచనలు సరిచూడండి. పత్రాలు సిద్ధంగా ఉండటం అర్హత నిర్ధారణ కాదు.',
    operatorSlip: visitSlip };
}

export function pensionView(dialogue) {
  if (!dialogue.pension) return null;
  const { notice, supporting, unclear } = dialogue.pension;
  return { ...pensionAssessment(dialogue.pension, dialogue.caseState.fields),
    notice: notice ? publicPensionDocument(notice) : null,
    supporting: Object.values(supporting).map(publicPensionDocument), unclear };
}
