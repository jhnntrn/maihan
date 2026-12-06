// The mood of an event picks its card color. Events without a mood keep the
// per-month colors they had before. `tint` drives the card, list and preview.
// On a card with an event type, `energy` changes how its stickers and
// decoration feel (bright, calm, low or stormy), and `sticker` joins the
// type's sticker cluster. So a sad Christmas looks different from a happy one.
export const MOODS = [
  { id: "romantic", energy: "bright", sticker: "💕", label: "Romantic", emoji: "💗", tint: "#ff7fb4" },
  { id: "happy", energy: "bright", sticker: "😆", label: "Happy & fun", emoji: "😄", tint: "#ffcf4d" },
  { id: "celebration", energy: "bright", sticker: "🥳", label: "Celebration", emoji: "🎉", tint: "#ff9a5c" },
  { id: "adventure", energy: "bright", sticker: "🧭", label: "Adventure", emoji: "✈️", tint: "#5fb6ee" },
  { id: "cozy", energy: "calm", sticker: "🧸", label: "Cozy", emoji: "🌿", tint: "#93c48b" },
  { id: "grateful", energy: "calm", sticker: "🥹", label: "Grateful & proud", emoji: "🥹", tint: "#e9b665" },
  { id: "missing", energy: "low", sticker: "🌙", label: "Missing you", emoji: "🌙", tint: "#9d96e6" },
  { id: "growing", energy: "calm", sticker: "🌱", label: "Growing", emoji: "🌱", tint: "#5fcf86" },
  { id: "bittersweet", energy: "low", sticker: "🥲", label: "Bittersweet", emoji: "🌤️", tint: "#d1a28f" },
  { id: "sad", energy: "low", sticker: "🌧️", label: "Sad", emoji: "🌧️", tint: "#8fa6bf" },
  { id: "conflict", energy: "stormy", sticker: "⚡", label: "Conflict", emoji: "⚡", tint: "#d9665f" },
  { id: "break", energy: "low", sticker: "💔", label: "Break", emoji: "💔", tint: "#a7949f" },
  { id: "makeup", energy: "calm", sticker: "🩹", label: "Making up", emoji: "🤝", tint: "#f08f8a" },
];

const BY_ID = new Map(MOODS.map((mood) => [mood.id, mood]));

export function stickersFor(activity, mood) {
  if (!activity) return [];
  return mood?.sticker ? [...activity.stickers, mood.sticker] : activity.stickers;
}

export function moodFor(event) {
  return BY_ID.get(event?.mood) || null;
}
