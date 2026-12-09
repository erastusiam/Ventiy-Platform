export const ago = (ts: number) => {
  const m = Math.round((Date.now() - ts) / 60000);
  if (m < 1) return "just now";
  if (m < 60) return m + " min ago";
  const h = Math.round(m / 60);
  if (h < 24) return h + (h > 1 ? " hours" : " hour") + " ago";
  const d = Math.round(h / 24);
  return d + (d > 1 ? " days" : " day") + " ago";
};

export const today = (date = new Date()) =>
  date.getFullYear() + "-" + String(date.getMonth() + 1).padStart(2, "0") + "-" + String(date.getDate()).padStart(2, "0");

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

export const initials = (s: string) => s.split(" ").map((w) => w[0]).join("").slice(0, 2);

export const CRISIS =
  /(kill myself|killing myself|suicid|end my life|end it all|self[- ]?harm|want to die|wanna die|wish i was dead|wish i were dead|better off dead|hurt myself|cut myself|cutting myself|no reason to live|can'?t go on|cannot go on|overdose|take my (own )?life|not want to live|don'?t want to live|jiua|kujiua|nataka kufa)/i;
