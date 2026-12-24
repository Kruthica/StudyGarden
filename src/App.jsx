import { useCallback, useEffect, useMemo, useState } from 'react';
import AccountBar from './components/AccountBar.jsx';
import Garden from './components/Garden.jsx';
import GuestMigrationCard from './components/GuestMigrationCard.jsx';
import ModeSelector from './components/ModeSelector.jsx';
import MusicPlayer from './components/MusicPlayer.jsx';
import OnboardingProfile from './components/OnboardingProfile.jsx';
import StreakAndHistory from './components/StreakAndHistory.jsx';
import StudyTogether from './components/StudyTogether.jsx';
import Timer from './components/Timer.jsx';
import WelcomeScreen from './components/WelcomeScreen.jsx';
import { getPlantById } from './config/plants.js';
import { isSupabaseConfigured, supabase } from './lib/supabase.js';
import {
  deleteOwnAccount,
  fetchProfile,
  fetchSoloPlants,
  fetchUserRoomPlants,
  importGuestPlants,
  insertSoloPlant,
  joinRoomByCode,
  upsertProfile,
} from './services/studyService.js';
import {
  clearAuthParamsFromUrl,
  extractAuthErrorFromUrl,
} from './utils/authErrors.js';
import {
  clearGuestGarden,
  clearPendingInvite,
  loadGarden,
  loadGuestModeFlag,
  loadPendingInvite,
  loadSavedMode,
  saveGarden,
  saveGuestModeFlag,
  savePendingInvite,
  saveSavedMode,
} from './utils/storage.js';

function createPlantId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `plant-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export default function App() {
  const [authReady, setAuthReady] = useState(!isSupabaseConfigured);
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [needsOnboarding, setNeedsOnboarding] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileError, setProfileError] = useState('');

  const [isGuest, setIsGuest] = useState(loadGuestModeFlag);
  const [showSignInScreen, setShowSignInScreen] = useState(false);
  const [activeMode, setActiveMode] = useState(loadSavedMode); // null -> ModeSelector, 'solo', 'together'
  const [pendingInvite, setPendingInvite] = useState(loadPendingInvite);
  const [pendingJoinedRoomId, setPendingJoinedRoomId] = useState(null);

  const [guestPlants, setGuestPlants] = useState(loadGarden);
  const [cloudSoloPlants, setCloudSoloPlants] = useState([]);
  const [cloudRoomPlants, setCloudRoomPlants] = useState([]);
  const [migrationDismissed, setMigrationDismissed] = useState(false);
  const [migratingGuest, setMigratingGuest] = useState(false);

  const [authError, setAuthError] = useState('');
  const [banner, setBanner] = useState(null);

  // Capture ?room=XXXXXX invite codes and Supabase auth errors from URL on initial mount
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const roomParam = (params.get('room') || '').replace(/\D/g, '');
    if (roomParam.length === 6) {
      savePendingInvite(roomParam);
      setPendingInvite(roomParam);
      params.delete('room');
      const nextUrl = `${window.location.pathname}${
        params.toString() ? `?${params.toString()}` : ''
      }${window.location.hash}`;
      window.history.replaceState({}, document.title, nextUrl);
    }

    const urlAuthError = extractAuthErrorFromUrl();
    if (urlAuthError) {
      setAuthError(urlAuthError);
      setShowSignInScreen(true);
      clearAuthParamsFromUrl();
    }
  }, []);

  // Persist guest garden in localStorage whenever in guest mode
  useEffect(() => {
    saveGarden(guestPlants);
  }, [guestPlants]);

  const loadAccountData = useCallback(async (signedInUser) => {
    const [prof, solo, roomHistory] = await Promise.all([
      fetchProfile(signedInUser.id),
      fetchSoloPlants(signedInUser.id),
      fetchUserRoomPlants(signedInUser.id),
    ]);

    setCloudSoloPlants(solo);
    setCloudRoomPlants(roomHistory);

    if (!prof) {
      setProfile(null);
      setNeedsOnboarding(true);
      return null;
    }

    setProfile(prof);
    setNeedsOnboarding(false);
    return prof;
  }, []);

  // Handle pending invite code once user is authenticated and onboarded
  useEffect(() => {
    if (!user || needsOnboarding || !pendingInvite) return;

    let cancelled = false;
    const code = pendingInvite;

    joinRoomByCode(code)
      .then((joinedRoom) => {
        if (cancelled) return;
        clearPendingInvite();
        setPendingInvite('');
        setPendingJoinedRoomId(joinedRoom.id);
        setActiveMode('together');
        saveSavedMode('together');
        setBanner({
          tone: 'full',
          text: `Joined study room "${joinedRoom.name}" (#${joinedRoom.invite_code}).`,
        });
      })
      .catch((err) => {
        if (cancelled) return;
        clearPendingInvite();
        setPendingInvite('');
        setBanner({
          tone: 'sprout',
          text: err?.message || `Could not join room #${code}.`,
        });
      });

    return () => {
      cancelled = true;
    };
  }, [user, needsOnboarding, pendingInvite]);

  // Subscribe to Supabase Auth session lifecycle
  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setAuthReady(true);
      return undefined;
    }

    let mounted = true;

    supabase.auth
      .getSession()
      .then(async ({ data, error }) => {
        if (!mounted) return;
        if (error) {
          setAuthError(error.message);
        }
        const sessionUser = data?.session?.user || null;
        setUser(sessionUser);

        if (sessionUser) {
          setIsGuest(false);
          saveGuestModeFlag(false);
          setShowSignInScreen(false);
          try {
            await loadAccountData(sessionUser);
          } catch (err) {
            setAuthError(err?.message || 'Could not load your account data.');
          }
        }
        if (mounted) setAuthReady(true);
      })
      .catch(() => {
        if (mounted) setAuthReady(true);
      });

    const { data: listener } = supabase.auth.onAuthStateChange(
      async (event, session) => {
        if (!mounted || event === 'INITIAL_SESSION') return;
        const sessionUser = session?.user || null;
        setUser(sessionUser);

        if (sessionUser) {
          setIsGuest(false);
          saveGuestModeFlag(false);
          setShowSignInScreen(false);
          try {
            await loadAccountData(sessionUser);
          } catch (err) {
            setAuthError(err?.message || 'Could not load your account data.');
          }
        } else {
          setProfile(null);
          setNeedsOnboarding(false);
          setCloudSoloPlants([]);
          setCloudRoomPlants([]);
        }
      }
    );

    return () => {
      mounted = false;
      listener?.subscription?.unsubscribe();
    };
  }, [loadAccountData]);

  const refreshCloudHistory = useCallback(async () => {
    if (!user) return;
    try {
      const [solo, roomHistory] = await Promise.all([
        fetchSoloPlants(user.id),
        fetchUserRoomPlants(user.id),
      ]);
      setCloudSoloPlants(solo);
      setCloudRoomPlants(roomHistory);
    } catch {
      // Non-fatal refresh error
    }
  }, [user]);

  function handleContinueAsGuest() {
    setIsGuest(true);
    saveGuestModeFlag(true);
    setShowSignInScreen(false);
    setActiveMode(null);
    saveSavedMode(null);
  }

  function handleSelectMode(nextMode) {
    setActiveMode(nextMode);
    saveSavedMode(nextMode);
  }

  function handleRequestSignIn() {
    setShowSignInScreen(true);
  }

  async function handleCompleteOnboarding(displayName, avatarPlant) {
    if (!user) return;
    setSavingProfile(true);
    setProfileError('');
    try {
      const saved = await upsertProfile(user.id, displayName, avatarPlant);
      setProfile(saved);
      setNeedsOnboarding(false);
    } catch (err) {
      setProfileError(err?.message || 'Could not save your profile.');
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleMoveGuestGarden() {
    if (!user || guestPlants.length === 0) return;
    setMigratingGuest(true);
    try {
      const inserted = await importGuestPlants(user.id, guestPlants);
      clearGuestGarden();
      setGuestPlants([]);
      setCloudSoloPlants((prev) => [...inserted, ...prev]);
      setMigrationDismissed(true);
      setBanner({
        tone: 'full',
        text: `Moved ${inserted.length} guest ${inserted.length === 1 ? 'plant' : 'plants'} into your account!`,
      });
    } catch (err) {
      setBanner({
        tone: 'sprout',
        text: err?.message || 'Could not move guest plants.',
      });
    } finally {
      setMigratingGuest(false);
    }
  }

  async function handleSignOut() {
    if (supabase) {
      await supabase.auth.signOut();
    }
    setUser(null);
    setProfile(null);
    setNeedsOnboarding(false);
    setIsGuest(false);
    saveGuestModeFlag(false);
    setActiveMode(null);
    saveSavedMode(null);
    setShowSignInScreen(false);
    setBanner({
      tone: 'full',
      text: 'You have signed out.',
    });
  }

  async function handleDeleteAccount() {
    await deleteOwnAccount();
    if (supabase) {
      await supabase.auth.signOut();
    }
    setUser(null);
    setProfile(null);
    setNeedsOnboarding(false);
    setIsGuest(false);
    saveGuestModeFlag(false);
    setActiveMode(null);
    saveSavedMode(null);
    setShowSignInScreen(false);
    setBanner({
      tone: 'sprout',
      text: 'Your account and synced data have been deleted.',
    });
  }

  const handleSoloSessionFinish = useCallback(
    async (sessionResult) => {
      const plantName = getPlantById(sessionResult.type).name;

      if (user) {
        try {
          const savedRow = await insertSoloPlant(user.id, sessionResult);
          setCloudSoloPlants((prev) => [savedRow, ...prev]);
        } catch (err) {
          setBanner({
            tone: 'sprout',
            text: err?.message || 'Could not save session to your account.',
          });
          return;
        }
      } else {
        const newPlant = {
          id: createPlantId(),
          ...sessionResult,
          sourceLabel: 'Solo',
        };
        setGuestPlants((prev) => [newPlant, ...prev]);
      }

      if (sessionResult.outcome === 'completed') {
        setBanner({
          tone: 'full',
          text: `Nice focus! Your ${plantName} bloomed and was added to your garden.`,
        });
      } else {
        setBanner({
          tone: 'sprout',
          text: `Session ended early — a ${plantName} sprout was planted in your garden.`,
        });
      }
    },
    [user]
  );

  const soloGardenPlants = user ? cloudSoloPlants : guestPlants;
  const allPersonalSessions = useMemo(
    () => (user ? [...cloudSoloPlants, ...cloudRoomPlants] : guestPlants),
    [user, cloudSoloPlants, cloudRoomPlants, guestPlants]
  );

  const showWelcome = !authReady
    ? false
    : showSignInScreen || (!user && !isGuest);

  return (
    <div className="app-shell">
      <header className="app-header">
        <h1 className="app-title">StudyGarden</h1>
        <p className="app-tagline">Study together, grow together.</p>
      </header>

      {banner && (
        <div
          className={`status-banner${
            banner.tone === 'sprout' ? ' status-banner--sprout' : ''
          }`}
          role="status"
          aria-live="polite"
        >
          <span>{banner.text}</span>
          <button
            type="button"
            className="banner-close"
            onClick={() => setBanner(null)}
            aria-label="Dismiss message"
          >
            Dismiss
          </button>
        </div>
      )}

      {!authReady ? (
        <section className="card welcome-card">
          <p>Loading your study garden...</p>
        </section>
      ) : showWelcome ? (
        <>
          <WelcomeScreen
            pendingInvite={pendingInvite}
            initialShowSignIn={showSignInScreen}
            authError={authError}
            onClearAuthError={() => setAuthError('')}
            onContinueAsGuest={handleContinueAsGuest}
          />
          {isGuest && showSignInScreen && (
            <div className="back-to-guest-wrap">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setShowSignInScreen(false)}
              >
                Back to guest mode
              </button>
            </div>
          )}
        </>
      ) : user && needsOnboarding ? (
        <OnboardingProfile
          defaultDisplayName={
            user.user_metadata?.full_name || user.user_metadata?.name || ''
          }
          onComplete={handleCompleteOnboarding}
          saving={savingProfile}
          error={profileError}
        />
      ) : (
        <>
          <AccountBar
            user={user}
            profile={profile}
            isGuest={isGuest}
            activeMode={activeMode}
            onChangeMode={handleSelectMode}
            onRequestSignIn={handleRequestSignIn}
            onSignOut={handleSignOut}
            onDeleteAccount={handleDeleteAccount}
          />

          {user && !migrationDismissed && guestPlants.length > 0 && (
            <GuestMigrationCard
              guestPlantCount={guestPlants.length}
              migrating={migratingGuest}
              onMoveToAccount={handleMoveGuestGarden}
              onSkip={() => setMigrationDismissed(true)}
            />
          )}

          {!activeMode ? (
            <ModeSelector
              isGuest={isGuest}
              pendingInvite={pendingInvite}
              onSelectSolo={() => handleSelectMode('solo')}
              onSelectTogether={() => handleSelectMode('together')}
              onPromptSignIn={handleRequestSignIn}
            />
          ) : activeMode === 'together' && user ? (
            <StudyTogether
              user={user}
              profile={profile}
              initialRoomId={pendingJoinedRoomId}
              onClearInitialRoom={() => setPendingJoinedRoomId(null)}
              onPersonalPlantRecorded={refreshCloudHistory}
            />
          ) : (
            <main className="app-grid">
              <div className="side-column">
                <Timer onSessionFinish={handleSoloSessionFinish} />
                <MusicPlayer />
              </div>

              <div className="side-column">
                <Garden plants={soloGardenPlants} />
                <StreakAndHistory
                  sessions={allPersonalSessions}
                  isGuest={!user}
                />
              </div>
            </main>
          )}
        </>
      )}
    </div>
  );
}
