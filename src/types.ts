export type DishCategory = 'mains' | 'sides' | 'snacks' | 'desserts' | 'drinks';
export type DietaryTag = 'vegan' | 'vegetarian' | 'gf' | 'spicy' | 'nuts' | 'dairy';
export type DishStatus = 'available' | 'low' | 'out';
export type OrderStatus = 'queued' | 'plating' | 'served' | 'cancelled';

export interface Dish {
  id: string;
  name: string;
  category: DishCategory;
  broughtBy: string;
  dietaryTags: DietaryTag[];
  description: string;
  status: DishStatus;
  createdByUid: string;
  createdAt: string;
  updatedAt: string;
}

export interface OrderItem {
  dishId: string;
  dishName: string;
  quantity: number;
}

export interface PlateOrder {
  id: string;
  guestName: string;
  items: OrderItem[];
  note: string;
  status: OrderStatus;
  createdAt: string;
  updatedAt: string;
}

export interface PartyConfig {
  kitchenOpen: boolean;
  pausedMessage: string;
  updatedAt: string;
}

export interface OrderReceipt {
  orderId: string;
  token: string;
}

export const CATEGORIES: { id: DishCategory; label: string; emoji: string; accent: string }[] = [
  { id: 'mains', label: 'Mains', emoji: '🍲', accent: '#FF5A2C' },
  { id: 'sides', label: 'Sides & Salads', emoji: '🥗', accent: '#57C82E' },
  { id: 'snacks', label: 'Snacks', emoji: '🥚', accent: '#FFD43B' },
  { id: 'desserts', label: 'Desserts', emoji: '🍰', accent: '#FF4FA3' },
  { id: 'drinks', label: 'Drinks', emoji: '🍷', accent: '#8A3FFC' },
];

export const DIETARY_TAGS: {
  id: DietaryTag;
  label: string;
  shortLabel: string;
  isAllergen?: boolean;
  bg: string;
  text: string;
}[] = [
  { id: 'vegan', label: 'Vegan', shortLabel: 'Vegan', bg: '#C6F68D', text: '#1A1715' },
  { id: 'vegetarian', label: 'Vegetarian', shortLabel: 'Veg', bg: '#A5F3FC', text: '#1A1715' },
  { id: 'gf', label: 'Gluten-Free', shortLabel: 'GF', bg: '#FEF08A', text: '#1A1715' },
  { id: 'spicy', label: 'Spicy', shortLabel: 'Spicy 🌶️', bg: '#FED7AA', text: '#1A1715' },
  { id: 'nuts', label: 'Contains Nuts', shortLabel: 'Nuts ⚠️', isAllergen: true, bg: '#FFCDD2', text: '#1A1715' },
  { id: 'dairy', label: 'Contains Dairy', shortLabel: 'Dairy', isAllergen: true, bg: '#E9D5FF', text: '#1A1715' },
];

export function formatRelativeTime(iso: string): string {
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return '';
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 45) return 'just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  return `${diffHr}h ${diffMin % 60}m ago`;
}
