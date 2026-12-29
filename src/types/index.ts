import type { BadgeLook } from "@/lib/badges";
export type CanvasMode = 'home' | 'space' | 'space_mobile';

// ── ProfileCard block style overrides (Stage FASE 1 — Personalization Core) ──
// Same 5 block keys ProfileCard.tsx's own BlockKey already uses for drag
// (identity/location/views/links/music) — see blockStyle.ts. First version:
// background/textColor/iconColor/radius only, deliberately excludes anything
// that would change the box computeBlockLayout() measures (padding, border
// width, size) — see that file's header for why.
export type BlockStyleKey = "identity" | "location" | "views" | "links" | "about";

/** A Linktree-style button inside ProfileCard (2026-10-14). The platform
 * icon is derived from `url` on render (detectPlatform), never stored. */
export interface LinkButton { id: string; label: string; url: string }
/** Every field optional: absent = the default in linkButtons.ts. */
export interface LinkButtonStyle {
  shape?:      "square" | "soft" | "pill";
  fill?:       "solid" | "outline" | "glass";
  /** Button color (fill, or the outline in "outline"). Absent = the card's
   * base text color. */
  color?:      string;
  /** Label color. Absent = black / white, whichever reads on `color`. */
  textColor?:  string;
  font?:       TextFont;
  fontSize?:   number;
  fontWeight?: number;
  /** The platform icon before the label. Absent = shown. */
  showIcon?:   boolean;
  width?:      "full" | "fit";
  /** "fit" only (2026-11-17): every button's length in px. Absent = the
   * longest label decides, and all the buttons take that same length. */
  length?:     number;
  gap?:        number;
  hover?:      { lift?: boolean; glow?: boolean; invert?: boolean };
}
export interface BlockStyleOverride {
  bg?:        string;
  textColor?: string;
  iconColor?: string;
  radius?:    number;
}

// ── ProfileCard text effects (Stage FASE 1 — Personalization Core) ─────────
// Infrastructure only — no UI writes these yet (see CLAUDE.md checkpoint).
// Lives at CardEffects.text; see textEffects.ts's resolveTextEffectStyle.
export interface TextShadowEffect {
  color?:   string;
  opacity?: number;  // 0-1
  blur?:    number;  // px
  offsetX?: number;  // px
  offsetY?: number;  // px
}
export interface TextGlowEffect {
  color?:     string;
  intensity?: number; // 0-1
  radius?:    number; // px
  /** Per-role text effects (2026-10-14): the glow breathes ("Pulso") —
   * same shape as the card / PFP glow pulse. */
  animation?: GlowPulseAnimation;
}
export interface TextStrokeEffect {
  color?: string;
  width?: number; // px
}
export interface TextEffects {
  shadow?: TextShadowEffect;
  glow?:   TextGlowEffect;
  stroke?: TextStrokeEffect;
  // Stage FASE 3: filter: blur(px) on the glyphs themselves — distinct from
  // shadow.blur, which only blurs the shadow layer, never the glyph. Stays
  // card-wide like shadow/glow/stroke above (not per-role — see
  // CardEffects.textRoles below for what IS per-role and why the split).
  blur?: number;
}

// Stage "Product closeout": multicolor gradient text (background-clip:text)
// — mutually exclusive with a role's solid color, gradient always wins when
// present (see textEffects.ts's resolveTextEffectStyle and
// RoleTypographyFields.tsx, where the solid ColorRow disables itself when
// this is set). `colors` is 2+ stops, evenly distributed across `angle`
// degrees (same angle convention as CardEffects.gradient) — was a fixed
// {from,to} pair in FASE 3; upgraded here to N colors since that's a strict
// superset (2 colors = byte-identical gradient to before). Old persisted
// {from,to} data (no `colors` array) is read via a defensive fallback in
// the resolver — see textEffects.ts.
export interface TextGradientEffect {
  colors: string[];
  angle:  number;
  /** @deprecated pre-multicolor shape — only ever read as a fallback when
   * `colors` is absent, never written by current UI. */
  from?:  string;
  /** @deprecated see `from`. */
  to?:    string;
}
// Shimmer on a text role. Works with OR without `gradient` on the same
// role ("Product closeout" fix): with a gradient, the gradient's own stops
// flow along its angle; without one, a highlight band sweeps across a flat
// surface synthesized from the role's resolved solid color — see
// textEffects.ts's resolveTextEffectStyle. Presence = enabled, same
// "absence = off" contract as card.music/blockStyle elsewhere.
export interface TextShimmerEffect {
  intensity?: number; // 0-1, opacity of the sweeping band
  speed?:     number; // unitless multiplier, 1 = default pace
}
// Stage "Product closeout": per-character bounce animation — Name only (see
// RoleTypographyFields.tsx, rendered conditionally per role label). When
// combined with gradient/multicolor, each letter gets a SOLID color
// interpolated from the gradient stops by character index rather than a
// sliced background-clip — a position-fixed gradient would visibly "shear"
// once letters independently translate, so per-letter solid interpolation
// is the correct choice here, not a shortcut (see cardColors.ts's
// interpolateMulticolor). When combined with shimmer, the sweep becomes a
// per-letter staggered opacity pulse instead of a position-swept band, for
// the same reason. Presence = enabled.
export interface TextLetterAnimationEffect {
  amplitude?: number; // px, default 4
  speed?:     number;  // unitless multiplier, 1 = default pace
  stagger?:   number;  // seconds between each letter's start, default 0.05
}
// Deliberately separate from TextEffects (above): shadow/glow/stroke/blur
// are card-wide (one setting affects every text role uniformly, unchanged
// since FASE 1/2) — gradient/shimmer/letter-animation are what the product
// spec explicitly requires per-role (username-style accent effects belong
// to individual roles, not the whole card at once; see CLAUDE.md's FASE 3
// checkpoint). Separate fields on CardEffects rather than folding these
// into TextEffects keeps existing FASE 1/2 data (already shipped) untouched
// — no shape change to `card.effects.text`, no migration needed.
//
// User decision (2026-10-14): shadow / glow (+ pulse) / stroke / blur are
// per-role too. `card.effects.text` stays as LEGACY card-wide data: each
// role renders its own value, else the card-wide one (textEffects.ts's
// mergeRoleTextEffects), so existing cards look identical; the editor
// splits the card-wide values into the six roles on the first per-role
// edit (splitCardTextEffects) — same look, no destructive migration.
export interface RoleTextEffect {
  gradient?:        TextGradientEffect;
  shimmer?:         TextShimmerEffect;
  letterAnimation?: TextLetterAnimationEffect;
  shadow?:          TextShadowEffect;
  glow?:            TextGlowEffect;
  stroke?:          TextStrokeEffect;
  /** filter: blur(px) on this role's glyphs. */
  blur?:            number;
}
export type TextRole = "name" | "handle" | "descriptor" | "location" | "bio" | "views" | "about";

// Stage FASE 3: shared by CardEffects.glow.animation and
// CardEffects.pfp.glow.animation — same shape, same resolver
// (cardMotion.ts's resolveGlowPulseAnimation), applied to whichever glow
// layer it's attached to.
export interface GlowPulseAnimation {
  enabled: boolean;
  speed?:  number; // unitless multiplier, 1 = default pace
}

export type CanvasImage = {
  id: string;
  src: string;
  x: number;
  y: number;
  w: number;
  h: number;
  naturalW: number;
  naturalH: number;
  isTransparent: boolean;
  zIndex: number;
  layer: 0 | 1 | 2;
  depth: number;
  rotation: number;
  borderRadius?: number;
  locked?: boolean;
  isPublic?: boolean;
  pinCount?: number;
  storage_path?: string;
  linkUrl?: string;
  isLocal?: boolean;
};

export type CardType = "empty" | "text" | "list" | "gallery" | "links" | "folder";

export type CanvasCard = {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  zIndex: number;
  type: CardType;
  bgColor: string;
  bgImage: string;
  bgMode?: "cover" | "repeat";
  borderRadius: number;
  opacity: number;
  layer: 0 | 1 | 2;
  depth: number;
  rotation: number;
  isIdentityCard?: boolean;
  textColor?: string;
  locked?: boolean;
  content?: string;
  listItems?: { id: string; text: string; checked: boolean }[];
  linkItems?: { id: string; url: string; title: string }[];
  cardFont?: TextFont;
  cardFontSize?: number;
  isPublic?: boolean;
};

// Intentionally a string so future fonts (including custom uploads) need no type update.
export type TextFont = string;

export type CanvasText = {
  id: string;
  x: number;
  y: number;
  zIndex: number;
  layer: 0 | 1 | 2;
  depth: number;
  rotation: number;
  content: string;
  font: TextFont;
  size: number;
  color: string;
  opacity: number;
  letterSpacing: number;
  uppercase: boolean;
  locked?: boolean;
  isPublic?: boolean;
  pinCount?: number;
};

export type GalleryImage = {
  id: string;
  src: string;
  name: string;
};

export type CanvasGallery = {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  zIndex: number;
  layer: 0 | 1 | 2;
  depth: number;
  rotation: number;
  images: GalleryImage[];
  expanded: boolean;
  borderRadius: number;
  opacity: number;
  locked?: boolean;
  isPublic?: boolean;
};

export type PhotoSize = "sm" | "md" | "lg";

export type ProfileCardVariant = "classic" | "glass" | "guns" | "minimal" | "poster";

// Structural geometry only — NOT a visual preset. Does not touch color/font/
// effects/content. brochure/miniProfile are reserved for later, not wired yet.
export type CardFormat = "vertical" | "horizontal" | "square" | "phone" | "card";

export type ProfileLink = {
  id:    string;
  url:   string;
  label: string;
  icon?: string;
  kind?: "icon" | "button";
  x?:    number;
  y?:    number;
  scale?: number;
};

// Music block (Stage 4.2-C) — data model only in 4.2-C.1, player UI lands in
// 4.2-C.2. Scoped to option (A) from the 4.2-C audit: self-hosted/uploaded
// audio or a direct playable audio file URL — NOT Spotify/YouTube/SoundCloud
// embeds (that's a separate, later stage if it happens at all). `volume` is
// the owner's configured STARTING volume, never live playback state —
// `playing`/`currentTime` are never persisted here or anywhere: they're
// local-to-the-viewer React state in the player component, same as any
// other browser's own <audio> element controls itself.
export type MusicSourceType = "upload" | "url";

export type MusicBlockData = {
  sourceType: MusicSourceType;
  audioUrl:   string;
  title?:     string;
  artist?:    string;
  artwork?:   string; // storage URL, same uploadToStorage() flow as bgImage
  volume?:    number; // 0-1, initial volume only
};

// Contact Links (Stage 4.2-B) — the first real internal ProfileCard block.
// Deliberately leaner than ProfileLink/SocialLink above: no label, no kind,
// no free x/y (the whole block moves together via linksAnchorX/Y, see
// ProfileCardData below) — platform is derived from `url` via detectPlatform()
// in SocialIcons.tsx on read, never persisted (it's fully recomputable and
// would just drift out of sync with the url otherwise).
export type ContactLink = {
  id:  string;
  /** A URL, or a crypto wallet address (2026-11-13: the icon copies it). */
  url: string;
  /** Only for an address whose format serves several coins (0x… / T…): the
   * owner's pick. Absent = the format's default (src/lib/wallets.ts). */
  coin?: import("@/lib/wallets").Coin;
};

export type SocialLink = {
  id:       string;
  platform: string;
  url:      string;
  x?:       number;
  y?:       number;
  scale?:   number;
};

export type MediaType = "spotify" | "youtube" | "soundcloud";

export type CanvasMedia = {
  id:        string;
  x:         number;
  y:         number;
  w:         number;
  h:         number;
  zIndex:    number;
  layer:     0 | 1 | 2;
  depth:     number;
  rotation:  number;
  url:       string;
  mediaType: MediaType;
  locked?:   boolean;
  isPublic?: boolean;
};

// ── Profile Card — identity only ─────────────────────────────────────────────

export type CardSticker = {
  id:        string;
  src:       string;
  x:         number;
  y:         number;
  w:         number;
  aspect:    number;
  /** The card's size when the sticker was last placed (stickerGeometry.ts):
   * resizing the card scales the sticker by the SMALLER of the two changes,
   * so it never balloons. Absent on stickers from before 2026-10-27. */
  refW?:     number;
  refH?:     number;
  rotation?: number; // degrees
  /** In front of the card's background (under its photo, texts and buttons). */
  front?:    boolean;
  /** With `front`: above EVERYTHING of the card, its blocks included — a
   * frame (2026-10-28). Absent on older stickers, which keep their look. */
  over?:     boolean;
  opacity?:  number; // 0-1, default 1
  hidden?:   boolean;
};

/** Pro: the retro music player widget (up to 3 songs). x / y / scale = where it sits in the room on computers. */
export interface ProPlayer {
  on: boolean;
  /** Pocket OS (2026-12-14) adds bb / min; cassette reads as min. */
  skin: "wmp" | "ipod" | "cassette" | "bb" | "min";
  color?: string;
  /** Pocket OS: each device's own color (c) and variant (v), kept per device. */
  look?: Partial<Record<"ipod" | "wmp" | "bb" | "min", { c?: string; v?: string }>>;
  /** Pocket OS: repeat and shuffle. */
  loop?: "off" | "list" | "one";
  shuffle?: boolean;
  x?: number; y?: number;
  scale?: number;          // 0.7–1.4
  /** Capas (2026-12-21): su lugar entre las imágenes de la sala (ver roomApps.ts › widgetLayers). */
  zIndex?: number; layer?: 0 | 1 | 2;
  compact?: boolean;
  /** Phones: above or below the card. */
  phone?: "top" | "bottom";
  tracks: { src: string; title: string; artist?: string; cover?: string }[];
}

export type ProfileCardData = {
  id:              string;
  userId?:         string;
  x:               number;
  y:               number;
  w:               number;
  h:               number;
  zIndex:          number;
  layer:           0 | 1 | 2;
  depth:           number;
  rotation:        number;
  // Geometry — structural format + size, independent of layout/variant.
  // Legacy-safe: absent on any card means "vertical" default (see cardGeometry.ts).
  format?:         CardFormat;
  sizeScale?:      number; // 0-1, see resolveCardSize() in cardGeometry.ts
  // Where the photo is, 0-1 normalized within the card's padded content area
  // (anchorToRect). The free layout engine (2026-10-15, profileCardLayout.ts /
  // cardSolver.ts) reads it like every block anchor below. Independent of the
  // legacy photoX/photoY (free mode, 0-100, % of the whole card).
  pfpAnchorX?:     number;
  pfpAnchorY?:     number;
  // PFP size/shape (Stage 3B.2-B) — continuous overrides. Absent means "use
  // the legacy photoSize preset" / "full circle", so every existing card
  // renders unchanged. See resolvePfpSize() in cardGeometry.ts.
  pfpSizePx?:      number;
  pfpRadius?:      number; // 0-100: 0 = square corners, 100 = full circle.
  // Text alignment inside each text block (and of the starting arrangement).
  textAlign?:      "left" | "center" | "right";
  // Block positions — same normalized-anchor model as pfpAnchorX/Y, one pair
  // per block, saved when a drag ends (positionsPatch). See
  // profileCardLayout.ts for cards without them. Independent of the legacy
  // nameX/nameY/etc. (free mode) below — do not conflate the two.
  identityAnchorX?: number; // Name + Handle + Descriptor + Bio, moved as one group
  identityAnchorY?: number;
  locationAnchorX?: number;
  locationAnchorY?: number;
  viewsAnchorX?:    number;
  viewsAnchorY?:    number;
  // Icons row (Contact Links) anchor — same model as the three above.
  linksAnchorX?:    number;
  linksAnchorY?:    number;
  // Contact Links (Stage 4.2-B) — the internal block those anchors position.
  // Absent/empty means "no Contact Links block".
  contactLinks?:    ContactLink[];
  // Icon diameter override for Contact Links (Stage 4.2-C.2.1, menu slider —
  // see ProfileContactLinksMenu.tsx). Absent -> CONTACT_LINK_ICON_SIZE
  // (contactLinksBlock.ts), same as before this field existed. Clamped to
  // CONTACT_LINK_ICON_SIZE_MIN/MAX at the menu input boundary.
  linksIconSize?:   number;
  // Link buttons (Linktree-style, user decision 2026-10-14): one more block
  // of the card — src/lib/linkButtons.ts holds the pure style / sizing (the
  // ONE place any renderer — today ProfileCard, later mobile — reads them).
  // Absent / empty = no block.
  linkButtons?:     LinkButton[];
  /** One style for every button (consistent, like Linktree). */
  linkButtonStyle?: LinkButtonStyle;
  /** "Sobre mí" (2026-10-21): a free paragraph, its own block in the
   * layout engine (Perfil › Sobre mí). Plain text, up to ABOUT_MAX chars,
   * line breaks kept. Absent / empty = no block. */
  aboutText?:       string;
  aboutAnchorX?:    number;
  aboutAnchorY?:    number;
  buttonsAnchorX?:  number;
  buttonsAnchorY?:  number;
  /** Muro v3 (2026-11-26): the wall button is a block of the free engine too. */
  /** Insignias (2026-12-29, lib/badges.ts): cuáles muestra y cómo. `arts` = los dibujos ya resueltos; a una visita se los
   * da siempre la base (nunca lo guardado). Sin el campo, no hay bloque. */
  badges?:          BadgeLook;
  badgesAnchorX?:   number;
  badgesAnchorY?:   number;
  wallAnchorX?:     number;
  wallAnchorY?:     number;
  /** Muro v3: the back's OWN background and effects (same shape as `effects`),
   * used when commentsBox.bgMode / fxMode say "own". */
  wallEffects?:     CardEffects;
  /** Free layout engine (2026-10-15): 2 = every block's position is saved
   * (the anchors above, pfp included) — set by the first drag that ends.
   * Absent: the starting arrangement (profileCardLayout.ts). */
  blockLayout?:     2;
  /** Width of a block the engine made narrower to fit (its texts wrap). */
  blockWidths?:     Partial<Record<"identity" | "location" | "views" | "links" | "buttons" | "about" | "badges", number>>;
  // DEPRECATED — Music left ProfileCard's internal composition (it's now an
  // independent canvas element, MusicCardData/MusicCardWidget.tsx, with its
  // own audioUrl/title/artist/volume). These 4 fields are kept ONLY for
  // backward compat with any pre-existing card that had them set — nothing
  // reads or writes them anymore (no menu, no render, no computeBlockLayout
  // call ever passes `music` again). Safe to ignore going forward.
  musicAnchorX?:    number;
  musicAnchorY?:    number;
  music?:           MusicBlockData;
  musicWidth?:      number;
  // Logo — a free visual element living inside ProfileCard's own bounds
  // (NOT a structural block: no computeBlockLayout participation, no growth
  // impact, never measured — see ProfileCard.tsx's renderComposed()).
  // Position is a normalized anchor within the card's padded content area,
  // same anchorToRect/snapAxis contract blockConstraints.ts already
  // provides for every other draggable block, resolved WITHOUT the
  // anti-overlap pass (Logo never pushes or gets pushed by other blocks —
  // it can sit behind, in front of, or between them, purely via zIndex).
  // Size is menu-slider-driven (same "position via drag, size via menu"
  // pattern already established by PFP/the old Music block), not
  // drag-resize — there is no existing drag-resize infrastructure for
  // blocks internal to ProfileCard, and building one is out of scope here.
  logo?: {
    url:       string;
    anchorX:   number; // 0-1, normalized within the padded content area
    anchorY:   number;
    w:         number; // px
    h:         number; // px
    opacity?:  number; // 0-1, default 1
    rotation?: number; // degrees, default 0
    zIndex?:   number; // stacking relative to other blocks (which are
                        // implicitly z-index 0, DOM-order-stacked) —
                        // negative = behind, positive = in front
  };
  // Stickers (2026-10-27): images / GIFs stuck to the card — frames above
  // all. Decorative only: never clickable outside their edit mode, they move
  // with the card's floating / tilt / hover scale. Order = paint order
  // (first = bottom); `front` puts one above the card, else behind it.
  // Geometry is relative to the card (stickerGeometry.ts) so stickers follow
  // its size: x / y = top-left as a fraction of the card's width / height,
  // w = width as a fraction of the card's width, aspect = height / width.
  stickers?: CardSticker[];
  // Notas (2026-11-06): the look of the note box above the card (the note
  // itself lives in the `notes` table, 24 h). Absent = the default look.
  noteBox?: NoteBoxStyle;
  // Comentarios (2026-11-17): the comments panel's look (the comments live in
  // the `comments` table; on/off in profiles.comments_off).
  commentsBox?: CommentsBoxStyle;
  // myLand Pro (2026-11-30): the retro music player (Pro menu › Reproductor). Shown only while the owner is Pro.
  proPlayer?: ProPlayer;
  /** Widgets en la sala (2026-12-21): las apps de Pocket OS sueltas en la sala de la compu (src/lib/roomApps.ts). Pro:
   * se dibujan solo si la dueña es Pro según la base. */
  roomApps?: import("@/lib/roomApps").RoomApp[];
  /** Pocket OS (2026-12-14): the back as a phone (src/lib/pocket.ts › PocketPrefs). Theme and icons are Premium: the
   * database strips them from what's published for accounts without Premium (_canvas_pocket_guard). */
  pocket?: import("@/lib/pocket").PocketPrefs;
  /** Pocket OS › Amigos: up to 9 user ids the owner picked. */
  bestFriends?: string[];
  /** Vitrina (maqueta 2026-12-22): favoritos culturales; ver src/lib/shelf.ts. */
  shelf?: import("@/lib/shelf").Shelf;
  // Identity
  photo:           string;
  name:            string;
  handle:          string;
  status:          string;
  location?:       string;
  bio?:            string;
  // Photo positioning
  photoX:          number;
  photoY:          number;
  photoScale?:     number;
  photoSize:       PhotoSize;
  // Text block (legacy fallback)
  textX:           number;
  textY:           number;
  textScale?:      number;
  // Per-element positions
  nameX?:          number;
  nameY?:          number;
  nameScale?:      number;
  handleX?:        number;
  handleY?:        number;
  handleScale?:    number;
  statusX?:        number;
  statusY?:        number;
  statusScale?:    number;
  locationX?:      number;
  locationY?:      number;
  locationScale?:  number;
  bioX?:           number;
  bioY?:           number;
  bioScale?:       number;
  // Views counter
  showViews?:      boolean;
  viewsX?:         number;
  viewsY?:         number;
  viewsScale?:     number;
  // Typography
  font?:           TextFont;
  nameFont?:       TextFont;
  nameFontSize?:   number;
  bioFontSize?:    number;
  statusFont?:     TextFont;
  statusFontSize?: number;
  locationFontSize?: number;
  textColor?:      string;
  // Stage FASE 1 (Personalization Core): per-role typography, feeding BOTH
  // ProfileCard.tsx's render (resolveCardTypography) and cardComposition.ts's
  // measurement (resolveTypographyMetrics) from the same source — see
  // cardTypography.ts. Absent = the exact numbers each side already
  // hardcoded before this stage (see that file's header for the deliberate
  // render/engine default asymmetry). descriptor's size/letter-spacing reuse
  // `statusFontSize` above (status IS the descriptor field) plus the new
  // `descriptorLetterSpacing`; location's size reuses `locationFontSize`.
  nameLetterSpacing?: number;
  nameLineHeight?:    number;
  nameFontWeight?:    number;
  handleFontSize?:    number;
  handleLetterSpacing?: number;
  descriptorLetterSpacing?: number;
  locationLetterSpacing?:   number;
  bioLineHeight?:     number;
  viewsFontSize?:     number;
  /** Stage FASE 2: views is otherwise a normal mono role (fontSize/
   * lineHeight/weight all already overridable) — this fills the one gap
   * FASE 1 left (its letter-spacing was hardcoded, no other mono role was).
   * Render-only: views' width was never letter-spacing-derived (fixed
   * viewsWidthPx, see cardComposition.ts), so no engine change needed. */
  viewsLetterSpacing?: number;
  /** Shared line-height for handle/descriptor/location/views — these never
   * had an explicit CSS line-height before this stage (browser default), so
   * absent means "don't set the property at all", not "use some default
   * number" — see cardTypography.ts's resolveCardTypography. */
  monoLineHeight?:    number;
  // Stage FASE 2 (Personalization UI/UX): per-role font family + weight —
  // extends the same resolver (cardTypography.ts's resolveCardTypography),
  // not a parallel mechanism. Font family never fed measurement even for
  // `nameFont` in FASE 1 (charW estimates are fixed regardless of typeface),
  // so this stays purely a render concern, same as before. Absent = the
  // exact fontFamily/fontWeight each role already rendered with (MONO for
  // handle/descriptor/location/bio/views, no explicit weight — browser
  // default — for anything but name, which already defaulted to 700).
  // `nameFont`/`statusFont` above are reused for name/descriptor; the other
  // 4 roles get their own field, same pattern.
  handleFont?:      TextFont;
  locationFont?:    TextFont;
  bioFont?:         TextFont;
  viewsFont?:       TextFont;
  handleFontWeight?:     number;
  descriptorFontWeight?: number;
  locationFontWeight?:   number;
  bioFontWeight?:        number;
  // "Sobre mí" (2026-10-21): the same text style as the bio, its own fields.
  aboutFont?:            TextFont;
  aboutFontSize?:        number;
  aboutFontWeight?:      number;
  aboutLineHeight?:      number;
  viewsFontWeight?:      number;
  // Stage FASE 1: per-role text color, resolved via resolveCardColors
  // (cardColors.ts). Absent = the exact opacity-derived color each role
  // already rendered with before this stage. `textColor` above stays the
  // BASE color every role derives its default from — these are additional,
  // independent overrides layered on top of that base, one per role.
  nameColor?:       string;
  handleColor?:     string;
  descriptorColor?: string;
  locationColor?:   string;
  bioColor?:        string;
  aboutColor?:      string;
  viewsColor?:      string;
  linksIconColor?:  string;
  /** Contact Links icons at rest, 0-1 (hover = 1). Absent = CONTACT_LINK_ICON_OPACITY. */
  linksIconOpacity?: number;
  // Stage FASE 1: first version of per-block visual overrides — background/
  // textColor/iconColor/radius ONLY (deliberately no padding/border/size —
  // those change the box computeBlockLayout() measures, see blockStyle.ts's
  // header). Absent per-block or per-field = inherits ProfileCard's own
  // look exactly as before this stage.
  blockStyle?:      Partial<Record<BlockStyleKey, BlockStyleOverride>>;
  // Block 1 ("apagar no borra"): editor-only stash for a block override the
  // user switched OFF ("Personalizar este bloque"), restored when switched
  // back ON — same idea as CardEffects.paused, as a sibling field because
  // blockStyle doesn't live in effects. Nothing renders from it:
  // resolveBlockStyle (blockStyle.ts) only reads `blockStyle[key]`.
  blockStylePaused?: Partial<Record<BlockStyleKey, BlockStyleOverride>>;
  // Style
  bgColor:         string;
  bgImage:         string;
  bgMode?:         "cover" | "repeat";
  borderRadius:    number;
  opacity:         number;
  variant?:        ProfileCardVariant;
  accentColor?:    string;
  glowIntensity?:  number;
  glowColor?:      string;
  borderColor?:    string;
  borderWidth?:    number;
  bgOverlayOpacity?: number;
  // Layout mode
  layout?:         "vertical" | "horizontal" | "free";
  // State
  locked?:         boolean;
  isPublic?:       boolean;
  // Stack
  stackId?:        string;
  isStackAnchor?:  boolean;
  // Effects
  effects?:        CardEffects;
};

// ── Module cards ─────────────────────────────────────────────────────────────

export type SocialCardData = {
  id:            string;
  x:             number;
  y:             number;
  w:             number;
  h:             number;
  zIndex:        number;
  layer:         0 | 1 | 2;
  depth:         number;
  rotation:      number;
  locked?:       boolean;
  isPublic?:     boolean;
  stackId?:      string;
  socialLinks:   SocialLink[];
  bgColor?:      string;
  bgImage?:      string;
  bgMode?:       "cover" | "repeat";
  borderRadius?: number;
  opacity?:      number;
  variant?:      ProfileCardVariant;
  borderColor?:  string;
  borderWidth?:  number;
  glowColor?:    string;
  glowIntensity?: number;
  textColor?:    string;
  iconSize?:     number;
  effects?:      CardEffects;
};

export type MusicCardData = {
  id:            string;
  x:             number;
  y:             number;
  w:             number;
  h:             number;
  zIndex:        number;
  layer:         0 | 1 | 2;
  depth:         number;
  rotation:      number;
  locked?:       boolean;
  isPublic?:     boolean;
  stackId?:      string;
  // Legacy link-preview fields (Spotify/YouTube/SoundCloud URL + a "mood"
  // caption, never a real player) — kept for backward compat with any
  // pre-existing data, no longer written by MusicCardWidget.tsx.
  musicUrl?:     string;
  mood?:         string;
  // Stage "Product closeout" — Music as an independent canvas element
  // (moved out of ProfileCard's internal composition; see ProfileCard.tsx's
  // FASE history). Same shape as MusicBlockData's own fields, self-hosted
  // audio only — MusicCardWidget.tsx renders these via the exact same
  // ProfileMusicPlayer.tsx component ProfileCard used to.
  audioUrl?:     string;
  title?:        string;
  artist?:       string;
  volume?:       number;
  bgColor?:      string;
  bgImage?:      string;
  bgMode?:       "cover" | "repeat";
  borderRadius?: number;
  opacity?:      number;
  variant?:      ProfileCardVariant;
  borderColor?:  string;
  borderWidth?:  number;
  glowColor?:    string;
  glowIntensity?: number;
  textColor?:    string;
  textSize?:     number;
  font?:         TextFont;
  effects?:      CardEffects;
};

export type LinksCardData = {
  id:            string;
  x:             number;
  y:             number;
  w:             number;
  h:             number;
  zIndex:        number;
  layer:         0 | 1 | 2;
  depth:         number;
  rotation:      number;
  locked?:       boolean;
  isPublic?:     boolean;
  stackId?:      string;
  links:         ProfileLink[];
  bgColor?:      string;
  bgImage?:      string;
  bgMode?:       "cover" | "repeat";
  borderRadius?: number;
  opacity?:      number;
  variant?:      ProfileCardVariant;
  borderColor?:  string;
  borderWidth?:  number;
  glowColor?:    string;
  glowIntensity?: number;
  textColor?:    string;
  textSize?:     number;
  font?:         TextFont;
  iconSize?:     number;
  iconGap?:      number;
  iconOrientation?: "horizontal" | "vertical";
  displayMode?:  "icons" | "icons-text";
  effects?:      CardEffects;
};

// ── Stats module ─────────────────────────────────────────────────────────────

export type StatBlock = {
  id:      string;
  label?:  string;
  visible: boolean;
};

export type StatsCardData = {
  id:            string;
  x:             number;
  y:             number;
  w:             number;
  h:             number;
  zIndex:        number;
  layer:         0 | 1 | 2;
  depth:         number;
  rotation:      number;
  locked?:       boolean;
  isPublic?:     boolean;
  stackId?:      string;
  stats?:        StatBlock[];
  displayLayout?: "grid" | "list" | "compact";
  bgColor?:      string;
  bgImage?:      string;
  bgMode?:       "cover" | "repeat";
  borderRadius?: number;
  opacity?:      number;
  borderColor?:  string;
  borderWidth?:  number;
  glowColor?:    string;
  glowIntensity?: number;
  textColor?:    string;
  textSize?:     number;
  font?:         TextFont;
  effects?:      CardEffects;
};

// ── Guestbook ────────────────────────────────────────────────────────────────

export type GuestbookMessage = {
  id:            string;
  profile_id:    string;
  author_id:     string | null;
  author_name:   string;
  author_avatar: string;
  message:       string;
  anonymous:     boolean;
  created_at:    string;
};

export type GuestbookPreset = "default" | "notebook" | "ambient" | "minimal" | "old-internet" | "sticky";

export type GuestbookCardData = {
  id:            string;
  x:             number;
  y:             number;
  w:             number;
  h:             number;
  zIndex:        number;
  layer:         0 | 1 | 2;
  depth:         number;
  rotation:      number;
  locked?:       boolean;
  isPublic?:     boolean;
  stackId?:      string;
  preset?:       GuestbookPreset;
  bgColor?:      string;
  bgImage?:      string;
  bgMode?:       "cover" | "repeat";
  borderRadius?: number;
  opacity?:      number;
  blur?:         number;
  brightness?:   number;
};

// ── Card Effects System ───────────────────────────────────────────────────────

/** Color sets shared by the card effects (fxPalette.ts). "card" = the card's own colors. */
export type FxPaletteId = "rainbow" | "pastel" | "gold" | "silver" | "fire" | "ice" | "neon" | "card" | "custom";

export type CardEffects = {
  bg?: {
    color?: string;
    image?: string;
    imageMode?: "cover" | "repeat";
    opacity?: number;   // 0–1
    blur?: number;      // 0–20 backdrop blur px
    glass?: boolean;
  };
  border?: {
    color?: string;
    width?: number;     // 0–6px
    radius?: number;    // 0–60px
    opacity?: number;   // 0–1
  };
  glow?: {
    color?: string;
    intensity?: number; // 0–1
    inner?: boolean;
    outer?: boolean;
    // Stage FASE 1: independent radius — absent falls back to the original
    // intensity*30 formula (CardLayers.tsx), same visual result as before
    // this field existed. See CardLayers.tsx's glow layer for the exact math.
    radius?: number; // px
    // Stage FASE 3: "border animation" in the UI (ProfileEffectsMenu's
    // "Borde" section) — pulses this same glow's opacity via
    // cardMotion.ts's shared keyframe. Reuses the glow the user already
    // configured rather than introducing a second glow concept; a pulse
    // with no visible glow underneath (intensity 0, outer/inner both off)
    // is an accepted no-op, not a bug.
    animation?: GlowPulseAnimation;
  };
  shadow?: {
    color?: string;
    intensity?: number; // 0–1
    // Stage FASE 1: independent from `intensity` — each absent field falls
    // back to the original intensity-derived formula (blur = intensity*40,
    // offsetY = intensity*8, offsetX = 0, opacity = 1 if color is explicit
    // else the 0.5 baked into the old "rgba(0,0,0,0.5)" default). See
    // CardLayers.tsx's shadow layer.
    blur?:    number; // px
    offsetX?: number; // px
    offsetY?: number; // px
    opacity?: number; // 0–1
  };
  // Stage FASE 1: per-text-effect infrastructure (shadow/glow/stroke/blur on
  // the TEXT itself, distinct from the card-level shadow/glow above).
  // Card-wide — applies uniformly to every text role. See textEffects.ts.
  text?: TextEffects;
  // Stage FASE 3: per-role gradient/shimmer — see RoleTextEffect's header
  // for why this is a separate field from `text` above rather than folded
  // into it.
  textRoles?: Partial<Record<TextRole, RoleTextEffect>>;
  // Stage FASE 2: PFP-specific border/shadow/glow — same shape as the
  // card-level fields above, deliberately separate (the avatar is a single
  // div, not the multi-layer CardLayers.tsx stack, so it resolves these
  // directly in ProfileCard.tsx rather than through CardLayers). Absent =
  // the exact variant-derived border/shadow ProfileCard.tsx already
  // hardcoded before this stage (see its avatarBorder/avatarShadow).
  pfp?: {
    border?: { color?: string; width?: number; opacity?: number };
    shadow?: { color?: string; intensity?: number };
    // Stage FASE 3: same GlowPulseAnimation as the card-level glow above —
    // same shared keyframe (cardMotion.ts), independent instance (its own
    // speed, its own element).
    glow?:   { color?: string; intensity?: number; radius?: number; animation?: GlowPulseAnimation };
  };
  gradient?: {
    from: string;
    to: string;
    angle: number;
    opacity: number;
  };
  interactions?: {
    tilt3d?: boolean;
    tiltIntensity?: number;
    spotlight?: boolean;
    spotlightColor?: string;
    spotlightSize?: number;
    // Stage FASE 3: previously dead (Toggle existed in 5 menus, nothing
    // ever read these) — now implemented via useCardInteractions.ts's
    // onMouseEnter + CardLayers.tsx's `--hover-glow`/`--hover-scale` CSS
    // vars, each on its OWN nested layer/wrapper so neither fights tilt's
    // transform or floating's animation (same nesting principle FASE 1
    // used to fix that exact coupling — see CardLayers.tsx). hoverScale's
    // presence (not a separate boolean) is what enables it, matching the
    // rest of this codebase's "absence = off" contract; 1 is a no-op too.
    hoverGlow?: boolean;
    hoverScale?: number; // target scale on hover, e.g. 1.05 — absent/1 = off
  };
  animations?: {
    floating?: boolean;
    floatHeight?: number;
    floatSpeed?: number;
  };
  // Stage "Product closeout": analog/retro screen effects, each fully
  // independent (own toggle, own layer in CardLayers.tsx, own opacity/
  // intensity) — CSS/SVG-data-URI only, no canvas, no heavy libraries. The
  // noise texture reuses the exact SVG feTurbulence technique already used
  // elsewhere in this codebase (GuestbookWidget.tsx/MobilePublicCanvas.tsx's
  // static grain overlay) — same approach, now parametrized and toggleable.
  retro?: {
    scanlines?: { enabled: boolean; intensity?: number };        // 0-1
    noise?:     { enabled: boolean; intensity?: number };        // 0-1 (VHS/analog grain)
    flicker?:   { enabled: boolean; intensity?: number; speed?: number };
    chromaticAberration?: { enabled: boolean; intensity?: number }; // 0-1, subtle RGB offset
  };
  // Collectible-card effects (2026-11-04, cardFoil.ts): a foil sheen and a
  // glare that follow the light (cursor / finger / gyroscope), and the
  // card's entrance on the public profile. Absent = off (entrance absent =
  // the profile's default reveal).
  holo?: {
    enabled: boolean;
    /** Real finishes (2026-11-04 evening). Older saved values ("glitter",
     * "metal", "galaxy") map to the closest one (cardFoil › holoStyleOf). */
    style?: "rays" | "rainbow" | "etched" | "gold" | "cracked" | "refractor" | "mojo" | "stars" | "mosaic" | "plain" | "glitter" | "metal" | "galaxy";
    intensity?: number;          // 0-1
    /** "card" = over everything (default) · "bg" = under the content ·
     * "photo" = only the photo · "border" = only the border ring. */
    scope?: "card" | "bg" | "photo" | "border";
    /** Slow drift when nobody moves the light (default on). */
    idle?: boolean;
    /** Colors (2026-11-11, fxPalette.ts). Absent = the finish's own. */
    palette?: FxPaletteId;
    colors?: string[];           // "custom": 2–4 colors
    /** Pattern size, 0.5–2 (default 1). */
    scale?: number;
    /** Degrees added to the finish's own direction. */
    angle?: number;
  };
  glare?: {
    enabled: boolean; intensity?: number; size?: number; // 0-1 each
    /** Absent = both (as before 2026-11-11). */
    shape?: "spot" | "streak";
    color?: string;
  };
  /** Glitter: little sparkles twinkling over the texts (or the whole card /
   * its border — `scope`). `color` is the pre-palette setting. */
  glitter?: {
    enabled: boolean; color?: "white" | "gold" | "pink" | "rainbow"; amount?: number; size?: number;
    palette?: FxPaletteId; colors?: string[];
    scope?: "text" | "card" | "border";
  };
  /** Strass: rhinestones around the border, lit where the light passes. */
  strass?: {
    enabled: boolean; color?: "crystal" | "pink" | "gold" | "rainbow"; size?: number; gap?: number;
    palette?: FxPaletteId; colors?: string[];
    shape?: "round" | "heart" | "star";
  };
  // 2026-11-11 (user-approved set): new card effects. Absent = off.
  /** Canto metálico: a beveled metal rim that catches the light. */
  edge?: { enabled: boolean; metal?: "gold" | "silver" | "chrome" | "rose" | "custom"; color?: string; width?: number };
  /** Aura: a soft halo of color behind the card. */
  aura?: { enabled: boolean; palette?: FxPaletteId; colors?: string[]; intensity?: number; size?: number; pulse?: boolean; spin?: boolean };
  /** Polvo de estrellas: fine particles drifting over (or behind) the card. */
  dust?: { enabled: boolean; palette?: FxPaletteId; colors?: string[]; amount?: number; size?: number; speed?: number; layer?: "front" | "back" };
  /** Foto con profundidad: the photo shifts a little against the card. */
  depth?: { enabled: boolean; amount?: number };
  /** Card animations (not the entrance): what the card does while it is on
   * screen (`breathe` … `borderRun`) or when it is tapped (`ripple` … `spin`). */
  motion?: {
    breathe?:   { enabled: boolean; amount?: number; speed?: number };
    sway?:      { enabled: boolean; amount?: number; speed?: number };
    heartbeat?: { enabled: boolean; amount?: number; speed?: number };
    sweep?:     { enabled: boolean; interval?: number; color?: string };
    borderRun?: { enabled: boolean; speed?: number; width?: number; palette?: FxPaletteId; colors?: string[] };
    ripple?:    { enabled: boolean; color?: string };
    jelly?:     { enabled: boolean; amount?: number };
    spin?:      { enabled: boolean };
  };
  entrance?: {
    enabled?: boolean;
    style?: "fade" | "rise" | "pop" | "flip" | "drop" | "spin";
    duration?: number;           // s
    /** A light sweep across the card once it has entered. */
    shine?: boolean;
  };
  opacity?: number;
  padding?: number;
  // Block 1 ("apagar no borra"): editor-only stash of effects the user
  // toggled OFF, kept at the same path they had in the active tree so
  // toggling back ON restores the exact previous config. No renderer reads
  // this (it rides along harmlessly through getProfileCardEffects()'s
  // `...card.effects` spread) — see effectPause.ts for the helpers and the
  // never-in-both invariant.
  paused?: Omit<CardEffects, "paused">;
};

// ── Space-level identity settings ────────────────────────────────────────────

export type SpaceMusic = {
  url:   string;   // Supabase public URL for MP3
  name?: string;   // display filename
};

export type SpaceCursor = {
  url: string;     // Supabase public URL for PNG cursor
};

export type SpaceFont = {
  name:   string;
  url:    string;
  format: "woff2" | "woff" | "ttf" | "otf";
};

// ── Shared-widget overlay (MY LAND: Desktop/Mobile unification) ─────────────
//
// "space" stays the source of truth for shared-widget content
// (profiles/guestbooks/socialCards/musicCards/linksCards/statsCards/galleries).
// "space_mobile" stores only an overlay on top of that content: which shared
// widgets are hidden in that view, and per-view placement overrides.

export type SharedWidgetKind =
  | "profile" | "guestbook" | "social" | "music" | "links" | "stats" | "gallery";

export type Placement = {
  x:        number;
  y:        number;
  w:        number;
  h:        number;
  zIndex:   number;
  layer:    0 | 1 | 2;
  depth:    number;
  rotation: number;
  locked?:        boolean;
  stackId?:       string;
  isStackAnchor?: boolean;
};

export const PLACEMENT_FIELDS = [
  "x", "y", "w", "h", "zIndex", "layer", "depth", "rotation",
  "locked", "stackId", "isStackAnchor",
] as const satisfies readonly (keyof Placement)[];

// ids of shared widgets hidden in a given view, keyed by widget kind
export type HiddenMap = Partial<Record<SharedWidgetKind, string[]>>;

// per-view placement overrides for shared widgets, keyed by widget kind then id
export type PlacementMap = Partial<Record<SharedWidgetKind, Record<string, Placement>>>;

// ── Canvas state ─────────────────────────────────────────────────────────────

export type CanvasState = {
  cards:        CanvasCard[];
  images:       CanvasImage[];
  texts:        CanvasText[];
  galleries:    CanvasGallery[];
  profiles:     ProfileCardData[];
  medias:       CanvasMedia[];
  guestbooks:   GuestbookCardData[];
  socialCards:  SocialCardData[];
  musicCards:   MusicCardData[];
  linksCards:   LinksCardData[];
  statsCards:   StatsCardData[];
  bgColor:      string;
  wallpaper:    string;
  wallpaperBlur?:       number;
  wallpaperBrightness?: number;
  wallpaperVignette?:   number;
  spaceMusic?:  SpaceMusic;
  spaceFont?:   SpaceFont;
  spaceCursor?: SpaceCursor;
  // Shared-widget overlay (see above). Optional/additive — absent on existing rows.
  hidden?:      HiddenMap;
  placements?:  PlacementMap;
};

export type ElementType =
  | "card" | "image" | "text" | "gallery"
  | "profile" | "media" | "guestbook"
  | "social" | "music" | "links" | "stats";

export type CanvasElement =
  | (CanvasCard          & { elementType: "card" })
  | (CanvasImage         & { elementType: "image" })
  | (CanvasText          & { elementType: "text" })
  | (CanvasGallery       & { elementType: "gallery" })
  | (ProfileCardData     & { elementType: "profile" })
  | (CanvasMedia         & { elementType: "media" })
  | (GuestbookCardData   & { elementType: "guestbook" })
  | (SocialCardData      & { elementType: "social" })
  | (MusicCardData       & { elementType: "music" })
  | (LinksCardData       & { elementType: "links" })
  | (StatsCardData       & { elementType: "stats" });

export type PublishState = "idle" | "pending" | "publishing" | "success";

export type PresenceState = "ACTIVE NOW" | "EDITING SPACE" | "AWAY" | "OFFLINE";

/** The note box's look — notes were removed 2026-11-25; kept only for saved data. */
export interface NoteBoxStyle {
  /** Legacy (first day): one size factor; replaced by w / h, no longer drawn. */
  scale?: number;
  /** Width / height factors, 0.85–1.15: the size changes only a little. */
  w?: number;
  h?: number;
  /** Separación: px between the box and the card's top edge, 8–80. */
  gap?: number;
  bg?: string;
  /** 0.2–1: below 1 the box turns to frosted glass. */
  opacity?: number;
  radius?: number;
  font?: string;
  fontSize?: number;
  color?: string;
  /** Visitors see how many people saw the note. */
  showViews?: boolean;
  /** "Ocultar nota" (2026-11-17): the profile never shows the box (nor the
   * favorites bar the note); in the editor it stays as a faint ghost so the
   * owner can reach its gear and turn it back on. */
  hidden?: boolean;
}

/** Comentarios (2026-11-17) → Muro (2026-11-25): the look of the wall (the
 * back of the card). Unset fields follow the card itself (its background,
 * corners and text color). */
export type WallButtonIcon = "feed" | "stack" | "bubble" | "pencil";
export interface CommentsBoxStyle {
  /** The owner turned the wall off: no flip button, no wall. */
  hidden?: boolean;
  /** Background of the back: the card's, or its own (card.wallEffects.bg / gradient). */
  bgMode?: "card" | "own";
  /** Effects of the back: the card's, none, or its own (card.wallEffects). */
  fxMode?: "card" | "none" | "own";
  /** Own wall background (else the card's: color, gradient, image). */
  bg?: string;
  bgImage?: string;
  /** The wall's own font (its names, times, tabs). */
  font?: string;
  /** false = the back without the card's effects (border, glow, holo, retro, motion…). */
  fx?: boolean;
  /** The button on the card that turns it (a block of the free engine:
   * wallAnchorX/Y): size, color, its icon or the owner's own image, shape. */
  button?: { size?: number; color?: string; icon?: WallButtonIcon; image?: string; shape?: "circle" | "none" };
  /** 0.3–1: below 1 the panel turns to frosted glass. */
  opacity?: number;
  radius?: number;
  color?: string;
  /** The send button and the owner's hearts. */
  accent?: string;
}
