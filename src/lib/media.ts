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

// Short looping clips that replace the still photos. Each has a photo as its poster and fallback.
export interface Clip { src: string[]; poster: Photo; by: string; link: string }
const pv = (id: number, file: string) => `https://videos.pexels.com/video-files/${id}/${file}`;

export const CLIPS = {
  night: { src: [pv(7986756, "uhd_25fps.mp4"), pv(7986756, "7986756-uhd_2560_1440_25fps.mp4"), pv(7924639, "7924639-uhd_2560_1440_25fps.mp4")], poster: PHOTOS.night, by: "SHVETS production", link: "https://www.pexels.com/video/woman-using-her-smartphone-before-sleeping-7986756/" },
  journal: { src: [pv(7935040, "7935040-uhd_2732_1440_24fps.mp4")], poster: PHOTOS.journal, by: "ArtHouse Studio", link: "https://www.pexels.com/video/women-writing-on-a-notebook-while-sitting-on-a-carpeted-floor-7935040/" },
  friends: { src: [pv(8644128, "8644128-uhd_2560_1440_24fps.mp4")], poster: PHOTOS.friends, by: "Edmond Dantès", link: "https://www.pexels.com/video/friends-hugging-each-other-8644128/" },
  therapy: { src: [pv(7200768, "7200768-uhd_2560_1440_25fps.mp4")], poster: PHOTOS.therapy, by: "SHVETS production", link: "https://www.pexels.com/video/a-woman-undergoing-counseling-7200768/" },
  group: { src: [pv(7199216, "7199216-uhd_2560_1440_25fps.mp4")], poster: PHOTOS.therapy, by: "SHVETS production", link: "https://www.pexels.com/video/woman-sharing-on-a-group-counseling-session-7199216/" },
  nairobi: { src: [pv(29069375, "12564026_1920_1080_60fps.mp4")], poster: PHOTOS.nairobi, by: "Ken Mwaura", link: "https://www.pexels.com/video/stunning-nairobi-cityscape-aerial-view-at-sunset-29069375/" },
  sunrise: { src: [pv(36441545, "15452953_1920_1080_60fps.mp4")], poster: PHOTOS.sunrise, by: "Daniel Richardson", link: "https://www.pexels.com/video/serene-african-savanna-sunrise-reflection-36441545/" },
} satisfies Record<string, Clip>;
