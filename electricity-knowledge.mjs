import { readFileSync } from 'node:fs';

export const knowledgeBase = JSON.parse(readFileSync(new URL('./data/electricity-knowledge.v1.json', import.meta.url)));

export function retrieveElectricity({ jurisdiction = 'IN-AP', provider = null, topics = [] } = {}, base = knowledgeBase) {
  if (jurisdiction !== base.jurisdiction || !Array.isArray(topics) || !topics.length) return [];
  const sources = new Map(base.sources.map(source => [source.id, source]));
  return base.entries.filter(entry => entry.jurisdiction === jurisdiction &&
    (entry.provider === null || entry.provider === provider) && entry.topics.some(topic => topics.includes(topic)))
    .sort((a,b) => Number(!a.provider) - Number(!b.provider))
    .slice(0, 3)
    .map(entry => {
      const source = sources.get(entry.sourceId);
      const verified = entry.status === 'verified' && source?.status === 'retrieved' &&
        /^\d{4}-\d{2}-\d{2}$/.test(source.retrievedOn || '') && typeof entry.guidance?.['en-IN'] === 'string';
      return { id: entry.id, provider: entry.provider, jurisdiction, applicability: entry.applicability,
        sourceUrl: source?.url, retrievalDate: source?.retrievedOn ?? null,
        status: verified ? 'verified' : 'unverified', limitation: entry.limitation,
        ...(verified ? { guidance: entry.guidance } : {}) };
    });
}
