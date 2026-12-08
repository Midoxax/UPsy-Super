/**
 * Whether two person names are the same, ignoring case, accents, word order
 * and one-letter initials ("Benali Salma" = "salma BENALI", "Hélène" =
 * "Helene"). Works for Latin and Arabic script.
 */
export function sameName(a: string, b: string): boolean {
  const norm = (s: string) =>
    s
      .normalize("NFD")
      .replace(/\p{M}/gu, "")
      .toLowerCase()
      .split(/[^\p{L}]+/u)
      .filter((w) => w.length > 1)
      .sort()
      .join(" ");
  const x = norm(a);
  return x !== "" && x === norm(b);
}
