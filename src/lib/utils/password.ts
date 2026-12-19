/**
 * Passwords that appear in this public repository (the demo-account seed scripts).
 * Anyone can read them, so they must never unlock an account, even if a stored
 * hash matches, and nobody may register with them.
 */
const PUBLISHED_PASSWORDS = new Set(['Password@123', 'Forum@2024!'])

export function isPublishedPassword(password: string): boolean {
  return PUBLISHED_PASSWORDS.has(password)
}
