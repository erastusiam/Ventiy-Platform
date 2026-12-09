export type Counts = { hug: number; alone: number; heal: number; listen: number };

export interface Vent {
  id: string;
  authorId: string;
  pseudo: string;
  c: string; // circle
  e: string; // emotion
  t: string; // title
  b: string; // body
  i?: string; // AI reflection
  crisis?: boolean;
  createdAt: number;
  counts: Counts;
  replyCount: number;
  sample?: boolean;
}

export interface Reply {
  id: string;
  authorId: string;
  pseudo: string;
  text: string;
  createdAt: number;
}

export interface Aura {
  d: string;
  a: string;
  b: string;
  t: string;
}

export interface Profile {
  pseudo: string;
  points: number;
  theme: string;
  auras: Aura[];
  breaths: number;
  reacted: Record<string, string[]>;
  /** True once the person has chosen their own Ventiy name after signing in. */
  named?: boolean;
}

export interface JournalEntry {
  id: string;
  n: string; // template name
  e: string;
  i: number;
  a: [string, string][];
  tags: string;
  d: string;
  createdAt: number;
}

export interface Booking {
  id: string;
  uid: string;
  pseudo: string;
  title: string;
  when: string;
  note: string;
  createdAt: number;
  status: "requested" | "confirmed" | "cancelled";
}
