/** Ids unique across tabs and devices without asking anyone: random, short, URL-safe. */
const ALPHABET = '0123456789abcdefghijklmnopqrstuvwxyz';

export function newId(length = 10, random = Math.random): string {
  let id = '';
  for (let i = 0; i < length; i++) id += ALPHABET[Math.floor(random() * ALPHABET.length)];
  return id;
}
