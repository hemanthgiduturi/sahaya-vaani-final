import { compareEvidence } from './electricity-evidence.mjs';
import { retrieveElectricity, knowledgeBase, referenceEnergyCharge } from './electricity-knowledge.mjs';

const pick = (lang, te, hi, en) => lang === 'te-IN' ? te : lang === 'hi-IN' ? hi : en;
const labels = {
  higher_usage: ['వాడకం', 'खपत', 'usage'],
  longer_period: ['బిల్లింగ్ రోజులు', 'बिल के दिन', 'billing days'],
  energy: ['విద్యుత్ ఛార్జీలు', 'खपत का शुल्क', 'energy charges'],
  fixed: ['స్థిర ఛార్జీలు', 'स्थायी शुल्क', 'fixed charges'],
  arrears: ['పాత బకాయిలు', 'बकाया', 'arrears'],
  other: ['ఇతర ఛార్జీలు', 'दूसरे शुल्क', 'other charges']
};

export function evidenceReadback(bill, language) {
  const heard = [];
  if (bill.provider) heard.push(bill.provider);
  if (bill.amount != null) heard.push(pick(language,
    `బిల్లు మొత్తం ${bill.amount} రూపాయలు`, `बिल ${bill.amount} रुपये`, `the amount due is ₹${bill.amount}`));
  if (bill.units != null) heard.push(pick(language, `${bill.units} యూనిట్లు`, `${bill.units} यूनिट`, `${bill.units} kWh`));
  if (bill.periodStart && bill.periodEnd) heard.push(pick(language,
    `బిల్లు కాలం ${bill.periodStart} నుంచి ${bill.periodEnd} వరకు`, `बिल की अवधि ${bill.periodStart} से ${bill.periodEnd}`,
    `billing period ${bill.periodStart} to ${bill.periodEnd}`));
  if (bill.readingStart != null && bill.readingEnd != null) heard.push(pick(language,
    `మీటర్ రీడింగులు ${bill.readingStart} నుంచి ${bill.readingEnd}`, `मीटर रीडिंग ${bill.readingStart} से ${bill.readingEnd}`,
    `meter readings ${bill.readingStart} to ${bill.readingEnd}`));
  if (bill.arrears != null) heard.push(pick(language, `బకాయి ${bill.arrears} రూపాయలు`,
    `बकाया ${bill.arrears} रुपये`, `arrears ₹${bill.arrears}`));
  const header = pick(language, 'ఫోటోలో ఇవి కనిపించాయి.', 'फ़ोटो में ये बातें दिखीं।', 'Here’s what I could read from the photo.');
  const check = pick(language, 'ఇది ఏ నెల బిల్లో ఎంచుకుని వివరాలు నిర్ధారించండి.',
    'बिल की अवधि चुनकर इन बातों की पुष्टि करें।', 'Choose which bill this is and confirm what you can verify.');
  const missing = bill.amount == null || bill.units == null || !bill.provider
    ? pick(language, 'కొన్ని వివరాలు స్పష్టంగా లేవు.', 'कुछ जानकारी साफ़ नहीं दिखी।', 'Some details were unclear.') : '';
  return [header, heard.join(', ') + (heard.length ? '.' : ''), missing, check].filter(Boolean).join(' ');
}

export function electricityAnalysis(state, baseline) {
  const evidence = compareEvidence(state, baseline);
  const tariff = Object.fromEntries(Object.entries(state.bills).map(([slot, bill]) => [slot, referenceEnergyCharge(bill)]));
  const printedPaymentCredit = state.bills.current?.paymentCredited ?? null;
  return { ...evidence, tariff, reportedPayment: state.reportedPayment ?? null, printedPaymentCredit,
    paymentPostedOn: state.bills.current?.paymentPostedOn ?? null, knowledgeVersion: knowledgeBase.version };
}

function guidance(topic, analysis, language) {
  const records = retrieveElectricity({ provider: analysis.provider, topics: [topic] });
  const verified = records.find(item => item.guidance?.[language]);
  if (verified) return { text: verified.guidance[language], records };
  const provider = analysis.provider ?? pick(language, 'బిల్లుపై ఉన్న విద్యుత్ సంస్థ', 'बिल पर लिखी बिजली कंपनी', 'the provider on your bill');
  let text;
  switch (topic) {
    case 'payment_review': {
      const { reportedPayment: paid, printedPaymentCredit: credit } = analysis;
      text = credit == null ? pick(language,
        `మీరు ${paid} రూపాయలు చెల్లించానన్నారు. అది జమైందో బిల్లు చూసి చెప్పలేను. రసీదు దగ్గర పెట్టుకుని సంస్థను అడగండి.`,
        `आपने ${paid} रुपये दिए बताए। बिल से जमा की पुष्टि नहीं हो रही। रसीद लेकर कंपनी से पूछें।`,
        `You reported paying ₹${paid}. This bill does not confirm the credit. Keep the receipt and ask the provider to trace it.`) : pick(language,
        `మీరు ${paid} రూపాయలు చెల్లించానన్నారు. బిల్లులో ${credit} రూపాయల జమ ఉంది. అదే చెల్లింపో రసీదు తేదీతో సరిచూడండి.`,
        `आपने ${paid} रुपये दिए बताए। बिल में ${credit} रुपये जमा हैं। रसीद की तारीख से जाँचें कि यह वही भुगतान है।`,
        `You reported paying ₹${paid}. The bill shows a ₹${credit} credit. Check the receipt and posting dates to see whether they refer to the same payment.`);
      break;
    }
    case 'next_steps':
      if (analysis.mismatches.length) {
        text = pick(language, 'ముందు బిల్లులో ఉన్న మొత్తం, సంస్థ పేరు మీరు చెప్పిన వివరాలతో సరిచూద్దాం.',
          'पहले बिल की रकम और कंपनी का नाम आपकी बताई जानकारी से मिला लें।',
          'First reconcile the bill amount and provider with what you reported.');
        break;
      }
      if (analysis.issues.some(issue => issue.endsWith('_reading_check'))) {
        text = pick(language, 'మీటర్ ఫోటో, బిల్లు దగ్గర ఉంచి, అసలు రీడింగ్ రికార్డును విద్యుత్ సంస్థను అడగండి.',
          'मीटर की फ़ोटो और बिल साथ रखें। बिजली कंपनी से दर्ज रीडिंग की जाँच माँगें।',
          'Keep the bill and a meter photo if available. Ask the provider to verify its recorded reading.');
        break;
      }
      if (analysis.issues.includes('check_period') || analysis.possible.includes('longer_period')) {
        text = pick(language, 'బిల్లుపై మొదటి, చివరి తేదీలు చూసి ఈసారి ఎన్ని రోజులకు లెక్క వేశారో సంస్థను అడగండి.',
          'बिल की शुरुआती और आखिरी तारीख देखकर पूछें कि इस बार कितने दिन जोड़े गए।',
          'Check the first and last billing dates, then ask the provider how many days it billed.');
        break;
      }
      if (analysis.components.arrears > 0 && analysis.printedPaymentCredit != null) {
        const credit = analysis.printedPaymentCredit;
        text = pick(language, `బిల్లులో ${credit} రూపాయల చెల్లింపు జమ కనిపిస్తోంది. మీరు చెల్లించిన రసీదుతో పోల్చి, బకాయి ఏ నెలదో అడగండి.`,
          `बिल में ${credit} रुपये जमा दिखते हैं। रसीद से मिलाकर पूछें कि बकाया किस महीने का है।`,
          `The bill shows ₹${credit} credited. Compare that with your receipt and ask which month the arrears cover.`);
        break;
      }
      if (analysis.components.arrears > 0) {
        const amount = analysis.components.arrears;
        text = pick(language,
          `బకాయి ${amount} రూపాయలు పెరిగింది. అది ఏ నెలకు సంబంధించినదో, మీ చెల్లింపు నమోదైందో బిల్లులోని అధికారిక సంప్రదింపులో అడగండి.`,
          `बकाया ${amount} रुपये बढ़ा है। बिल पर दिए आधिकारिक संपर्क से पूछें कि यह किस महीने का है और भुगतान दर्ज हुआ या नहीं।`,
          `Arrears increased by ₹${amount}. Use the contact printed on the bill to ask which period they cover and whether any payment was posted.`);
        break;
      }
      text = pick(language, 'రెండు బిల్లులు దగ్గర ఉంచి, బిల్లులోని అధికారిక మార్గంలో రీడింగ్, ఛార్జీల వివరాలు అడగండి.',
        'दोनों बिल साथ रखें और बिल पर दिए आधिकारिक संपर्क से रीडिंग और शुल्क का हिसाब पूछें।',
        'Keep both bills handy. Ask for the recorded reading and charge breakdown using the official contact printed on the bill.');
      break;
    case 'escalation':
      text = pick(language, 'ముందు ఫిర్యాదు రిఫరెన్స్ భద్రపరచండి. అది పరిష్కారం కాకపోతే, సరైన ఫోరం ఏంటో విద్యుత్ సంస్థ లేదా APERC ద్వారా నిర్ధారించండి.',
        'शिकायत का नंबर संभालकर रखें। मामला अटका हो तो सही मंच बिजली कंपनी या APERC से पता करें।',
        'Keep the complaint reference, both bills, any payment proof and the provider’s reply. If unresolved, ask your DISCOM or APERC which grievance forum handles it and how to file.');
      break;
    case 'tariff': {
      const charge = analysis.tariff.current;
      if (charge && !analysis.mismatches.length && !analysis.issues.includes('check_period')) return { records, text: pick(language,
        `బిల్లులోని యూనిట్లకు సూచన లెక్క ప్రకారం విద్యుత్ వాడకం ఛార్జీ ${charge.rupees} రూపాయలు. ఇది పూర్తి బిల్లు కాదు. అధికారిక ఆర్డర్‌ను నేరుగా చూడలేకపోయాను.`,
        `संदर्भ दर से खपत का शुल्क ${charge.rupees} रुपये बनता है। इसमें बाकी शुल्क शामिल नहीं हैं। मूल आदेश की पुष्टि बाकी है।`,
        `The reference rate gives ₹${charge.rupees.toFixed(2)} for energy alone. The original order still needs verification. Other charges are separate.`) };
      text = pick(language, 'వర్తించే టారిఫ్ నేను నిర్ధారించలేకపోయాను. బిల్లు కాలం, కనెక్షన్ రకం ఉన్న టారిఫ్ ఆర్డర్‌ను చూడాలి.',
        'लागू दर की पुष्टि नहीं है। बिल की अवधि और कनेक्शन श्रेणी वाला टैरिफ आदेश देखें।',
        'I couldn’t verify the applicable rate. Check the tariff order for the bill dates and connection category.');
      break;
    }
    case 'compensation':
      text = pick(language, 'ఈ కేసుకు పరిహారం వర్తిస్తుందో లేదా ఎంత వస్తుందో నిర్ధారించలేకపోయాను.',
        'मैं पुष्टि नहीं कर पाया कि इस मामले में मुआवज़ा लागू है या कितना मिलेगा।',
        'I couldn’t verify whether compensation applies in this case or what amount would apply.');
      break;
    case 'timeline':
    case 'fees':
      text = pick(language, 'ఈ ఫిర్యాదుకు గడువు లేదా ఫీజు నిర్ధారణ కాలేదు. మీ విద్యుత్ సంస్థతో తనిఖీ చేయండి.',
        'इस शिकायत की समय-सीमा या फ़ीस की पुष्टि नहीं हुई। अपनी बिजली कंपनी से पूछें।',
        'I couldn’t verify a fee or deadline for this complaint. Check with your DISCOM.');
      break;
    case 'documents':
      text = pick(language, 'రెండు బిల్లులు, ఉంటే చెల్లింపు రసీదు, మీటర్ ఫోటో సిద్ధంగా ఉంచండి. తప్పనిసరి పత్రాలు ఏవో సంస్థతో నిర్ధారించండి.',
        'दोनों बिल, भुगतान रसीद और मीटर की फ़ोटो अगर उपलब्ध हों तो रखें। ज़रूरी कागज़ कंपनी से पूछें।',
        'Keep both bills, any payment receipt and a meter photo if available. Confirm required documents with the provider.');
      break;
    default:
      text = pick(language,
        `${provider}ను బిల్లులో ఉన్న అధికారిక మార్గంలో సంప్రదించి, రీడింగులు, బిల్లింగ్ రోజులు, బకాయిల వివరాలు అడగండి.`,
        `${provider} के बिल पर दिए आधिकारिक संपर्क से रीडिंग, बिल के दिन और बकाया का हिसाब माँगें।`,
        `Use the official contact printed on the bill for ${provider}. Ask for the recorded readings, billing days and arrears breakdown.`);
  }
  return { text, records };
}

export function guideElectricity(topic, state, baseline, language) {
  const analysis = electricityAnalysis(state, baseline);
  if (!['cause','difference','billing_breakdown','meter_discrepancy','summary'].includes(topic)) {
    return guidance(topic, analysis, language);
  }
  const findings = [];
  if (analysis.mismatches.length) return { text: pick(language,
    'మీరు చెప్పిన వివరాలు, బిల్లులో కనిపించిన వివరాలు సరిపోలడం లేదు. ముందు ఆ తేడా సరిచూద్దాం.',
    'आपकी बात और दस्तावेज़ में फर्क है। पहले उसे जाँच लें।',
    'Your report and the document differ. Let’s resolve that before preparing a complaint.'), records: [] };
  if (topic === 'meter_discrepancy' && analysis.meterComparison) {
    const result = analysis.meterComparison === 'possible_discrepancy' ? pick(language,
      'ఫోటో రీడింగ్ బిల్లు కంటే తక్కువగా ఉంది. తేడా ఉండొచ్చు.',
      'फ़ोटो की रीडिंग बिल से कम है। अंतर हो सकता है।',
      'The display reading is lower than the bill reading. That is a possible discrepancy.') : pick(language,
      'బిల్లు, ఫోటో చూసి మాత్రమే తప్పు నిర్ధారించలేం.',
      'बिल और फ़ोटो से अकेले ग़लती तय नहीं होती।',
      'The bill and photo alone do not establish a reading error.');
    return { text: result + ' ' + pick(language,
      'మీటర్ నంబరు, తేదీ, యూనిట్లు, మీటర్ మార్పు లేదా రోల్ఓవర్ వివరాలు సంస్థతో సరిచూడండి.',
      'मीटर नंबर, तारीख, यूनिट और मीटर बदलने या रोलओवर की जानकारी कंपनी से मिलाएँ।',
      'Ask the provider to verify the meter identity, date, units, register, replacement and rollover.'),
      records: retrieveElectricity({ provider: analysis.provider, topics: [topic] }) };
  }
  if (baseline.amountDelta != null) {
    const amount = Math.abs(baseline.amountDelta);
    const increased = baseline.amountDelta >= 0;
    findings.push(pick(language,
      `గత బిల్లుతో పోలిస్తే ${amount} రూపాయలు ${increased ? 'ఎక్కువ' : 'తక్కువ'}.`,
      `पिछले बिल से ${amount} रुपये ${increased ? 'ज़्यादा' : 'कम'}।`,
      `That’s ₹${amount} ${increased ? 'more' : 'less'} than the previous bill.`));
  }
  if (topic === 'billing_breakdown') {
    const changes = Object.entries(analysis.components).filter(([,value]) => value != null && value !== 0);
    const details = changes.map(([key, value]) => {
      const label = pick(language, ...labels[key]);
      const sign = value > 0 ? '+' : '−';
      return pick(language, `${label} ${Math.abs(value)} రూపాయలు ${value > 0 ? 'ఎక్కువ' : 'తక్కువ'}`,
        `${label} ${Math.abs(value)} रुपये ${value > 0 ? 'ज़्यादा' : 'कम'}`, `${label} ${sign}₹${Math.abs(value)}`);
    });
    if (details.length) findings.push(details.join(', ') + '.');
  }
  if (topic === 'meter_discrepancy' && !analysis.issues.some(issue => issue.endsWith('_reading_check'))) {
    const bill = state.bills.current;
    if (bill?.readingStart != null && bill.readingEnd != null) return { text: pick(language,
      `ఈ బిల్లులో మీటర్ రీడింగ్ ${bill.readingStart} నుంచి ${bill.readingEnd}కి మారింది. మీటర్‌పై కనిపించే రీడింగ్‌తో పోల్చి చూడండి.`,
      `इस बिल में मीटर रीडिंग ${bill.readingStart} से ${bill.readingEnd} हुई। इसे मीटर पर दिख रही रीडिंग से मिलाएँ।`,
      `The current bill shows the meter going from ${bill.readingStart} to ${bill.readingEnd}. Compare that with the meter display.`),
      records: retrieveElectricity({ provider: analysis.provider, topics: ['meter_discrepancy'] }) };
    return { text: pick(language, 'రెండు రీడింగులు కనిపించేలా మీ బిల్లు చూపించండి. అప్పుడు బిల్లులోని యూనిట్లతో పోల్చవచ్చు.',
      'दोनों रीडिंग वाला बिल दिखाएँ। फिर उसकी यूनिट से तुलना कर सकते हैं।',
      'Show me the part of the bill with both readings so I can compare them with the billed units.'),
      records: retrieveElectricity({ provider: analysis.provider, topics: ['meter_discrepancy'] }) };
  }
  if (topic === 'difference' && findings.length) return { text: findings[0], records: [] };
  if (analysis.issues.some(issue => issue.endsWith('_reading_check'))) {
    findings.push(pick(language,
      'మీటర్ రీడింగుల తేడా, బిల్లులోని యూనిట్లు సరిపోలడం లేదు. అసలు రీడింగ్, మీటర్ మార్పు లేదా గుణకం ఉందో సంస్థను అడగండి.',
      'मीटर की रीडिंग का अंतर और बिल की यूनिट नहीं मिलतीं। कंपनी से असली रीडिंग, मीटर बदलने या गुणक के बारे में पूछें।',
      'The recorded readings and billed units differ. Ask the provider to verify the readings, any meter change and any multiplier.'));
  } else if (analysis.issues.includes('check_period')) {
    findings.push(pick(language, 'ముందు రెండు బిల్లుల కాలం సరిచూద్దాం.', 'पहले दोनों बिलों की अवधि जाँच लें।',
      'Check the billing dates before comparing usage.'));
  }
  if (analysis.status === 'components_reconcile' && !analysis.issues.length) {
    const components = analysis.possible.filter(key => key in labels && !['higher_usage','longer_period'].includes(key));
    const names = components.map(name => pick(language, ...labels[name])).join(', ');
    findings.push(pick(language, `ఛార్జీల తేడాలు కలిపితే ఈ పెరుగుదల వస్తోంది. ${names ? 'పెరిగినవి: ' + names + '. ' : ''}వర్తించే రేటు ఇంకా నిర్ధారించాలి.`,
      `शुल्कों के अंतर का जोड़ इस बढ़त से मिलता है। ${names ? 'बढ़े हुए शुल्क: ' + names + '। ' : ''}दर की पुष्टि बाकी है।`,
      `The printed charge changes add up to the increase. ${names ? 'Increases include ' + names + '. ' : ''}The applicable rates still need verification.`));
  } else if (analysis.possible.length && topic !== 'meter_discrepancy') {
    const names = analysis.possible.slice(0,3).map(name => pick(language, ...labels[name])).join(', ');
    findings.push(pick(language, `బిల్లు మారడానికి ${names} కారణం అయి ఉండొచ్చు. అసలు కారణం ఇంకా నిర్ధారణ కాలేదు.`,
      `इस बदलाव में ${names} का असर हो सकता है। वजह की पुष्टि अभी बाकी है।`,
      `${names} may contribute to the change. The cause is still uncertain.`));
  }
  if (!findings.length || ['unexplained_increase','insufficient_evidence'].includes(analysis.status) && findings.length === 1) {
    findings.push(pick(language, 'కేవలం మొత్తంతో కారణం చెప్పలేం. రెండు బిల్లుల్లో వాడకం, రోజులు, బకాయిలు పోల్చి చూద్దాం.',
      'सिर्फ रकम देखकर वजह नहीं पता चलेगी। दोनों बिलों की खपत, दिन और बकाया देखें।',
      'The amount alone doesn’t tell us why. Compare the usage, billing days and arrears printed on both bills.'));
  }
  return { text: findings.slice(0,topic === 'billing_breakdown' ? 4 : 3).join(' '), records: retrieveElectricity({
    provider: analysis.provider, topics: topic === 'meter_discrepancy' ? [topic] : ['billing_breakdown']
  }) };
}

export function enrichGrievance(draft, state, baseline) {
  const analysis = electricityAnalysis(state, baseline);
  const route = guidance('complaint_route', analysis, 'en-IN');
  const title = analysis.provider ? `To the billing review team at ${analysis.provider}` : 'To the electricity billing review team';
  const requestEn = guideElectricity('cause', state, baseline, 'en-IN').text;
  const requestTe = guideElectricity('cause', state, baseline, 'te-IN').text;
  const rows = [];
  if (analysis.reportedPayment != null) rows.push('Payment reported by citizen · ₹' + analysis.reportedPayment);
  for (const [slot, bill] of Object.entries(state.bills)) {
    const heading = slot === 'previous' ? 'Previous bill' : 'Current bill';
    const accounting = [
      bill.periodStart && bill.periodEnd ? `${bill.periodStart} to ${bill.periodEnd}` : null,
      bill.readingStart != null && bill.readingEnd != null ? `meter ${bill.readingStart} → ${bill.readingEnd}` : null,
      bill.energyCharge != null ? `energy charge ₹${bill.energyCharge}` : null,
      bill.fixedCharge != null ? `fixed charge ₹${bill.fixedCharge}` : null,
      bill.paymentCredited != null ? `printed payment credit ₹${bill.paymentCredited}` : null
    ];
    rows.push([heading + ' · confirmed bill readback', ...accounting.filter(Boolean)].join(' · '));
  }
  return { ...draft, english: `${title}. ${draft.english}\n\nComparison: ${requestEn}`,
    telugu: `${draft.telugu}\n\nపోలిక: ${requestTe}`, details: [draft.details, ...rows].join('\n'),
    sourceIds: route.records.filter(record => ['primary_verified', 'verified'].includes(record.status)).map(record => record.id),
    routeGuidance: route.text,
    officialPortal: route.records.find(record => ['primary_verified', 'verified'].includes(record.status))?.sourceUrl || '' };
}
