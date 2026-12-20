import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChefHat,
  Clock,
  Minus,
  PauseCircle,
  Plus,
  Send,
  ShoppingBag,
  Sparkles,
  Trash2,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import {
  CATEGORIES,
  DIETARY_TAGS,
  Dish,
  DishCategory,
  OrderReceipt,
  PartyConfig,
  PlateOrder,
  formatRelativeTime,
} from '../types';
import { SmileyEggDoodle } from './PotluckLogo';

const RECEIPTS_KEY = 'potluck_receipts_v1';
const GUEST_NAME_KEY = 'potluck_guest_name_v1';

interface GuestViewProps {
  dishes: Dish[];
  dishesLoading: boolean;
  partyConfig: PartyConfig;
}

type DietaryFilter = 'vegan' | 'vegetarian' | 'gf' | 'spicy' | 'nut-free' | 'dairy-free';

const GUEST_FILTERS: { id: DietaryFilter; label: string }[] = [
  { id: 'vegan', label: 'Vegan' },
  { id: 'vegetarian', label: 'Vegetarian' },
  { id: 'gf', label: 'Gluten-Free' },
  { id: 'spicy', label: 'Spicy 🌶️' },
  { id: 'nut-free', label: 'Nut-Free' },
  { id: 'dairy-free', label: 'Dairy-Free' },
];

function loadReceipts(): OrderReceipt[] {
  try {
    const raw = localStorage.getItem(RECEIPTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (r): r is OrderReceipt =>
        typeof r?.orderId === 'string' && typeof r?.token === 'string' && r.token.length === 64
    );
  } catch {
    return [];
  }
}

function saveReceipts(receipts: OrderReceipt[]) {
  try {
    localStorage.setItem(RECEIPTS_KEY, JSON.stringify(receipts.slice(0, 30)));
  } catch {
    // Ignore storage quota issues on private browsing
  }
}

export const GuestView: React.FC<GuestViewProps> = ({ dishes, dishesLoading, partyConfig }) => {
  const [selectedCategory, setSelectedCategory] = useState<'all' | DishCategory>('all');
  const [activeFilters, setActiveFilters] = useState<DietaryFilter[]>([]);
  const [plate, setPlate] = useState<Record<string, number>>({});
  const [drawerOpen, setDrawerOpen] = useState(false);

  const [guestName, setGuestName] = useState<string>(() => {
    try {
      return localStorage.getItem(GUEST_NAME_KEY) || '';
    } catch {
      return '';
    }
  });
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [justSubmittedId, setJustSubmittedId] = useState<string | null>(null);

  const [receipts, setReceipts] = useState<OrderReceipt[]>(() => loadReceipts());
  const [myOrders, setMyOrders] = useState<PlateOrder[]>([]);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [trackerError, setTrackerError] = useState<string | null>(null);

  const fetchMyOrders = useCallback(async (currentReceipts: OrderReceipt[]) => {
    if (currentReceipts.length === 0) {
      setMyOrders([]);
      return;
    }
    try {
      const res = await fetch('/api/orders/track', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ receipts: currentReceipts }),
      });
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data.orders)) {
        setMyOrders(data.orders);
      }
    } catch {
      // Quietly retry on next poll
    }
  }, []);

  useEffect(() => {
    fetchMyOrders(receipts);
  }, [receipts, fetchMyOrders]);

  const hasActiveOrder = useMemo(
    () => myOrders.some((o) => o.status === 'queued' || o.status === 'plating'),
    [myOrders]
  );

  useEffect(() => {
    if (receipts.length === 0) return;
    const intervalMs = hasActiveOrder ? 3000 : 12000;
    const timer = window.setInterval(() => {
      fetchMyOrders(receipts);
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [receipts, hasActiveOrder, fetchMyOrders]);

  // Clean out dishes from local plate if host deletes or marks them out
  useEffect(() => {
    setPlate((prev) => {
      let changed = false;
      const next: Record<string, number> = {};
      for (const [dishId, qty] of Object.entries(prev)) {
        const d = dishes.find((item) => item.id === dishId);
        if (d && d.status !== 'out' && qty > 0) {
          next[dishId] = qty;
        } else {
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [dishes]);

  const toggleFilter = (f: DietaryFilter) => {
    setActiveFilters((prev) => (prev.includes(f) ? prev.filter((x) => x !== f) : [...prev, f]));
  };

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { all: dishes.length };
    for (const c of CATEGORIES) counts[c.id] = 0;
    for (const d of dishes) {
      counts[d.category] = (counts[d.category] || 0) + 1;
    }
    return counts;
  }, [dishes]);

  const filteredDishes = useMemo(() => {
    return dishes
      .filter((dish) => {
        if (selectedCategory !== 'all' && dish.category !== selectedCategory) return false;
        for (const f of activeFilters) {
          if (f === 'nut-free' && dish.dietaryTags.includes('nuts')) return false;
          if (f === 'dairy-free' && dish.dietaryTags.includes('dairy')) return false;
          if (
            (f === 'vegan' || f === 'vegetarian' || f === 'gf' || f === 'spicy') &&
            !dish.dietaryTags.includes(f)
          ) {
            return false;
          }
        }
        return true;
      })
      .sort((a, b) => {
        // Keep available/low dishes above sold-out dishes
        const rank = (s: Dish['status']) => (s === 'available' ? 0 : s === 'low' ? 1 : 2);
        const diff = rank(a.status) - rank(b.status);
        if (diff !== 0) return diff;
        return a.name.localeCompare(b.name);
      });
  }, [dishes, selectedCategory, activeFilters]);

  const plateEntries = useMemo(() => {
    return Object.entries(plate)
      .map(([dishId, quantity]) => {
        const dish = dishes.find((d) => d.id === dishId);
        return dish ? { dish, quantity } : null;
      })
      .filter((x): x is { dish: Dish; quantity: number } => Boolean(x));
  }, [plate, dishes]);

  const totalPlateCount = useMemo(
    () => plateEntries.reduce((sum, entry) => sum + entry.quantity, 0),
    [plateEntries]
  );

  const adjustDish = (dishId: string, delta: number) => {
    setPlate((prev) => {
      const nextQty = Math.min(10, Math.max(0, (prev[dishId] || 0) + delta));
      const next = { ...prev };
      if (nextQty === 0) delete next[dishId];
      else next[dishId] = nextQty;
      return next;
    });
  };

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);

    const trimmedName = guestName.trim();
    if (!trimmedName) {
      setSubmitError('Pop your name in so Isaac & Alex know who to serve!');
      return;
    }
    if (plateEntries.length === 0) {
      setSubmitError('Add at least one dish to your plate first.');
      return;
    }

    setSubmitting(true);
    try {
      localStorage.setItem(GUEST_NAME_KEY, trimmedName);
    } catch {
      // ignore
    }

    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          guestName: trimmedName,
          note: note.trim(),
          items: plateEntries.map(({ dish, quantity }) => ({ dishId: dish.id, quantity })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setSubmitError(data?.error || 'Could not send your plate. Please try again.');
        return;
      }

      const newReceipt: OrderReceipt = { orderId: data.order.id, token: data.token };
      const updatedReceipts = [newReceipt, ...receipts];
      setReceipts(updatedReceipts);
      saveReceipts(updatedReceipts);
      setMyOrders((prev) => [data.order, ...prev]);
      setPlate({});
      setNote('');
      setDrawerOpen(false);
      setJustSubmittedId(data.order.id);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch {
      setSubmitError('Network hiccup — please check your connection and try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelOrder = async (orderId: string) => {
    const receipt = receipts.find((r) => r.orderId === orderId);
    if (!receipt) return;
    setCancellingId(orderId);
    setTrackerError(null);
    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(orderId)}/cancel`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: receipt.token }),
      });
      const data = await res.json();
      if (!res.ok) {
        setTrackerError(data?.error || 'Could not cancel this plate.');
        fetchMyOrders(receipts);
        return;
      }
      setMyOrders((prev) => prev.map((o) => (o.id === orderId ? data.order : o)));
    } catch {
      setTrackerError('Could not reach the kitchen to cancel.');
    } finally {
      setCancellingId(null);
    }
  };

  const handleDismissFinished = () => {
    const activeIds = new Set(
      myOrders.filter((o) => o.status === 'queued' || o.status === 'plating').map((o) => o.id)
    );
    const remaining = receipts.filter((r) => activeIds.has(r.orderId));
    setReceipts(remaining);
    saveReceipts(remaining);
    setMyOrders((prev) => prev.filter((o) => activeIds.has(o.id)));
  };

  return (
    <div className="space-y-6 pb-28">
      {/* Kitchen Status Strip */}
      {partyConfig.kitchenOpen ? (
        <div className="zine-card-soft bg-[#E8FCD9] px-4 py-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-3 w-3 rounded-full bg-[#57C82E] border border-[#1A1715] animate-pulse" />
            <span className="font-display font-bold text-base">
              Kitchen is Open — pick dishes &amp; send your plate!
            </span>
          </div>
          <span className="font-hand text-lg text-[#1A1715]/80">seconds always welcome</span>
        </div>
      ) : (
        <div
          role="status"
          className="zine-card bg-[#FFE4E6] px-4 py-3.5 flex items-start gap-3"
        >
          <PauseCircle className="w-6 h-6 text-[#FF5A2C] shrink-0 mt-0.5" />
          <div>
            <p className="font-display font-bold text-base">Ordering is Paused Right Now</p>
            <p className="text-sm text-neutral-800 mt-0.5">
              {partyConfig.pausedMessage || 'Kitchen is taking a quick breather — browse the menu below!'}
            </p>
          </div>
        </div>
      )}

      {/* Live My Plates Tracker */}
      {myOrders.length > 0 && (
        <section aria-label="Your plate orders" className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl font-bold flex items-center gap-2">
              <UtensilsCrossed className="w-5 h-5 text-[#FF4FA3]" />
              Your Plates
            </h2>
            {myOrders.some((o) => o.status === 'served' || o.status === 'cancelled') && (
              <button
                type="button"
                onClick={handleDismissFinished}
                className="text-xs font-semibold underline decoration-2 underline-offset-2 text-neutral-700 hover:text-black cursor-pointer"
              >
                Clear finished
              </button>
            )}
          </div>

          {trackerError && (
            <div className="rounded-xl border-2 border-[#1A1715] bg-[#FFCDD2] px-3 py-2 text-xs font-semibold">
              {trackerError}
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            {myOrders.map((order) => {
              const stepIdx =
                order.status === 'queued' ? 0 : order.status === 'plating' ? 1 : order.status === 'served' ? 2 : -1;
              const isJustSubmitted = justSubmittedId === order.id;

              return (
                <div
                  key={order.id}
                  className={`zine-card p-4 space-y-3 ${
                    order.status === 'plating'
                      ? 'bg-[#FFF9DB]'
                      : order.status === 'served'
                      ? 'bg-[#F0FDF4]'
                      : order.status === 'cancelled'
                      ? 'bg-neutral-100 opacity-80'
                      : 'bg-white'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-display font-bold text-base">
                          {order.guestName}&rsquo;s Plate
                        </span>
                        {isJustSubmitted && order.status === 'queued' && (
                          <span className="zine-pill bg-[#FFD43B] px-2 py-0.5 text-[11px] font-bold">
                            Sent!
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-neutral-600 flex items-center gap-1 mt-0.5">
                        <Clock className="w-3 h-3" />
                        {formatRelativeTime(order.createdAt)}
                      </p>
                    </div>

                    <span
                      className={`zine-pill px-2.5 py-0.5 text-xs font-bold uppercase tracking-wide ${
                        order.status === 'queued'
                          ? 'bg-[#E0F2FE]'
                          : order.status === 'plating'
                          ? 'bg-[#FFD43B]'
                          : order.status === 'served'
                          ? 'bg-[#8CE83A]'
                          : 'bg-neutral-200'
                      }`}
                    >
                      {order.status === 'queued'
                        ? 'In Queue'
                        : order.status === 'plating'
                        ? 'Being Plated!'
                        : order.status === 'served'
                        ? 'Served ✓'
                        : 'Cancelled'}
                    </span>
                  </div>

                  {/* 3-step live progress */}
                  {order.status !== 'cancelled' && (
                    <div className="grid grid-cols-3 gap-1.5 text-[11px] font-bold">
                      {(['Queued', 'Plating', 'Served'] as const).map((label, idx) => {
                        const reached = stepIdx >= idx;
                        const current = stepIdx === idx;
                        return (
                          <div
                            key={label}
                            className={`rounded-lg border-2 border-[#1A1715] px-2 py-1 text-center transition-colors ${
                              reached
                                ? idx === 0
                                  ? 'bg-[#7DD3FC]'
                                  : idx === 1
                                  ? 'bg-[#FFD43B]'
                                  : 'bg-[#8CE83A]'
                                : 'bg-white/70 text-neutral-400 border-neutral-300'
                            } ${current && idx < 2 ? 'ring-2 ring-[#FF4FA3] ring-offset-1' : ''}`}
                          >
                            {label}
                          </div>
                        );
                      })}
                    </div>
                  )}

                  <ul className="space-y-1 text-sm">
                    {order.items.map((item) => (
                      <li key={item.dishId} className="flex items-center justify-between gap-2">
                        <span className="font-medium">{item.dishName}</span>
                        <span className="font-display font-bold text-xs bg-[#FAF7F0] border border-[#1A1715] rounded-md px-1.5 py-0.5">
                          ×{item.quantity}
                        </span>
                      </li>
                    ))}
                  </ul>

                  {order.note && (
                    <p className="text-xs italic bg-[#FAF7F0] border border-dashed border-[#1A1715]/50 rounded-lg px-2.5 py-1.5">
                      Note: &ldquo;{order.note}&rdquo;
                    </p>
                  )}

                  {order.status === 'queued' && (
                    <div className="pt-1 flex justify-end">
                      <button
                        type="button"
                        disabled={cancellingId === order.id}
                        onClick={() => handleCancelOrder(order.id)}
                        className="text-xs font-bold text-[#FF5A2C] hover:underline inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        {cancellingId === order.id ? 'Cancelling...' : 'Cancel plate'}
                      </button>
                    </div>
                  )}

                  {order.status === 'served' && (
                    <p className="text-xs font-semibold text-emerald-800 flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Enjoy! Tap any dish below whenever you want seconds.
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Category Tabs */}
      <div className="space-y-3">
        <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
          <button
            type="button"
            onClick={() => setSelectedCategory('all')}
            className={`zine-btn shrink-0 rounded-full px-4 py-1.5 text-sm font-bold flex items-center gap-1.5 ${
              selectedCategory === 'all' ? 'bg-[#1A1715] text-white' : 'bg-white text-[#1A1715]'
            }`}
          >
            All
            <span
              className={`rounded-full px-1.5 text-xs ${
                selectedCategory === 'all' ? 'bg-[#FFD43B] text-[#1A1715]' : 'bg-[#FAF7F0]'
              }`}
            >
              {categoryCounts.all || 0}
            </span>
          </button>

          {CATEGORIES.map((cat) => {
            const active = selectedCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(cat.id)}
                className={`zine-btn shrink-0 rounded-full px-3.5 py-1.5 text-sm font-bold flex items-center gap-1.5 ${
                  active ? 'text-[#1A1715]' : 'bg-white text-[#1A1715]'
                }`}
                style={active ? { backgroundColor: cat.accent, color: cat.id === 'snacks' ? '#1A1715' : '#FFFFFF' } : undefined}
              >
                <span aria-hidden="true">{cat.emoji}</span>
                {cat.label}
                <span className="rounded-full bg-white/90 text-[#1A1715] px-1.5 text-xs">
                  {categoryCounts[cat.id] || 0}
                </span>
              </button>
            );
          })}
        </div>

        {/* Dietary Filter Chips */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs font-bold uppercase tracking-wider text-neutral-600 mr-1">
            Filter:
          </span>
          {GUEST_FILTERS.map((f) => {
            const on = activeFilters.includes(f.id);
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => toggleFilter(f.id)}
                className={`rounded-full border-2 border-[#1A1715] px-2.5 py-0.5 text-xs font-bold transition-all cursor-pointer ${
                  on
                    ? 'bg-[#2EA6E8] text-white shadow-[2px_2px_0_#1A1715]'
                    : 'bg-white/80 text-[#1A1715] hover:bg-[#FFF9DB]'
                }`}
              >
                {on ? '✓ ' : ''}
                {f.label}
              </button>
            );
          })}
          {activeFilters.length > 0 && (
            <button
              type="button"
              onClick={() => setActiveFilters([])}
              className="text-xs font-bold underline ml-1 text-neutral-600 cursor-pointer"
            >
              Reset
            </button>
          )}
        </div>
      </div>

      {/* Menu Grid */}
      {dishesLoading ? (
        <div className="grid gap-4 sm:grid-cols-2">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="zine-card h-36 animate-pulse bg-white/70 p-4" />
          ))}
        </div>
      ) : dishes.length === 0 ? (
        <div className="zine-card bg-white p-8 text-center max-w-lg mx-auto space-y-3">
          <div className="flex justify-center">
            <SmileyEggDoodle className="w-20 h-20" />
          </div>
          <h3 className="font-display text-2xl font-bold">Dishes are hitting the table soon!</h3>
          <p className="text-sm text-neutral-700 leading-relaxed">
            Hang tight — Isaac &amp; Alex are logging tonight&rsquo;s spread as friends arrive. This
            menu updates live, so everything will pop up right here!
          </p>
          <p className="font-hand text-xl text-[#FF4FA3]">bring a dish to share ✨</p>
        </div>
      ) : filteredDishes.length === 0 ? (
        <div className="zine-card-soft bg-white p-6 text-center space-y-2">
          <p className="font-display font-bold text-lg">No dishes match those filters</p>
          <p className="text-sm text-neutral-600">Try clearing a dietary filter or switching categories.</p>
          <button
            type="button"
            onClick={() => {
              setSelectedCategory('all');
              setActiveFilters([]);
            }}
            className="zine-btn bg-[#FFD43B] px-4 py-1.5 rounded-full text-sm font-bold mt-2"
          >
            Show all dishes
          </button>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {filteredDishes.map((dish) => {
            const cat = CATEGORIES.find((c) => c.id === dish.category);
            const qty = plate[dish.id] || 0;
            const isOut = dish.status === 'out';
            const canOrder = partyConfig.kitchenOpen && !isOut;

            return (
              <article
                key={dish.id}
                className={`zine-card p-4 flex flex-col justify-between gap-3 transition-opacity ${
                  isOut ? 'bg-neutral-100/90 opacity-70' : 'bg-white'
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-0.5 min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {cat && (
                          <span className="text-xs font-bold uppercase tracking-wide text-neutral-600">
                            {cat.emoji} {cat.label}
                          </span>
                        )}
                      </div>
                      <h3
                        className={`font-display text-xl font-bold leading-tight ${
                          isOut ? 'line-through text-neutral-500' : ''
                        }`}
                      >
                        {dish.name}
                      </h3>
                      {dish.broughtBy && (
                        <p className="font-hand text-lg leading-none text-[#8A3FFC]">
                          by {dish.broughtBy}
                        </p>
                      )}
                    </div>

                    <span
                      className={`shrink-0 zine-pill px-2.5 py-0.5 text-[11px] font-bold uppercase ${
                        dish.status === 'available'
                          ? 'bg-[#C6F68D]'
                          : dish.status === 'low'
                          ? 'bg-[#FFD43B]'
                          : 'bg-neutral-300 text-neutral-700'
                      }`}
                    >
                      {dish.status === 'available'
                        ? 'Available'
                        : dish.status === 'low'
                        ? 'Running Low'
                        : 'All Gone'}
                    </span>
                  </div>

                  {dish.description && (
                    <p className="text-sm text-neutral-700 leading-snug">{dish.description}</p>
                  )}

                  {dish.dietaryTags.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-0.5">
                      {dish.dietaryTags.map((tagId) => {
                        const tag = DIETARY_TAGS.find((t) => t.id === tagId);
                        if (!tag) return null;
                        return (
                          <span
                            key={tagId}
                            className="rounded-md border border-[#1A1715] px-2 py-0.5 text-[11px] font-bold"
                            style={{ backgroundColor: tag.bg, color: tag.text }}
                          >
                            {tag.shortLabel}
                          </span>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="pt-2 border-t-2 border-dashed border-[#1A1715]/15 flex items-center justify-end">
                  {isOut ? (
                    <span className="text-xs font-bold text-neutral-500">Finished for tonight</span>
                  ) : !partyConfig.kitchenOpen ? (
                    <span className="text-xs font-bold text-neutral-500">Ordering paused</span>
                  ) : qty === 0 ? (
                    <button
                      type="button"
                      disabled={!canOrder}
                      onClick={() => adjustDish(dish.id, 1)}
                      className="zine-btn bg-[#FFD43B] hover:bg-[#FFC700] rounded-xl px-4 py-2 text-sm font-bold inline-flex items-center gap-1.5"
                    >
                      <Plus className="w-4 h-4 stroke-[2.5]" />
                      Add to Plate
                    </button>
                  ) : (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        aria-label={`Remove one ${dish.name}`}
                        onClick={() => adjustDish(dish.id, -1)}
                        className="zine-btn bg-white rounded-xl p-2"
                      >
                        <Minus className="w-4 h-4 stroke-[2.5]" />
                      </button>
                      <span className="font-display font-bold text-lg w-7 text-center">{qty}</span>
                      <button
                        type="button"
                        aria-label={`Add one more ${dish.name}`}
                        disabled={qty >= 10}
                        onClick={() => adjustDish(dish.id, 1)}
                        className="zine-btn bg-[#8CE83A] rounded-xl p-2"
                      >
                        <Plus className="w-4 h-4 stroke-[2.5]" />
                      </button>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Sticky Floating Plate Bar */}
      {totalPlateCount > 0 && partyConfig.kitchenOpen && (
        <div className="fixed bottom-4 left-0 right-0 z-30 px-4 pointer-events-none">
          <div className="max-w-xl mx-auto pointer-events-auto">
            <button
              type="button"
              onClick={() => {
                setSubmitError(null);
                setDrawerOpen(true);
              }}
              className="zine-btn w-full bg-[#FF4FA3] text-white rounded-2xl px-5 py-3.5 flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3">
                <span className="bg-white text-[#1A1715] border-2 border-[#1A1715] rounded-xl px-2.5 py-1 font-display font-bold text-base flex items-center gap-1.5">
                  <ShoppingBag className="w-4 h-4" />
                  {totalPlateCount}
                </span>
                <div className="text-left">
                  <div className="font-display font-bold text-lg leading-tight">
                    Review Your Plate
                  </div>
                  <div className="text-xs text-white/95 line-clamp-1">
                    {plateEntries.map((e) => `${e.quantity}× ${e.dish.name}`).join(', ')}
                  </div>
                </div>
              </div>
              <span className="bg-[#FFD43B] text-[#1A1715] border-2 border-[#1A1715] rounded-xl px-3.5 py-1.5 font-display font-bold text-sm shrink-0">
                Order →
              </span>
            </button>
          </div>
        </div>
      )}

      {/* Plate Review & Submit Drawer */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 p-0 sm:p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Review and submit your plate"
          onClick={() => !submitting && setDrawerOpen(false)}
        >
          <div
            className="zine-card w-full sm:max-w-lg max-h-[90vh] rounded-b-none sm:rounded-b-2xl bg-[#FAF7F0] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b-2 border-[#1A1715] bg-[#FFD43B] px-5 py-3.5">
              <div className="flex items-center gap-2">
                <ChefHat className="w-5 h-5" />
                <h2 className="font-display font-bold text-xl">Your Plate ({totalPlateCount})</h2>
              </div>
              <button
                type="button"
                disabled={submitting}
                onClick={() => setDrawerOpen(false)}
                aria-label="Close plate drawer"
                className="zine-btn bg-white rounded-full p-1.5"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitOrder} className="overflow-y-auto p-5 space-y-4">
              {submitError && (
                <div
                  role="alert"
                  className="rounded-xl border-2 border-[#1A1715] bg-[#FFCDD2] px-3.5 py-2.5 text-sm font-semibold"
                >
                  {submitError}
                </div>
              )}

              <div className="space-y-2">
                {plateEntries.map(({ dish, quantity }) => (
                  <div
                    key={dish.id}
                    className="bg-white border-2 border-[#1A1715] rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="font-display font-bold text-base truncate">{dish.name}</p>
                      {dish.status === 'low' && (
                        <p className="text-[11px] font-bold text-[#FF5A2C]">Running low!</p>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => adjustDish(dish.id, -1)}
                        className="zine-btn bg-[#FAF7F0] rounded-lg p-1.5"
                        aria-label={`Decrease ${dish.name}`}
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="font-display font-bold w-6 text-center">{quantity}</span>
                      <button
                        type="button"
                        disabled={quantity >= 10}
                        onClick={() => adjustDish(dish.id, 1)}
                        className="zine-btn bg-[#8CE83A] rounded-lg p-1.5"
                        aria-label={`Increase ${dish.name}`}
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="space-y-1.5">
                <label htmlFor="guest-name" className="block text-sm font-bold">
                  Your Name <span className="text-[#FF5A2C]">*</span>
                </label>
                <input
                  id="guest-name"
                  type="text"
                  required
                  maxLength={60}
                  value={guestName}
                  onChange={(e) => setGuestName(e.target.value)}
                  placeholder="e.g. Maya"
                  className="zine-input w-full px-3.5 py-2.5 text-base font-medium"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="guest-note" className="block text-sm font-bold">
                  Note for the kitchen <span className="font-normal text-neutral-500">(optional)</span>
                </label>
                <textarea
                  id="guest-note"
                  rows={2}
                  maxLength={240}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="e.g. small scoop, no cilantro, sauce on the side"
                  className="zine-input w-full px-3.5 py-2 text-sm resize-none"
                />
              </div>

              <button
                type="submit"
                disabled={submitting || plateEntries.length === 0}
                className="zine-btn w-full bg-[#57C82E] text-white rounded-xl py-3.5 font-display font-bold text-lg flex items-center justify-center gap-2"
              >
                {submitting ? (
                  <>
                    <Sparkles className="w-5 h-5 animate-spin" />
                    Sending to kitchen...
                  </>
                ) : (
                  <>
                    <Send className="w-5 h-5" />
                    Send Plate to Kitchen
                  </>
                )}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
