/**
 * Pixel pets (Pro, 2026-11-30). Each pet = one sprite sheet (public/pets/<id>.png): equal square cells, one animation
 * per row, drawn with image-rendering: pixelated. The behaviour (walk / stop / look / sit / yawn / sleep) is in Pet.tsx.
 */
export interface PetSheet {
  id: string; label: string; sheet: string;
  /** Cell size in the sheet (px) and how many columns the sheet has. */
  cell: number; cols: number;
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
];
export const petById = (id: string | undefined) => PETS.find(p => p.id === id);
