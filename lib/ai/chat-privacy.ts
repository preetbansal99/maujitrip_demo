// Shared before submission/local storage and on the server. These checks catch
// common accidental disclosures, not every kind of personal information.
const privateDetails = [
  /\b[\w.+-]{1,64}@[\w.-]+\.[a-z]{2,}\b/i,
  /\bupi(?:\s+id)?\s*(?:is\s*|[:=]\s*)?[\w.+-]+@[\w.-]+/i,
  /\b(?:otp|cvv|cvc|(?:upi|atm|card)\s*pin|aadha{1,2}r|pan|passport|card)(?:\s+(?:number|no\.?|id|code))?\s*(?:is\s*|[:=#-]\s*)?[a-z]{0,5}\d{3,}/i,
  /\b(?:password|passcode)\s*(?:(?:is\b|[:=#-])\s*\S+|(?=\S*\d)\S+)/i,
  /\b(?:gsk_|sk-or-v1-|sk-apx-?|sk-(?:proj-|svcacct-)?|gh[pousr]_|github_pat_|xox[baprs]-)[A-Za-z0-9_-]{16,}\b/i,
  /\b(?:api[ -]?key|access[ -]?token|client[ -]?secret|authorization)\s*(?:is\b|[:=])\s*(?:bearer\s+)?["']?[a-z0-9_./+=-]{12,}/i,
  /-----BEGIN (?:[A-Z0-9]+ )*PRIVATE KEY-----/,
  /\b(?:save|store|remember)\s+my\s+(?:password|card\s+number|aadhaar|otp|cvv)\b/i,
  /\b[A-Z]{5}\d{4}[A-Z]\b/i,
  /\b(?:\d[ .()-]?){9,18}\d\b/,
];

export function sensitiveTripText(text: string): boolean {
  const normalized = text.normalize("NFKC")
    .replace(/[\u200B-\u200D\uFEFF]/g, "")
    .replace(/\b(?:19|20)\d{2}[-.](?:0?[1-9]|1[0-2])[-.](?:0?[1-9]|[12]\d|3[01])\b/g, " date ");
  return privateDetails.some((pattern) => pattern.test(normalized));
}
