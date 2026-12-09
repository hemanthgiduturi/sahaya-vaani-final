export const auditionText = 'గత నెల కరెంట్ బిల్లు నాలుగు వందల రూపాయలు. ఈ నెల బిల్లు వెయ్యి ఎనిమిది వందల యాభై రూపాయలు. గత బిల్లుతో పోల్చి చూద్దాం. మీ పెన్షన్ గురించి ఏదైనా నోటీసు వచ్చిందా?';

export const auditionVoices = {
  priya: { model: 'bulbul:v3', speaker: 'priya', label: 'Priya · v3' },
  kavitha: { model: 'bulbul:v4-flash', speaker: 'kavitha_te_conversation', label: 'Kavitha · v4 Flash' },
  pooja: { model: 'bulbul:v4-flash', speaker: 'pooja_te_conversation', label: 'Pooja · v4 Flash' }
};

const suffix = { 'te-IN': 'TE', 'hi-IN': 'HI', 'en-IN': 'EN' };

export function voiceSettings(env, language) {
  const speaker = env['SARVAM_TTS_SPEAKER_' + suffix[language]];
  const pace = Number(env.SARVAM_TTS_PACE || 0.95);
  const primaryModel = env.SARVAM_TTS_MODEL === 'bulbul:v4-flash' ? 'bulbul:v4-flash' : 'bulbul:v3';
  const legacy = env.SARVAM_SPEAKER || 'priya';
  return {
    model: primaryModel, speaker: speaker || (primaryModel === 'bulbul:v3' ? legacy : undefined),
    pace: Number.isFinite(pace) && pace >= 0.5 && pace <= 2 ? pace : 0.95,
    preprocess: env.SARVAM_TTS_PREPROCESS === 'true',
    fallback: primaryModel === 'bulbul:v4-flash' ? { model: 'bulbul:v3', speaker: 'priya' } : null
  };
}
