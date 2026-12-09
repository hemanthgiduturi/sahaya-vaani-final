import { start } from './server.mjs';

start({ ...process.env, HOST: '127.0.0.1', PORT: process.env.PREVIEW_PORT ?? '8097',
  SARVAM_API_KEY: '', GEMINI_API_KEY: '', GEMINI_MODEL: '' });
