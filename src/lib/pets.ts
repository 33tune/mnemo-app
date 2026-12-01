/**
 * Pixel pets (Pro, 2026-11-30). Each pet = one sprite sheet (public/pets/<id>.png): equal square cells, one animation
 * per row, drawn with image-rendering: pixelated. The behaviour (walk / stop / look / sit / yawn / sleep) is in Pet.tsx.
 */
export interface PetSheet {
  id: string; label: string; sheet: string;
  /** Cell size in the sheet (px) and how many columns the sheet has. */
  cell: number; cols: number;
  /** The drawing looks to the right (the fox looks left): flipped the other way when it walks. */
  facesRight?: boolean;
  /** It flies: in the room it floats a little above the floor. */
  fly?: boolean;
  /** Row index and frame count of each animation. */
  anims: Record<"walk" | "idle" | "look" | "sit" | "yawn" | "sleep", { row: number; frames: number; fps: number }>;
}

export const PETS: PetSheet[] = [
  {
    id: "fox", label: "Zorrito", sheet: "/pets/fox.png", cell: 48, cols: 6,
    anims: {
      walk: { row: 0, frames: 6, fps: 9 },
      idle: { row: 1, frames: 3, fps: 3 },
      look: { row: 2, frames: 2, fps: 2 },
      sit: { row: 3, frames: 4, fps: 4 },
      yawn: { row: 4, frames: 3, fps: 3 },
      sleep: { row: 5, frames: 4, fps: 2 },
    },
  },
  // 2026-12-01: hada, murciélago y cuervo (Gemini, cut and aligned by the feet; same 6×6 sheet of 48 px as the fox).
  { id: "fairy", label: "Hada", sheet: "/pets/fairy.png", cell: 48, cols: 6, facesRight: true, fly: true,
    anims: {
      walk: { row: 0, frames: 6, fps: 10 },
      idle: { row: 1, frames: 3, fps: 3 },
      look: { row: 2, frames: 2, fps: 2 },
      sit: { row: 3, frames: 4, fps: 4 },
      yawn: { row: 4, frames: 3, fps: 3 },
      sleep: { row: 5, frames: 4, fps: 2 },
    },
  },
  { id: "bat", label: "Murciélago", sheet: "/pets/bat.png", cell: 48, cols: 6, fly: true,
    anims: {
      walk: { row: 0, frames: 6, fps: 12 },
      idle: { row: 1, frames: 3, fps: 3 },
      look: { row: 2, frames: 2, fps: 2 },
      sit: { row: 3, frames: 4, fps: 4 },
      yawn: { row: 4, frames: 3, fps: 3 },
      sleep: { row: 5, frames: 4, fps: 2 },
    },
  },
  { id: "crow", label: "Cuervo", sheet: "/pets/crow.png", cell: 48, cols: 6, facesRight: true,
    anims: {
      walk: { row: 0, frames: 6, fps: 9 },
      idle: { row: 1, frames: 3, fps: 3 },
      look: { row: 2, frames: 2, fps: 2 },
      sit: { row: 3, frames: 4, fps: 4 },
      yawn: { row: 4, frames: 3, fps: 3 },
      sleep: { row: 5, frames: 4, fps: 2 },
    },
  },
  // 2026-12-01: Mochi (original myLand character, Gemini; 8-frame walk, no "look" row: uses two idle frames).
  { id: "mochi", label: "Mochi", sheet: "/pets/mochi.png", cell: 48, cols: 8, facesRight: true,
    anims: {
      walk: { row: 0, frames: 8, fps: 10 },
      idle: { row: 1, frames: 3, fps: 3 },
      look: { row: 2, frames: 2, fps: 2 },
      sit: { row: 3, frames: 3, fps: 3 },
      yawn: { row: 4, frames: 3, fps: 3 },
      sleep: { row: 5, frames: 3, fps: 2 },
    },
  },
];
/** Up to this many pets walk in a room at once. */
export const MAX_ROOM_PETS = 3;
export const petById = (id: string | undefined) => PETS.find(p => p.id === id);
