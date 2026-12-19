export const QUOTES = [
  ["You have a right to your work, but never to its fruits.", "Bhagavad Gita 2.47"],
  ["Learn thoroughly what you learn, then live by it.", "Thiruvalluvar, Kural 391"],
  ["A journey of a thousand miles begins with a single step.", "Laozi"],
  ["It is not that we have a short time to live, but that we waste much of it.", "Seneca"],
  ["Arise, awake, and stop not till the goal is reached.", "Swami Vivekananda"],
  ["One subject, fully, then the next.", "Lampwick"],
  ["Tired is a reason to rest, not a reason to quit.", "Lampwick"],
  ["Today's pages are tomorrow's answers.", "Lampwick"],
];

export const WORDS = [
  ["Probity", "Strong moral principles; honesty and decency (useful for GS 4)."],
  ["Subsidiarity", "Decisions should be taken at the lowest level able to take them well."],
  ["Fiduciary", "Relating to trust, especially when acting on another's behalf."],
  ["Plebiscite", "A direct vote by the people on one question."],
  ["Ameliorate", "To make something bad better."],
  ["Equanimity", "Calmness and composure under strain."],
  ["Obfuscate", "To make something unclear on purpose."],
  ["Egalitarian", "Believing all people deserve equal rights and opportunities."],
  ["Perspicacious", "Quick to notice and understand things."],
  ["Anachronism", "Something that belongs to a different time."],
];

export const FACTS = [
  "Article 17 of the Constitution abolishes untouchability.",
  "The 42nd Amendment (1976) added 'Socialist', 'Secular' and 'Integrity' to the Preamble.",
  "Article 280 provides for the Finance Commission.",
  "Article 324 vests the conduct of elections in the Election Commission.",
  "The 61st Amendment lowered the voting age from 21 to 18.",
  "The 73rd Amendment gave Panchayati Raj institutions constitutional status.",
  "Article 110 defines a Money Bill.",
  "The Reserve Bank of India began operations in 1935.",
  "The Tropic of Cancer passes through eight Indian states.",
  "B. R. Ambedkar called Article 32 the heart and soul of the Constitution.",
];

/** Changes once a day, not on every redraw. */
export const ofTheDay = <T>(list: T[], now: number): T => list[Math.floor(now / 86_400_000) % list.length];
