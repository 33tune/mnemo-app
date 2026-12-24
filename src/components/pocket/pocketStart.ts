/** The phone's Estudio › «Widgets»: the back opens already editing, on its widgets. Asked before opening, read once. */
let asked = false;
export const askPocketWidgets = () => { asked = true; };
export const takePocketWidgets = () => { const a = asked; asked = false; return a; };
