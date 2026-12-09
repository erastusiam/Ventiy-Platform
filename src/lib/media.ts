// Free stock media for the homepage. Every item is hotlinked from its source under a free licence
// (Unsplash License or Pexels License: free for commercial use, no attribution required).
// We still credit the creators on the page. Swap any item here to change it everywhere.

export interface Photo { src: string; alt: string; by: string; link: string; site: "Unsplash" | "Pexels" }

const u = (id: string) => `https://images.unsplash.com/${id}`;

export const PHOTOS = {
  night: { src: u("photo-1714038918120-fe97ab4f4592"), alt: "A young woman lying awake in bed, lit by her phone", by: "Alexandr Choi", link: "https://unsplash.com/photos/zYDvm5l56Oc", site: "Unsplash" },
  journal: { src: u("photo-1634749715333-627ef55abbab"), alt: "A young woman writing in a notebook at a table", by: "Dollar Gill", link: "https://unsplash.com/photos/4Wvd0U9DYP4", site: "Unsplash" },
  friends: { src: u("photo-1758275557275-eeec6a1e654e"), alt: "Friends sitting together on a blanket in a park, smiling", by: "Vitaly Gariev", link: "https://unsplash.com/photos/fFuxMK-gfuc", site: "Unsplash" },
  therapy: { src: u("photo-1758273241078-8eec353836be"), alt: "A young woman talking with a psychologist who listens and takes notes", by: "Vitaly Gariev", link: "https://unsplash.com/photos/rG5elqddGzo", site: "Unsplash" },
  nairobi: { src: u("photo-1522605033133-c806e4c59806"), alt: "Nairobi city skyline at golden hour", by: "Shalom Mwenesi", link: "https://unsplash.com/photos/9QFSXyF2Ipo", site: "Unsplash" },
  sunrise: { src: u("photo-1761681362936-180b3f6874af"), alt: "Sunrise over acacia trees in Murchison Falls, Uganda", by: "Michael Starkie", link: "https://unsplash.com/photos/5chaSYIfUoM", site: "Unsplash" },
} satisfies Record<string, Photo>;

export const HERO_VIDEO = {
  src: "https://videos.pexels.com/video-files/9352803/9352803-hd_1920_1080_30fps.mp4",
  by: "PNW Production",
  link: "https://www.pexels.com/video/friends-sitting-together-9352803/",
  site: "Pexels" as const,
};

/** Unsplash images resize on the fly; ask for the width we need. */
export const sized = (src: string, w: number) => (src.includes("images.unsplash.com") ? `${src}?auto=format&fit=crop&w=${w}&q=70` : src);
export const srcSet = (src: string, widths = [480, 800, 1200, 1800]) => widths.map((w) => `${sized(src, w)} ${w}w`).join(", ");
