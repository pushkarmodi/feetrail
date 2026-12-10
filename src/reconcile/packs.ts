import type { FlagType, Jurisdiction, Sector, Status, Verdict } from '../types.js';

export const DISCLAIMER = 'Not legal advice.';

interface Rule {
  status: Status | ((sector: Sector) => Status);
  basis: string;
}

export interface Pack {
  jurisdiction: Jurisdiction;
  name: string;
  summary: string;
  rules: Partial<Record<FlagType, Rule>>;
}

const usScope = (s: Sector): Status => (s === 'lodging' || s === 'tickets' ? 'within_rule_scope' : 'ftc_act_s5_risk_only');

const UK_TOTAL = 'DMCCA 2024 Sch 20: the total price including all mandatory fees must be shown in the invitation to purchase.';
const US_TOTAL =
  'FTC Rule 16 CFR Part 464: for short-term lodging and live-event tickets, the total price including mandatory fees must be shown more prominently than other pricing (government taxes and shipping may be excluded). Other sectors: FTC Act s.5 risk only.';
const EU_TOTAL =
  'CRD Art 6(1)(e) / UCPD: before purchase the total price including taxes and all unavoidable charges must be given; hidden or late unavoidable charges are a risk.';
const IN_DRIP = 'CCPA Dark Patterns Guidelines 2023: drip pricing is a listed dark pattern.';

export const PACKS: Record<Jurisdiction, Pack> = {
  UK: {
    jurisdiction: 'UK',
    name: 'United Kingdom',
    summary: 'DMCCA 2024 Sch 20 (in force 6 April 2025)',
    rules: {
      late_fee: { status: 'automatically_unfair', basis: `${UK_TOTAL} Drip pricing of mandatory fees is automatically unfair.` },
      total_exceeds_headline: { status: 'automatically_unfair', basis: `${UK_TOTAL} Final total exceeds the headline price by mandatory charges.` },
      partitioned_no_allin: { status: 'automatically_unfair', basis: `${UK_TOTAL} No all-in total is shown.` },
    },
  },
  US: {
    jurisdiction: 'US',
    name: 'United States',
    summary: 'FTC Rule on Unfair or Deceptive Fees, 16 CFR Part 464 (in force 12 May 2025)',
    rules: {
      late_fee: { status: usScope, basis: US_TOTAL },
      total_exceeds_headline: { status: usScope, basis: US_TOTAL },
      partitioned_no_allin: { status: usScope, basis: US_TOTAL },
    },
  },
  EU: {
    jurisdiction: 'EU',
    name: 'European Union',
    summary: 'Consumer Rights Directive Art 6(1)(e) and Unfair Commercial Practices Directive',
    rules: {
      late_fee: { status: 'risk', basis: EU_TOTAL },
      total_exceeds_headline: { status: 'risk', basis: EU_TOTAL },
      partitioned_no_allin: { status: 'risk', basis: EU_TOTAL },
    },
  },
  IN: {
    jurisdiction: 'IN',
    name: 'India',
    summary: 'CCPA Guidelines for Prevention and Regulation of Dark Patterns, 2023',
    rules: {
      late_fee: { status: 'listed_dark_pattern', basis: IN_DRIP },
      total_exceeds_headline: { status: 'listed_dark_pattern', basis: IN_DRIP },
      partitioned_no_allin: { status: 'listed_dark_pattern', basis: `${IN_DRIP} Price shown only in parts.` },
      preselected_addon: {
        status: 'listed_dark_pattern',
        basis: 'CCPA Dark Patterns Guidelines 2023: basket sneaking (pre-added paid items) is a listed dark pattern.',
      },
    },
  },
};

export const JURISDICTIONS: Jurisdiction[] = ['UK', 'US', 'EU', 'IN'];

export function verdictsFor(type: FlagType, sector: Sector): Verdict[] {
  return JURISDICTIONS.map((j) => {
    const rule = PACKS[j].rules[type];
    if (!rule) {
      return { jurisdiction: j, status: 'not_assessed' as Status, basis: 'Not covered by this rule pack summary.' };
    }
    const status = typeof rule.status === 'function' ? rule.status(sector) : rule.status;
    return { jurisdiction: j, status, basis: rule.basis };
  });
}
