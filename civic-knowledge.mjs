export function retrieveKnowledge(base, { jurisdiction = 'IN-AP', provider = null, topics = [],
  asOf = base.asOf } = {}) {
  if (jurisdiction !== base.jurisdiction || !Array.isArray(topics) || !topics.length) return [];
  const sources = new Map(base.sources.map(source => [source.id, source]));
  return base.entries.filter(entry => entry.jurisdiction === jurisdiction &&
    (entry.provider === null || entry.provider === provider) && entry.topics.some(topic => topics.includes(topic)) &&
    (!entry.effectiveFrom || entry.effectiveFrom <= asOf) && (!entry.effectiveUntil || asOf < entry.effectiveUntil))
    .sort((a, b) => Number(!a.provider) - Number(!b.provider))
    .slice(0, 4)
    .map(entry => {
      const source = sources.get(entry.sourceId);
      const status = ['primary_verified', 'verified'].includes(entry.status) &&
        source?.status === 'retrieved' && /^\d{4}-\d{2}-\d{2}$/.test(source.retrievedOn || '')
        ? entry.status : ['secondary_supported', 'conflicting', 'superseded'].includes(entry.status) ? entry.status : 'unverified';
      const verified = ['primary_verified', 'verified'].includes(status);
      return {
        id: entry.id, provider: entry.provider, jurisdiction, applicability: entry.applicability,
        authority: source?.authority, sourceUrl: source?.url, retrievalDate: source?.retrievedOn ?? null,
        instrument: entry.instrument, clause: entry.clause, effectiveFrom: entry.effectiveFrom,
        status, limitation: entry.limitation, ...(verified && entry.guidance ? { guidance: entry.guidance } : {})
      };
    });
}
