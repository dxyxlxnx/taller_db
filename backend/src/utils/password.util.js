import { randomInt } from 'node:crypto';

const UPPERCASE = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const LOWERCASE = 'abcdefghijkmnpqrstuvwxyz';
const DIGITS = '23456789';
const SYMBOLS = '*#@!';
const ALL_CHARACTERS = UPPERCASE + LOWERCASE + DIGITS + SYMBOLS;

/**
 * Generates a cryptographically secure random password containing at least
 * one uppercase letter, one lowercase letter, one digit, and one symbol.
 * Ambiguous characters (0, O, 1, l, I) are excluded for readability.
 *
 * @param {number} [length=10] - Desired password length (minimum 8).
 * @returns {string} Generated plain-text password.
 */
export const generateTemporaryPassword = (length = 10) => {
  const targetLength = Math.max(length, 8);

  const chars = [
    UPPERCASE[randomInt(UPPERCASE.length)],
    LOWERCASE[randomInt(LOWERCASE.length)],
    DIGITS[randomInt(DIGITS.length)],
    SYMBOLS[randomInt(SYMBOLS.length)],
  ];

  for (let i = chars.length; i < targetLength; i += 1) {
    chars.push(ALL_CHARACTERS[randomInt(ALL_CHARACTERS.length)]);
  }

  // Fisher-Yates shuffle using CSPRNG
  for (let i = chars.length - 1; i > 0; i -= 1) {
    const j = randomInt(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }

  return chars.join('');
};
