import {tts} from './adapters.mjs';
import {writeFile} from 'node:fs/promises';
if(!process.env.SARVAM_API_KEY){console.error('SARVAM_API_KEY not configured.');process.exit(1)}
try{const x=await tts('నమస్కారమండి! నేను సహాయ వాణిని. మీ సమస్య ఏంటో చెప్పండి. కలిసి ఏం చేయాలో చూద్దాం.');if(!x.audio)throw Error('empty');await writeFile('sarvam-test.wav',Buffer.from(x.audio,'base64'),{mode:0o600});console.log('Sarvam TTS returned audio: sarvam-test.wav');}catch{console.error('Voice request failed. Check key, available credits, internet and provider status. No key printed.');process.exitCode=1;}
