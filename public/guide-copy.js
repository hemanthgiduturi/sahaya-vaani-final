// Only these public, fixed instructions can use the optional cloud cue route.
// No document fields, image measurements, recognition text or user-supplied speech.
const prompts = {
  choices: [
    'Use a sample page. Tap Start guided camera for local help. It can take a steady photo. You decide whether to send it. Choosing a file or phone camera sends that photo to Gemini.',
    'నమూనా పత్రం వాడండి. సూచనలతో కెమెరా ప్రారంభించండి. ఫోన్ స్థిరంగా ఉంటే ఫోటో తీస్తుంది. దాన్ని పంపాలో మీరే ఎంచుకోండి. ఫైలు లేదా ఫోన్ కెమెరాను ఎంచుకుంటే ఆ ఫోటో జెమినీకి వెళ్తుంది.',
    'नमूने का पन्ना लें। मदद के लिए निर्देशों वाला कैमरा शुरू करें। फ़ोन स्थिर होने पर फ़ोटो खिंच सकती है। भेजना आप तय करेंगे। फ़ाइल या फ़ोन कैमरा चुनने पर वह फ़ोटो जेमिनी को जाएगी।'
  ],
  opening: [
    'Allow camera access if asked. Lay one page flat on a dark surface. Hold the phone above it. You can also tap Take photo now.',
    'అడిగితే కెమెరాకు అనుమతి ఇవ్వండి. ముదురు రంగు బల్లపై పత్రం పరచి పైన ఫోన్ పట్టుకోండి. కావాలంటే ఇప్పుడు ఫోటో తీయండి బటన్ నొక్కండి.',
    'पूछे जाने पर कैमरे की अनुमति दें। गहरे रंग की सतह पर एक पन्ना रखें। फ़ोन उसके ऊपर रखें। आप अभी फ़ोटो लें बटन भी दबा सकते हैं।'
  ],
  dark: ['It looks dark. Try brighter light without casting a shadow.',
    'వెలుతురు తక్కువగా ఉంది. నీడ పడకుండా వెలుతురు పెంచండి.', 'रोशनी कम है। उजाले में कोशिश करें। पन्ने पर परछाईं न पड़ने दें।'],
  moving: ['Hold the phone still for a moment.', 'కొద్దిసేపు ఫోన్ కదలకుండా పట్టుకోండి.', 'कुछ पल फ़ोन स्थिर रखें।'],
  soft: ['I can’t see clear detail. Let the camera focus. You can also tap Take photo now.',
    'వివరాలు స్పష్టంగా లేవు. కెమెరా ఫోకస్ అయ్యే వరకు ఆగండి. కావాలంటే ఇప్పుడు ఫోటో తీయండి నొక్కండి.',
    'बारीकियाँ साफ़ नहीं दिख रहीं। कैमरे को फ़ोकस करने दें। चाहें तो अभी फ़ोटो लें दबाएँ।'],
  frame: ['I can’t locate all four edges. Try a darker background or tap Take photo now.',
    'నాలుగు అంచులూ గుర్తించలేకపోయాను. ముదురు రంగు బల్లపై పెట్టండి లేదా ఇప్పుడు ఫోటో తీయండి నొక్కండి.',
    'चारों किनारे नहीं मिले। गहरे रंग की सतह आज़माएँ या अभी फ़ोटो लें दबाएँ।'],
  manual: ['This camera has a small picture. Tap Take photo now or use the phone camera.',
    'ఈ కెమెరా చిత్రం చిన్నగా ఉంది. ఇప్పుడు ఫోటో తీయండి నొక్కండి లేదా ఫోన్ కెమెరా వాడండి.',
    'इस कैमरे की तस्वीर छोटी है। अभी फ़ोटो लें दबाएँ या फ़ोन का कैमरा इस्तेमाल करें।'],
  steady: ['Hold still a little longer.', 'మరికాసేపు కదలకుండా ఉండండి.', 'थोड़ी देर और स्थिर रहें।'],
  review: ['Photo taken. Nothing sent yet. Tap Send photo to Gemini to have it read, or choose Retake or Cancel.',
    'ఫోటో తీశాను. ఇంకా పంపలేదు. చదివించడానికి జెమినీకి ఫోటో పంపండి నొక్కండి. లేదా మళ్లీ తీయండి లేదా రద్దు చేయండి.',
    'फ़ोटो ली गई। अभी भेजी नहीं है। पढ़वाने के लिए जेमिनी को फ़ोटो भेजें दबाएँ। या दोबारा लें या रद्द करें।'],
  denied: ['Camera permission was denied. Choose a picture from your phone, or allow the camera in site settings and retry.',
    'కెమెరా అనుమతి లేదు. ఫోన్‌లోని ఫోటో ఎంచుకోండి లేదా సైట్ సెట్టింగుల్లో కెమెరాకు అనుమతి ఇచ్చి మళ్లీ ప్రయత్నించండి.',
    'कैमरे की अनुमति नहीं मिली। फ़ोन से फ़ोटो चुनें या साइट सेटिंग में कैमरे की अनुमति देकर फिर कोशिश करें।'],
  unavailable: ['Guided camera is unavailable. Try the phone camera or choose an image instead.',
    'సూచనల కెమెరా పనిచేయడం లేదు. ఫోన్ కెమెరా వాడండి లేదా ఫోటో ఎంచుకోండి.',
    'निर्देशों वाला कैमरा नहीं चल रहा। फ़ोन का कैमरा आज़माएँ या फ़ोटो चुनें।'],
  timeout: ['Camera stopped. Tap Start guided camera to try again or choose an image.',
    'కెమెరా ఆగింది. మళ్లీ కెమెరా ప్రారంభించండి లేదా ఫోటో ఎంచుకోండి.',
    'कैमरा बंद हुआ। फिर से निर्देशों वाला कैमरा शुरू करें या फ़ोटो चुनें।'],
  retry: ['Your confirmed details are unchanged. Tap Try another photo or the large voice button to continue.',
    'మీరు నిర్ధారించిన వివరాలు మారలేదు. మరో ఫోటో ప్రయత్నించండి లేదా మాట్లాడడానికి పెద్ద బటన్ నొక్కండి.',
    'आपकी पक्की जानकारी नहीं बदली। दूसरी फ़ोटो आज़माएँ या बोलने के लिए बड़ा बटन दबाएँ।'],
  voiceBill: ['If correct, tap Confirm by voice and say confirm the previous bill, or confirm the current bill. Otherwise cancel.',
    'సరిగా ఉంటే మాట్లాడి నిర్ధారించండి నొక్కి, గత నెల బిల్లు అని నిర్ధారించండి లేదా ఈ నెల బిల్లు అని నిర్ధారించండి అనండి. లేదంటే రద్దు చేయండి.',
    'सही हो तो बोलकर पुष्टि करें दबाएँ और कहें, पिछला बिल की पुष्टि करें या इस महीने का बिल की पुष्टि करें। वरना रद्द करें।'],
  voiceDoc: ['If correct, tap Confirm by voice and say confirm the document. Otherwise cancel.',
    'సరిగా ఉంటే మాట్లాడి నిర్ధారించండి నొక్కి, పత్రాన్ని నిర్ధారించండి అనండి. లేదంటే రద్దు చేయండి.',
    'सही हो तो बोलकर पुष्टि करें दबाएँ और कहें, दस्तावेज़ की पुष्टि करें। वरना रद्द करें।'],
  tapBill: ['If correct, choose previous or current bill and tap Confirm. Otherwise cancel.',
    'సరిగా ఉంటే గత నెల లేదా ఈ నెల ఎంచుకుని నిర్ధారించండి నొక్కండి. లేదంటే రద్దు చేయండి.',
    'सही हो तो पिछला या मौजूदा बिल चुनकर पुष्टि करें दबाएँ। वरना रद्द करें।'],
  tapDoc: ['Tap Confirm only if the details are right. Otherwise cancel.',
    'వివరాలు సరైనప్పుడే నిర్ధారించండి నొక్కండి. లేదంటే రద్దు చేయండి.',
    'जानकारी सही हो तभी पुष्टि करें दबाएँ। वरना रद्द करें।'],
  save: ['Save a case summary in this browser? Anyone using this browser could see it. Photos and audio are left out. Choose Confirm or Cancel.',
    'ఈ బ్రౌజర్‌లో కేసు వివరాలు ఉంచాలా? ఈ బ్రౌజర్ వాడేవారు చూడగలరు. ఫోటోలు, ఆడియో ఉంచం. నిర్ధారించండి లేదా రద్దు చేయండి.',
    'इस ब्राउज़र में मामले का सार सहेजें? इसे इस्तेमाल करने वाला कोई भी देख सकता है। फ़ोटो और आवाज़ नहीं सहेजेंगे। पुष्टि करें या रद्द करें।'],
  resume: ['Bring the saved pension details into this session? Earlier approvals stay inactive. Choose Confirm or Cancel.',
    'భద్రపరచిన పెన్షన్ వివరాలు ఈ సెషన్‌లోకి తీసుకురావాలా? పాత అనుమతులు పనిచేయవు. నిర్ధారించండి లేదా రద్దు చేయండి.',
    'सहेजी गई पेंशन की जानकारी इस सत्र में लाएँ? पुरानी अनुमतियाँ लागू नहीं होंगी। पुष्टि करें या रद्द करें।'],
  cancelled: ['Cancelled. Tap the large voice button to speak again.',
    'రద్దు చేశాను. మళ్లీ మాట్లాడడానికి పెద్ద బటన్ నొక్కండి.', 'रद्द किया। फिर बोलने के लिए बड़ा बटन दबाएँ।'],
  voiceStart: ['To speak, choose Allow cloud session. Sarvam receives speech and Gemini receives case text. Browser voice may also send speech online. Photos and saving need separate permission. Choose Not now to leave.',
    'మాట్లాడడానికి క్లౌడ్ సెషన్‌కు అనుమతించండి. మాటలు సర్వమ్‌కు, కేసు వివరాలు జెమినీకి వెళ్తాయి. బ్రౌజర్ కూడా మాటలను ఆన్‌లైన్‌లో పంపవచ్చు. ఫోటోలు, భద్రపరచడానికి విడిగా అనుమతి కావాలి. వద్దంటే ఇప్పుడు వద్దు నొక్కండి.',
    'बोलने के लिए क्लाउड सत्र की अनुमति दें। आवाज़ सर्वम को और मामले का टेक्स्ट जेमिनी को जाता है। ब्राउज़र भी आवाज़ ऑनलाइन भेज सकता है। फ़ोटो और सहेजने की अनुमति अलग है। बाहर जाने के लिए अभी नहीं दबाएँ।'],
  limitedStart: ['Cloud voice is unavailable. Allow browser voice for limited help. It may send speech online. You can also choose assisted text or Not now.',
    'క్లౌడ్ వాయిస్ లేదు. పరిమిత సహాయం కోసం బ్రౌజర్ వాయిస్ అనుమతించండి. మాటలు ఆన్‌లైన్‌లో పంపవచ్చు. లేదా టెక్స్ట్ ఎంచుకోండి లేదా ఇప్పుడు వద్దు నొక్కండి.',
    'क्लाउड आवाज़ उपलब्ध नहीं है। सीमित मदद के लिए ब्राउज़र की आवाज़ की अनुमति दें। यह आवाज़ ऑनलाइन भेज सकता है। आप लिखने का विकल्प या अभी नहीं भी चुन सकते हैं।']
};

export function guideCopy(id, language) {
  if (!Object.hasOwn(prompts, id)) return null;
  return prompts[id][language === 'te-IN' ? 1 : language === 'hi-IN' ? 2 : 0];
}
