import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Scissors,
  Sparkles,
  Users,
  Calculator,
  Settings,
  LogOut,
  Plus,
  Trash2,
  Edit3,
  Check,
  X,
  Phone,
  UserPlus,
  Gift,
  TrendingUp,
  DollarSign,
  Package,
  Clock,
  Lock,
  ShieldCheck,
  UserCheck,
  RotateCcw,
  Search,
  ChevronRight,
  Award,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';
import { loadAppData, saveAppData, supabaseEnabled } from './supabaseSync';

// ============================================================================
// DONNÉES INITIALES & HELPERS (DEVISE : MAD)
// ============================================================================

const STORAGE_KEY = 'salon_maroc_pos_v1';

const DEFAULT_ADMIN_PIN = '1234';

// Verrouillage après 3 codes PIN erronés, pendant 1 heure.
const MAX_LOGIN_ATTEMPTS = 3;
const LOGIN_LOCK_DURATION_MS = 60 * 60 * 1000;
const LOGIN_LOCK_STORAGE_KEY = 'salon_ritaj_login_locks_v1';

const loadLoginLocks = () => {
  try {
    const raw = localStorage.getItem(LOGIN_LOCK_STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
};

const formatLockRemaining = (ms) => {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return minutes > 0
    ? `${minutes} min ${String(seconds).padStart(2, '0')} s`
    : `${seconds} s`;
};

const INITIAL_WORKERS = [
  { id: 'w1', name: 'Salma', pin: '0000', active: true },
  { id: 'w2', name: 'Khadija', pin: '1111', active: true }
];

const INITIAL_SERVICES = [
  {
    id: 'srv_1',
    name: 'Brushing',
    price: 80,
    productCost: 10,
    loyaltyEnabled: true,
    requiredVisits: 4,
    rewardType: 'percentage', // 'percentage' | 'free'
    rewardValue: 50 // 50% de réduction au 5e passage
  },
  {
    id: 'srv_2',
    name: 'Soin Kératine',
    price: 350,
    productCost: 60,
    loyaltyEnabled: true,
    requiredVisits: 3,
    rewardType: 'percentage',
    rewardValue: 30 // 30% de réduction au 4e passage
  },
  {
    id: 'srv_3',
    name: 'Coloration',
    price: 250,
    productCost: 45,
    loyaltyEnabled: true,
    requiredVisits: 4,
    rewardType: 'percentage',
    rewardValue: 50
  },
  {
    id: 'srv_4',
    name: 'Manucure Classique',
    price: 70,
    productCost: 10,
    loyaltyEnabled: true,
    requiredVisits: 5,
    rewardType: 'free',
    rewardValue: 100 // Gratuit au 6e passage
  },
  {
    id: 'srv_5',
    name: 'Coupe & Brushing',
    price: 130,
    productCost: 15,
    loyaltyEnabled: true,
    requiredVisits: 4,
    rewardType: 'percentage',
    rewardValue: 50
  }
];

const INITIAL_CLIENTS = [
  {
    id: 'cli_1',
    name: 'Yasmine El Idrissi',
    phone: '0661234567',
    loyaltyCounts: {
      srv_1: 4, // Prête pour la récompense Brushing (4/4) !
      srv_4: 2
    },
    createdAt: new Date(Date.now() - 60 * 24 * 3600 * 1000).toISOString()
  },
  {
    id: 'cli_2',
    name: 'Nadia Bennani',
    phone: '0662987654',
    loyaltyCounts: {
      srv_2: 3, // Prête pour la récompense Kératine (3/3) !
      srv_1: 1
    },
    createdAt: new Date(Date.now() - 45 * 24 * 3600 * 1000).toISOString()
  },
  {
    id: 'cli_3',
    name: 'Imane Tazi',
    phone: '0707112233',
    loyaltyCounts: {
      srv_4: 5, // Prête pour Manucure Gratuite (5/5) !
      srv_3: 2
    },
    createdAt: new Date(Date.now() - 90 * 24 * 3600 * 1000).toISOString()
  }
];

// Génération de ventes réalistes sur Aujourd'hui, Ce mois, 3 mois, 6 mois et 12 mois
function generateInitialSales() {
  const now = new Date();
  const daysAgo = (days, hours = 14, mins = 30) => {
    const d = new Date(now);
    d.setDate(d.getDate() - days);
    d.setHours(hours, mins, 0, 0);
    return d.toISOString();
  };

  return [
    {
      id: 'sale_1',
      date: daysAgo(0, 11, 15), // Aujourd'hui
      clientId: 'cli_1',
      clientName: 'Yasmine El Idrissi',
      clientPhone: '0661234567',
      operatorName: 'Salma',
      items: [
        {
          serviceId: 'srv_1',
          serviceName: 'Brushing',
          basePrice: 80,
          paidPrice: 80,
          productCost: 10,
          loyaltyApplied: false,
          discountLabel: null
        },
        {
          serviceId: 'srv_4',
          serviceName: 'Manucure Classique',
          basePrice: 70,
          paidPrice: 70,
          productCost: 10,
          loyaltyApplied: false,
          discountLabel: null
        }
      ],
      totalPaid: 150,
      totalCost: 20,
      grossProfit: 130
    },
    {
      id: 'sale_2',
      date: daysAgo(0, 15, 40), // Aujourd'hui
      clientId: 'cli_2',
      clientName: 'Nadia Bennani',
      clientPhone: '0662987654',
      operatorName: 'Admin',
      items: [
        {
          serviceId: 'srv_2',
          serviceName: 'Soin Kératine',
          basePrice: 350,
          paidPrice: 350,
          productCost: 60,
          loyaltyApplied: false,
          discountLabel: null
        }
      ],
      totalPaid: 350,
      totalCost: 60,
      grossProfit: 290
    },
    {
      id: 'sale_3',
      date: daysAgo(6, 16, 20), // Ce mois
      clientId: 'cli_3',
      clientName: 'Imane Tazi',
      clientPhone: '0707112233',
      operatorName: 'Khadija',
      items: [
        {
          serviceId: 'srv_3',
          serviceName: 'Coloration',
          basePrice: 250,
          paidPrice: 125,
          productCost: 45,
          loyaltyApplied: true,
          discountLabel: 'Fidélité -50%'
        },
        {
          serviceId: 'srv_1',
          serviceName: 'Brushing',
          basePrice: 80,
          paidPrice: 80,
          productCost: 10,
          loyaltyApplied: false,
          discountLabel: null
        }
      ],
      totalPaid: 205,
      totalCost: 55,
      grossProfit: 150
    },
    {
      id: 'sale_4',
      date: daysAgo(45, 13, 10), // Dans les 3 mois
      clientId: 'cli_1',
      clientName: 'Yasmine El Idrissi',
      clientPhone: '0661234567',
      operatorName: 'Salma',
      items: [
        {
          serviceId: 'srv_5',
          serviceName: 'Coupe & Brushing',
          basePrice: 130,
          paidPrice: 130,
          productCost: 15,
          loyaltyApplied: false,
          discountLabel: null
        }
      ],
      totalPaid: 130,
      totalCost: 15,
      grossProfit: 115
    },
    {
      id: 'sale_5',
      date: daysAgo(120, 17, 5), // Dans les 6 mois
      clientId: 'cli_2',
      clientName: 'Nadia Bennani',
      clientPhone: '0662987654',
      operatorName: 'Admin',
      items: [
        {
          serviceId: 'srv_2',
          serviceName: 'Soin Kératine',
          basePrice: 350,
          paidPrice: 350,
          productCost: 60,
          loyaltyApplied: false,
          discountLabel: null
        },
        {
          serviceId: 'srv_4',
          serviceName: 'Manucure Classique',
          basePrice: 70,
          paidPrice: 0,
          productCost: 10,
          loyaltyApplied: true,
          discountLabel: 'Fidélité Gratuit'
        }
      ],
      totalPaid: 350,
      totalCost: 70,
      grossProfit: 280
    },
    {
      id: 'sale_6',
      date: daysAgo(260, 10, 45), // Dans les 12 mois
      clientId: 'cli_3',
      clientName: 'Imane Tazi',
      clientPhone: '0707112233',
      operatorName: 'Salma',
      items: [
        {
          serviceId: 'srv_3',
          serviceName: 'Coloration',
          basePrice: 250,
          paidPrice: 250,
          productCost: 45,
          loyaltyApplied: false,
          discountLabel: null
        }
      ],
      totalPaid: 250,
      totalCost: 45,
      grossProfit: 205
    }
  ];
}

// Formatage propre de la devise MAD
const formatMAD = (amount) => {
  return `${Number(amount || 0).toLocaleString('fr-FR', {
    minimumFractionDigits: amount % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2
  })} MAD`;
};

// Formatage date & heure
const formatDateTime = (isoString) => {
  const d = new Date(isoString);
  return d.toLocaleDateString('fr-FR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric'
  }) + ' à ' + d.toLocaleTimeString('fr-FR', {
    hour: '2-digit',
    minute: '2-digit'
  });
};

// ============================================================================
// COMPOSANT PRINCIPAL : APP
// ============================================================================

export default function App() {
  // Chargement depuis localStorage
  const loadInitialState = () => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        return JSON.parse(saved);
      }
    } catch (e) {
      console.error('Erreur lecture localStorage:', e);
    }
    return {
      adminPin: DEFAULT_ADMIN_PIN,
      workers: INITIAL_WORKERS,
      services: INITIAL_SERVICES,
      clients: INITIAL_CLIENTS,
      sales: generateInitialSales()
    };
  };

  const [appData, setAppData] = useState(loadInitialState);
  const [currentUser, setCurrentUser] = useState(null); // { role: 'admin' | 'worker', name: string, id: string }
  const [activeTab, setActiveTab] = useState('pos'); // 'pos' | 'clients' | 'services' | 'accounting' | 'team'
  const [toast, setToast] = useState(null); // { type: 'success' | 'error', message: string }

  // 'loading' tant que Supabase n'a pas répondu, 'ready' si la synchro est active,
  // 'error' ou 'local' -> l'application continue avec le localStorage.
  const [dbState, setDbState] = useState(supabaseEnabled ? 'loading' : 'local');
  const [syncError, setSyncError] = useState(null);

  const lastIdsRef = useRef({ workers: [], services: [], clients: [], sales: [] });
  const lastSavedDataRef = useRef(null);
  const latestDataRef = useRef(appData);
  const syncingRef = useRef(false);
  const pendingRef = useRef(false);

  latestDataRef.current = appData;

  // Chargement initial depuis Supabase
  useEffect(() => {
    if (!supabaseEnabled) return undefined;

    let cancelled = false;
    (async () => {
      const { data, ids, error } = await loadAppData();
      if (cancelled) return;

      if (error) {
        console.error('Erreur chargement Supabase:', error);
        setSyncError(error.message);
        setDbState('error');
        return;
      }

      if (data) {
        setAppData(data);
        lastIdsRef.current = ids;
        lastSavedDataRef.current = data;
      }
      setDbState('ready');
      setSyncError(null);
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  // Sauvegarde : Supabase si disponible, sinon localStorage.
  useEffect(() => {
    if (dbState === 'loading') return undefined;

    // Toujours garder une copie locale (secours / mode hors-ligne).
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(appData));
    } catch (e) {
      console.error('Erreur sauvegarde localStorage:', e);
    }

    if (dbState !== 'ready') return undefined;

    const timer = setTimeout(async () => {
      if (syncingRef.current) {
        pendingRef.current = true;
        return;
      }

      syncingRef.current = true;
      try {
        do {
          pendingRef.current = false;
          const dataToSave = latestDataRef.current;
          const { ids, error } = await saveAppData(
            dataToSave,
            lastIdsRef.current,
            lastSavedDataRef.current
          );
          if (error) {
            console.error('Erreur sauvegarde Supabase:', error);
            setSyncError(error.message);
            break;
          }
          lastIdsRef.current = ids;
          lastSavedDataRef.current = dataToSave;
          setSyncError(null);
        } while (pendingRef.current);
      } finally {
        syncingRef.current = false;
      }
    }, 500);

    return () => clearTimeout(timer);
  }, [appData, dbState]);

  // Écran de chargement initial des données Supabase
  if (dbState === 'loading') {
    return (
      <div className="min-h-screen bg-rose-50/40 flex items-center justify-center p-6">
        <div className="text-center">
          <div className="w-10 h-10 mx-auto rounded-full border-4 border-rose-200 border-t-rose-800 animate-spin" />
          <p className="mt-3 text-sm font-medium text-stone-600">
            Chargement des données…
          </p>
        </div>
      </div>
    );
  }

  // Helper notification toast (remplace alert())
  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => {
      setToast(null);
    }, 3500);
  };

  // Réinitialisation complète des données de démo
  const handleResetDemoData = () => {
    const freshData = {
      adminPin: DEFAULT_ADMIN_PIN,
      workers: INITIAL_WORKERS,
      services: INITIAL_SERVICES,
      clients: INITIAL_CLIENTS,
      sales: generateInitialSales()
    };
    setAppData(freshData);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(freshData));
    showToast('Données de démonstration réinitialisées.');
  };

  // Déconnexion
  const handleLogout = () => {
    setCurrentUser(null);
    setActiveTab('pos');
  };

  // Si non connecté -> Écran de connexion PIN
  if (!currentUser) {
    return (
      <LoginScreen
        adminPin={appData.adminPin}
        workers={appData.workers}
        onLogin={(user) => {
          setCurrentUser(user);
          setActiveTab('pos');
          showToast(`Bienvenue, ${user.name} !`);
        }}
      />
    );
  }

  const isAdmin = currentUser.role === 'admin';

  return (
    <div className="min-h-screen bg-rose-50/40 text-stone-800 flex flex-col font-sans pb-24">
      {/* Notification Toast flottante */}
      {toast && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 w-[92%] max-w-md animate-fade-in">
          <div
            className={`flex items-center gap-3 px-4 py-3 rounded-2xl shadow-xl border text-sm font-medium ${
              toast.type === 'error'
                ? 'bg-red-950 text-white border-red-800'
                : 'bg-stone-900 text-white border-stone-700'
            }`}
          >
            {toast.type === 'error' ? (
              <AlertCircle className="w-5 h-5 text-red-400 shrink-0" />
            ) : (
              <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
            )}
            <span>{toast.message}</span>
          </div>
        </div>
      )}

      {/* En-tête mobile-first */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-rose-100 px-4 py-3 shadow-sm">
        <div className="max-w-3xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-rose-700 to-rose-900 flex items-center justify-center text-white shadow-sm">
              <Scissors className="w-5 h-5" />
            </div>
            <div>
              <h1 className="font-bold text-base text-stone-900 leading-tight">
                Salon Ritaj POS
              </h1>
              <div className="flex items-center gap-1.5 text-xs">
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-medium ${
                    isAdmin
                      ? 'bg-amber-100 text-amber-800'
                      : 'bg-rose-100 text-rose-800'
                  }`}
                >
                  {isAdmin ? (
                    <ShieldCheck className="w-3 h-3" />
                  ) : (
                    <UserCheck className="w-3 h-3" />
                  )}
                  {currentUser.name} ({isAdmin ? 'Admin' : 'Travailleur'})
                </span>
              </div>
            </div>
          </div>

          <button
            onClick={handleLogout}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 active:scale-95 text-stone-700 text-xs font-semibold transition"
            title="Changer d'utilisateur"
          >
            <LogOut className="w-4 h-4" />
            <span>Quitter</span>
          </button>
        </div>
      </header>

      {syncError && (
        <div className="bg-amber-50 border-b border-amber-200 px-4 py-2 text-center text-[11px] font-medium text-amber-900">
          Synchronisation Supabase indisponible : {syncError}
        </div>
      )}

      {/* Contenu Principal selon l'onglet actif et le rôle */}
      <main className="flex-1 w-full max-w-3xl mx-auto px-4 pt-4">
        {activeTab === 'pos' && (
          <POSScreen
            services={appData.services}
            clients={appData.clients}
            currentUser={currentUser}
            onCompleteSale={(newSale, updatedClient) => {
              setAppData((prev) => {
                const clientExists = prev.clients.some(
                  (c) => c.id === updatedClient.id
                );
                const nextClients = clientExists
                  ? prev.clients.map((c) =>
                      c.id === updatedClient.id ? updatedClient : c
                    )
                  : [updatedClient, ...prev.clients];

                return {
                  ...prev,
                  clients: nextClients,
                  sales: [newSale, ...prev.sales]
                };
              });
              showToast(
                `Facture de ${formatMAD(newSale.totalPaid)} validée pour ${newSale.clientName} !`
              );
            }}
            showToast={showToast}
          />
        )}

        {/* Les écrans suivants sont strictement réservés à l'Admin */}
        {isAdmin && activeTab === 'clients' && (
          <ClientsScreen
            clients={appData.clients}
            services={appData.services}
            sales={appData.sales}
          />
        )}

        {isAdmin && activeTab === 'services' && (
          <ServicesScreen
            services={appData.services}
            onUpdateServices={(nextServices) => {
              setAppData((prev) => ({ ...prev, services: nextServices }));
            }}
            showToast={showToast}
          />
        )}

        {isAdmin && activeTab === 'accounting' && (
          <AccountingScreen sales={appData.sales} />
        )}

        {isAdmin && activeTab === 'team' && (
          <TeamScreen
            adminPin={appData.adminPin}
            workers={appData.workers}
            onUpdateAdminPin={(newPin) => {
              setAppData((prev) => ({ ...prev, adminPin: newPin }));
              showToast('Code PIN Admin mis à jour !');
            }}
            onUpdateWorkers={(nextWorkers) => {
              setAppData((prev) => ({ ...prev, workers: nextWorkers }));
            }}
            onResetDemo={handleResetDemoData}
            showToast={showToast}
          />
        )}
      </main>

      {/* Navigation Inférieure (Bottom Bar) - Adaptée au rôle */}
      {isAdmin ? (
        <nav className="fixed bottom-0 inset-x-0 z-40 bg-white border-t border-rose-100 shadow-[0_-4px_20px_rgba(0,0,0,0.05)]">
          <div className="max-w-3xl mx-auto grid grid-cols-5">
            <NavTab
              active={activeTab === 'pos'}
              onClick={() => setActiveTab('pos')}
              icon={<Scissors className="w-5 h-5" />}
              label="Caisse"
            />
            <NavTab
              active={activeTab === 'clients'}
              onClick={() => setActiveTab('clients')}
              icon={<Users className="w-5 h-5" />}
              label="Clientes"
            />
            <NavTab
              active={activeTab === 'services'}
              onClick={() => setActiveTab('services')}
              icon={<Sparkles className="w-5 h-5" />}
              label="Services"
            />
            <NavTab
              active={activeTab === 'accounting'}
              onClick={() => setActiveTab('accounting')}
              icon={<Calculator className="w-5 h-5" />}
              label="Compta"
            />
            <NavTab
              active={activeTab === 'team'}
              onClick={() => setActiveTab('team')}
              icon={<Settings className="w-5 h-5" />}
              label="Équipe"
            />
          </div>
        </nav>
      ) : (
        /* Barre d'information minimale pour le travailleur */
        <div className="fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur border-t border-rose-100 py-2.5 px-4 text-center">
          <p className="text-xs text-stone-500 flex items-center justify-center gap-1.5">
            <Lock className="w-3.5 h-3.5 text-rose-700" />
            <span>Mode Caisse Travailleur • Accès sécurisé</span>
          </p>
        </div>
      )}
    </div>
  );
}

function NavTab({ active, onClick, icon, label }) {
  return (
    <button
      onClick={onClick}
      className={`flex flex-col items-center justify-center py-2.5 px-1 transition relative ${
        active
          ? 'text-rose-800 font-bold'
          : 'text-stone-400 hover:text-stone-600 font-medium'
      }`}
    >
      {active && (
        <span className="absolute top-0 w-8 h-1 rounded-b-full bg-rose-800" />
      )}
      <div className={`p-1 rounded-xl ${active ? 'bg-rose-50' : ''}`}>
        {icon}
      </div>
      <span className="text-[11px] mt-0.5">{label}</span>
    </button>
  );
}

// ============================================================================
// 1. ÉCRAN DE CONNEXION (ADMIN OU TRAVAILLEUR VIA CODE PIN)
// ============================================================================

function LoginScreen({ adminPin, workers, onLogin }) {
  const [selectedProfile, setSelectedProfile] = useState({
    role: 'admin',
    id: 'admin',
    name: 'Admin'
  });
  const [pinInput, setPinInput] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [loginLocks, setLoginLocks] = useState(loadLoginLocks);
  const [now, setNow] = useState(() => Date.now());

  const activeWorkers = workers.filter((w) => w.active);

  const currentLock = loginLocks[selectedProfile.id];
  const lockRemainingMs =
    currentLock?.lockedUntil && currentLock.lockedUntil > now
      ? currentLock.lockedUntil - now
      : 0;
  const isLocked = lockRemainingMs > 0;
  const failedAttempts =
    currentLock?.lockedUntil && currentLock.lockedUntil > now
      ? currentLock.attempts
      : 0;

  // Met à jour le compte à rebours chaque seconde.
  useEffect(() => {
    const interval = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(interval);
  }, []);

  const persistLocks = (nextLocks) => {
    setLoginLocks(nextLocks);
    try {
      localStorage.setItem(
        LOGIN_LOCK_STORAGE_KEY,
        JSON.stringify(nextLocks)
      );
    } catch (e) {
      console.error('Erreur sauvegarde verrouillage:', e);
    }
  };

  const clearLock = (profileId) => {
    if (!loginLocks[profileId]) return;
    const next = { ...loginLocks };
    delete next[profileId];
    persistLocks(next);
  };

  // Supprime automatiquement les verrouillages arrivés à expiration.
  useEffect(() => {
    const expiredIds = Object.keys(loginLocks).filter(
      (id) => loginLocks[id]?.lockedUntil && loginLocks[id].lockedUntil <= now
    );
    if (expiredIds.length === 0) return;

    const next = { ...loginLocks };
    expiredIds.forEach((id) => delete next[id]);
    persistLocks(next);
    setErrorMsg((message) =>
      message?.startsWith('Trop de tentatives') ? '' : message
    );
  }, [now, loginLocks]);

  const registerFailure = () => {
    const previous = loginLocks[selectedProfile.id];
    const previousAttempts =
      previous?.lockedUntil && previous.lockedUntil > Date.now()
        ? MAX_LOGIN_ATTEMPTS
        : previous?.attempts || 0;
    const attempts = previousAttempts + 1;
    const lockedUntil =
      attempts >= MAX_LOGIN_ATTEMPTS
        ? Date.now() + LOGIN_LOCK_DURATION_MS
        : 0;

    persistLocks({
      ...loginLocks,
      [selectedProfile.id]: { attempts, lockedUntil }
    });
    setNow(Date.now());

    if (lockedUntil) {
      setErrorMsg('Trop de tentatives. Profil bloqué pendant 1 heure.');
    } else {
      setErrorMsg(
        `Code PIN incorrect (${attempts}/${MAX_LOGIN_ATTEMPTS})`
      );
    }
    setTimeout(() => setPinInput(''), 400);
  };

  const handleDigit = (digit) => {
    if (isLocked) return;
    setErrorMsg('');
    if (pinInput.length < 4) {
      const nextPin = pinInput + digit;
      setPinInput(nextPin);
      if (nextPin.length === 4) {
        verifyPin(nextPin);
      }
    }
  };

  const handleDelete = () => {
    if (isLocked) return;
    setErrorMsg('');
    setPinInput((prev) => prev.slice(0, -1));
  };

  const verifyPin = (pinToCheck) => {
    if (isLocked) return;

    if (selectedProfile.role === 'admin') {
      if (pinToCheck === adminPin) {
        clearLock('admin');
        onLogin({ role: 'admin', id: 'admin', name: 'Admin' });
      } else {
        registerFailure();
      }
    } else {
      const worker = activeWorkers.find((w) => w.id === selectedProfile.id);
      if (worker && worker.pin === pinToCheck) {
        clearLock(worker.id);
        onLogin({ role: 'worker', id: worker.id, name: worker.name });
      } else {
        registerFailure();
      }
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-rose-100/70 via-rose-50/40 to-white flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-3xl shadow-xl border border-rose-100 p-6 sm:p-8">
        {/* Logo & Titre */}
        <div className="text-center mb-6">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-gradient-to-br from-rose-700 to-rose-950 text-white flex items-center justify-center shadow-lg mb-3">
            <Scissors className="w-8 h-8" />
          </div>
          <h1 className="text-2xl font-extrabold text-stone-900">
            Salon Ritaj
          </h1>
          <p className="text-sm text-stone-500 mt-1">
            Système Caisse & Fidélité • Salon Maroc
          </p>
        </div>

        {/* Sélecteur de Profil (Admin ou Travailleurs) */}
        <div className="mb-6">
          <label className="block text-xs font-bold uppercase tracking-wider text-stone-400 mb-2.5 text-center">
            1. Choisissez votre profil
          </label>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => {
                setSelectedProfile({ role: 'admin', id: 'admin', name: 'Admin' });
                setPinInput('');
                setErrorMsg('');
              }}
              className={`flex items-center gap-2.5 p-3 rounded-2xl border-2 text-left transition ${
                selectedProfile.role === 'admin'
                  ? 'border-rose-800 bg-rose-50/70 text-rose-950 shadow-sm'
                  : 'border-stone-200 bg-white text-stone-600 hover:border-rose-200'
              }`}
            >
              <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center shrink-0">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="font-bold text-sm truncate">Admin</div>
                <div className="text-[11px] text-stone-500">Accès total</div>
              </div>
            </button>

            {activeWorkers.map((worker) => {
              const isSelected =
                selectedProfile.role === 'worker' &&
                selectedProfile.id === worker.id;
              return (
                <button
                  key={worker.id}
                  type="button"
                  onClick={() => {
                    setSelectedProfile({
                      role: 'worker',
                      id: worker.id,
                      name: worker.name
                    });
                    setPinInput('');
                    setErrorMsg('');
                  }}
                  className={`flex items-center gap-2.5 p-3 rounded-2xl border-2 text-left transition ${
                    isSelected
                      ? 'border-rose-800 bg-rose-50/70 text-rose-950 shadow-sm'
                      : 'border-stone-200 bg-white text-stone-600 hover:border-rose-200'
                  }`}
                >
                  <div className="w-9 h-9 rounded-xl bg-rose-100 text-rose-800 flex items-center justify-center shrink-0">
                    <UserCheck className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="font-bold text-sm truncate">{worker.name}</div>
                    <div className="text-[11px] text-stone-500">Caisse</div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Saisie du Code PIN à 4 chiffres */}
        <div className="mb-4">
          <label className="block text-xs font-bold uppercase tracking-wider text-stone-400 mb-3 text-center">
            {isLocked
              ? '2. Profil temporairement bloqué'
              : `2. Entrez le code PIN (${selectedProfile.name})`}
          </label>

          {/* Pastilles PIN */}
          <div className="flex justify-center gap-4 mb-3">
            {[0, 1, 2, 3].map((idx) => (
              <div
                key={idx}
                className={`w-4 h-4 rounded-full transition-all duration-150 ${
                  idx < pinInput.length
                    ? 'bg-rose-800 scale-110'
                    : 'bg-stone-200'
                }`}
              />
            ))}
          </div>

          {isLocked ? (
            <div className="flex items-center justify-center gap-2 rounded-2xl bg-red-50 border border-red-200 px-3 py-2.5 text-xs font-semibold text-red-700 mb-2">
              <Lock className="w-4 h-4 shrink-0" />
              <span>
                Trop de tentatives. Réessayez dans{' '}
                {formatLockRemaining(lockRemainingMs)}.
              </span>
            </div>
          ) : (
            errorMsg && (
              <p className="text-center text-xs font-semibold text-red-600 mb-2">
                {errorMsg}
              </p>
            )
          )}

          {/* Pavé numérique tactile */}
          <div
            className={`grid grid-cols-3 gap-2.5 max-w-[270px] mx-auto mt-4 ${
              isLocked ? 'pointer-events-none opacity-40' : ''
            }`}
          >
            {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((num) => (
              <button
                key={num}
                type="button"
                onClick={() => handleDigit(String(num))}
                className="h-14 rounded-2xl bg-stone-50 hover:bg-rose-50 active:bg-rose-100 active:scale-95 border border-stone-200 text-xl font-bold text-stone-800 transition"
              >
                {num}
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                setPinInput('');
                setErrorMsg('');
              }}
              className="h-14 rounded-2xl bg-stone-100 hover:bg-stone-200 active:scale-95 text-xs font-bold text-stone-600 transition"
            >
              Effacer
            </button>
            <button
              type="button"
              onClick={() => handleDigit('0')}
              className="h-14 rounded-2xl bg-stone-50 hover:bg-rose-50 active:bg-rose-100 active:scale-95 border border-stone-200 text-xl font-bold text-stone-800 transition"
            >
              0
            </button>
            <button
              type="button"
              onClick={handleDelete}
              className="h-14 rounded-2xl bg-stone-100 hover:bg-stone-200 active:scale-95 flex items-center justify-center text-stone-700 transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <p className="mt-6 pt-4 border-t border-stone-100 text-center text-[11px] text-stone-400">
          Code PIN oublié ? Contactez l'administrateur du salon.
        </p>
      </div>
    </div>
  );
}

// ============================================================================
// 2. ÉCRAN CAISSE (UTILISÉ PAR TRAVAILLEUR & ADMIN)
// ============================================================================

function POSScreen({ services, clients, currentUser, onCompleteSale, showToast }) {
  const [phoneInput, setPhoneInput] = useState('');
  const [newClientName, setNewClientName] = useState('');
  // Liste des services sélectionnés : [{ uid, serviceId, applyReward }]
  const [cart, setCart] = useState([]);

  // Normalisation du téléphone (chiffres uniquement)
  const cleanPhone = phoneInput.replace(/\D/g, '');

  // Recherche instantanée de la cliente par numéro de téléphone
  const matchedClient = useMemo(() => {
    if (cleanPhone.length < 4) return null;
    return (
      clients.find((c) => c.phone.replace(/\D/g, '') === cleanPhone) || null
    );
  }, [cleanPhone, clients]);

  // Suggestions rapides de numéros existants pendant la frappe
  const phoneSuggestions = useMemo(() => {
    if (cleanPhone.length < 2 || matchedClient) return [];
    return clients
      .filter((c) => c.phone.replace(/\D/g, '').includes(cleanPhone))
      .slice(0, 3);
  }, [cleanPhone, clients, matchedClient]);

  // Ajouter ou retirer un service du panier
  const toggleServiceInCart = (service) => {
    const existingIndex = cart.findIndex((item) => item.serviceId === service.id);
    if (existingIndex !== -1) {
      // Retirer du panier
      setCart((prev) => prev.filter((_, i) => i !== existingIndex));
    } else {
      // Vérifier si la cliente a droit à la récompense fidélité pour ce service
      const currentVisits = matchedClient?.loyaltyCounts?.[service.id] || 0;
      const isEligible =
        service.loyaltyEnabled && currentVisits >= service.requiredVisits;

      setCart((prev) => [
        ...prev,
        {
          uid: `${service.id}_${Date.now()}`,
          serviceId: service.id,
          applyReward: isEligible // Activé automatiquement si éligible, désactivable en 1 clic
        }
      ]);
    }
  };

  // Mettre à jour l'éligibilité fidélité si la cliente change après sélection des services
  useEffect(() => {
    setCart((prev) =>
      prev.map((item) => {
        const srv = services.find((s) => s.id === item.serviceId);
        if (!srv || !srv.loyaltyEnabled) return { ...item, applyReward: false };
        const visits = matchedClient?.loyaltyCounts?.[srv.id] || 0;
        const isEligible = visits >= srv.requiredVisits;
        return {
          ...item,
          applyReward: isEligible ? item.applyReward : false
        };
      })
    );
  }, [matchedClient, services]);

  // Basculer l'application de la récompense en 1 clic
  const toggleRewardOnCartItem = (serviceId) => {
    setCart((prev) =>
      prev.map((item) =>
        item.serviceId === serviceId
          ? { ...item, applyReward: !item.applyReward }
          : item
      )
    );
  };

  // Calcul détaillé des lignes de la facture
  const computedCartItems = useMemo(() => {
    return cart
      .map((item) => {
        const srv = services.find((s) => s.id === item.serviceId);
        if (!srv) return null;

        const currentVisits = matchedClient?.loyaltyCounts?.[srv.id] || 0;
        const isEligible =
          srv.loyaltyEnabled && currentVisits >= srv.requiredVisits;
        const rewardActive = isEligible && item.applyReward;

        let paidPrice = srv.price;
        let discountLabel = null;

        if (rewardActive) {
          if (srv.rewardType === 'free') {
            paidPrice = 0;
            discountLabel = 'Fidélité Gratuit (100%)';
          } else {
            const pct = Number(srv.rewardValue) || 0;
            paidPrice = Math.max(
              0,
              Math.round((srv.price * (100 - pct)) / 100)
            );
            discountLabel = `Fidélité -${pct}%`;
          }
        }

        return {
          ...item,
          service: srv,
          currentVisits,
          isEligible,
          rewardActive,
          paidPrice,
          discountLabel
        };
      })
      .filter(Boolean);
  }, [cart, services, matchedClient]);

  const totalToPay = computedCartItems.reduce(
    (sum, item) => sum + item.paidPrice,
    0
  );

  // Validation de la facture
  const handleValidateInvoice = () => {
    if (cleanPhone.length < 8) {
      showToast('Veuillez saisir un numéro de téléphone valide (ex: 06...).', 'error');
      return;
    }
    if (!matchedClient && !newClientName.trim()) {
      showToast('Veuillez saisir le nom de la nouvelle cliente.', 'error');
      return;
    }
    if (computedCartItems.length === 0) {
      showToast('Sélectionnez au moins un service réalisé.', 'error');
      return;
    }

    // Préparation ou mise à jour de la fiche cliente et de ses compteurs de fidélité
    const targetClient = matchedClient
      ? {
          ...matchedClient,
          loyaltyCounts: { ...(matchedClient.loyaltyCounts || {}) }
        }
      : {
          id: `cli_${Date.now()}`,
          name: newClientName.trim(),
          phone: cleanPhone,
          loyaltyCounts: {},
          createdAt: new Date().toISOString()
        };

    // Mise à jour des compteurs par service :
    // - Si récompense utilisée -> remise à 0
    // - Sinon (service payé normalement) -> +1 passage
    computedCartItems.forEach((item) => {
      const srv = item.service;
      if (!srv.loyaltyEnabled) return;

      if (item.rewardActive) {
        targetClient.loyaltyCounts[srv.id] = 0;
      } else {
        const prevCount = targetClient.loyaltyCounts[srv.id] || 0;
        targetClient.loyaltyCounts[srv.id] = prevCount + 1;
      }
    });

    // Calcul des coûts et bénéfice brut (enregistré pour la comptabilité Admin)
    const totalCost = computedCartItems.reduce(
      (sum, item) => sum + Number(item.service.productCost || 0),
      0
    );
    const grossProfit = totalToPay - totalCost;

    const newSale = {
      id: `sale_${Date.now()}`,
      date: new Date().toISOString(),
      clientId: targetClient.id,
      clientName: targetClient.name,
      clientPhone: targetClient.phone,
      operatorName: currentUser.name,
      items: computedCartItems.map((item) => ({
        serviceId: item.service.id,
        serviceName: item.service.name,
        basePrice: item.service.price,
        paidPrice: item.paidPrice,
        productCost: item.service.productCost,
        loyaltyApplied: item.rewardActive,
        discountLabel: item.discountLabel
      })),
      totalPaid: totalToPay,
      totalCost,
      grossProfit
    };

    onCompleteSale(newSale, targetClient);

    // Réinitialisation du formulaire de caisse
    setPhoneInput('');
    setNewClientName('');
    setCart([]);
  };

  return (
    <div className="space-y-5">
      {/* ÉTAPE 1 : IDENTIFICATION CLIENTE PAR TÉLÉPHONE */}
      <section className="bg-white rounded-3xl p-4 sm:p-5 shadow-sm border border-rose-100">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-bold uppercase tracking-wider text-rose-900 flex items-center gap-2">
            <Phone className="w-4 h-4 text-rose-700" />
            1. Numéro de la cliente
          </h2>
          {matchedClient && (
            <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
              Cliente fidèle trouvée
            </span>
          )}
        </div>

        <div className="relative">
          <input
            type="tel"
            inputMode="tel"
            value={phoneInput}
            onChange={(e) => setPhoneInput(e.target.value)}
            placeholder="Ex : 06 61 23 45 67"
            className="w-full text-lg font-bold tracking-wide px-4 py-3.5 rounded-2xl bg-stone-50 border-2 border-stone-200 focus:border-rose-700 focus:bg-white outline-none transition"
          />
          {phoneInput && (
            <button
              type="button"
              onClick={() => {
                setPhoneInput('');
                setNewClientName('');
              }}
              className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 rounded-full bg-stone-200 text-stone-600 hover:bg-stone-300"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Suggestions rapides si début de numéro */}
        {phoneSuggestions.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {phoneSuggestions.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setPhoneInput(c.phone)}
                className="text-xs bg-rose-50 hover:bg-rose-100 text-rose-900 px-3 py-1.5 rounded-xl font-medium border border-rose-200 transition"
              >
                {c.phone} — {c.name}
              </button>
            ))}
          </div>
        )}

        {/* Fiche cliente existante & compteurs de fidélité */}
        {matchedClient && (
          <div className="mt-4 p-3.5 rounded-2xl bg-gradient-to-r from-rose-50 to-amber-50/60 border border-rose-200">
            <div className="flex items-center justify-between mb-2">
              <div>
                <p className="text-xs text-stone-500">Fiche cliente</p>
                <p className="text-base font-extrabold text-stone-900">
                  {matchedClient.name}
                </p>
              </div>
              <Award className="w-6 h-6 text-amber-600" />
            </div>

            {/* Progression fidélité par service */}
            <div className="space-y-2 mt-3 pt-2.5 border-t border-rose-200/70">
              <p className="text-[11px] font-bold uppercase tracking-wider text-stone-500">
                Suivi Fidélité par Service :
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {services
                  .filter((s) => s.loyaltyEnabled)
                  .map((srv) => {
                    const count = matchedClient.loyaltyCounts?.[srv.id] || 0;
                    const ready = count >= srv.requiredVisits;
                    return (
                      <div
                        key={srv.id}
                        className={`flex items-center justify-between px-3 py-2 rounded-xl text-xs border ${
                          ready
                            ? 'bg-emerald-50 border-emerald-300 text-emerald-950 font-bold'
                            : 'bg-white/80 border-stone-200 text-stone-700'
                        }`}
                      >
                        <span className="truncate pr-2">{srv.name}</span>
                        <span className="shrink-0 font-mono">
                          {count}/{srv.requiredVisits}{' '}
                          {ready && (
                            <span className="ml-1 inline-block px-1.5 py-0.5 rounded bg-emerald-600 text-white text-[10px]">
                              {srv.rewardType === 'free'
                                ? 'GRATUIT'
                                : `-${srv.rewardValue}%`}
                            </span>
                          )}
                        </span>
                      </div>
                    );
                  })}
              </div>
            </div>
          </div>
        )}

        {/* Création rapide si nouveau numéro */}
        {cleanPhone.length >= 8 && !matchedClient && (
          <div className="mt-4 p-3.5 rounded-2xl bg-amber-50/70 border border-amber-200">
            <div className="flex items-center gap-2 text-amber-900 text-xs font-bold mb-2">
              <UserPlus className="w-4 h-4" />
              <span>Nouvelle cliente — Création automatique de sa fiche :</span>
            </div>
            <input
              type="text"
              value={newClientName}
              onChange={(e) => setNewClientName(e.target.value)}
              placeholder="Nom et prénom de la cliente (ex: Sara Alami)"
              className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-amber-300 focus:border-rose-700 outline-none text-sm font-medium"
            />
          </div>
        )}
      </section>

      {/* ÉTAPE 2 : SÉLECTION DES SERVICES (PRIX UNIQUEMENT, SANS COÛT PRODUIT) */}
      <section className="bg-white rounded-3xl p-4 sm:p-5 shadow-sm border border-rose-100">
        <h2 className="text-sm font-bold uppercase tracking-wider text-rose-900 flex items-center gap-2 mb-3">
          <Scissors className="w-4 h-4 text-rose-700" />
          2. Services réalisés
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {services.map((srv) => {
            const isSelected = cart.some((item) => item.serviceId === srv.id);
            const visits = matchedClient?.loyaltyCounts?.[srv.id] || 0;
            const rewardReady =
              srv.loyaltyEnabled && visits >= srv.requiredVisits;

            return (
              <button
                key={srv.id}
                type="button"
                onClick={() => toggleServiceInCart(srv)}
                className={`p-3.5 rounded-2xl border-2 text-left transition flex items-center justify-between active:scale-[0.99] ${
                  isSelected
                    ? 'border-rose-800 bg-rose-50/80 shadow-sm'
                    : 'border-stone-200 bg-white hover:border-rose-200'
                }`}
              >
                <div className="min-w-0 pr-2">
                  <div className="font-bold text-stone-900 text-sm flex items-center gap-1.5">
                    <span className="truncate">{srv.name}</span>
                  </div>
                  {srv.loyaltyEnabled && (
                    <p className="text-[11px] text-stone-500 mt-0.5">
                      {srv.requiredVisits} fois →{' '}
                      {srv.rewardType === 'free'
                        ? 'Gratuit'
                        : `-${srv.rewardValue}%`}
                    </p>
                  )}
                  {rewardReady && (
                    <span className="mt-1 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                      <Gift className="w-3 h-3" />
                      Cadeau disponible !
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2.5 shrink-0">
                  <span className="font-extrabold text-sm text-rose-900">
                    {formatMAD(srv.price)}
                  </span>
                  <div
                    className={`w-6 h-6 rounded-full flex items-center justify-center border ${
                      isSelected
                        ? 'bg-rose-800 border-rose-800 text-white'
                        : 'border-stone-300 bg-stone-50'
                    }`}
                  >
                    {isSelected && <Check className="w-3.5 h-3.5" />}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* ÉTAPE 3 : RÉCAPITULATIF FACTURE & VALIDATION EN 1 CLIC */}
      {computedCartItems.length > 0 && (
        <section className="bg-white rounded-3xl p-4 sm:p-5 shadow-md border-2 border-rose-200">
          <h2 className="text-sm font-bold uppercase tracking-wider text-rose-900 mb-3">
            3. Détail de la facture
          </h2>

          <div className="space-y-3 divide-y divide-stone-100">
            {computedCartItems.map((item) => (
              <div
                key={item.uid}
                className="pt-2.5 first:pt-0 flex flex-col gap-2"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-bold text-stone-900 text-sm">
                      {item.service.name}
                    </p>
                    {item.service.loyaltyEnabled && (
                      <p className="text-xs text-stone-500">
                        Compteur actuel : {item.currentVisits}/
                        {item.service.requiredVisits}
                      </p>
                    )}
                  </div>

                  <div className="text-right">
                    {item.rewardActive ? (
                      <div>
                        <span className="text-xs line-through text-stone-400 mr-1.5">
                          {formatMAD(item.service.price)}
                        </span>
                        <span className="font-extrabold text-base text-emerald-700">
                          {formatMAD(item.paidPrice)}
                        </span>
                      </div>
                    ) : (
                      <span className="font-extrabold text-base text-stone-900">
                        {formatMAD(item.paidPrice)}
                      </span>
                    )}
                  </div>
                </div>

                {/* Bandeau Cadeau Fidélité activable/désactivable en 1 clic */}
                {item.isEligible && (
                  <div className="flex items-center justify-between bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2">
                    <div className="flex items-center gap-2 text-emerald-900 text-xs font-bold">
                      <Gift className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span>
                        Récompense fidélité (
                        {item.service.rewardType === 'free'
                          ? 'Gratuit'
                          : `-${item.service.rewardValue}%`}
                        )
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => toggleRewardOnCartItem(item.service.id)}
                      className={`px-3 py-1 rounded-lg text-xs font-bold transition ${
                        item.rewardActive
                          ? 'bg-emerald-600 text-white shadow-sm'
                          : 'bg-white text-emerald-800 border border-emerald-300'
                      }`}
                    >
                      {item.rewardActive ? 'Appliquée ✓' : 'Appliquer'}
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Total à encaisser */}
          <div className="mt-4 pt-4 border-t-2 border-dashed border-stone-200 flex items-center justify-between">
            <span className="text-base font-bold text-stone-700">
              Total à payer
            </span>
            <span className="text-2xl font-black text-rose-900">
              {formatMAD(totalToPay)}
            </span>
          </div>

          <button
            type="button"
            onClick={handleValidateInvoice}
            className="mt-4 w-full py-4 rounded-2xl bg-gradient-to-r from-rose-800 to-rose-950 hover:from-rose-700 hover:to-rose-900 active:scale-[0.99] text-white font-extrabold text-base shadow-lg flex items-center justify-center gap-2 transition"
          >
            <CheckCircle2 className="w-5 h-5" />
            <span>Valider la facture ({formatMAD(totalToPay)})</span>
          </button>
        </section>
      )}
    </div>
  );
}

// ============================================================================
// 3. ONGLET CLIENTES & FIDÉLITÉ (ADMIN UNIQUEMENT)
// ============================================================================

function ClientsScreen({ clients, services, sales }) {
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedClientId, setExpandedClientId] = useState(null);

  const filteredClients = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return clients;
    return clients.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.phone.replace(/\s/g, '').includes(q.replace(/\s/g, ''))
    );
  }, [clients, searchQuery]);

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-3xl p-4 shadow-sm border border-rose-100">
        <h2 className="text-lg font-extrabold text-stone-900 mb-1">
          Fichier Clientes ({clients.length})
        </h2>
        <p className="text-xs text-stone-500 mb-3">
          Consultez les compteurs de fidélité et l'historique des passages.
        </p>

        <div className="relative">
          <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Rechercher par nom ou numéro (06...)..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-stone-50 border border-stone-200 focus:border-rose-700 outline-none text-sm"
          />
        </div>
      </div>

      <div className="space-y-3">
        {filteredClients.length === 0 ? (
          <div className="bg-white rounded-3xl p-8 text-center text-stone-400 text-sm border border-stone-100">
            Aucune cliente trouvée.
          </div>
        ) : (
          filteredClients.map((client) => {
            const clientSales = sales.filter((s) => s.clientId === client.id);
            const totalSpent = clientSales.reduce(
              (sum, s) => sum + s.totalPaid,
              0
            );
            const isExpanded = expandedClientId === client.id;

            return (
              <div
                key={client.id}
                className="bg-white rounded-3xl p-4 shadow-sm border border-rose-100"
              >
                <div
                  onClick={() =>
                    setExpandedClientId(isExpanded ? null : client.id)
                  }
                  className="flex items-center justify-between cursor-pointer"
                >
                  <div>
                    <h3 className="font-bold text-stone-900 text-base">
                      {client.name}
                    </h3>
                    <p className="text-xs text-stone-500 font-mono mt-0.5">
                      {client.phone} • {clientSales.length} visite(s) •{' '}
                      <span className="font-semibold text-rose-800">
                        {formatMAD(totalSpent)}
                      </span>
                    </p>
                  </div>
                  <ChevronRight
                    className={`w-5 h-5 text-stone-400 transition-transform ${
                      isExpanded ? 'rotate-90' : ''
                    }`}
                  />
                </div>

                {/* Pastilles de fidélité en cours */}
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {services
                    .filter((s) => s.loyaltyEnabled)
                    .map((srv) => {
                      const count = client.loyaltyCounts?.[srv.id] || 0;
                      const ready = count >= srv.requiredVisits;
                      return (
                        <span
                          key={srv.id}
                          className={`text-[11px] px-2.5 py-1 rounded-lg font-medium border ${
                            ready
                              ? 'bg-emerald-50 border-emerald-300 text-emerald-800 font-bold'
                              : 'bg-stone-50 border-stone-200 text-stone-600'
                          }`}
                        >
                          {srv.name}: {count}/{srv.requiredVisits}
                          {ready ? ' 🎁' : ''}
                        </span>
                      );
                    })}
                </div>

                {/* Historique détaillé des visites si ouvert */}
                {isExpanded && (
                  <div className="mt-4 pt-3 border-t border-stone-100 space-y-2">
                    <p className="text-xs font-bold text-stone-500 uppercase">
                      Historique des factures :
                    </p>
                    {clientSales.length === 0 ? (
                      <p className="text-xs text-stone-400">
                        Aucune facture enregistrée.
                      </p>
                    ) : (
                      clientSales.map((sale) => (
                        <div
                          key={sale.id}
                          className="p-2.5 rounded-xl bg-stone-50 text-xs flex justify-between items-start"
                        >
                          <div>
                            <p className="font-semibold text-stone-700">
                              {formatDateTime(sale.date)}
                            </p>
                            <p className="text-stone-500 mt-0.5">
                              {sale.items
                                .map((i) => i.serviceName)
                                .join(' + ')}
                            </p>
                          </div>
                          <span className="font-bold text-rose-900">
                            {formatMAD(sale.totalPaid)}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

// ============================================================================
// 4. ONGLET SERVICES, COÛTS & RÈGLES FIDÉLITÉ MODIFIABLES (ADMIN UNIQUEMENT)
// ============================================================================

function ServicesScreen({ services, onUpdateServices, showToast }) {
  const [editingService, setEditingService] = useState(null); // null | service object (ou nouveau)
  const [isNew, setIsNew] = useState(false);

  const openNewModal = () => {
    setIsNew(true);
    setEditingService({
      id: `srv_${Date.now()}`,
      name: '',
      price: 100,
      productCost: 15,
      loyaltyEnabled: true,
      requiredVisits: 4,
      rewardType: 'percentage',
      rewardValue: 50
    });
  };

  const openEditModal = (srv) => {
    setIsNew(false);
    setEditingService({ ...srv });
  };

  const handleSaveService = (e) => {
    e.preventDefault();
    if (!editingService.name.trim()) {
      showToast('Le nom du service est obligatoire.', 'error');
      return;
    }
    const cleanService = {
      ...editingService,
      name: editingService.name.trim(),
      price: Math.max(0, Number(editingService.price) || 0),
      productCost: Math.max(0, Number(editingService.productCost) || 0),
      requiredVisits: Math.max(1, Math.round(Number(editingService.requiredVisits) || 4)),
      rewardValue:
        editingService.rewardType === 'free'
          ? 100
          : Math.min(100, Math.max(1, Number(editingService.rewardValue) || 50))
    };

    if (isNew) {
      onUpdateServices([...services, cleanService]);
      showToast(`Service "${cleanService.name}" ajouté !`);
    } else {
      onUpdateServices(
        services.map((s) => (s.id === cleanService.id ? cleanService : s))
      );
      showToast(`Service "${cleanService.name}" modifié !`);
    }
    setEditingService(null);
  };

  const handleDeleteService = (id, name) => {
    onUpdateServices(services.filter((s) => s.id !== id));
    showToast(`Service "${name}" supprimé.`);
  };

  return (
    <div className="space-y-4">
      {/* En-tête + bouton Ajouter */}
      <div className="bg-white rounded-3xl p-4 shadow-sm border border-rose-100 flex items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold text-stone-900">
            Services & Fidélité
          </h2>
          <p className="text-xs text-stone-500">
            Modifiez librement les prix, coûts produits et cadeaux fidélité.
          </p>
        </div>
        <button
          type="button"
          onClick={openNewModal}
          className="shrink-0 flex items-center gap-1.5 px-4 py-2.5 rounded-2xl bg-rose-800 hover:bg-rose-900 text-white text-xs font-bold shadow-sm transition"
        >
          <Plus className="w-4 h-4" />
          <span>Ajouter</span>
        </button>
      </div>

      {/* Liste des services avec calcul du bénéfice brut */}
      <div className="space-y-3">
        {services.map((srv) => {
          const grossProfit = srv.price - srv.productCost;
          const marginPct =
            srv.price > 0 ? Math.round((grossProfit / srv.price) * 100) : 0;

          return (
            <div
              key={srv.id}
              className="bg-white rounded-3xl p-4 shadow-sm border border-rose-100"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="font-extrabold text-stone-900 text-base">
                    {srv.name}
                  </h3>
                  <div className="flex flex-wrap items-center gap-2 mt-1.5 text-xs">
                    <span className="px-2.5 py-1 rounded-lg bg-stone-100 font-bold text-stone-800">
                      Prix : {formatMAD(srv.price)}
                    </span>
                    <span className="px-2.5 py-1 rounded-lg bg-amber-50 text-amber-800 font-medium">
                      Coût produit : {formatMAD(srv.productCost)}
                    </span>
                    <span className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 font-bold">
                      Bénéfice brut : +{formatMAD(grossProfit)} ({marginPct}%)
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => openEditModal(srv)}
                    className="p-2 rounded-xl bg-stone-100 hover:bg-rose-100 text-stone-700 hover:text-rose-900 transition"
                    title="Modifier"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteService(srv.id, srv.name)}
                    className="p-2 rounded-xl bg-stone-100 hover:bg-red-100 text-stone-500 hover:text-red-700 transition"
                    title="Supprimer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Affichage de la règle de fidélité configurée */}
              <div className="mt-3 pt-2.5 border-t border-stone-100 flex items-center justify-between text-xs">
                {srv.loyaltyEnabled ? (
                  <span className="inline-flex items-center gap-1.5 text-rose-900 font-semibold">
                    <Gift className="w-4 h-4 text-rose-700" />
                    <span>
                      Règle : {srv.requiredVisits} fois payées → la{' '}
                      {srv.requiredVisits + 1}e fois{' '}
                      <strong className="text-emerald-700">
                        {srv.rewardType === 'free'
                          ? 'GRATUITE (100%)'
                          : `à -${srv.rewardValue}%`}
                      </strong>
                    </span>
                  </span>
                ) : (
                  <span className="text-stone-400">
                    Fidélité désactivée pour ce service
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Modal d'édition / création de service */}
      {editingService && (
        <div className="fixed inset-0 z-50 bg-stone-900/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <form
            onSubmit={handleSaveService}
            className="w-full max-w-lg bg-white rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 shadow-2xl max-h-[92vh] overflow-y-auto space-y-4"
          >
            <div className="flex items-center justify-between border-b border-stone-100 pb-3">
              <h3 className="text-lg font-extrabold text-stone-900">
                {isNew ? 'Nouveau Service' : 'Modifier le Service'}
              </h3>
              <button
                type="button"
                onClick={() => setEditingService(null)}
                className="p-1.5 rounded-full bg-stone-100 text-stone-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-600 mb-1">
                Nom du service
              </label>
              <input
                type="text"
                required
                value={editingService.name}
                onChange={(e) =>
                  setEditingService({ ...editingService, name: e.target.value })
                }
                placeholder="Ex : Brushing, Soin Botox..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 focus:border-rose-700 outline-none text-sm font-semibold"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-stone-600 mb-1">
                  Prix de vente (MAD)
                </label>
                <input
                  type="number"
                  min="0"
                  step="1"
                  required
                  value={editingService.price}
                  onChange={(e) =>
                    setEditingService({
                      ...editingService,
                      price: e.target.value
                    })
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 focus:border-rose-700 outline-none text-sm font-bold"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-600 mb-1">
                  Coût produit (MAD)
                </label>
                <input
                  type="number"
                  min="0"
                  step="1"
                  required
                  value={editingService.productCost}
                  onChange={(e) =>
                    setEditingService({
                      ...editingService,
                      productCost: e.target.value
                    })
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 focus:border-rose-700 outline-none text-sm font-bold"
                />
              </div>
            </div>

            {/* Aperçu en direct du bénéfice brut */}
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-between text-xs">
              <span className="font-semibold text-emerald-900">
                Bénéfice Brut estimé par prestation :
              </span>
              <span className="font-extrabold text-sm text-emerald-800">
                {formatMAD(
                  (Number(editingService.price) || 0) -
                    (Number(editingService.productCost) || 0)
                )}
              </span>
            </div>

            {/* Configuration libre de la Fidélité */}
            <div className="p-4 rounded-2xl bg-rose-50/60 border border-rose-200 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-rose-950 flex items-center gap-1.5">
                  <Gift className="w-4 h-4 text-rose-700" />
                  Programme de Fidélité
                </span>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editingService.loyaltyEnabled}
                    onChange={(e) =>
                      setEditingService({
                        ...editingService,
                        loyaltyEnabled: e.target.checked
                      })
                    }
                    className="w-4 h-4 accent-rose-800 rounded"
                  />
                  <span className="text-xs font-bold text-stone-700">
                    Activer
                  </span>
                </label>
              </div>

              {editingService.loyaltyEnabled && (
                <>
                  <div>
                    <label className="block text-xs font-bold text-stone-600 mb-1">
                      Nombre de fois payées requises (N)
                    </label>
                    <input
                      type="number"
                      min="1"
                      max="50"
                      value={editingService.requiredVisits}
                      onChange={(e) =>
                        setEditingService({
                          ...editingService,
                          requiredVisits: e.target.value
                        })
                      }
                      className="w-full px-3.5 py-2 rounded-xl bg-white border border-rose-200 text-sm font-bold"
                    />
                    <p className="text-[11px] text-stone-500 mt-1">
                      La récompense s'appliquera automatiquement au{' '}
                      <strong>
                        {(Number(editingService.requiredVisits) || 0) + 1}ème
                      </strong>{' '}
                      passage.
                    </p>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-stone-600 mb-1.5">
                      Type de cadeau / récompense
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setEditingService({
                            ...editingService,
                            rewardType: 'percentage',
                            rewardValue:
                              editingService.rewardValue === 100
                                ? 50
                                : editingService.rewardValue
                          })
                        }
                        className={`py-2 px-3 rounded-xl text-xs font-bold border transition ${
                          editingService.rewardType === 'percentage'
                            ? 'bg-rose-800 text-white border-rose-800'
                            : 'bg-white text-stone-700 border-stone-200'
                        }`}
                      >
                        Réduction (%)
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setEditingService({
                            ...editingService,
                            rewardType: 'free',
                            rewardValue: 100
                          })
                        }
                        className={`py-2 px-3 rounded-xl text-xs font-bold border transition ${
                          editingService.rewardType === 'free'
                            ? 'bg-emerald-700 text-white border-emerald-700'
                            : 'bg-white text-stone-700 border-stone-200'
                        }`}
                      >
                        Gratuit (100%)
                      </button>
                    </div>
                  </div>

                  {editingService.rewardType === 'percentage' && (
                    <div>
                      <label className="block text-xs font-bold text-stone-600 mb-1">
                        Pourcentage de réduction (%)
                      </label>
                      <input
                        type="number"
                        min="1"
                        max="100"
                        value={editingService.rewardValue}
                        onChange={(e) =>
                          setEditingService({
                            ...editingService,
                            rewardValue: e.target.value
                          })
                        }
                        className="w-full px-3.5 py-2 rounded-xl bg-white border border-rose-200 text-sm font-bold"
                      />
                    </div>
                  )}
                </>
              )}
            </div>

            <div className="flex gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setEditingService(null)}
                className="flex-1 py-3 rounded-xl bg-stone-100 text-stone-700 font-bold text-sm"
              >
                Annuler
              </button>
              <button
                type="submit"
                className="flex-1 py-3 rounded-xl bg-rose-800 text-white font-bold text-sm shadow-md"
              >
                Enregistrer
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// 5. PAGE COMPTABILITÉ & JOURNAL DES VENTES GROUPÉES (ADMIN UNIQUEMENT)
// ============================================================================

function AccountingScreen({ sales }) {
  // Périodes rapides demandées : Jour, Mois, 3 mois, 6 mois, 12 mois
  const [period, setPeriod] = useState('month'); // 'day' | 'month' | '3months' | '6months' | '12months'

  const periodOptions = [
    { id: 'day', label: "Aujourd'hui" },
    { id: 'month', label: 'Ce mois' },
    { id: '3months', label: '3 mois' },
    { id: '6months', label: '6 mois' },
    { id: '12months', label: '12 mois' }
  ];

  // Filtrage des ventes selon la période sélectionnée
  const filteredSales = useMemo(() => {
    const now = new Date();
    const startOfToday = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate()
    );

    return sales.filter((sale) => {
      const saleDate = new Date(sale.date);
      if (period === 'day') {
        return saleDate >= startOfToday;
      }
      if (period === 'month') {
        return (
          saleDate.getMonth() === now.getMonth() &&
          saleDate.getFullYear() === now.getFullYear()
        );
      }
      const monthsBack =
        period === '3months' ? 3 : period === '6months' ? 6 : 12;
      const cutoff = new Date(now);
      cutoff.setMonth(cutoff.getMonth() - monthsBack);
      return saleDate >= cutoff;
    });
  }, [sales, period]);

  // Totaux financiers de la période
  const totals = useMemo(() => {
    const revenue = filteredSales.reduce((sum, s) => sum + s.totalPaid, 0);
    const productCharges = filteredSales.reduce(
      (sum, s) => sum + s.totalCost,
      0
    );
    const grossProfit = revenue - productCharges;
    const marginPercent =
      revenue > 0 ? Math.round((grossProfit / revenue) * 100) : 0;

    return { revenue, productCharges, grossProfit, marginPercent };
  }, [filteredSales]);

  return (
    <div className="space-y-4">
      {/* Barre de filtres rapides */}
      <div className="bg-white rounded-3xl p-4 shadow-sm border border-rose-100">
        <h2 className="text-lg font-extrabold text-stone-900 mb-3">
          Comptabilité & Ventes
        </h2>
        <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
          {periodOptions.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setPeriod(opt.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition ${
                period === opt.id
                  ? 'bg-rose-800 text-white shadow-sm'
                  : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Les 3 Cartes Financières : CA, Charges Produits, Bénéfice Brut */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {/* Chiffre d'Affaires */}
        <div className="bg-white rounded-3xl p-4 shadow-sm border border-rose-100">
          <div className="flex items-center justify-between text-stone-500 mb-1">
            <span className="text-xs font-bold uppercase">
              Chiffre d'Affaires
            </span>
            <DollarSign className="w-4 h-4 text-rose-700" />
          </div>
          <p className="text-xl font-black text-stone-900">
            {formatMAD(totals.revenue)}
          </p>
          <p className="text-[11px] text-stone-400 mt-0.5">
            {filteredSales.length} facture(s) encaissée(s)
          </p>
        </div>

        {/* Charges Produits */}
        <div className="bg-white rounded-3xl p-4 shadow-sm border border-amber-100">
          <div className="flex items-center justify-between text-amber-800 mb-1">
            <span className="text-xs font-bold uppercase">
              Charges Produits
            </span>
            <Package className="w-4 h-4 text-amber-600" />
          </div>
          <p className="text-xl font-black text-amber-900">
            {formatMAD(totals.productCharges)}
          </p>
          <p className="text-[11px] text-amber-700/70 mt-0.5">
            Coût produits des services vendus
          </p>
        </div>

        {/* Bénéfice Brut Total */}
        <div className="bg-gradient-to-br from-emerald-800 to-emerald-950 text-white rounded-3xl p-4 shadow-md">
          <div className="flex items-center justify-between text-emerald-200 mb-1">
            <span className="text-xs font-bold uppercase">Bénéfice Brut</span>
            <TrendingUp className="w-4 h-4 text-emerald-300" />
          </div>
          <p className="text-xl font-black">
            {formatMAD(totals.grossProfit)}
          </p>
          <p className="text-[11px] text-emerald-200 mt-0.5">
            Marge nette produits : {totals.marginPercent}%
          </p>
        </div>
      </div>

      {/* Journal des Ventes Groupées par Client */}
      <div className="space-y-3">
        <h3 className="text-xs font-bold uppercase tracking-wider text-stone-500 px-1">
          Détail des ventes par cliente ({filteredSales.length})
        </h3>

        {filteredSales.length === 0 ? (
          <div className="bg-white rounded-3xl p-8 text-center text-stone-400 text-sm border border-stone-100">
            Aucune vente enregistrée sur cette période.
          </div>
        ) : (
          filteredSales.map((sale) => (
            <div
              key={sale.id}
              className="bg-white rounded-3xl p-4 shadow-sm border border-rose-100 space-y-3"
            >
              {/* En-tête de la vente : Date/Heure & Cliente */}
              <div className="flex items-start justify-between gap-2 border-b border-stone-100 pb-2.5">
                <div>
                  <p className="font-extrabold text-stone-900 text-sm">
                    {sale.clientName}
                  </p>
                  <p className="text-xs text-stone-500 font-mono">
                    {sale.clientPhone}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-xs font-semibold text-stone-600 flex items-center justify-end gap-1">
                    <Clock className="w-3 h-3 text-stone-400" />
                    {formatDateTime(sale.date)}
                  </p>
                  <p className="text-[11px] text-stone-400 mt-0.5">
                    Par : {sale.operatorName}
                  </p>
                </div>
              </div>

              {/* Liste des services effectués dans ce passage */}
              <div className="space-y-1.5">
                {sale.items.map((item, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between text-xs"
                  >
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="font-semibold text-stone-800">
                        • {item.serviceName}
                      </span>
                      {item.loyaltyApplied && (
                        <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold text-[10px]">
                          {item.discountLabel}
                        </span>
                      )}
                    </div>
                    <div className="shrink-0 font-semibold">
                      {item.loyaltyApplied ? (
                        <>
                          <span className="line-through text-stone-400 mr-1.5">
                            {formatMAD(item.basePrice)}
                          </span>
                          <span className="text-emerald-700 font-bold">
                            {formatMAD(item.paidPrice)}
                          </span>
                        </>
                      ) : (
                        <span className="text-stone-800">
                          {formatMAD(item.paidPrice)}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {/* Pied de ticket : Total payé, Coût produits & Bénéfice Brut */}
              <div className="pt-2.5 border-t border-dashed border-stone-200 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div>
                  <span className="text-stone-500">Total payé : </span>
                  <span className="font-black text-sm text-rose-900">
                    {formatMAD(sale.totalPaid)}
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-amber-800">
                    Coût : {formatMAD(sale.totalCost)}
                  </span>
                  <span className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 font-extrabold">
                    Bénéfice : +{formatMAD(sale.grossProfit)}
                  </span>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

// ============================================================================
// 6. ONGLET ÉQUIPE & PARAMÈTRES (ADMIN UNIQUEMENT)
// ============================================================================

function TeamScreen({
  adminPin,
  workers,
  onUpdateAdminPin,
  onUpdateWorkers,
  onResetDemo,
  showToast
}) {
  const [newAdminPin, setNewAdminPin] = useState(adminPin);
  const [workerName, setWorkerName] = useState('');
  const [workerPin, setWorkerPin] = useState('');

  const handleSaveAdminPin = (e) => {
    e.preventDefault();
    if (!/^\d{4}$/.test(newAdminPin)) {
      showToast('Le code PIN Admin doit contenir exactement 4 chiffres.', 'error');
      return;
    }
    onUpdateAdminPin(newAdminPin);
  };

  const handleAddWorker = (e) => {
    e.preventDefault();
    if (!workerName.trim()) {
      showToast('Entrez le prénom du travailleur.', 'error');
      return;
    }
    if (!/^\d{4}$/.test(workerPin)) {
      showToast('Le code PIN travailleur doit contenir 4 chiffres.', 'error');
      return;
    }
    const newWorker = {
      id: `w_${Date.now()}`,
      name: workerName.trim(),
      pin: workerPin,
      active: true
    };
    onUpdateWorkers([...workers, newWorker]);
    setWorkerName('');
    setWorkerPin('');
    showToast(`Compte travailleur "${newWorker.name}" créé !`);
  };

  const toggleWorkerActive = (id) => {
    onUpdateWorkers(
      workers.map((w) => (w.id === id ? { ...w, active: !w.active } : w))
    );
  };

  const deleteWorker = (id, name) => {
    onUpdateWorkers(workers.filter((w) => w.id !== id));
    showToast(`Compte de "${name}" supprimé.`);
  };

  return (
    <div className="space-y-4">
      {/* Configuration Code PIN Admin partagé */}
      <div className="bg-white rounded-3xl p-4 sm:p-5 shadow-sm border border-rose-100">
        <h2 className="text-base font-extrabold text-stone-900 flex items-center gap-2 mb-1">
          <ShieldCheck className="w-5 h-5 text-amber-600" />
          Code PIN Admin (Partagé)
        </h2>
        <p className="text-xs text-stone-500 mb-3">
          Ce code à 4 chiffres donne accès à toute l'application aux 2 responsables.
        </p>

        <form onSubmit={handleSaveAdminPin} className="flex gap-2">
          <input
            type="text"
            inputMode="numeric"
            maxLength={4}
            value={newAdminPin}
            onChange={(e) => setNewAdminPin(e.target.value.replace(/\D/g, ''))}
            className="w-32 px-4 py-2.5 rounded-xl bg-stone-50 border border-stone-300 font-mono text-center text-base font-extrabold tracking-widest"
          />
          <button
            type="submit"
            className="px-4 py-2.5 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-xs font-bold transition"
          >
            Modifier le PIN
          </button>
        </form>
      </div>

      {/* Gestion des comptes Travailleurs */}
      <div className="bg-white rounded-3xl p-4 sm:p-5 shadow-sm border border-rose-100 space-y-4">
        <div>
          <h2 className="text-base font-extrabold text-stone-900 flex items-center gap-2">
            <Users className="w-5 h-5 text-rose-700" />
            Comptes Travailleurs (Accès Caisse)
          </h2>
          <p className="text-xs text-stone-500 mt-0.5">
            Les travailleurs peuvent uniquement saisir le numéro cliente, choisir les services et valider la facture.
          </p>
        </div>

        {/* Formulaire d'ajout d'un travailleur */}
        <form
          onSubmit={handleAddWorker}
          className="p-3.5 rounded-2xl bg-rose-50/60 border border-rose-200 grid grid-cols-1 sm:grid-cols-3 gap-2.5"
        >
          <input
            type="text"
            value={workerName}
            onChange={(e) => setWorkerName(e.target.value)}
            placeholder="Prénom (ex: Zineb)"
            className="px-3.5 py-2.5 rounded-xl bg-white border border-rose-200 text-sm font-medium outline-none"
          />
          <input
            type="text"
            inputMode="numeric"
            maxLength={4}
            value={workerPin}
            onChange={(e) => setWorkerPin(e.target.value.replace(/\D/g, ''))}
            placeholder="PIN 4 chiffres"
            className="px-3.5 py-2.5 rounded-xl bg-white border border-rose-200 text-sm font-mono font-bold outline-none"
          />
          <button
            type="submit"
            className="py-2.5 px-4 rounded-xl bg-rose-800 hover:bg-rose-900 text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm transition"
          >
            <Plus className="w-4 h-4" />
            <span>Créer compte</span>
          </button>
        </form>

        {/* Liste des travailleurs existants */}
        <div className="space-y-2">
          {workers.map((w) => (
            <div
              key={w.id}
              className="flex items-center justify-between p-3 rounded-2xl border border-stone-200 bg-stone-50/50"
            >
              <div>
                <p className="font-bold text-stone-900 text-sm">{w.name}</p>
                <p className="text-xs text-stone-500 font-mono">
                  PIN : •••• •{' '}
                  <span
                    className={
                      w.active
                        ? 'text-emerald-700 font-semibold'
                        : 'text-red-600'
                    }
                  >
                    {w.active ? 'Actif' : 'Désactivé'}
                  </span>
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => toggleWorkerActive(w.id)}
                  className="px-3 py-1.5 rounded-xl bg-white border border-stone-200 text-xs font-semibold text-stone-700 hover:bg-stone-100"
                >
                  {w.active ? 'Désactiver' : 'Activer'}
                </button>
                <button
                  type="button"
                  onClick={() => deleteWorker(w.id, w.name)}
                  className="p-2 rounded-xl bg-white border border-stone-200 text-stone-400 hover:text-red-600"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Réinitialisation des données de test */}
      <div className="bg-white rounded-3xl p-4 shadow-sm border border-stone-200 flex items-center justify-between">
        <div>
          <p className="text-xs font-bold text-stone-700">
            Données de démonstration
          </p>
          <p className="text-[11px] text-stone-400">
            Restaurer les services, clientes et ventes d'exemple.
          </p>
        </div>
        <button
          type="button"
          onClick={onResetDemo}
          className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-bold transition"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Réinitialiser</span>
        </button>
      </div>
    </div>
  );
}