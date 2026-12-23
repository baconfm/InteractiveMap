// Leaves only letters and digits per word, so that "O'Leary", "oleary" and "O’Léary" are the same.
const wordsOf = (text) => text.normalize("NFD").replace(/[\u0300-\u036f'’‘`´]/g, "").toLocaleLowerCase("en").split(/[^a-z0-9]+/).filter(Boolean);

export const searchTerm = (text) => wordsOf(text).join("");

// How well the name fits a term from searchTerm(): 0 when it starts with the term, 1 when a later word does,
// 2 when a word contains it, and Infinity when it doesn't fit. Spaces and hyphens make no difference.
export function matchRank(name, term) {
  const words = wordsOf(name);
  const start = words.findIndex((_, index) => words.slice(index).join("").startsWith(term));
  if (start >= 0) return Math.min(start, 1);
  return words.some((word) => word.includes(term)) ? 2 : Infinity;
}

export const matchesSearch = (name, term) => matchRank(name, term) < Infinity;
