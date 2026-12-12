/** What Deedee Gifts ships. id is stored on products (lowercase); label and emoji are for display. */
export const CATEGORIES: { id: string; label: string; emoji: string; examples: string }[] = [
  { id: 'flowers', label: 'Flowers', emoji: '💐', examples: 'Bouquets, roses, arrangements' },
  { id: 'valentine-women', label: "Women's Valentine Packages", emoji: '🌹', examples: 'Gift sets for her' },
  { id: 'valentine-men', label: "Men's Valentine Packages", emoji: '🎁', examples: 'Gift sets for him' },
  { id: 'custom', label: 'Customized Gifts', emoji: '✨', examples: 'Mugs, shirts, personalised prints' },
  { id: 'jewelry', label: 'Jewelry', emoji: '💍', examples: 'Chains, rings, watches' },
  { id: 'books', label: 'Books', emoji: '📚', examples: 'Personal and story books' },
  { id: 'car-keys', label: 'Car Keys', emoji: '🔑', examples: 'Car key gift boxes' },
  { id: 'food', label: 'Food and Drinks', emoji: '🍔', examples: 'Meals, chocolates, cakes, drinks' },
  { id: 'letters', label: 'Letters and Documents', emoji: '💌', examples: 'Love letters, postcards, documents' },
  { id: 'fashion', label: 'Clothes and Fashion', emoji: '👗', examples: 'Sneakers, caps, polos, suits, pajamas, bathrobes' },
  { id: 'electronics', label: 'Electronics', emoji: '📱', examples: 'Clippers, drones, hair dryers' },
  { id: 'more', label: 'More gifts', emoji: '🎀', examples: 'Eyeglasses, boots, consignment boxes' },
];
export const CAT_LABEL: Record<string, string> = Object.fromEntries(CATEGORIES.map((c) => [c.id, c.label]));
export const catLabel = (id: string) => CAT_LABEL[id] ?? id.charAt(0).toUpperCase() + id.slice(1);
