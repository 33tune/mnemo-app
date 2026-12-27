/** Each ink drawing of public/temas/ink, in cells (width, height). */
export const INK = {
  gate: [30, 60], hierro: [100, 47], reja: [44, 54], malla: [120, 176], estrella22: [45, 45], estrella14: [29, 29], estrella8: [17, 17], estrella5: [11, 11], naipe: [60, 56], corazon: [7, 6], rombo: [24, 40], rombo2: [24, 40], voces: [20, 357], voces2: [20, 391], ojos: [126, 50], mancha: [112, 64], mancha2: [48, 34], oxido: [128, 50], oxido2: [128, 50], cruces: [128, 54], vitral: [34, 40], vitral1: [34, 40], vitral2: [34, 40], vitral3: [34, 40], puntilla: [45, 40], rama: [112, 62], rama2: [112, 62], rama3: [112, 62], rama4: [112, 62], petalo: [6, 5], alas: [108, 40], alas2: [108, 40], carbon: [68, 170], eslabon: [14, 14], trazo: [48, 50], pantalla: [86, 190],
} as const;
export type InkName = keyof typeof INK;
