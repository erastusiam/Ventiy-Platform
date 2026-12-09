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

export const CRISIS = /(kill myself|suicid|end my life|self[- ]?harm|want to die|hurt myself|no reason to live)/i;
