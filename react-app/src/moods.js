// The mood of an event picks its card color. Events without a mood keep the
// per-month colors they had before. `tint` drives the card, list and preview.
export const MOODS = [
  { id: "romantic", label: "Romantic", emoji: "💗", tint: "#ff7fb4" },
  { id: "happy", label: "Happy & fun", emoji: "😄", tint: "#ffcf4d" },
  { id: "celebration", label: "Celebration", emoji: "🎉", tint: "#ff9a5c" },
  { id: "adventure", label: "Adventure", emoji: "✈️", tint: "#5fb6ee" },
  { id: "cozy", label: "Cozy", emoji: "🌿", tint: "#93c48b" },
  { id: "grateful", label: "Grateful & proud", emoji: "🥹", tint: "#e9b665" },
  { id: "missing", label: "Missing you", emoji: "🌙", tint: "#9d96e6" },
  { id: "growing", label: "Growing", emoji: "🌱", tint: "#5fcf86" },
  { id: "bittersweet", label: "Bittersweet", emoji: "🌤️", tint: "#d1a28f" },
  { id: "sad", label: "Sad", emoji: "🌧️", tint: "#8fa6bf" },
  { id: "conflict", label: "Conflict", emoji: "⚡", tint: "#d9665f" },
  { id: "break", label: "Break", emoji: "💔", tint: "#a7949f" },
  { id: "makeup", label: "Making up", emoji: "🤝", tint: "#f08f8a" },
];

const BY_ID = new Map(MOODS.map((mood) => [mood.id, mood]));

export function moodFor(event) {
  return BY_ID.get(event?.mood) || null;
}
