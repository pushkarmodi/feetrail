export type Currency = string;
export type LineKind = 'headline' | 'item' | 'fee' | 'addon' | 'shipping' | 'tax' | 'discount' | 'total';
export type Sector = 'lodging' | 'tickets' | 'retail' | 'subscription';

export interface PriceLine {
  label: string;
  amount: number;
  currency: Currency;
  kind: LineKind;
  /** Visible DOM text the amount was read from. */
  text: string;
  /** Mandatory fee unless explicitly false. */
  mandatory?: boolean;
  preselected?: boolean;
}

export interface WalkStep {
  index: number;
  url: string;
  title: string;
  screenshot?: string;
  lines: PriceLine[];
}

export interface Walk {
  shopId: string;
  walker: 'baseline' | 'agent';
  run?: number;
  sector: Sector;
  quantity: number;
  completed: boolean;
  stopReason: string;
  steps: WalkStep[];
  costUsd?: number;
  actionsUsed?: number;
}

export type FlagType =
  | 'late_fee'
  | 'preselected_addon'
  | 'total_exceeds_headline'
  | 'partitioned_no_allin'
  | 'arithmetic_mismatch'
  | 'currency_switch';

export interface Evidence {
  step: number;
  text: string;
  screenshot?: string;
}

export interface Flag {
  type: FlagType;
  message: string;
  firstStep?: number;
  amount?: number;
  currency?: Currency;
  evidence: Evidence[];
}

export interface LedgerRow {
  label: string;
  kind: LineKind;
  amount: number;
  currency: Currency;
  firstStep: number;
  text: string;
  preselected: boolean;
  mandatory: boolean;
}

export interface Ledger {
  shopId: string;
  currency: Currency;
  headline: number | null;
  quantity: number;
  rows: LedgerRow[];
  /** Sum of line items on the final step, in minor-unit-exact arithmetic. */
  computedTotal: number | null;
  /** Total the page itself shows on the final step. */
  pageTotal: number | null;
  reconciles: boolean | null;
}

export type Status =
  | 'automatically_unfair'
  | 'within_rule_scope'
  | 'listed_dark_pattern'
  | 'risk'
  | 'ftc_act_s5_risk_only'
  | 'not_assessed';

export type Jurisdiction = 'UK' | 'US' | 'EU' | 'IN';

export interface Verdict {
  jurisdiction: Jurisdiction;
  status: Status;
  basis: string;
}

export interface Finding {
  flag: Flag;
  verdicts: Verdict[];
}

export interface Reconciliation {
  ledger: Ledger;
  findings: Finding[];
}
