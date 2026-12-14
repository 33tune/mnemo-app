// Pocket OS prototype — fictional data only (no real accounts).

export interface Person { handle: string; hue: number; hue2: number }
export interface Post { id: string; who: Person; at: string; body: string; likes: number; replies: number; pinned?: boolean; bubble?: string; ink?: string }

const p = (handle: string, hue: number, hue2: number): Person => ({ handle, hue, hue2 });

export const OWNER = p("lunita.exe", 312, 262);

export const FRIENDS: Person[] = [
  p("pixelboy", 200, 160), p("miau_core", 28, 350), p("vhs.angel", 280, 220),
  p("tamagotchi", 95, 60), p("nubecita", 190, 240), p("glitter_k", 330, 300),
  p("dial.up", 140, 100), p("y2k.mood", 50, 15), p("emo_rat", 0, 300),
];

export const POSTS: Post[] = [
  { id: "1", who: OWNER, at: "1 sem", body: "Bienvenidos a mi cel :D dejen algo lindo en el muro", likes: 96, replies: 3, pinned: true, bubble: "#2a0d22", ink: "#ffd1ec" },
  { id: "2", who: FRIENDS[0], at: "13 min", body: "tu card nueva quedó HERMOSA", likes: 4, replies: 1 },
  { id: "3", who: FRIENDS[1], at: "1 h", body: "pasame la canción del reproductor porfa", likes: 2, replies: 0, bubble: "#ff4f94", ink: "#ffffff" },
  { id: "4", who: FRIENDS[2], at: "3 h", body: "volvimos a 2004 y nadie avisó", likes: 11, replies: 2 },
  { id: "5", who: FRIENDS[4], at: "5 h", body: "te agregué a mejores amigos ♡", likes: 6, replies: 1, bubble: "#0a2a3a", ink: "#9ed8ff" },
  { id: "6", who: FRIENDS[7], at: "1 d", body: "ese fondo de pantalla de dónde es??", likes: 3, replies: 1 },
  { id: "7", who: FRIENDS[5], at: "2 d", body: "brillitos everywhere", likes: 8, replies: 0, bubble: "#3a2600", ink: "#ffd60a" },
  { id: "8", who: FRIENDS[3], at: "3 d", body: "mi tamagotchi se murió otra vez", likes: 21, replies: 4 },
];

export const TRACKS = [
  { title: "Medianoche en el ciber", artist: "lunita.exe", dur: 214 },
  { title: "Fotolog 2006", artist: "lunita.exe", dur: 187 },
  { title: "Mensaje sin leer", artist: "lunita.exe", dur: 243 },
];

export const NOTICES = [
  { who: FRIENDS[0], kind: "like" as const, body: "le gustó tu post", at: "2 min" },
  { who: FRIENDS[4], kind: "post" as const, body: "escribió en tu muro: te agregué a mejores amigos ♡", at: "5 h" },
  { who: FRIENDS[6], kind: "favorite" as const, body: "te agregó a favoritos", at: "6 h" },
  { who: FRIENDS[1], kind: "reply" as const, body: "respondió: siii pasala", at: "1 d" },
  { who: FRIENDS[8], kind: "repost" as const, body: "reposteó tu post", at: "1 d" },
  { who: FRIENDS[2], kind: "like" as const, body: "le gustó tu sticker", at: "2 d" },
];

export const FRAGMENTS = [
  { hue: 300, label: "sticker" }, { hue: 200, label: "imagen" }, { hue: 50, label: "sticker" },
  { hue: 140, label: "imagen" }, { hue: 0, label: "sticker" }, { hue: 260, label: "imagen" },
];

export const SEARCH_RESULTS: Person[] = [p("estrellita.zip", 45, 330), p("chispa", 170, 210), p("modem56k", 220, 120)];
