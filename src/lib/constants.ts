// Reference data for Ventiy. Therapist listings other than Joy Mwende are placeholders until onboarding is complete.

export type Emotion = "Anxious" | "Overwhelmed" | "Heavy" | "Frustrated" | "Isolated" | "Hopeful" | "Grounded" | "Grateful";
export const EMO: [Emotion, string][] = [["Anxious","#7b5ea7"],["Overwhelmed","#2d5b9a"],["Heavy","#4b5d79"],["Frustrated","#e64424"],["Isolated","#6b7f99"],["Hopeful","#f9a505"],["Grounded","#01878a"],["Grateful","#d9822b"]];
export const EC: Record<string, string> = Object.fromEntries(EMO);
export const CIRCLES = ["Stress and anxiety","Grief and loss","Relationships and family","Hustle and career","Campus and youth life","Loneliness and belonging","Healing and small wins","Late night musings"];
export const REACTS = [["hug", "Warm hug"], ["alone", "You're not alone"], ["heal", "Healing energy"], ["listen", "Listening"]] as const;
export type ReactKind = (typeof REACTS)[number][0];
const ADJ = ["Quiet","Midnight","Sunlit","Amber","Gentle","Misty","Calm","Silver","Brave","Soft","Golden","Still"];
const NOUN = ["Acacia","River","Baobab","Ember","Savanna","Sunbird","Kestrel","Jacaranda","Lake","Dune","Heron","Monsoon"];
export const pseudoGen = () => ADJ[(Math.random() * ADJ.length) | 0] + " " + NOUN[(Math.random() * NOUN.length) | 0];

export interface Palette { k: string; n: string; d: string; c: string[]; a: string[]; need: number }
export const PALS: Palette[] = [
 {k:"ventiy",n:"Ventiy original",d:"Navy, teal, coral and sunshine",c:["#0b2243","#01878a","#e64424","#f9a505","#ffffff"],a:["#01878a","#e64424","#f9a505"],need:0},
 {k:"serengeti",n:"Serengeti dusk",d:"Warm terracotta, coral and twilight sky",c:["#0f8b8d","#f26a21","#f5b52e","#4b5563","#1f2937"],a:["#0f7f81","#f26a21","#f5b52e"],need:0},
 {k:"nile",n:"Nile tranquility",d:"Deep cyan, lapis and cool jade",c:["#06b6d4","#3b82f6","#0d9488","#14b8a6","#1e293b"],a:["#0e7490","#3b82f6","#14b8a6"],need:0},
 {k:"kili",n:"Kilimanjaro mist",d:"Amethyst, lavender and highland frost",c:["#8b5cf6","#a855f7","#c084fc","#e9d5ff","#312e81"],a:["#7c3aed","#a855f7","#c084fc"],need:60},
 {k:"sahara",n:"Sahara dawn glow",d:"Radiant gold, amber and desert copper",c:["#f4a836","#e08a33","#c26a2e","#fbe3a0","#8f4f2a"],a:["#b8621f","#e08a33","#f4a836"],need:150},
 {k:"congo",n:"Congo rain bloom",d:"Lush emerald, forest moss and botanical dew",c:["#34c38f","#2e8b57","#2f855a","#86efac","#2f5d50"],a:["#2f855a","#34c38f","#86efac"],need:250},
 {k:"zanzibar",n:"Zanzibar aurora",d:"Turquoise, coral, rose quartz and pearl",c:["#5eead4","#f43f5e","#fb7185","#fda4af","#3f6b5f"],a:["#0f766e","#f43f5e","#fda4af"],need:400}
];
export const TEAM = [["Erastus Makena","Founder and CEO","#0b2243"],["Kelvin Nguyo","COO, Customer Experience","#01878a"],["Elishiba Muthoni","Health Data Analytics and Optimisation","#c98200"],["Idri Kulubi","Software and AI Engineer","#e64424"],["Jackline Jebet","UI/UX Designer","#2d5b9a"],["Joy Mwende","Therapist and Psychologist","#7b5ea7"]];

export const SCEN: [string, string, string][] = [["Work and career","Workplace burnout","I haven't taken a real break in 8 months. My manager keeps loading tasks on me, and I can't say no because I'm terrified of losing my job in this economy. I wake up with dread every single weekday."],["Academics","Campus imposter feelings","Everyone in my class seems smarter than me. I got in by luck and soon they'll all find out. I haven't asked a single question in lectures this semester because I'm scared of sounding stupid."],["Family and life","Family financial burden","Every month my salary disappears into everyone else's needs. If I say no, I'm selfish. If I say yes, I can't save anything. I feel like I'll never have a life of my own."],["Relationships","Relationship worries","My partner took four hours to reply today and I spiralled. I kept checking my phone and imagining they were losing interest. I hate how needy I feel."],["Loss and grief","Grief and tender memories","It's been a year since my mum passed. Everyone expects me to be fine now. Some mornings I still reach for my phone to call her."],["Growth and peace","A quiet breakthrough","Today I told my friend I needed space instead of pretending I was okay. It felt scary but she understood. I feel lighter than I have in weeks."]];

export interface Cohort { t: string; fw: string; who: string; role: string; when: string; d: string; cap: number; taken: number; kes: number; solo: number; m: number; tags: string }
export const COHORTS: Cohort[] = [
 {t:"Overcoming workplace burnout and perfectionism",fw:"Cognitive behavioural therapy (CBT)",who:"Joy Mwende",role:"Therapist and psychologist, Ventiy",when:"Tuesdays, 6:30 to 8:00 PM EAT",d:"A confidential group that breaks down the thinking patterns behind chronic exhaustion and teaches practical boundary scripts.",cap:8,taken:5,kes:850,solo:4500,m:90,tags:"cbt burnout work stress"},
 {t:"Navigating grief, heartbreak and unspoken loss",fw:"Grief-focused counselling and mindfulness",who:"Sample counsellor",role:"Licensed grief counsellor",when:"Thursdays, 6:30 to 8:00 PM EAT",d:"Loss is often met with silence or pressure to stay strong. A gentle space to name grief and build ways to carry memories.",cap:10,taken:7,kes:800,solo:4200,m:90,tags:"grief loss mindfulness"},
 {t:"Breaking the cycle of anxious attachment",fw:"Emotion-focused therapy",who:"Sample psychotherapist",role:"Licensed psychotherapist",when:"Saturdays, 11:00 AM to 12:15 PM EAT",d:"For anyone who over-analyses texts, fears abandonment or sacrifices their needs to keep the peace.",cap:8,taken:6,kes:900,solo:3800,m:75,tags:"relationships attachment anxiety"},
 {t:"Family pressure and duty, in your own culture",fw:"Narrative and family-systems therapy",who:"Joy Mwende",role:"Therapist and psychologist, Ventiy",when:"Fridays, 6:00 to 7:30 PM EAT",d:"In close-knit families, boundaries can be misread as disrespect. Honour your roots without losing yourself.",cap:8,taken:4,kes:950,solo:4500,m:90,tags:"family culture narrative"}
];
export interface Pro { t: string; fw: string; role: string; d: string; kes: number; tags: string }
export const PROS: Pro[] = [
 {t:"Joy Mwende",fw:"Therapist and psychologist",role:"Nairobi and virtual · English, Swahili",d:"Ventiy's in-house psychologist, focused on anxiety, burnout and culturally responsive care for young adults.",kes:4500,tags:"cbt anxiety burnout culture"},
 {t:"Sample specialist A",fw:"Counselling psychologist",role:"Virtual · English, Swahili, Kikuyu",d:"Relationships, self-esteem and family dynamics for students and young professionals.",kes:3800,tags:"relationships family self-esteem"},
 {t:"Sample specialist B",fw:"Mindfulness-based therapist",role:"Virtual · English",d:"Depression, life transitions and mindfulness-based stress reduction.",kes:5200,tags:"depression mindfulness grief"},
 {t:"Sample specialist C",fw:"Wellness coach",role:"Virtual · English, Zulu",d:"Workplace stress and men's mental health, helping people put words to pressure they carry in silence.",kes:4900,tags:"men work stress coaching"}
];
export const CUR: Record<string, [number, string]> = {KES:[1,"KES"],USD:[1/129,"USD"],ZAR:[1/7.1,"ZAR"]};

export interface Template { k: string; cat: string; n: string; d: string; e: Emotion; q: string[] }
export const TPL: Template[] = [
 {k:"grat",cat:"Positive focus",n:"Gratitude and savouring",d:"Anchor into small moments of joy, safety and appreciation",e:"Grateful",q:["Three small moments of joy today","Someone I appreciate, and why","Something ordinary I took for granted"]},
 {k:"daily",cat:"Daily check-in",n:"Daily reflection",d:"Mood, energy, highlights and tomorrow's gentle intention",e:"Grounded",q:["How my mood and energy moved today","A highlight, however small","What was hard","One gentle intention for tomorrow"]},
 {k:"vent",cat:"Emotional processing",n:"Vent analysis",d:"Unpack a trigger and untangle looping thoughts",e:"Overwhelmed",q:["What happened, the raw trigger","What I felt in my body","The thought that keeps looping","What is in my control, and what is not"]},
 {k:"cbt",cat:"Thinking clearly",n:"Worry deconstruction (CBT)",d:"Check a catastrophic thought against the real evidence",e:"Anxious",q:["The worry, in one sentence","Evidence that supports it","Evidence against it","A more balanced thought"]},
 {k:"comp",cat:"Self-kindness",n:"Self-compassion",d:"Speak to yourself as you would to a friend",e:"Heavy",q:["What I'm criticising myself for","What I'd say to a friend in my place","One kind thing I can do for myself today"]},
 {k:"sleep",cat:"Sleep",n:"Evening brain dump",d:"Offload racing late-night thoughts before rest",e:"Isolated",q:["Everything on my mind right now","What can wait until tomorrow","One thing that went okay today"]}
];

export const HOME: [Emotion, string, string][] = [["Overwhelmed","Deadlines everywhere and I can't switch my brain off. I just needed to say it somewhere.","Your words carry a lot of pressure. Try a 2 minute breathing break before your next task."],["Grounded","Took a long walk after class today. First time in weeks I felt like I could breathe.","You sound steadier today. Note what helped so you can come back to it."],["Hopeful","Got a callback for the job I applied to. Trying not to get my hopes up, but I'm smiling.","There is real optimism here. A short gratitude note can help this feeling last."],["Heavy","Some days I feel invisible, even with people around me. Today is one of those days.","It sounds heavy right now. You're not alone; others in the Loneliness circle have felt this too."],["Anxious","My chest gets tight before every exam. I keep thinking I'll forget everything.","Anxiety often peaks before it eases. A 4-7-8 breathing round is ready for you in Heal."]];
