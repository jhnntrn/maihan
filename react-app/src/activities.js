// What a couple did on the day. Each type puts a small cluster of stickers
// around the card's edges, and many add a light pattern or garland behind it.
// Mood still sets the card color.
//
// stickers: the first one is the big "hero" sticker on the top corner, the
// rest are scattered on the other edges.
// garland: an optional row of little things hanging along the top edge.
export const ACTIVITY_GROUPS = [
  { id: "dates", label: "Dates" },
  { id: "away", label: "Going places" },
  { id: "days", label: "Special days" },
  { id: "holidays", label: "Holidays" },
  { id: "everyday", label: "Everyday" },
];

export const ACTIVITIES = [
  // Dates
  { id: "casual-date", group: "dates", label: "Casual date", emoji: "☕", stickers: ["☕", "🥐", "💕"] },
  { id: "dinner-date", group: "dates", label: "Dinner date", emoji: "🍽️", stickers: ["🍽️", "🕯️", "🍷", "💗"] },
  { id: "movie", group: "dates", label: "Movie night", emoji: "🎬", stickers: ["🎬", "🍿", "🎟️", "⭐"] },
  { id: "concert", group: "dates", label: "Concert", emoji: "🎤", stickers: ["🎤", "🎶", "🎸", "✨"] },
  { id: "picnic", group: "dates", label: "Picnic", emoji: "🧺", stickers: ["🧺", "🍓", "🌼", "🦋"] },
  { id: "festival", group: "dates", label: "Festival & fair", emoji: "🎡", stickers: ["🎡", "🎈", "🍭", "🎪"] },
  { id: "photobooth", group: "dates", label: "Photo booth", emoji: "📸", stickers: ["📸", "🎀", "💖", "✌️"] },

  // Going places
  { id: "trip", group: "away", label: "Trip", emoji: "✈️", stickers: ["✈️", "🧳", "🗺️", "📍"] },
  { id: "beach", group: "away", label: "Beach", emoji: "🏖️", stickers: ["🏖️", "🐚", "🌊", "🦀"] },
  { id: "road-trip", group: "away", label: "Road trip", emoji: "🛵", stickers: ["🛵", "🗺️", "⛽", "🌅"] },
  { id: "outdoors", group: "away", label: "Hike & outdoors", emoji: "⛰️", stickers: ["⛰️", "🌲", "🌿", "☀️"] },

  // Special days
  { id: "birthday", group: "days", label: "Birthday", emoji: "🎂", stickers: ["🎂", "🎈", "🎉", "🎁"] },
  { id: "anniversary", group: "days", label: "Anniversary", emoji: "💍", stickers: ["💍", "💐", "🥂", "💞"] },
  { id: "gift", group: "days", label: "Gift", emoji: "🎁", stickers: ["🎁", "🎀", "💌"] },
  { id: "first", group: "days", label: "A first", emoji: "✨", stickers: ["✨", "🌟", "💫"] },

  // Holidays
  { id: "tet", group: "holidays", label: "Tết", emoji: "🧧", stickers: ["🧧", "🌸", "🍊", "🎆"], garland: "🏮" },
  { id: "valentine", group: "holidays", label: "Valentine's", emoji: "💘", stickers: ["💘", "🌹", "🍫", "💌"], garland: "♥" },
  { id: "womens-day", group: "holidays", label: "8/3 & 20/10", emoji: "💐", stickers: ["💐", "🌷", "🎀", "💝"] },
  { id: "mid-autumn", group: "holidays", label: "Trung Thu", emoji: "🥮", stickers: ["🥮", "🌕", "🐇", "🍵"], garland: "🏮" },
  { id: "halloween", group: "holidays", label: "Halloween", emoji: "🎃", stickers: ["🎃", "👻", "🦇", "🍬"] },
  { id: "christmas", group: "holidays", label: "Christmas", emoji: "🎄", stickers: ["🎄", "🎅", "⛄", "🎁"], garland: "●" },
  { id: "new-year", group: "holidays", label: "New Year's Eve", emoji: "🎆", stickers: ["🎆", "🥂", "🎇", "✨"] },
  { id: "holiday", group: "holidays", label: "Other holiday", emoji: "🎊", stickers: ["🎊", "🎉", "✨"] },

  // Everyday
  { id: "home", group: "everyday", label: "Cooking at home", emoji: "🍳", stickers: ["🍳", "🥢", "🍜"] },
  { id: "games", group: "everyday", label: "Games", emoji: "🎮", stickers: ["🎮", "👾", "🏆"] },
  { id: "sports", group: "everyday", label: "Gym & sports", emoji: "🏸", stickers: ["🏸", "💪", "🥤"] },
  { id: "shopping", group: "everyday", label: "Shopping", emoji: "🛍️", stickers: ["🛍️", "👗", "💳"] },
  { id: "study", group: "everyday", label: "School & study", emoji: "📚", stickers: ["📚", "✏️", "📝"] },
  { id: "family", group: "everyday", label: "Family & friends", emoji: "👨‍👩‍👧", stickers: ["👨‍👩‍👧", "🏠", "🍲"] },
];

const BY_ID = new Map(ACTIVITIES.map((activity) => [activity.id, activity]));

export function activityFor(event) {
  return BY_ID.get(event?.activity) || null;
}
