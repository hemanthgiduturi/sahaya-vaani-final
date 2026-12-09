export const auditionText = 'గత నెల కరెంట్ బిల్లు నాలుగు వందల రూపాయలు. ఈ నెల బిల్లు వెయ్యి ఎనిమిది వందల యాభై రూపాయలు. గత బిల్లుతో పోల్చి చూద్దాం. మీ పెన్షన్ గురించి ఏదైనా నోటీసు వచ్చిందా?';

export const auditionVoices = {
  priya: { model: 'bulbul:v3', speaker: 'priya', label: 'Priya · v3' },
  kavitha: { model: 'bulbul:v4-flash', speaker: 'kavitha_te_conversation', label: 'Kavitha · v4 Flash' },
  pooja: { model: 'bulbul:v4-flash', speaker: 'pooja_te_conversation', label: 'Pooja · v4 Flash' }
};

const suffix = { 'te-IN': 'TE', 'hi-IN': 'HI', 'en-IN': 'EN' };
const defaultSpeakers = {
  'te-IN': 'kavitha_te_conversation', 'hi-IN': 'simran_hi_conversation', 'en-IN': 'simran_en_conversation'
};

export function voiceSettings(env, language) {
  const speaker = env['SARVAM_TTS_SPEAKER_' + suffix[language]];
  const pace = Number(env.SARVAM_TTS_PACE || 1.00);
  const primaryModel = env.SARVAM_TTS_MODEL === 'bulbul:v3' ? 'bulbul:v3' : 'bulbul:v4-flash';
  const legacy = env.SARVAM_SPEAKER || 'priya';
  return {
    model: primaryModel, speaker: speaker || (primaryModel === 'bulbul:v3' ? legacy : defaultSpeakers[language]),
    pace: Number.isFinite(pace) && pace >= 0.5 && pace <= 2 ? pace : 1.00,
    preprocess: env.SARVAM_TTS_PREPROCESS !== 'false',
    fallback: primaryModel === 'bulbul:v4-flash' ? { model: 'bulbul:v3', speaker: 'priya' } : null
  };
}
