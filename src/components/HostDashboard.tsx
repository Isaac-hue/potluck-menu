import React, { useEffect, useMemo, useState } from 'react';
import { User, signInWithPopup, signOut } from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  Check,
  ChefHat,
  ChevronDown,
  ChevronUp,
  Clock,
  Edit3,
  ExternalLink,
  Flame,
  Lock,
  LogOut,
  PauseCircle,
  PlayCircle,
  Plus,
  RotateCcw,
  Trash2,
  Utensils,
  X,
} from 'lucide-react';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from '../firebase';
import {
  CATEGORIES,
  DIETARY_TAGS,
  Dish,
  DishCategory,
  DishStatus,
  DietaryTag,
  OrderStatus,
  PartyConfig,
  PlateOrder,
  formatRelativeTime,
} from '../types';

interface HostDashboardProps {
  user: User | null;
  authReady: boolean;
  dishes: Dish[];
  partyConfig: PartyConfig;
  onBackToMenu: () => void;
}

interface HostAuthState {
  loading: boolean;
  isHost: boolean;
  error: string | null;
}

export const HostDashboard: React.FC<HostDashboardProps> = ({
  user,
  authReady,
  dishes,
  partyConfig,
  onBackToMenu,
}) => {
  const [hostState, setHostState] = useState<HostAuthState>({
    loading: false,
    isHost: false,
    error: null,
  });
  const [authError, setAuthError] = useState<string | null>(null);
  const [showExternalBrowserLink, setShowExternalBrowserLink] = useState<boolean>(
    () => typeof window !== 'undefined' && window.self !== window.top
  );

  const [tab, setTab] = useState<'queue' | 'menu'>('queue');
  const [orders, setOrders] = useState<PlateOrder[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [busyOrderId, setBusyOrderId] = useState<string | null>(null);

  // Kitchen pause message editor
  const [pausedDraft, setPausedDraft] = useState(partyConfig.pausedMessage);
  const [savingKitchen, setSavingKitchen] = useState(false);

  // Add/Edit dish form state
  const [editingDishId, setEditingDishId] = useState<string | null>(null);
  const [dishName, setDishName] = useState('');
  const [dishCategory, setDishCategory] = useState<DishCategory>('mains');
  const [dishBroughtBy, setDishBroughtBy] = useState('');
  const [dishDietary, setDishDietary] = useState<DietaryTag[]>([]);
  const [dishDescription, setDishDescription] = useState('');
  const [dishStatus, setDishStatus] = useState<DishStatus>('available');
  const [savingDish, setSavingDish] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [busyDishId, setBusyDishId] = useState<string | null>(null);

  useEffect(() => {
    setPausedDraft(partyConfig.pausedMessage);
  }, [partyConfig.pausedMessage]);

  const standaloneUrl = useMemo(() => {
    if (typeof window === 'undefined') return '';
    const url = new URL(window.location.href);
    if (url.hostname === '127.0.0.1') {
      url.hostname = 'localhost';
    }
    return url.toString();
  }, []);

  // Verify host status with backend whenever user changes
  useEffect(() => {
    if (!authReady) return;
    if (!user) {
      setHostState({ loading: false, isHost: false, error: null });
      return;
    }

    let cancelled = false;
    const checkStatus = async () => {
      setHostState({ loading: true, isHost: false, error: null });
      try {
        const token = await user.getIdToken();
        const res = await fetch('/api/host/status', {
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = await res.json();
        if (cancelled) return;
        if (!res.ok) {
          setHostState({
            loading: false,
            isHost: false,
            error: data?.error || 'Could not verify host access.',
          });
          return;
        }
        setHostState({
          loading: false,
          isHost: Boolean(data.isHost),
          error: null,
        });
      } catch {
        if (!cancelled) {
          setHostState({
            loading: false,
            isHost: false,
            error: 'Could not reach server to verify host access.',
          });
        }
      }
    };
    checkStatus();
    return () => {
      cancelled = true;
    };
  }, [user, authReady]);

  // Real-time orders listener ONLY attached when verified as the authenticated host
  useEffect(() => {
    if (!user || !hostState.isHost) {
      setOrders([]);
      return;
    }
    setOrdersLoading(true);
    const unsub = onSnapshot(
      collection(db, 'orders'),
      (snap) => {
        const list: PlateOrder[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            guestName: String(data.guestName || 'Guest'),
            items: Array.isArray(data.items) ? data.items : [],
            note: String(data.note || ''),
            status: (data.status as OrderStatus) || 'queued',
            createdAt: String(data.createdAt || ''),
            updatedAt: String(data.updatedAt || ''),
          };
        });
        setOrders(list);
        setOrdersLoading(false);
      },
      (err) => {
        setOrdersLoading(false);
        handleFirestoreError(err, OperationType.LIST, 'orders');
      }
    );
    return () => unsub();
  }, [user, hostState.isHost]);

  const handleSignIn = async () => {
    setAuthError(null);
    const currentUrl = new URL(window.location.href);
    if (currentUrl.hostname === '127.0.0.1') {
      currentUrl.hostname = 'localhost';
      window.location.replace(currentUrl.toString());
      return;
    }
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      if (
        code === 'auth/popup-blocked' ||
        code === 'auth/popup-closed-by-user' ||
        code === 'auth/cancelled-popup-request' ||
        code === 'auth/unauthorized-domain'
      ) {
        setShowExternalBrowserLink(true);
      }
      setAuthError(
        code === 'auth/popup-closed-by-user'
          ? 'Sign-in popup was closed before finishing. Try again or open in a standalone browser tab.'
          : err instanceof Error
          ? err.message
          : 'Could not complete Google Sign-In.'
      );
    }
  };

  const handleToggleKitchen = async (nextOpen: boolean) => {
    setSavingKitchen(true);
    try {
      await setDoc(doc(db, 'partyConfig', 'main'), {
        kitchenOpen: nextOpen,
        pausedMessage: pausedDraft.trim().slice(0, 160),
        updatedAt: new Date().toISOString(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'partyConfig/main');
    } finally {
      setSavingKitchen(false);
    }
  };

  const handleSavePausedMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    await handleToggleKitchen(partyConfig.kitchenOpen);
  };

  const handleOrderStatusChange = async (orderId: string, nextStatus: OrderStatus) => {
    setBusyOrderId(orderId);
    try {
      await updateDoc(doc(db, 'orders', orderId), {
        status: nextStatus,
        updatedAt: new Date().toISOString(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
    } finally {
      setBusyOrderId(null);
    }
  };

  const resetDishForm = () => {
    setEditingDishId(null);
    setDishName('');
    setDishCategory('mains');
    setDishBroughtBy('');
    setDishDietary([]);
    setDishDescription('');
    setDishStatus('available');
    setFormError(null);
  };

  const startEditDish = (dish: Dish) => {
    setEditingDishId(dish.id);
    setDishName(dish.name);
    setDishCategory(dish.category);
    setDishBroughtBy(dish.broughtBy);
    setDishDietary(dish.dietaryTags);
    setDishDescription(dish.description);
    setDishStatus(dish.status);
    setFormError(null);
    setTab('menu');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const toggleDishDietary = (tag: DietaryTag) => {
    setDishDietary((prev) => (prev.includes(tag) ? prev.filter((x) => x !== tag) : [...prev, tag]));
  };

  const handleSaveDish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setFormError(null);

    const trimmedName = dishName.trim();
    if (!trimmedName || trimmedName.length > 80) {
      setFormError('Enter a dish name (1 to 80 characters).');
      return;
    }

    setSavingDish(true);
    const now = new Date().toISOString();

    try {
      if (editingDishId) {
        await updateDoc(doc(db, 'dishes', editingDishId), {
          name: trimmedName,
          category: dishCategory,
          broughtBy: dishBroughtBy.trim().slice(0, 50),
          dietaryTags: dishDietary,
          description: dishDescription.trim().slice(0, 240),
          status: dishStatus,
          updatedAt: now,
        });
      } else {
        await addDoc(collection(db, 'dishes'), {
          name: trimmedName,
          category: dishCategory,
          broughtBy: dishBroughtBy.trim().slice(0, 50),
          dietaryTags: dishDietary,
          description: dishDescription.trim().slice(0, 240),
          status: 'available' as DishStatus,
          createdByUid: user.uid,
          createdAt: now,
          updatedAt: now,
        });
      }
      resetDishForm();
    } catch (err) {
      handleFirestoreError(
        err,
        editingDishId ? OperationType.UPDATE : OperationType.CREATE,
        editingDishId ? `dishes/${editingDishId}` : 'dishes'
      );
    } finally {
      setSavingDish(false);
    }
  };

  const handleQuickDishStatus = async (dishId: string, nextStatus: DishStatus) => {
    setBusyDishId(dishId);
    try {
      await updateDoc(doc(db, 'dishes', dishId), {
        status: nextStatus,
        updatedAt: new Date().toISOString(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `dishes/${dishId}`);
    } finally {
      setBusyDishId(null);
    }
  };

  const handleDeleteDish = async (dish: Dish) => {
    if (!window.confirm(`Remove "${dish.name}" from the menu?`)) return;
    setBusyDishId(dish.id);
    try {
      await deleteDoc(doc(db, 'dishes', dish.id));
      if (editingDishId === dish.id) resetDishForm();
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `dishes/${dish.id}`);
    } finally {
      setBusyDishId(null);
    }
  };

  const activeOrders = useMemo(
    () =>
      orders
        .filter((o) => o.status === 'queued' || o.status === 'plating')
        .sort((a, b) => {
          if (a.status !== b.status) return a.status === 'plating' ? -1 : 1;
          return (a.createdAt || '').localeCompare(b.createdAt || '');
        }),
    [orders]
  );

  const historyOrders = useMemo(
    () =>
      orders
        .filter((o) => o.status === 'served' || o.status === 'cancelled')
        .sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || '')),
    [orders]
  );

  const queuedCount = orders.filter((o) => o.status === 'queued').length;
  const platingCount = orders.filter((o) => o.status === 'plating').length;
  const servedCount = orders.filter((o) => o.status === 'served').length;

  // 1. Auth Loading
  if (!authReady || (user && hostState.loading)) {
    return (
      <div className="zine-card max-w-md mx-auto p-8 text-center space-y-3">
        <ChefHat className="w-10 h-10 mx-auto text-[#FF5A2C] animate-bounce" />
        <p className="font-display font-bold text-lg">Checking host pass...</p>
      </div>
    );
  }

  // 2. Signed Out
  if (!user) {
    return (
      <div className="zine-card max-w-md mx-auto p-6 sm:p-8 text-center space-y-5 bg-white">
        <div className="w-16 h-16 mx-auto rounded-2xl bg-[#FFD43B] border-2 border-[#1A1715] shadow-[3px_3px_0_#1A1715] flex items-center justify-center">
          <ChefHat className="w-8 h-8" />
        </div>
        <div className="space-y-1.5">
          <h2 className="font-display text-2xl font-bold">Host Kitchen Controls</h2>
          <p className="text-sm text-neutral-700">
            Sign in with Google to log dishes as friends arrive, toggle the kitchen open or paused,
            and serve plates from the live queue.
          </p>
        </div>

        {authError && (
          <div
            role="alert"
            className="rounded-xl border-2 border-[#1A1715] bg-[#FFCDD2] px-3.5 py-2.5 text-xs font-semibold text-left"
          >
            {authError}
          </div>
        )}

        <button
          type="button"
          onClick={handleSignIn}
          className="zine-btn w-full bg-[#2EA6E8] text-white rounded-xl py-3 px-4 font-display font-bold text-base"
        >
          Sign in with Google
        </button>

        {showExternalBrowserLink && standaloneUrl && (
          <a
            href={standaloneUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="zine-btn w-full bg-[#FFD43B] text-[#1A1715] rounded-xl py-2.5 px-4 font-bold text-sm inline-flex items-center justify-center gap-2"
          >
            <ExternalLink className="w-4 h-4" />
            Open in Browser to Sign In
          </a>
        )}

        <button
          type="button"
          onClick={onBackToMenu}
          className="text-xs font-bold underline text-neutral-600 cursor-pointer"
        >
          ← Back to Guest Menu
        </button>
      </div>
    );
  }

  // 3. Signed in, not the organizer
  if (!hostState.isHost) {
    return (
      <div className="zine-card max-w-md mx-auto p-6 sm:p-8 text-center space-y-4 bg-white">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-[#FFCDD2] border-2 border-[#1A1715] flex items-center justify-center">
          <Lock className="w-7 h-7" />
        </div>
        <h2 className="font-display text-2xl font-bold">Host Access Restricted</h2>
        <p className="text-sm text-neutral-700">
          {hostState.error ||
            'Host controls are reserved for the party organizer. Guests can browse the menu and order plates right away without signing in!'}
        </p>
        <div className="flex flex-wrap justify-center gap-2 pt-1">
          <button
            type="button"
            onClick={onBackToMenu}
            className="zine-btn bg-[#FFD43B] rounded-xl px-4 py-2 font-bold text-sm"
          >
            Back to Menu
          </button>
          <button
            type="button"
            onClick={() => signOut(auth)}
            className="zine-btn bg-white rounded-xl px-4 py-2 font-bold text-sm"
          >
            Sign Out
          </button>
        </div>
      </div>
    );
  }

  // 4. Verified Host Dashboard
  return (
    <div className="space-y-6 pb-16">
      {/* Host Top Strip: Kitchen Open/Paused + Account */}
      <div className="zine-card bg-white p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#FFD43B] border-2 border-[#1A1715]">
              <ChefHat className="w-5 h-5" />
            </span>
            <div>
              <h2 className="font-display font-bold text-xl leading-tight">Host Dashboard</h2>
              <p className="text-xs text-neutral-600">{user.email}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={savingKitchen}
              onClick={() => handleToggleKitchen(!partyConfig.kitchenOpen)}
              className={`zine-btn rounded-xl px-4 py-2 font-display font-bold text-sm inline-flex items-center gap-2 ${
                partyConfig.kitchenOpen
                  ? 'bg-[#8CE83A] text-[#1A1715]'
                  : 'bg-[#FF5A2C] text-white'
              }`}
            >
              {partyConfig.kitchenOpen ? (
                <>
                  <PlayCircle className="w-4 h-4" />
                  Kitchen Open
                </>
              ) : (
                <>
                  <PauseCircle className="w-4 h-4" />
                  Kitchen Paused
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => signOut(auth)}
              title="Sign out"
              className="zine-btn bg-[#FAF7F0] rounded-xl p-2"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Editable pause banner message when paused */}
        {!partyConfig.kitchenOpen && (
          <form
            onSubmit={handleSavePausedMessage}
            className="flex flex-col sm:flex-row gap-2 pt-2 border-t-2 border-dashed border-[#1A1715]/15"
          >
            <input
              type="text"
              maxLength={160}
              value={pausedDraft}
              onChange={(e) => setPausedDraft(e.target.value)}
              placeholder="Message shown to guests while paused..."
              className="zine-input flex-1 px-3 py-2 text-sm"
            />
            <button
              type="submit"
              disabled={savingKitchen}
              className="zine-btn bg-[#FFD43B] rounded-xl px-4 py-2 text-xs font-bold shrink-0"
            >
              {savingKitchen ? 'Saving...' : 'Update Message'}
            </button>
          </form>
        )}

        {/* Quick Live Counters */}
        <div className="grid grid-cols-4 gap-2 pt-1">
          <div className="rounded-xl border-2 border-[#1A1715] bg-[#E0F2FE] p-2.5 text-center">
            <div className="font-display font-bold text-2xl leading-none">{queuedCount}</div>
            <div className="text-[11px] font-bold uppercase mt-1">Queued</div>
          </div>
          <div className="rounded-xl border-2 border-[#1A1715] bg-[#FFF9DB] p-2.5 text-center">
            <div className="font-display font-bold text-2xl leading-none">{platingCount}</div>
            <div className="text-[11px] font-bold uppercase mt-1">Plating</div>
          </div>
          <div className="rounded-xl border-2 border-[#1A1715] bg-[#E8FCD9] p-2.5 text-center">
            <div className="font-display font-bold text-2xl leading-none">{servedCount}</div>
            <div className="text-[11px] font-bold uppercase mt-1">Served</div>
          </div>
          <div className="rounded-xl border-2 border-[#1A1715] bg-[#FCE7F3] p-2.5 text-center">
            <div className="font-display font-bold text-2xl leading-none">{dishes.length}</div>
            <div className="text-[11px] font-bold uppercase mt-1">Dishes</div>
          </div>
        </div>
      </div>

      {/* Host Sub-Navigation */}
      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => setTab('queue')}
          className={`zine-btn rounded-2xl py-3 px-4 font-display font-bold text-base flex items-center justify-center gap-2 ${
            tab === 'queue' ? 'bg-[#FF4FA3] text-white' : 'bg-white text-[#1A1715]'
          }`}
        >
          <Flame className="w-5 h-5" />
          Serving Queue
          {activeOrders.length > 0 && (
            <span className="bg-[#FFD43B] text-[#1A1715] border-2 border-[#1A1715] rounded-full px-2 text-xs">
              {activeOrders.length}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setTab('menu')}
          className={`zine-btn rounded-2xl py-3 px-4 font-display font-bold text-base flex items-center justify-center gap-2 ${
            tab === 'menu' ? 'bg-[#2EA6E8] text-white' : 'bg-white text-[#1A1715]'
          }`}
        >
          <Utensils className="w-5 h-5" />
          Menu Manager
          <span className="bg-white text-[#1A1715] border-2 border-[#1A1715] rounded-full px-2 text-xs">
            {dishes.length}
          </span>
        </button>
      </div>

      {/* TAB A: SERVING QUEUE */}
      {tab === 'queue' && (
        <div className="space-y-4">
          {ordersLoading ? (
            <div className="zine-card p-6 text-center text-sm font-semibold">Loading live queue...</div>
          ) : activeOrders.length === 0 ? (
            <div className="zine-card bg-white p-8 text-center space-y-2">
              <p className="font-display text-xl font-bold">Queue is all clear!</p>
              <p className="text-sm text-neutral-600">
                {dishes.length === 0
                  ? 'Add your first dishes in Menu Manager so friends can start building plates.'
                  : 'Incoming plate orders from guests will pop right up here in real time.'}
              </p>
              {dishes.length === 0 && (
                <button
                  type="button"
                  onClick={() => setTab('menu')}
                  className="zine-btn bg-[#FFD43B] rounded-xl px-4 py-2 font-bold text-sm mt-2"
                >
                  + Log Your First Dish
                </button>
              )}
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              {activeOrders.map((order) => {
                const isPlating = order.status === 'plating';
                const isBusy = busyOrderId === order.id;

                return (
                  <div
                    key={order.id}
                    className={`zine-card overflow-hidden flex flex-col justify-between ${
                      isPlating ? 'bg-[#FFF9DB]' : 'bg-white'
                    }`}
                  >
                    <div>
                      <div
                        className={`px-4 py-2.5 border-b-2 border-[#1A1715] flex items-center justify-between gap-2 ${
                          isPlating ? 'bg-[#FFD43B]' : 'bg-[#E0F2FE]'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="font-display font-bold text-xl truncate">
                            {order.guestName}
                          </span>
                          <span className="zine-pill bg-white px-2 py-0.5 text-[11px] font-bold uppercase shrink-0">
                            {isPlating ? 'Plating' : 'Queued'}
                          </span>
                        </div>
                        <span className="text-xs font-bold flex items-center gap-1 shrink-0">
                          <Clock className="w-3.5 h-3.5" />
                          {formatRelativeTime(order.createdAt)}
                        </span>
                      </div>

                      <div className="p-4 space-y-3">
                        <ul className="space-y-1.5">
                          {order.items.map((item) => (
                            <li
                              key={item.dishId}
                              className="flex items-center justify-between gap-2 text-base font-semibold"
                            >
                              <span>{item.dishName}</span>
                              <span className="font-display font-bold bg-[#FAF7F0] border-2 border-[#1A1715] rounded-lg px-2 py-0.5 text-sm">
                                ×{item.quantity}
                              </span>
                            </li>
                          ))}
                        </ul>

                        {order.note && (
                          <div className="rounded-xl border-2 border-[#1A1715] bg-[#FCE7F3] px-3 py-2 text-sm font-medium">
                            <span className="font-bold">Note:</span> {order.note}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="px-4 pb-4 pt-1 flex flex-wrap items-center gap-2">
                      {!isPlating ? (
                        <>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleOrderStatusChange(order.id, 'plating')}
                            className="zine-btn flex-1 bg-[#FFD43B] rounded-xl py-2.5 px-3 font-display font-bold text-sm"
                          >
                            Start Plating
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleOrderStatusChange(order.id, 'served')}
                            className="zine-btn bg-[#8CE83A] rounded-xl py-2.5 px-3 font-display font-bold text-sm inline-flex items-center gap-1"
                          >
                            <Check className="w-4 h-4 stroke-[2.5]" />
                            Served
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleOrderStatusChange(order.id, 'served')}
                            className="zine-btn flex-1 bg-[#57C82E] text-white rounded-xl py-2.5 px-3 font-display font-bold text-base inline-flex items-center justify-center gap-1.5"
                          >
                            <Check className="w-5 h-5 stroke-[2.5]" />
                            Mark Served
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleOrderStatusChange(order.id, 'queued')}
                            title="Move back to queued"
                            className="zine-btn bg-white rounded-xl p-2.5"
                          >
                            <RotateCcw className="w-4 h-4" />
                          </button>
                        </>
                      )}

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleOrderStatusChange(order.id, 'cancelled')}
                        title="Cancel order"
                        className="zine-btn bg-white hover:bg-[#FFCDD2] rounded-xl p-2.5"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Collapsible Served / Cancelled History */}
          {historyOrders.length > 0 && (
            <div className="zine-card-soft bg-white overflow-hidden">
              <button
                type="button"
                onClick={() => setShowHistory((s) => !s)}
                className="w-full px-4 py-3 flex items-center justify-between font-display font-bold text-base cursor-pointer hover:bg-[#FAF7F0]"
              >
                <span>Completed Plates ({historyOrders.length})</span>
                {showHistory ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
              </button>
              {showHistory && (
                <div className="border-t-2 border-[#1A1715] divide-y-2 divide-[#1A1715]/10">
                  {historyOrders.map((order) => (
                    <div
                      key={order.id}
                      className="px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-sm"
                    >
                      <div>
                        <span className="font-bold">{order.guestName}</span>
                        <span className="mx-2 text-neutral-400">·</span>
                        <span className="text-neutral-700">
                          {order.items.map((i) => `${i.quantity}× ${i.dishName}`).join(', ')}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span
                          className={`rounded-full border border-[#1A1715] px-2 py-0.5 text-[11px] font-bold uppercase ${
                            order.status === 'served' ? 'bg-[#C6F68D]' : 'bg-neutral-200'
                          }`}
                        >
                          {order.status}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleOrderStatusChange(order.id, 'queued')}
                          className="text-xs font-bold underline text-neutral-600 cursor-pointer"
                        >
                          Reopen
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* TAB B: MENU MANAGER */}
      {tab === 'menu' && (
        <div className="space-y-6">
          {/* Quick Add / Edit Dish Form */}
          <form onSubmit={handleSaveDish} className="zine-card bg-white p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-xl">
                {editingDishId ? 'Edit Dish' : 'Log a New Dish'}
              </h3>
              {editingDishId && (
                <button
                  type="button"
                  onClick={resetDishForm}
                  className="text-xs font-bold underline text-neutral-600 cursor-pointer"
                >
                  Cancel edit
                </button>
              )}
            </div>

            {formError && (
              <div className="rounded-xl border-2 border-[#1A1715] bg-[#FFCDD2] px-3 py-2 text-xs font-semibold">
                {formError}
              </div>
            )}

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <label htmlFor="dish-name" className="block text-xs font-bold uppercase">
                  Dish Name <span className="text-[#FF5A2C]">*</span>
                </label>
                <input
                  id="dish-name"
                  type="text"
                  required
                  maxLength={80}
                  value={dishName}
                  onChange={(e) => setDishName(e.target.value)}
                  placeholder="e.g. Smiley Deviled Eggs"
                  className="zine-input w-full px-3.5 py-2 text-sm font-medium"
                />
              </div>

              <div className="space-y-1">
                <label htmlFor="dish-brought-by" className="block text-xs font-bold uppercase">
                  Brought By <span className="font-normal text-neutral-500">(optional)</span>
                </label>
                <input
                  id="dish-brought-by"
                  type="text"
                  maxLength={50}
                  value={dishBroughtBy}
                  onChange={(e) => setDishBroughtBy(e.target.value)}
                  placeholder="e.g. Alex"
                  className="zine-input w-full px-3.5 py-2 text-sm font-medium"
                />
              </div>
            </div>

            {/* Category pills */}
            <div className="space-y-1.5">
              <span className="block text-xs font-bold uppercase">Category</span>
              <div className="flex flex-wrap gap-2">
                {CATEGORIES.map((cat) => {
                  const active = dishCategory === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setDishCategory(cat.id)}
                      className={`rounded-full border-2 border-[#1A1715] px-3 py-1 text-xs font-bold cursor-pointer transition-all ${
                        active ? 'shadow-[2px_2px_0_#1A1715]' : 'bg-[#FAF7F0]'
                      }`}
                      style={
                        active
                          ? {
                              backgroundColor: cat.accent,
                              color: cat.id === 'snacks' ? '#1A1715' : '#FFFFFF',
                            }
                          : undefined
                      }
                    >
                      {cat.emoji} {cat.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Dietary tags */}
            <div className="space-y-1.5">
              <span className="block text-xs font-bold uppercase">Dietary &amp; Allergen Tags</span>
              <div className="flex flex-wrap gap-1.5">
                {DIETARY_TAGS.map((tag) => {
                  const active = dishDietary.includes(tag.id);
                  return (
                    <button
                      key={tag.id}
                      type="button"
                      onClick={() => toggleDishDietary(tag.id)}
                      className={`rounded-lg border-2 border-[#1A1715] px-2.5 py-1 text-xs font-bold cursor-pointer transition-all ${
                        active ? 'shadow-[2px_2px_0_#1A1715]' : 'bg-white text-neutral-700'
                      }`}
                      style={active ? { backgroundColor: tag.bg, color: tag.text } : undefined}
                    >
                      {active ? '✓ ' : '+ '}
                      {tag.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1">
              <label htmlFor="dish-desc" className="block text-xs font-bold uppercase">
                Short Note <span className="font-normal text-neutral-500">(optional)</span>
              </label>
              <input
                id="dish-desc"
                type="text"
                maxLength={240}
                value={dishDescription}
                onChange={(e) => setDishDescription(e.target.value)}
                placeholder="e.g. Served warm with crispy shallots"
                className="zine-input w-full px-3.5 py-2 text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={savingDish}
              className="zine-btn w-full sm:w-auto bg-[#FFD43B] rounded-xl px-6 py-2.5 font-display font-bold text-base inline-flex items-center justify-center gap-2"
            >
              <Plus className="w-5 h-5 stroke-[2.5]" />
              {savingDish
                ? 'Saving...'
                : editingDishId
                ? 'Save Changes'
                : 'Add Dish to Live Menu'}
            </button>
          </form>

          {/* Existing Dishes List */}
          <div className="space-y-3">
            <h3 className="font-display font-bold text-xl">
              On the Menu ({dishes.length})
            </h3>
            {dishes.length === 0 ? (
              <div className="zine-card-soft bg-white p-6 text-center text-sm text-neutral-600">
                No dishes logged yet — add your first dish above and it&rsquo;ll show up on guests&rsquo;
                phones immediately.
              </div>
            ) : (
              <div className="space-y-3">
                {dishes.map((dish) => {
                  const cat = CATEGORIES.find((c) => c.id === dish.category);
                  const busy = busyDishId === dish.id;
                  return (
                    <div
                      key={dish.id}
                      className="zine-card-soft bg-white p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-display font-bold text-lg">{dish.name}</span>
                          {cat && (
                            <span className="text-xs font-semibold bg-[#FAF7F0] border border-[#1A1715] rounded-full px-2 py-0.5">
                              {cat.emoji} {cat.label}
                            </span>
                          )}
                          {dish.broughtBy && (
                            <span className="font-hand text-base text-[#8A3FFC]">
                              by {dish.broughtBy}
                            </span>
                          )}
                        </div>
                        {dish.description && (
                          <p className="text-xs text-neutral-600">{dish.description}</p>
                        )}
                      </div>

                      <div className="flex items-center gap-2 flex-wrap shrink-0">
                        {/* 1-tap Available / Low / Out toggle */}
                        <div className="inline-flex rounded-xl border-2 border-[#1A1715] overflow-hidden bg-[#FAF7F0]">
                          {(
                            [
                              { id: 'available', label: 'Available', bg: '#C6F68D' },
                              { id: 'low', label: 'Low', bg: '#FFD43B' },
                              { id: 'out', label: 'Out', bg: '#E5E7EB' },
                            ] as const
                          ).map((opt) => {
                            const active = dish.status === opt.id;
                            return (
                              <button
                                key={opt.id}
                                type="button"
                                disabled={busy}
                                onClick={() => handleQuickDishStatus(dish.id, opt.id)}
                                className={`px-2.5 py-1.5 text-xs font-bold cursor-pointer border-r last:border-r-0 border-[#1A1715] transition-colors ${
                                  active ? 'text-[#1A1715]' : 'text-neutral-500 hover:text-black'
                                }`}
                                style={active ? { backgroundColor: opt.bg } : undefined}
                              >
                                {opt.label}
                              </button>
                            );
                          })}
                        </div>

                        <button
                          type="button"
                          onClick={() => startEditDish(dish)}
                          aria-label={`Edit ${dish.name}`}
                          className="zine-btn bg-white rounded-xl p-2"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleDeleteDish(dish)}
                          aria-label={`Delete ${dish.name}`}
                          className="zine-btn bg-white hover:bg-[#FFCDD2] rounded-xl p-2"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
