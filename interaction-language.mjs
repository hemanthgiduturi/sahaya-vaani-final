export const defaultLanguage = 'en-IN';

const names = {
  'en-IN': /(?:english|ఇంగ్లీష్|ఆంగ్లం|अंग्रे[ज़ज]़?ी|इंग्लिश)/iu,
  'te-IN': /(?:telugu|తెలుగు|तेलुग[ुू])/iu,
  'hi-IN': /(?:hindi|హిందీ|हिंदी|हिन्दी)/iu
};

export function spokenLanguageChange(text) {
  const clean = text.trim().replace(/[.!?।]+$/u, '').trim();
  const languages = Object.entries(names).filter(([, pattern]) => pattern.test(clean));
  if (languages.length !== 1 || clean.length > 95) return null;
  const [language, name] = languages[0];
  const words = clean.replace(name, '').trim();
  const request = /^(?:please[, ]+)?(?:(?:can|could|would) you )?(?:switch(?: to)?|speak(?: in)?|talk(?: in)?|respond(?: in)?|answer(?: in)?|use|continue(?: in)?|change language to)?(?:[, ]*please)?$/iu;
  const nativeRequest = /^(?:(?:దయచేసి\s*)?(?:లో\s*)?(?:(?:మాట్లాడండి|చెప్పండి|కొనసాగించండి|మార్చండి))|(?:में\s*)?(?:(?:बात करें|बात कीजिए|बोलिए|बोलो|बताइए|जवाब दीजिए|स्विच करें)))$/u;
  return request.test(words) || nativeRequest.test(words) ? language : null;
}

export function languageChanged(language) {
  return {
    'en-IN': 'We can continue in English.',
    'te-IN': 'ఇక తెలుగులో మాట్లాడుకుందాం.',
    'hi-IN': 'अब हम हिन्दी में बात कर सकते हैं।'
  }[language];
}
