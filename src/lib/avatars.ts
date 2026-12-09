/* Avatars for Circles: a friendly animal or plant from the savanna, never a photo.
   Everyone gets one from their id; they can pick another, kept in this browser. */
export const AVATARS = ["🦁", "🐘", "🦒", "🦓", "🦏", "🐆", "🦩", "🦜", "🐢", "🦋", "🦉", "🐬", "🦔", "🐝", "🦚", "🐙", "🦊", "🐼", "🌻", "🌵", "🌺", "🍀", "🌙", "⭐"];
const KEY = "ventiy.avatar";
const pick = (uid: string) => AVATARS[[...uid].reduce((a, c) => (a * 33 + c.charCodeAt(0)) >>> 0, 5) % AVATARS.length];
export const avatarOf = (uid: string, av?: string) => (av && AVATARS.includes(av) ? av : pick(uid));
export function myAvatar(uid: string): string {
  try {
    const v = localStorage.getItem(KEY);
    if (v && AVATARS.includes(v)) return v;
  } catch {
    /* private mode */
  }
  return pick(uid);
}
export function saveAvatar(av: string) {
  try {
    localStorage.setItem(KEY, av);
  } catch {
    /* private mode */
  }
}
