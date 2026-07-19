import { CATEGORY_CONFIG } from "../lib/categoryConfig";

export function parseVoiceInput(text: string): { amount: number | null; category: string | null } {
  const lower = text.toLowerCase();
  
  // extract number (handles both digits and spoken numbers via a word-to-number map for common cases)
  const numberMatch = lower.match(/\d+/);
  let amount = numberMatch ? parseInt(numberMatch[0]) : null;
  
  // fallback: basic spoken-number parsing for common amounts
  if (!amount) {
    const wordNumbers: Record<string, number> = {
      'hundred': 100, 
      'two hundred': 200, 
      'three hundred': 300,
      'four hundred': 400,
      'five hundred': 500,
      'six hundred': 600,
      'seven hundred': 700,
      'eight hundred': 800,
      'nine hundred': 900,
      'fifty': 50, 
      'thousand': 1000,
      'one thousand': 1000,
      'two thousand': 2000,
      'five thousand': 5000,
    };
    // Sort by length descending to match longer phrases first
    const sortedWords = Object.keys(wordNumbers).sort((a, b) => b.length - a.length);
    for (const word of sortedWords) {
      if (lower.includes(word)) { 
        amount = wordNumbers[word]; 
        break; 
      }
    }
  }
  
  // match against existing category names (case-insensitive substring match)
  const category = Object.keys(CATEGORY_CONFIG).find(cat => lower.includes(cat.toLowerCase())) || null;
  
  return { amount, category };
}
