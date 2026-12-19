export type PasswordStrengthLevel = "weak" | "fair" | "good" | "strong";

export interface PasswordStrength {
  score: 0 | 1 | 2 | 3 | 4;
  level: PasswordStrengthLevel | null;
}

/**
 * Advisory strength estimate (0–4). Backend validation requires at least
 * 8 characters with one letter and one number; strength never replaces it.
 */
export function getPasswordStrength(password: string): PasswordStrength {
  if (password.length === 0) {
    return { score: 0, level: null };
  }
  const checks = [
    password.length >= 8,
    /[A-Za-z]/.test(password) && /\d/.test(password),
    password.length >= 12,
    (/[a-z]/.test(password) && /[A-Z]/.test(password)) || /[^A-Za-z0-9]/.test(password),
  ];
  const matched = checks.filter(Boolean).length;
  const score = Math.min(4, Math.max(1, matched)) as 1 | 2 | 3 | 4;
  const level: PasswordStrengthLevel =
    score === 1 ? "weak" : score === 2 ? "fair" : score === 3 ? "good" : "strong";
  return { score, level };
}
