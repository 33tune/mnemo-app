/** Common typos in email domains → the right one (null when it looks fine). */
const EMAIL_TYPOS: Record<string, string> = {
  "gmai.com": "gmail.com", "gmial.com": "gmail.com", "gmal.com": "gmail.com", "gmil.com": "gmail.com", "gnail.com": "gmail.com",
  "gmaill.com": "gmail.com", "gamil.com": "gmail.com", "gmail.co": "gmail.com", "gmail.con": "gmail.com", "gmail.cm": "gmail.com", "gmail.om": "gmail.com",
  "hotmial.com": "hotmail.com", "hotmal.com": "hotmail.com", "hotmai.com": "hotmail.com", "hotmail.co": "hotmail.com", "hotmail.con": "hotmail.com", "hotmil.com": "hotmail.com",
  "outlok.com": "outlook.com", "outlook.co": "outlook.com", "outlook.con": "outlook.com",
  "yahooo.com": "yahoo.com", "yaho.com": "yahoo.com", "yahoo.co": "yahoo.com", "yahoo.con": "yahoo.com",
  "icloud.co": "icloud.com", "icloud.con": "icloud.com", "iclod.com": "icloud.com",
};
export function emailTypoFix(email: string): string | null {
  const m = /^([^\s@]+)@([^\s@]+)$/.exec((email || "").trim().toLowerCase());
  if (!m) return null;
  // ".con" does not exist: always ".com".
  const fix = EMAIL_TYPOS[m[2]] ?? (m[2].endsWith(".con") ? m[2].slice(0, -1) + "m" : undefined);
  return fix ? `${m[1]}@${fix}` : null;
}
