import React, { useEffect, useState } from 'react';
import { User, onAuthStateChanged } from 'firebase/auth';
import { collection, doc, onSnapshot } from 'firebase/firestore';
import { Calendar, ChefHat, Image as ImageIcon, MapPin, UtensilsCrossed } from 'lucide-react';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import { Dish, PartyConfig } from './types';
import { PotluckLogo } from './components/PotluckLogo';
import { FlyerModal } from './components/FlyerModal';
import { GuestView } from './components/GuestView';
import { HostDashboard } from './components/HostDashboard';

const DEFAULT_PARTY_CONFIG: PartyConfig = {
  kitchenOpen: true,
  pausedMessage: 'Kitchen is taking a quick breather — ordering opens soon!',
  updatedAt: '',
};

export const App: React.FC = () => {
  const [view, setView] = useState<'guest' | 'host'>(() =>
    typeof window !== 'undefined' && window.location.hash === '#host' ? 'host' : 'guest'
  );
  const [flyerOpen, setFlyerOpen] = useState(false);

  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [dishes, setDishes] = useState<Dish[]>([]);
  const [dishesLoading, setDishesLoading] = useState(true);
  const [partyConfig, setPartyConfig] = useState<PartyConfig>(DEFAULT_PARTY_CONFIG);

  // Normalize 127.0.0.1 -> localhost on initial load for Firebase Auth compatibility
  useEffect(() => {
    if (window.location.hostname === '127.0.0.1') {
      const next = new URL(window.location.href);
      next.hostname = 'localhost';
      window.location.replace(next.toString());
    }
  }, []);

  // Track Firebase Auth state
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  // Sync URL hash for easy /#host bookmarking
  useEffect(() => {
    const onHashChange = () => {
      setView(window.location.hash === '#host' ? 'host' : 'guest');
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const switchView = (next: 'guest' | 'host') => {
    setView(next);
    window.history.replaceState(null, '', next === 'host' ? '#host' : '#');
  };

  // Real-time public menu listener (dishes)
  useEffect(() => {
    const unsub = onSnapshot(
      collection(db, 'dishes'),
      (snap) => {
        const list: Dish[] = snap.docs
          .map((d) => {
            const data = d.data();
            return {
              id: d.id,
              name: String(data.name || ''),
              category: data.category || 'mains',
              broughtBy: String(data.broughtBy || ''),
              dietaryTags: Array.isArray(data.dietaryTags) ? data.dietaryTags : [],
              description: String(data.description || ''),
              status: data.status || 'available',
              createdByUid: String(data.createdByUid || ''),
              createdAt: String(data.createdAt || ''),
              updatedAt: String(data.updatedAt || ''),
            };
          })
          .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
        setDishes(list);
        setDishesLoading(false);
      },
      (err) => {
        setDishesLoading(false);
        handleFirestoreError(err, OperationType.LIST, 'dishes');
      }
    );
    return () => unsub();
  }, []);

  // Real-time public kitchen open/paused status (partyConfig/main)
  useEffect(() => {
    const unsub = onSnapshot(
      doc(db, 'partyConfig', 'main'),
      (snap) => {
        if (!snap.exists()) {
          setPartyConfig(DEFAULT_PARTY_CONFIG);
          return;
        }
        const data = snap.data();
        setPartyConfig({
          kitchenOpen: data.kitchenOpen !== false,
          pausedMessage: String(data.pausedMessage || DEFAULT_PARTY_CONFIG.pausedMessage),
          updatedAt: String(data.updatedAt || ''),
        });
      },
      (err) => {
        handleFirestoreError(err, OperationType.GET, 'partyConfig/main');
      }
    );
    return () => unsub();
  }, []);

  return (
    <div className="min-h-screen flex flex-col">
      {/* Decorative top confetti edge echoing the flyer corners */}
      <div className="h-2.5 w-full bg-gradient-to-r from-[#57C82E] via-[#FFD43B] via-45% via-[#FF4FA3] to-[#2EA6E8] border-b-2 border-[#1A1715]" />

      {/* Header */}
      <header className="max-w-4xl w-full mx-auto px-4 pt-5 pb-4 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setFlyerOpen(true)}
            className="zine-btn bg-white rounded-full px-3.5 py-1.5 text-xs font-bold inline-flex items-center gap-1.5"
          >
            <ImageIcon className="w-3.5 h-3.5 text-[#FF4FA3]" />
            View Flyer
          </button>

          <nav aria-label="Primary mode" className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => switchView('guest')}
              className={`zine-btn rounded-full px-3.5 py-1.5 text-xs font-bold inline-flex items-center gap-1.5 ${
                view === 'guest' ? 'bg-[#FFD43B] text-[#1A1715]' : 'bg-white text-[#1A1715]'
              }`}
            >
              <UtensilsCrossed className="w-3.5 h-3.5" />
              Menu
            </button>
            <button
              type="button"
              onClick={() => switchView('host')}
              className={`zine-btn rounded-full px-3.5 py-1.5 text-xs font-bold inline-flex items-center gap-1.5 ${
                view === 'host' ? 'bg-[#8A3FFC] text-white' : 'bg-white text-[#1A1715]'
              }`}
            >
              <ChefHat className="w-3.5 h-3.5" />
              Host
            </button>
          </nav>
        </div>

        {/* Playful Retro-Collage Hero Banner */}
        <div className="zine-card bg-[#FFFDF8] px-4 py-5 sm:px-7 sm:py-6 text-center space-y-3 relative overflow-hidden">
          <div className="max-w-[330px] sm:max-w-[420px] mx-auto">
            <PotluckLogo className="w-full h-auto drop-shadow-[2px_3px_0_rgba(26,23,21,0.18)]" />
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2 text-xs sm:text-sm font-bold">
            <span className="zine-pill bg-[#E0F2FE] px-3 py-1 inline-flex items-center gap-1.5 sticker-tilt-left">
              <MapPin className="w-3.5 h-3.5 text-[#FF5A2C]" />
              Svetozara Markovića 84
            </span>
            <span className="zine-pill bg-[#FFF9DB] px-3 py-1 inline-flex items-center gap-1.5 sticker-tilt-right">
              <Calendar className="w-3.5 h-3.5 text-[#8A3FFC]" />
              Sun, Dec 20th · 7 p.m.
            </span>
            <span className="zine-pill bg-[#FCE7F3] px-3 py-1">
              Hosted by Isaac &amp; Alex
            </span>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-4xl w-full mx-auto px-4 flex-1">
        {view === 'guest' ? (
          <GuestView dishes={dishes} dishesLoading={dishesLoading} partyConfig={partyConfig} />
        ) : (
          <HostDashboard
            user={user}
            authReady={authReady}
            dishes={dishes}
            partyConfig={partyConfig}
            onBackToMenu={() => switchView('guest')}
          />
        )}
      </main>

      <FlyerModal open={flyerOpen} onClose={() => setFlyerOpen(false)} />
    </div>
  );
};

export default App;
