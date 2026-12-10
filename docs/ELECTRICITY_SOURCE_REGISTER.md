# Andhra Pradesh electricity source register | v1.0.1

Scope: AP electricity billing and grievances. Initial retrieval attempted 9 December 2026 UTC. APERC, APCPDCL and India Code remained blocked on 10 December UTC. APEPDCL is the first provider queued for official source review. The Cloud proxy returned a CONNECT denial for the government domains, and the proposed scoped access change did not complete. Retrieval dates remain unset. These are research targets. No provider-specific official procedure is enabled in this release.

| Source ID | Authority and intended applicability | Public source tested | Retrieved |
| --- | --- | --- | --- |
| APERC | AP tariff orders by provider, effective period and category; current grievance forum and Ombudsman rules | [APERC](https://aperc.gov.in/) | Blocked |
| APEPDCL | Bills and complaint channels for consumers served by APEPDCL | [APEPDCL](https://www.apepdcl.in/) | Blocked |
| APCPDCL | Bills and complaint channels for consumers served by APCPDCL | [APCPDCL](https://www.apcpdcl.in/) | Blocked |
| APSPDCL | Bills and complaint channels for consumers served by APSPDCL | [APSPDCL](https://www.apspdcl.in/) | Blocked |
| MOP | National electricity consumer rights rules and amendments, subject to state implementation | [Ministry of Power](https://powermin.gov.in/) | Blocked |
| INDIA_CODE | Electricity Act and subordinate legislation | [India Code](https://www.indiacode.nic.in/) | Blocked |
| CEA | Metering standards, including limits that may affect a reading comparison | [Central Electricity Authority](https://cea.nic.in/) | Blocked |
| PIB | National press releases as leads only, with procedure verified against primary legislation or current regulator/provider publication | [Press Information Bureau](https://www.pib.gov.in/) | Blocked |

## Rules for enabling a procedure

- Identify the provider from a reviewed bill or an explicit citizen report. A different provider on a second source blocks a provider-specific route until resolved. Never infer the provider from the district alone.
- Record the direct authoritative page or document, its effective date and retrieval date, jurisdiction, exact applicability, limitations and the relevant excerpt. Confirm any later revisions. For tariffs also match the service category and bill period.
- Use separate entries for the three DISCOMs. Check complaint intake, required supporting information, docket/status procedures, escalation prerequisites, fees, compensation and timelines under the applicable source. Keep unavailable details unknown.
- Add a localized reviewed instruction only after primary-source confirmation. Mark both the source and procedure as verified in the [versioned machine-readable catalog](../data/electricity-knowledge.v1.json). The retrieval tool filters by jurisdiction, provider and topic and supplies at most three entries per lookup.

## Basis of the guidance shipped now

Printed values marked as document-extracted are treated as evidence of what was visible on a bill. Citizen reports, readbacks and calculated results remain separate. The amount difference and charge reconciliation are arithmetic. Consumption per day is used where comparable dates or billing days exist. A reading difference can warrant checking a correction, multiplier or meter change. The app cannot establish the applicable tariff, authenticity of a bill, billing error, or official complaint eligibility from this information.

When an official procedure is unavailable, the app suggests locating the organization's current contact printed on the actual bill and asking for the relevant readings, days, arrears or charge breakdown. It does not give unverified contact numbers, fees, compensation amounts, deadlines or routes. The simulated workflow uses only the local demo service and never contacts a DISCOM.
