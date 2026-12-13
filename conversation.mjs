import { billFollowUp, demoExplanation, draftNext, photoInvitation } from './bill-dialogue.mjs';
import { defaultLanguage, languageChanged, spokenLanguageChange } from './interaction-language.mjs';
import { applyDemoIntent, demoIntent } from './demo-flow.mjs';
import { identifyProvider } from './electricity-evidence.mjs';
import { electricityAnalysis, enrichGrievance, guideElectricity } from './electricity-guide.mjs';
import { retrieveElectricity } from './electricity-knowledge.mjs';
import { providerFailure, stageResult } from './provider-status.mjs';
import { createCase, nextQuestion, recommend, confirmCase, prepareDraft, redact, updateCase } from './engine.mjs';
import { assess, billingFields, cleanBill, createElectricity, draftFor, nextBillQuestion,
  parseBillText, updateElectricity, usualBillAmount } from './electricity.mjs';
import { fallbackParse } from './adapters.mjs';
import { checkPaymentReport, normalizeSpokenNumbers, reviewBillUpdates } from './numeric-turn.mjs';
import { validatePlan } from './context-model.mjs';
import { acceptPensionDocument, createPensionJourney, fallbackPensionStatus, guidePension, pensionDraft,
  pensionField, pensionIntake, pensionTopic, pensionView, retrievePension, setPensionFact } from './pension.mjs';

const fromCitizen = 'citizen_reported';
const fromDocument = 'document_readback_confirmed';
const pensionValues = {
  pensionType: ['old_age', 'widow', 'disability', 'other'],
  previousPayment: ['received', 'not_received'],
  notice: ['available', 'unavailable'],
  noticeInstruction: ['contact_office', 'request_clarification', 'none'],
  instructionOffice: ['secretariat', 'bank', 'other'],
  preference: ['remote', 'visit']
};
const prompts = {
  previousAmount: ['గత నెల బిల్లు ఎంత వచ్చిందో చెప్పగలరా?', 'पिछले महीने का बिल कितना आया था?', 'How much did last month’s bill come to?'],
  currentAmount: ['ఈసారి బిల్లు ఎంత వచ్చింది?', 'और इस बार बिल कितना आया?', 'How much did the bill come to this time?'],
  previousUnits: ['గత బిల్లులో ఎన్ని యూనిట్లు ఉన్నాయి? తెలియకపోతే తెలియదు అనండి.', 'पिछले बिल में कितनी यूनिट थीं? मालूम न हो तो बता दें।', 'How many units were on the previous bill? It’s okay if you don’t know.'],
  currentUnits: ['ఈ బిల్లులో ఎన్ని యూనిట్లు ఉన్నాయి? తెలియకపోతే తెలియదు అనండి.', 'इस बिल में कितनी यूनिट हैं? मालूम न हो तो बता दें।', 'How many units are on this bill? It’s okay if you don’t know.'],
  pensionType: ['మీది ఏ రకం పెన్షన్? తెలియకపోతే ఫరవాలేదు.', 'आपकी पेंशन किस तरह की है? मालूम न हो तो कोई बात नहीं।', 'What kind of pension is it? It’s okay if you don’t know.'],
  missedMonths: ['ఎన్ని నెలలుగా పెన్షన్ రాలేదు?', 'कितने महीनों से पेंशन नहीं आई?', 'How many months of pension have you missed?'],
  previousPayment: ['అంతకు ముందు పెన్షన్ వచ్చిందా?', 'क्या इससे पहले पेंशन मिल रही थी?', 'Were you receiving the pension before that?'],
  notice: ['మీకు ఏదైనా నోటీసు వచ్చిందా?', 'क्या आपको कोई नोटिस मिला था?', 'Did you receive a notice?'],
  noticeInstruction: ['నోటీసులో ఏం చేయమన్నారు?', 'नोटिस में क्या करने को कहा गया?', 'What does the notice ask you to do?'],
  instructionOffice: ['నోటీసులో ఏ కార్యాలయం పేరు ఉంది?', 'नोटिस में किस दफ़्तर का नाम है?', 'Which office does the notice name?'],
  preference: ['ముందు ఫోన్ ద్వారా సహాయం కావాలా?', 'क्या आप पहले फ़ोन से मदद लेना चाहेंगे?', 'Would you like to try getting help by phone first?'],
  draft: ['వివరాలు సరిగా ఉంటే “ముసాయిదా సిద్ధం చేయండి” అనండి.', 'जानकारी सही हो तो कहें, “मसौदा तैयार करें।”', 'If those details are right, say “prepare the draft.”'],
  needMore: ['మీకు ఏ విషయంలో సహాయం కావాలి? కరెంట్ బిల్లు లేదా ఆగిన పెన్షన్ గురించి చెప్పండి.', 'आपको किस बात में मदद चाहिए? बिजली का बिल या रुकी हुई पेंशन के बारे में बताइए।', 'Tell me what happened with your electricity bill or pension.'],
  outage: ['కరెంట్ సరఫరా సమస్యకు ఇక్కడ ఫిర్యాదు సిద్ధం చేయలేను. మీ బిల్లుపై ఉన్న విద్యుత్ సంస్థ సహాయ నంబరును చూడండి.', 'बिजली गुल होने की शिकायत यहाँ तैयार नहीं हो सकती। सहायता के लिए अपने बिल पर दिया बिजली कंपनी का नंबर देखें।', 'For a power cut, use the assistance number on your electricity bill. This service handles high bills and stopped pensions.'],
  ack: ['సరేనండి. ఇంకేమైనా అడగవచ్చు.', 'ठीक है। आप आगे कुछ भी पूछ सकते हैं।', 'Okay. I’m here if you have another question.'],
  clarify: ['మీ మాట పూర్తిగా అర్థం కాలేదు. ఏ విషయం తెలుసుకోవాలనుకుంటున్నారు?', 'आपकी बात पूरी तरह समझ नहीं आई। आप किस बारे में जानना चाहते हैं?', 'Could you tell me which detail you’d like to change or ask about?'],
  conflict: ['మీరు చెప్పిన వివరాలకు, పత్రంలో ఉన్న వివరాలకు తేడా ఉంది. ముసాయిదా ముందు ఆ తేడాను సరిచూద్దాం.', 'आपकी बात और दस्तावेज़ में अंतर है। मसौदे से पहले इसे जाँच लें।', 'Your report and the document disagree. Let’s resolve that difference before preparing a draft.'],
  draftReady: ['ముసాయిదా సిద్ధమైంది. ఎక్కడికీ పంపలేదు.', 'मसौदा तैयार है। इसे कहीं भेजा नहीं गया है।', 'The draft is ready. It hasn’t been sent anywhere.'],
  noneSent: ['ఎక్కడికీ పంపలేదు. ఈ సేవలో అధికారిక సమర్పణ లేదు.', 'कहीं कुछ नहीं भेजा गया है। यहाँ आधिकारिक तौर पर जमा करने की सुविधा उपलब्ध नहीं है।', 'Nothing has been sent. Official submission is unavailable here.'],
  billCause: ['మొత్తం చూసి ఒక్కదానితో కారణం చెప్పలేం. రెండు బిల్లుల్లో వాడకం, రోజులు, బకాయిలు పోల్చి చూద్దాం.', 'सिर्फ रकम देखकर वजह नहीं पता चलेगी। दोनों बिलों की खपत, दिन और बकाया मिलाकर देख सकते हैं।', 'The amount alone doesn’t tell us why. Comparing usage, billing days and arrears can help.'],
  pensionCause: ['ఎందుకు ఆగిందో ఇప్పుడే చెప్పలేను. నోటీసు ఉంటే, అందులో ఏం చెప్పారో చూద్దాం.', 'अभी वजह साफ़ नहीं है। नोटिस मिला हो तो देख लेते हैं उसमें क्या लिखा है।', 'The reason is still unclear. If you have a notice, let’s see what it says.'],
  billingDocs: ['ప్రస్తుత, గత బిల్లులు ఉంటే సిద్ధంగా ఉంచండి. చెల్లింపు రసీదు ఉంటే అది కూడా ఉపయోగపడుతుంది.', 'मौजूदा और पिछला बिल पास रखें। भुगतान की रसीद हो तो वह भी मदद करेगी।', 'If available, keep this bill, the previous bill and your payment receipt handy.'],
  pensionDocs: ['నోటీసు ఉంటే సిద్ధంగా ఉంచండి. కార్యాలయం ఏ పత్రాలు కోరుతుందో అధికారికంగా నిర్ధారించుకోవాలి.', 'नोटिस हो तो पास रखें। दफ़्तर में किन दस्तावेज़ों की ज़रूरत होगी, इसकी पुष्टि करें।', 'Keep the notice handy. Confirm the required documents with the office before travelling.'],
  billRoute: ['సరైన విద్యుత్ సంస్థ, ఫిర్యాదు మార్గం బిల్లుపై చూసి నిర్ధారించుకోండి.', 'बिल पर दी बिजली कंपनी देखकर शिकायत का सही रास्ता पता करें।', 'Check your bill for the provider and verify its complaint channel.'],
  pensionRoute: ['కారణం, సరైన కార్యాలయం, ఆన్‌లైన్‌లో సహాయం దొరుకుతుందో అధికారిక ఛానల్ ద్వారా నిర్ధారించండి.', 'आधिकारिक सहायता से वजह, सही दफ़्तर और दूर से मिलने वाली मदद के बारे में पूछें।', 'Ask the official channel to verify the cause, the correct office and whether remote help is available.'],
  visitCandidate: ['మీరు నిర్ధారించిన పత్రంలో కార్యాలయాన్ని సంప్రదించమన్నారు. వెళ్లేముందు కార్యాలయం, అవసరమైన పత్రాలు నిర్ధారించండి.', 'आपने जिस दस्तावेज़ की पुष्टि की, उसमें दफ़्तर से संपर्क करने को कहा है। जाने से पहले दफ़्तर और ज़रूरी दस्तावेज़ों की पुष्टि करें।', 'The notice you reviewed asks you to contact an office. Confirm the office and required documents before travelling.'],
  unknownRule: ['ఆ నియమాన్ని ధృవీకరించలేకపోయాను. మీ బిల్లు లేదా నోటీసులో ఉన్న అధికారిక ఛానల్ ద్వారా తెలుసుకోండి.', 'मैं उस नियम की पुष्टि नहीं कर पाया। अपने बिल या नोटिस पर दिए आधिकारिक संपर्क से पूछें।', 'I can’t verify that rule here. Check with the official contact on your bill or notice.'],
};

const pick = (language, options) => options[language === 'te-IN' ? 0 : language === 'hi-IN' ? 1 : 2];
const say = (language, key) => pick(language, prompts[key]);

export function detectLanguage(text, previous = defaultLanguage) {
  if (/[\u0C00-\u0C7F]/u.test(text)) return 'te-IN';
  if (/[\u0900-\u097F]/u.test(text)) return 'hi-IN';
  return /[a-z]{2}/i.test(text) ? 'en-IN' : previous;
}

export function createDialogue() {
  return { workflow: null, caseState: null, language: defaultLanguage, evidence: {}, history: [], draft: null, offeredDraft: null };
}

const acknowledge = /^(?:yes|ok(?:ay)?|thanks?|thank you|correct|సరే|అవును|ధన్యవాదాలు|ఓకే|हाँ|हां|ठीक है|धन्यवाद|अच्छा)[.!?।\s]*$/iu;
const unknown = /^(?:(?:i )?(?:do not|don.t) know|unknown|skip|(?:నాకు )?(?:తెలియదు|తెలీదు)(?: అండి|ండీ)?|(?:मुझे )?(?:पता नहीं|मालूम नहीं))[.!?।\s]*$/iu;
const prepare = /^(?:please )?(?:prepare (?:the |my )?draft|ముసాయిదా సిద్ధం చేయండి|मसौदा तैयार करें)[.!?।\s]*$/iu;
const pension = /పెన్షన్|పింఛ[న్ును]+|పించన్|pension|pinchan|पेंशन|पेंशनर/i;
const bill = /(?:(?:కరెంట్|విద్యుత్|electricity|power|current|बिजली).{0,35}(?:బిల్లు|bill|बिल)|(?:బిల్లు|bill|बिल).{0,35}(?:కరెంట్|విద్యుత్|electricity|power|बिजली))/iu;
const outage = /(?:power|electricity).{0,25}(?:off|cut|outage|gone)|power\s+meter.{0,20}(?:blank|off)|కరెంట్.{0,15}(?:లేదు|పోయింది)|बिजली.{0,22}(?:नहीं आ रही|गुल|चली गई)/iu;

function pendingField(dialogue) {
  if (!dialogue.caseState) return null;
  if (dialogue.pension) return pensionField(dialogue);
  if (dialogue.workflow !== 'electricity') return nextQuestion(dialogue.caseState);
  return assess(dialogue.caseState).conflicts[0] ?? nextBillQuestion(dialogue.caseState);
}

// A bare reply to "which figure?" may confirm the printed number. Other values
// still require a labelled correction or another photo. Never replace the photo.
function conflictFocus(state, text) {
  const { conflicts, values } = assess(state);
  const field = conflicts[0];
  if (!field) return null;
  const match = normalizeSpokenNumbers(text).match(/^(?:(?:it is|it.s|that is)\s+)?₹?(\d+(?:\.\d+)?)\s*(rupees?|units?|days?|రూపాయలు|యూనిట్లు|रुपये|यूनिट)?[.!।\s]*$/iu);
  if (!match || Number(match[1]) !== values[field]) return null;
  const measure = match[2] || '';
  if (measure && (field.endsWith('Units') !== /units?|యూనిట్లు|यूनिट/iu.test(measure) ||
      field.endsWith('Days') !== /days?/iu.test(measure))) return null;
  return { field, revision: state.revision };
}

function electricityTopic(text) {
  if (/escala|ombudsman|grievance forum|పై అధికార|అంబుడ్స్|लोकपाल|फोरम/i.test(text)) return 'escalation';
  if (/tariff|rate per|టారిఫ్|दर प्रति|टैरिफ/i.test(text)) return 'tariff';
  if (/compensation|పరిహారం|मुआव(?:ज़|ज)ा|क्षतिपूर्ति/i.test(text)) return 'compensation';
  if (/deadline|how long|గడువు|समय.सीमा/i.test(text)) return 'timeline';
  if (/\bfee(?:s)?\b|ఫీజు|फ़ीस|शुल्क लगेगा/i.test(text)) return 'fees';
  if (/meter reading|మీటర్ రీడింగ్|मीटर रीडिंग/i.test(text)) return 'meter_discrepancy';
  if (/fixed charge|స్థిర ఛార్జీ|स्थायी शुल्क/i.test(text)) return 'billing_breakdown';
  if (/how .*complain|complaint (?:channel|route)|ఎలా ఫిర్యాదు|शिकायत कैसे/i.test(text)) return 'complaint_route';
  if (/which (?:paper|document)|what .*documents|ఏ పత్రా|कौन से कागज़/i.test(text)) return 'documents';
  return billFollowUp(text);
}

const asksDirectly = /^(?:please\s+)?(?:what|why|how|when|where|who|is|was|will|are|did|do|does|can|could|should|would|which|if|tell me|explain)\b|^(?:क्या|क्यों|अगर|यदि|ఎందుకు|ఒకవేళ)/iu;
const requestDraft = /(?:want|need|would like) to (?:make a complaint|complain)\b|(?:write|draft|prepare|make|create)\b.{0,22}\b(?:grievance|complaint|letter)|ఫిర్యాదు రాయ|शिकायत लिख/iu;
const noPrevious = /(?:do not|don.t) have (?:my |the )?(?:previous|last month.s|old) bill|గత బిల్లు లేదు|पिछला बिल नहीं/iu;

function fallbackPlan(dialogue, text, language) {
  const route = dialogue.workflow ?? (bill.test(text) ? 'electricity' : outage.test(text) ? 'outage' : pension.test(text) ? 'pension' : 'unclear');
  const state = dialogue.caseState ?? (route === 'electricity' ? createElectricity() : createCase());
  const field = dialogue.caseState ? pendingField(dialogue) :
    route === 'electricity' ? nextBillQuestion(state) : route === 'pension' ? nextQuestion(state) : null;
  const yes = /^(?:yes|అవును|हाँ|हां)[.!?।\s]*$/iu.test(text);
  const no = /^(?:no|లేదు|नहीं)[.!?।\s]*$/iu.test(text);
  const answers = { previousPayment: ['received','not_received'], notice: ['available','unavailable'] };
  if ((yes || no) && Object.hasOwn(answers, field)) {
    return { route, language, intent: 'update', topic: 'other', updates: [{ field, value: answers[field][yes ? 0 : 1] }] };
  }
  if (acknowledge.test(text)) return { route, language, intent: 'acknowledge', topic: 'other', updates: [] };
  const question = asksDirectly.test(text) || /[?]|\b(?:how|why|what|which)\b|ఎలా|ఎందుకు|కావాలా|ఎంత|ఎన్ని|कैसे|क्यों|क्या|कितन/i.test(text);
  const hint = route === 'electricity' ? billFollowUp(text) : null;
  const localTopic = ['capture','accuracy','demo_scope','payment_review'].includes(hint) ||
    (hint === 'meter_discrepancy' && !question) ? hint : question ? (route === 'electricity' ? electricityTopic(text) :
    route === 'pension' && dialogue.pension ? pensionTopic(text) : null) : null;
  const topic = localTopic ?? (/why|reason|ఎందుకు|కారణం|क्यों|वजह/i.test(text) ? 'cause' :
    /status|submitted|పంపారా|स्थिति|भेज/i.test(text) ? 'status' :
    /difference|delta|తేడా|अंतर|फ़र्क/i.test(text) ? 'difference' :
    /next step|what (?:do|should) i do|ఏం చేయాలి|क्या करूँ/i.test(text) ? 'next_steps' : 'other');
  let values = {};
  if (field && (unknown.test(text) || (field === 'previousAmount' && noPrevious.test(text)))) values[field] = 'unknown';
  else if (field?.endsWith('Units') && /(?:units?.{0,12}(?:unknown|no idea)|don.t know (?:the )?units|యూనిట్లు తెలియదు|यूनिट पता नहीं)/iu.test(text)) {
    values[field] = 'unknown';
  }
  else if (route === 'pension') {
    values = fallbackParse(text, field);
    const paymentStatus = fallbackPensionStatus(text);
    if (paymentStatus) values.paymentStatus = paymentStatus;
    if (no && field === 'notice') values.notice = 'unavailable';
  }
  else if (route === 'electricity') {
    const normalized = normalizeSpokenNumbers(text);
    values = parseBillText(normalized.replace(/^(?:it(?:'s| is)|that(?:'s| is))\s+/iu, ''), field, state);
    const usual = usualBillAmount(normalizeSpokenNumbers(text));
    if (usual !== null) values.usualAmount = usual;
    if (field === 'previousAmount' && state.usualAmount !== null &&
        /^(?:same amount|అదే మొత్తం|वही रकम)[.!?।\s]*$/iu.test(text)) values.previousAmount = state.usualAmount;
  }
  return {
    route, language, intent: route === 'electricity' && requestDraft.test(text) ? 'draft_request'
      : topic !== 'other' || (route === 'electricity' && question && !Object.keys(values).length) ? 'question' : 'update', topic,
    updates: Object.entries(values).map(([field, value]) => ({ field, value: String(value) }))
  };
}

function applyFact(workflow, state, { field, value }) {
  if (workflow === 'electricity') {
    if (!billingFields.includes(field) && field !== 'usualAmount') return state;
    if (value === 'unknown' && field !== 'usualAmount') {
      if (state.fields[field] != null || state.skipped.includes(field)) return state;
      return { ...state, skipped: [...state.skipped, field], revision: state.revision + 1, confirmedRevision: null };
    }
    if (!/^\d{1,7}(?:\.\d{1,2})?$/.test(value)) return state;
    const amount = Number(value);
    if (field === 'usualAmount') {
      return amount <= 1000000 && state.usualAmount !== amount
        ? { ...state, usualAmount: amount, revision: state.revision + 1, confirmedRevision: null } : state;
    }
    const changed = updateElectricity(state, { [field]: amount });
    return changed === state ? state : { ...changed, skipped: changed.skipped.filter(key => key !== field) };
  }

  if (field === 'missedMonths') {
    if (value === 'unknown' || value === 'over_12') return updateCase(state, { [field]: value });
    if (/^[1-9]\d{0,2}$/.test(value)) return updateCase(state, { [field]: Number(value) > 12 ? 'over_12' : Number(value) });
    return state;
  }
  if (!Object.hasOwn(pensionValues, field) || (value !== 'unknown' && !pensionValues[field].includes(value))) return state;
  return updateCase(state, { [field]: value });
}

function summary(dialogue) {
  const { workflow, caseState, language } = dialogue;
  if (workflow === 'electricity') {
    const { values, amountDelta, conflicts } = assess(caseState);
    if (conflicts.length) return say(language, 'conflict');
    if (amountDelta === null) return pick(language, [
      'తేడా లెక్కించడానికి రెండు బిల్లుల మొత్తాలు కావాలి.',
      'अंतर निकालने के लिए दोनों बिलों की रकम चाहिए.',
      'I need both bill amounts to calculate the difference.'
    ]);
    return pick(language, [
      `గత బిల్లు ${values.previousAmount} రూపాయలు. ఈ బిల్లు ${values.currentAmount} రూపాయలు. తేడా ${Math.abs(amountDelta)} రూపాయలు${amountDelta < 0 ? ' తక్కువ' : ''}.`,
      `पिछला बिल ${values.previousAmount} रुपये था। इस बार ${values.currentAmount} रुपये हैं। अंतर ${Math.abs(amountDelta)} रुपये${amountDelta < 0 ? ' कम' : ''} है।`,
      `The previous bill was ${values.previousAmount} rupees. The current bill is ${values.currentAmount} rupees. The difference is ${Math.abs(amountDelta)} rupees${amountDelta < 0 ? ' less than before' : ''}.`
    ]);
  }
  const { missedMonths, notice } = caseState.fields;
  const duration = Number.isInteger(missedMonths) ? pick(language, [
    `${missedMonths} నెలలుగా పెన్షన్ రాలేదని చెప్పారు.`,
    `आपने बताया कि ${missedMonths} महीनों से पेंशन नहीं आई।`,
    `You reported ${missedMonths} missed pension payments.`
  ]) : missedMonths === 'over_12' ? pick(language, [
    'పన్నెండు నెలలకు పైగా పెన్షన్ రాలేదని చెప్పారు.', 'आपने बताया कि बारह से ज़्यादा महीनों से पेंशन नहीं आई।',
    'You reported more than twelve missed pension payments.'
  ]) : '';
  const noticeFact = notice === 'available' ? pick(language, [
    'నోటీసు ఉందని చెప్పారు.', 'आपने बताया कि आपके पास नोटिस है।', 'You said you have a notice.'
  ]) : notice === 'unavailable' ? pick(language, [
    'నోటీసు లేదని చెప్పారు.', 'आपने बताया कि आपके पास नोटिस नहीं है।', 'You said you do not have a notice.'
  ]) : '';
  return [duration, noticeFact, say(language, 'pensionCause')].filter(Boolean).join(' ');
}

function answer(dialogue, topic) {
  const { workflow, language } = dialogue;
  const electricity = workflow === 'electricity';
  switch (topic) {
    case 'difference':
    case 'summary': return summary(dialogue);
    case 'cause': return say(language, electricity ? 'billCause' : 'pensionCause');
    case 'status': return say(language, 'noneSent');
    case 'documents': return say(language, electricity ? 'billingDocs' : 'pensionDocs');
    case 'next_steps': return say(language, electricity ? 'billRoute' :
      recommend(dialogue.caseState).route === 'prepared_visit_candidate' ? 'visitCandidate' : 'pensionRoute');
    case 'official_rule': return say(language, 'unknownRule');
    default: return say(language, 'clarify');
  }
}

function draftAllowed(dialogue) {
  if (!dialogue.caseState) return false;
  if (dialogue.pension) return Boolean(dialogue.pension.paymentStatus) && !pensionView(dialogue).conflict;
  if (dialogue.workflow === 'pension') return nextQuestion(dialogue.caseState) === null;
  const bill = assess(dialogue.caseState);
  return bill.amountDelta !== null && !electricityAnalysis(dialogue.caseState, bill).mismatches.length;
}

function offer(dialogue) {
  if (dialogue.pension) {
    if (!draftAllowed(dialogue)) return pensionIntake(dialogue);
    dialogue.offeredDraft = dialogue.caseState.revision;
    return guidePension('next_steps', dialogue).text + ' ' + say(dialogue.language, 'draft');
  }
  if (dialogue.workflow === 'electricity' &&
      electricityAnalysis(dialogue.caseState, assess(dialogue.caseState)).mismatches.length) {
    return guideElectricity('cause', dialogue.caseState, assess(dialogue.caseState), dialogue.language).text;
  }
  if (!draftAllowed(dialogue)) {
    return pendingField(dialogue) ? say(dialogue.language, pendingField(dialogue)) : summary(dialogue);
  }
  dialogue.offeredDraft = dialogue.caseState.revision;
  return `${summary(dialogue)} ${say(dialogue.language, 'draft')}`;
}

function finish(dialogue, text, reply, mode, degraded = false) {
  dialogue.history = [...dialogue.history, { citizen: text.slice(0, 500), assistant: reply.slice(0, 500) }].slice(-6);
  return { dialogue, reply, mode, degraded };
}

export async function contextualTurn(input, { text, model, signal, sequence, now = new Date(), g2, g3 } = {}) {
  const dialogue = structuredClone(input);
  text = redact(text).trim().slice(0, 1500);
  if (dialogue.demoReview && dialogue.demoReview.expires <= +now) dialogue.demoReview = null;
  const requestedLanguage = spokenLanguageChange(text);
  if (requestedLanguage) {
    dialogue.preferredLanguage = requestedLanguage;
    dialogue.language = requestedLanguage;
    return finish(dialogue, text, languageChanged(requestedLanguage), 'local');
  }
  const language = dialogue.preferredLanguage || detectLanguage(text, dialogue.language);
  const refusal = dialogue.demoReview && /^(?:no|వద్దు|కాదు|नहीं)[.!?।\s]*$/iu.test(text);
  const g2Command = g2 && dialogue.workflow === 'electricity' ? (refusal ? 'refuse' : demoIntent(text)) : null;
  if (g2Command) {
    dialogue.language = language;
    const baseline = assess(dialogue.caseState);
    const reply = applyDemoIntent(dialogue, g2Command, { baseline, analysis: electricityAnalysis(dialogue.caseState, baseline),
      store: g2.store, sessionId: g2.sessionId, now, signal });
    return finish(dialogue, text, reply, 'local');
  }
  let mode = model ? 'contextual' : 'limited';
  function prepareLocalDraft() {
    const language = dialogue.language;
    if (dialogue.numericPending) return pick(language, [
      'ముందు ఆ మొత్తాన్ని స్పష్టంగా చెప్పండి.', 'पहले पूरी रकम बता दीजिए।', 'Please tell me the full amount first.'
    ]);
    if (dialogue.draft) return g2 && dialogue.workflow === 'electricity' ?
      draftNext(dialogue) : say(language, 'draftReady');
    if (dialogue.caseState && dialogue.offeredDraft === dialogue.caseState.revision && draftAllowed(dialogue)) {
      const state = dialogue.caseState;
      dialogue.draft = dialogue.workflow === 'electricity'
        ? draftFor({ ...state, confirmedRevision: state.revision }, assess(state))
        : dialogue.pension ? pensionDraft(dialogue) : prepareDraft(confirmCase(state));
      if (g2 && dialogue.workflow === 'electricity') {
        dialogue.draft = enrichGrievance(dialogue.draft, state, assess(state));
        const review = draftNext(dialogue);
        dialogue.offeredDraft = null;
        return `${say(language, 'draftReady')} ${review}`;
      }
      dialogue.offeredDraft = null;
      if (dialogue.pension) {
        const readback = guidePension('cause', dialogue).text;
        const saveHint = pick(language, [
          'భద్రపరచాలంటే “కేసు భద్రపరచండి” అనండి.',
          'सहेजने के लिए “मामला सहेजें” कहें।',
          'To keep a copy, say “save my case”.'
        ]);
        return [say(language, 'draftReady'), readback, saveHint].join(' ');
      }
      return `${say(language, 'draftReady')} ${summary(dialogue)}`;
    }
    return dialogue.caseState ? offer(dialogue) : say(language, 'needMore');
  }

  if (prepare.test(text)) {
    dialogue.language = language;
    return finish(dialogue, text, prepareLocalDraft(), 'local');
  }

  let degraded = false;
  let plan, modelStage;
  if (g2 && dialogue.workflow === 'electricity' && dialogue.demoReview && acknowledge.test(text)) {
    mode = 'local';
    plan = fallbackPlan(dialogue, text, language);
  } else if (model) {
    const started = performance.now();
    try {
      const civic = g2 && dialogue.workflow === 'electricity' && dialogue.caseState ? (() => {
        const baseline = assess(dialogue.caseState);
        const report = electricityAnalysis(dialogue.caseState, baseline);
        const topics = [electricityTopic(text) || 'next_steps'];
        const entries = retrieveElectricity({ provider: report.provider, topics });
        return { provider: report.provider, evidence: report.status, issues: report.issues, plausible: report.possible,
          // Only the bounded numbers used by the deterministic comparison, never images or meter IDs.
          billValues: Object.fromEntries(Object.entries(baseline.values).filter(([, n]) => n != null)),
          reviewedSlots: Object.keys(dialogue.caseState.bills), mismatches: report.mismatches,
          differences: { amount: baseline.amountDelta, units: baseline.unitDelta, ...report.components },
          draftOffered: dialogue.offeredDraft === dialogue.caseState.revision,
          reviewingDemo: Boolean(dialogue.demoReview), hasDemoReceipt: Boolean(dialogue.demoReceipt),
          knowledge: entries.map(entry => ({ topic: entry.id, status: entry.status,
            ...(entry.guidance?.['en-IN'] ? { text: entry.guidance['en-IN'].slice(0,200) } : {}) })) };
      })() : dialogue.pension ? {
        paymentStatus: dialogue.pension.paymentStatus, paymentPeriod: dialogue.pension.paymentPeriod,
        hasReviewedNotice: Boolean(dialogue.pension.notice),
        knowledge: retrievePension([pensionTopic(text)]).map(entry => ({ topic: entry.id, status: entry.status }))
      } : undefined;
      plan = validatePlan(await model({
        text, language: dialogue.language, workflow: dialogue.workflow, facts: dialogue.caseState?.fields || {},
        usualAmount: dialogue.caseState?.usualAmount ?? null, unknown: dialogue.caseState?.skipped || [],
        pendingField: dialogue.numericPending?.field ?? pendingField(dialogue), hasDraft: Boolean(dialogue.draft),
        recent: g2 && dialogue.workflow
          ? dialogue.history.slice(-4).map(turn => ({ citizen: turn.citizen.slice(0,250), assistant: turn.assistant.slice(0,250) }))
          : structuredClone(dialogue.history),
        ...(civic ? { civic } : {})
      }, signal));
      modelStage = stageResult(started, 'ok');
    } catch (error) {
      signal?.throwIfAborted();
      mode = 'limited';
      degraded = true;
      modelStage = stageResult(started, 'failed', providerFailure(error, signal).code);
    }
  }
  signal?.throwIfAborted();
  plan ??= fallbackPlan(dialogue, text, language);
  const finishTurn = (reply, allowTone = false) => {
    if (allowTone && reply && ['concern', 'confusion'].includes(plan.tone) &&
        !dialogue.heardTone?.includes(plan.tone)) {
      const lead = plan.tone === 'concern'
        ? pick(dialogue.language, ['ఇది కంగారు పెట్టే విషయమే.', 'ऐसी बात से चिंता हो सकती है।', 'I can see why this is worrying.'])
        : pick(dialogue.language, ['సరే, ఒక్కో విషయం చూసుకుందాం.', 'ठीक है, एक-एक बात देखते हैं।', 'Let’s take it one step at a time.']);
      reply = lead + ' ' + reply;
      dialogue.heardTone = [...(dialogue.heardTone || []), plan.tone];
    }
    return { ...finish(dialogue, text, reply, mode, degraded), modelStage: modelStage ?? { state: 'skipped' } };
  };
  if (plan.intent === 'language_change') {
    dialogue.language = plan.language;
    dialogue.preferredLanguage = plan.language;
    return finishTurn(languageChanged(plan.language));
  }
  const shortAck = acknowledge.test(text);
  if (shortAck) {
    const fact = pendingField(dialogue);
    const explicitYes = /^(?:yes|అవును|हाँ|हां)[.!?।\s]*$/iu.test(text);
    plan.updates = explicitYes && ['previousPayment', 'notice'].includes(fact)
      ? plan.updates.filter(entry => entry.field === fact) : [];
    if (!plan.updates.length) plan.intent = 'acknowledge';
    if (!dialogue.workflow) plan.route = 'unclear';
  }
  dialogue.language = dialogue.preferredLanguage || plan.language;
  const reply = (key) => say(dialogue.language, key);
  if (plan.jurisdiction === 'outside_IN-AP') {
    dialogue.guidanceSources = [];
    return finishTurn(pick(dialogue.language, [
      'ఈ సేవ ఆంధ్రప్రదేశ్ కేసులకు మాత్రమే. మీ సేవ ఉన్న రాష్ట్రంలోని అధికారిక సంప్రదింపును ఉపయోగించండి.',
      'यह सेवा आंध्र प्रदेश के मामलों के लिए है। अपने राज्य में इस सेवा के आधिकारिक संपर्क से पूछें।',
      'This service covers Andhra Pradesh. Check the official contact for the state that handles this case.'
    ]));
  }
  if (plan.route === 'outage') return finishTurn(reply('outage'));
  if (dialogue.workflow && ['electricity', 'pension'].includes(plan.route) && dialogue.workflow !== plan.route) {
    return finishTurn(reply('clarify'));
  }
  const opening = !dialogue.workflow && ['electricity', 'pension'].includes(plan.route);
  if (opening) {
    dialogue.workflow = plan.route;
    dialogue.caseState = plan.route === 'electricity' ? createElectricity() : createCase();
    if (g3 && plan.route === 'pension') dialogue.pension = createPensionJourney();
  }
  if (!dialogue.workflow) return finishTurn(reply('needMore'));
  const original = dialogue.caseState;
  if (g2 && dialogue.workflow === 'electricity' && noPrevious.test(text) &&
      assess(original).values.previousAmount == null && !/\d/u.test(normalizeSpokenNumbers(text))) {
    plan.intent = 'update';
    plan.updates = ['previousAmount','previousUnits'].map(field => ({ field, value: 'unknown' }));
  }
  // A question about a charge is not permission to change it, even if a model
  // copies that charge back. Allow declarative facts followed by a question.
  const numericText = dialogue.workflow === 'electricity' && /\d/u.test(normalizeSpokenNumbers(text));
  const readOnly = dialogue.workflow === 'electricity' && (
    (asksDirectly.test(text) && !/^(?:can|could|would) you (?:please )?(?:change|correct|update)\b/iu.test(text)) ||
    (plan.intent === 'question' && !plan.updates.length && !numericText) ||
    (plan.intent === 'question' && ['accuracy','demo_scope','capture','payment_review','meter_discrepancy'].includes(plan.topic))
  );
  if (readOnly) {
    plan.updates = [];
    if (plan.intent === 'update') {
      plan.intent = 'question';
      plan.topic = electricityTopic(text) ?? plan.topic;
    }
  }
  if (g2 && dialogue.workflow === 'electricity' && plan.intent === 'clarify' && numericText && !readOnly) {
    // A model can flag an ambiguous correction before the numeric validator sees it.
    // Fail closed even when the model supplies no proposed replacement.
    dialogue.demoReview = null;
    dialogue.draft = null;
    dialogue.offeredDraft = null;
  }
  const payment = g2 && dialogue.workflow === 'electricity' && !asksDirectly.test(text) ? checkPaymentReport(text) : null;
  if (payment && !['acknowledge', 'clarify'].includes(plan.intent) && plan.route !== 'unsupported') {
    if (payment.amount == null) {
      dialogue.demoReview = null;
      return finishTurn(pick(dialogue.language, [
        'మీరు చెల్లించిన మొత్తం ఒక్కసారి పూర్తి రూపాయల్లో చెబుతారా?',
        'आपने कितने रुपये दिए थे? पूरी रकम एक बार बताइए।',
        'What was the exact amount you paid? Please include rupees.'
      ]));
    }
    if (payment.amount !== original.reportedPayment) {
      dialogue.caseState = { ...original, reportedPayment: payment.amount, revision: original.revision + 1, confirmedRevision: null };
      dialogue.evidence.reportedPayment = { source: fromCitizen, time: now.toISOString(), sequence, revision: dialogue.caseState.revision };
      dialogue.draft = null;
      dialogue.offeredDraft = null;
      dialogue.demoReview = null;
    }
    const result = guideElectricity('payment_review', dialogue.caseState, assess(dialogue.caseState), dialogue.language);
    dialogue.guidanceSources = result.records;
    return finishTurn(result.text, true);
  }
  let corrected = null;
  if (dialogue.workflow === 'electricity' && !readOnly &&
      (!['acknowledge', 'clarify'].includes(plan.intent) || dialogue.numericPending) &&
      !['unsupported', 'outage'].includes(plan.route)) {
    const reviewed = reviewBillUpdates({ input: text, state: original,
      proposals: plan.updates, pending: dialogue.numericPending ?? conflictFocus(original, text), intake: pendingField(dialogue), mode, allowImplicit: plan.intent === 'update' });
    plan.updates = reviewed.updates;
    if (reviewed.clarify) {
      dialogue.numericPending = { field: reviewed.field, revision: original.revision };
      dialogue.draft = null;
      dialogue.offeredDraft = null;
      dialogue.demoReview = null;
      const fieldPrompt = prompts[reviewed.field] && say(dialogue.language, reviewed.field);
      return finishTurn(fieldPrompt ? pick(dialogue.language, [
        `ఆ సంఖ్య స్పష్టంగా వినిపించలేదు. ${fieldPrompt}`,
        `रकम साफ़ नहीं सुनाई दी। ${fieldPrompt}`,
        `I want to get that number right. ${fieldPrompt}`
      ]) : pick(dialogue.language, [
        'ఏ బిల్లు మొత్తాన్ని మార్చాలి? గత నెలా, ఈ నెలా?',
        'किस बिल की रकम बदलनी है, पिछले महीने की या इस महीने की?',
        'Which bill amount should I change, last month’s or this month’s?'
      ]));
    }
    corrected = reviewed.corrected;
    if (reviewed.updates.length && plan.intent === 'clarify') plan.intent = 'update';
  }
  if (!['acknowledge', 'clarify'].includes(plan.intent) && !['unsupported', 'outage'].includes(plan.route)) {
    for (const entry of plan.updates) {
      let next;
      if (dialogue.pension && ['paymentStatus', 'paymentPeriod'].includes(entry.field)) {
        const journey = setPensionFact(dialogue.pension, entry.field, entry.value);
        if (journey === dialogue.pension) continue;
        dialogue.pension = journey;
        next = { ...dialogue.caseState, revision: dialogue.caseState.revision + 1, confirmedRevision: null };
      } else {
        try { next = applyFact(dialogue.workflow, dialogue.caseState, entry); }
        catch { continue; }
      }
      if (next === dialogue.caseState) continue;
      dialogue.caseState = next;
      dialogue.evidence[entry.field] = { source: fromCitizen, time: now.toISOString(), sequence, revision: next.revision };
    }
  }
  if (g2 && dialogue.workflow === 'electricity' && plan.intent === 'update') {
    const provider = identifyProvider(text);
    if (provider && provider !== dialogue.caseState.reportedProvider) {
      dialogue.caseState = { ...dialogue.caseState, reportedProvider: provider, revision: dialogue.caseState.revision + 1,
        confirmedRevision: null };
      dialogue.evidence.reportedProvider = { source: fromCitizen, time: now.toISOString(), sequence,
        revision: dialogue.caseState.revision };
    }
  }
  if (dialogue.caseState !== original) {
    dialogue.draft = null;
    dialogue.offeredDraft = null;
    dialogue.numericPending = null;
    dialogue.demoReview = null;
  }
  if (plan.intent === 'acknowledge') {
    const acknowledgement = g2 && dialogue.workflow === 'electricity' && dialogue.demoReview
      ? draftNext(dialogue) : reply('ack');
    const previousReply = dialogue.history.at(-1)?.assistant;
    if (previousReply === acknowledgement || (previousReply === '' && acknowledge.test(dialogue.history.at(-1).citizen))) {
      return finishTurn('');
    }
    return finishTurn(acknowledgement);
  }
  if (plan.intent === 'question') {
    if (dialogue.pension) {
      const result = guidePension(plan.topic, dialogue);
      dialogue.guidanceSources = result.records;
      return finishTurn(result.text, true);
    }
    if (g2 && dialogue.workflow === 'electricity') {
      const baseline = assess(dialogue.caseState);
      if (plan.topic === 'status') return finishTurn(applyDemoIntent(dialogue, 'status',
        { baseline, analysis: electricityAnalysis(dialogue.caseState, baseline), store: g2.store, now, signal }));
      if (plan.topic === 'capture') return finishTurn(photoInvitation(dialogue, g2.vision), true);
      if (plan.topic === 'demo_scope') return finishTurn(demoExplanation(dialogue), true);
      if (plan.topic === 'next_steps' && dialogue.draft) return finishTurn(draftNext(dialogue));
      if (['summary','difference'].includes(plan.topic) && !electricityAnalysis(dialogue.caseState, baseline).mismatches.length) {
        return finishTurn(summary(dialogue), true);
      }
      if (plan.topic !== 'other') {
        const result = guideElectricity(plan.topic, dialogue.caseState, baseline, dialogue.language);
        dialogue.guidanceSources = result.records;
        if (['next_steps','complaint_route'].includes(plan.topic) && !dialogue.draft && !dialogue.numericPending && draftAllowed(dialogue)) {
          dialogue.offeredDraft = dialogue.caseState.revision;
          return finishTurn(result.text + ' ' + reply('draft'), true);
        }
        if (['cause','accuracy','usage','period','documents','billing_breakdown','next_steps'].includes(plan.topic) &&
            !dialogue.offeredCamera && !dialogue.draft && !baseline.conflicts.length && pendingField(dialogue)) {
          const next = g2.vision ? photoInvitation(dialogue, true) : reply(pendingField(dialogue));
          return finishTurn(result.text + ' ' + next, true);
        }
        return finishTurn(result.text, true);
      }
    }
    return finishTurn(answer(dialogue, plan.topic), true);
  }
  if (plan.intent === 'draft_request') {
    if (g2 && dialogue.workflow === 'electricity' && !dialogue.numericPending &&
        (dialogue.draft || dialogue.offeredDraft === dialogue.caseState.revision)) {
      // Only a local preview. The model can neither grant review nor submit.
      return finishTurn(prepareLocalDraft());
    }
    return finishTurn(offer(dialogue));
  }
  if (plan.intent === 'clarify' || plan.route === 'unsupported') return finishTurn(reply('clarify'));
  if (dialogue.pension) {
    const intake = pensionIntake(dialogue, g3?.vision);
    if (opening || pendingField(dialogue) || dialogue.draft ||
        dialogue.caseState.fields.notice === 'available' && !dialogue.pension.notice) {
      return finishTurn(intake, true);
    }
    return finishTurn(offer(dialogue), true);
  }
  const field = pendingField(dialogue);
  if (g2 && dialogue.workflow === 'electricity' && electricityAnalysis(dialogue.caseState, assess(dialogue.caseState)).mismatches.length) {
    return finishTurn(reviewElectricityCase(dialogue));
  }
  if (corrected && dialogue.caseState !== original && /^(?:previous|current)Amount$/.test(corrected)) {
    const bills = dialogue.caseState.bills;
    const review = g2 && bills.previous && bills.current ? reviewElectricityCase(dialogue)
      : g2 && field?.endsWith('Amount') ? say(dialogue.language, field) : summary(dialogue);
    return finishTurn(pick(dialogue.language, [
      `సరిచేశాను. ${review}`, `रकम ठीक कर दी। ${review}`, `I’ve updated it. ${review}`
    ]));
  }
  if (dialogue.draft) return finishTurn(g2 && dialogue.workflow === 'electricity' ? draftNext(dialogue) : reply('ack'));
  if (field === 'previousAmount' && dialogue.caseState.usualAmount !== null) {
    const amount = dialogue.caseState.usualAmount;
    return finishTurn(pick(dialogue.language, [
      `మామూలుగా ${amount} రూపాయలు అని చెప్పారు. గత నెల అసలు మొత్తం ఎంత? అదే అయితే “అదే మొత్తం” అనండి.`,
      `आपने आम तौर पर ${amount} रुपये बताए। पिछले बिल की रकम कितनी थी? वही थी तो “वही रकम” कहें।`,
      `You said it’s usually ${amount} rupees. How much was the actual previous bill? Say “same amount” if it was the same.`
    ]));
  }
  if (g2 && dialogue.workflow === 'electricity') {
    const bills = dialogue.caseState.bills;
    if (g2.vision && !dialogue.offeredCamera && (!bills.previous || !bills.current)) {
      const intro = assess(dialogue.caseState).amountDelta == null ?
        pick(dialogue.language, ['రెండు బిల్లులు పోల్చి చూద్దాం.', 'आइए, दोनों बिल मिलाकर देखें।', 'Let’s compare the two bills.'])
        : summary(dialogue);
      return finishTurn(intro + ' ' + photoInvitation(dialogue, true), true);
    }
    if (!field && assess(dialogue.caseState).amountDelta == null) {
      const guidance = guideElectricity('next_steps', dialogue.caseState, assess(dialogue.caseState), dialogue.language);
      dialogue.guidanceSources = guidance.records;
      return finishTurn(summary(dialogue) + ' ' + guidance.text);
    }
    if (!field) return finishTurn(reviewElectricityCase(dialogue));
  }
  if (!field) return finishTurn(offer(dialogue));
  const welcome = opening && !['concern','confusion'].includes(plan.tone) ? pick(dialogue.language, dialogue.workflow === 'electricity' ? [
    'సరే, బిల్లులు పోల్చి చూద్దాం.', 'ठीक है, दोनों बिल मिलाकर देखते हैं।', 'Let’s compare the two bills.'
  ] : [
    'సరే, ముందు ఏం జరిగిందో తెలుసుకుందాం.', 'ठीक है, पहले समझते हैं क्या हुआ।', 'Let’s start with what happened.'
  ]) : '';
  return finishTurn([welcome, reply(field)].filter(Boolean).join(' '), true);
}

function reviewElectricityCase(dialogue) {
  const { caseState, language } = dialogue;
  const result = guideElectricity('cause', caseState, assess(caseState), language);
  dialogue.guidanceSources = result.records;
  if (draftAllowed(dialogue)) {
    dialogue.offeredDraft = caseState.revision;
    return `${result.text} ${say(language, 'draft')}`;
  }
  return result.text;
}

export function documentFollowUp(dialogue) {
  const { language, workflow, caseState } = dialogue;
  if (dialogue.pension) {
    const result = guidePension('next_steps', dialogue);
    dialogue.guidanceSources = result.records;
    if (!draftAllowed(dialogue)) return result.text;
    dialogue.offeredDraft = caseState.revision;
    return result.text + ' ' + say(language, 'draft');
  }
  if (workflow !== 'electricity') return pick(language, [
    'పత్రం వివరాలు జోడించాను.', 'दस्तावेज़ की जानकारी जोड़ दी है।', 'I’ve added the document details you confirmed.'
  ]);
  if (dialogue.lastDocument === 'meter_document') {
    const result = guideElectricity('meter_discrepancy', caseState, assess(caseState), language);
    dialogue.guidanceSources = result.records;
    return result.text;
  }
  if (electricityAnalysis(caseState, assess(caseState)).mismatches.length ||
      (caseState.bills.previous && caseState.bills.current)) {
    return reviewElectricityCase(dialogue);
  }
  if (caseState.bills.previous) return pick(language, [
    'గత బిల్లు వివరాలు జోడించాను. ఈ నెల బిల్లు ఉంటే “ఫోటో తీయండి” అనండి.',
    'पिछले बिल की जानकारी जोड़ दी है। इस महीने का बिल हो तो “कैमरा खोलें” कहें।',
    'I’ve added the previous bill. If you have this month’s bill, say “take a photo” again.'
  ]);
  return pick(language, [
    'ఈ నెల బిల్లు వివరాలు జోడించాను. గత బిల్లు ఉంటే “ఫోటో తీయండి” అనండి.',
    'इस महीने के बिल की जानकारी जोड़ दी है। पिछला बिल हो तो “कैमरा खोलें” कहें।',
    'I’ve added the current bill. If you have last month’s bill, say “take a photo” again.'
  ]);
}

export function acceptDocument(input, document, slot, now = new Date()) {
  const dialogue = structuredClone(input);
  const state = dialogue.caseState;
  if (!state) throw Error('Start the case before adding a document');
  let evidenceName;
  if (dialogue.workflow === 'electricity' && document.type === 'electricity_meter') {
    dialogue.caseState = { ...state, meter: document.meter, revision: state.revision + 1, confirmedRevision: null };
    evidenceName = 'meter_document';
  } else if (dialogue.workflow === 'electricity') {
    if (document.type !== 'electricity_bill' || !['previous', 'current'].includes(slot)) throw Error('Bill period required');
    dialogue.caseState = { ...state, bills: { ...state.bills, [slot]: cleanBill(document.bill) },
      revision: state.revision + 1, confirmedRevision: null };
    evidenceName = `bill_${slot}`;
  } else if (dialogue.pension) {
    dialogue.pension = acceptPensionDocument(dialogue.pension, document);
    dialogue.caseState = { ...state, revision: state.revision + 1, confirmedRevision: null };
    evidenceName = 'pension_' + document.type;
  } else if (document.type === 'official_notice') {
    const noticeInstruction = ['contact_office', 'request_clarification', 'none', 'unknown'].includes(document.instruction)
      ? document.instruction : 'unknown';
    const patch = { documentType: document.type, documentSummary: document.summary, notice: 'available', noticeInstruction,
      evidence: ['contact_office', 'request_clarification'].includes(noticeInstruction) ? fromDocument : 'citizen_report' };
    if (noticeInstruction === 'contact_office') patch.instructionOffice = document.office || 'unknown';
    dialogue.caseState = updateCase(state, patch);
    evidenceName = 'notice_document';
  } else {
    dialogue.caseState = { ...state, revision: state.revision + 1, confirmedRevision: null };
    evidenceName = 'supporting_document';
  }
  dialogue.evidence[evidenceName] = { source: fromDocument, time: now.toISOString(), revision: dialogue.caseState.revision,
    ...(document.type === 'electricity_bill' ? { fields: Object.keys(dialogue.caseState.bills[slot]) } : {}) };
  dialogue.lastDocument = evidenceName;
  dialogue.draft = null;
  dialogue.offeredDraft = null;
  dialogue.numericPending = null;
  dialogue.demoReview = null;
  return dialogue;
}

export function dialogueView(dialogue) {
  const { workflow, caseState, language, evidence, draft } = dialogue;
  const assessment = workflow === 'electricity' ? assess(caseState) : null;
  const pension = pensionView(dialogue);
  return {
    workflow, language, preferredLanguage: dialogue.preferredLanguage ?? null, evidence, draft, facts: caseState?.fields || {}, revision: caseState?.revision ?? 0,
    assessment, analysis: assessment ? electricityAnalysis(caseState, assessment) : null,
    billEvidence: assessment ? caseState.bills : null, meterEvidence: assessment ? caseState.meter ?? null : null,
    reportedProvider: caseState?.reportedProvider ?? null, reportedPayment: caseState?.reportedPayment ?? null,
    demoReceipt: dialogue.demoReceipt ?? null, receiptRevision: dialogue.receiptRevision ?? null, demoIssue: dialogue.demoIssue ?? null,
    demoReview: Boolean(dialogue.demoReview), guidanceSources: dialogue.guidanceSources || [],
    pension,
    route: pension ? (pension.visit ? 'visit_requested_by_notice' : 'remote_status_first')
      : workflow === 'pension' ? recommend(caseState).route : null
  };
}
