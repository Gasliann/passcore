import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { AlertCircle, LoaderCircle } from 'lucide-react';
import { BrowserRouter, Link, Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import type { User } from '@supabase/supabase-js';
import { PassCoreShell } from './components/PassCoreShell';
import { BusinessOnboarding, type OnboardingPayload } from './pages/BusinessOnboarding';
import { BillingCheckout, type BillingCycle, type PlanId } from './pages/BillingCheckout';
import { CardDesigner } from './pages/CardDesigner';
import { CustomerPassInstall } from './pages/CustomerPassInstall';
import { LegalDocument } from './pages/LegalDocument';
import { LandingPage } from './pages/LandingPage';
import { OwnerDashboard } from './pages/OwnerDashboard';
import { OwnerLogin } from './pages/OwnerLogin';
import { getUserFacingError } from './lib/errors';
import {
  loadBusinessWorkspace,
  requireSupabase,
  saveBusinessWorkspace,
  supabase,
  type BusinessWorkspace,
} from './lib/supabase';
import type {
  CardFinish,
  CardPattern,
  EmptyStampStyle,
  StampIconKey,
  StampShape,
} from './components/WalletCardPreview';

type Theme = 'light' | 'dark';

const ScannerPWA = lazy(() =>
  import('./pages/ScannerPWA').then((module) => ({ default: module.ScannerPWA }))
);

function friendlyAuthMessage(message: string, action: 'registro' | 'sesión') {
  const normalized = message.toLowerCase();
  if (normalized.includes('already registered') || normalized.includes('already exists')) {
    return 'Ya existe una cuenta con ese correo. Inicia sesión o usa otro correo.';
  }
  if (normalized.includes('invalid login credentials')) {
    return 'El correo o la contraseña no coinciden. Revísalos e inténtalo de nuevo.';
  }
  if (normalized.includes('email not confirmed')) {
    return 'Confirma tu correo desde el mensaje que te enviamos y vuelve a iniciar sesión.';
  }
  if (normalized.includes('password')) {
    return 'La contraseña no cumple los requisitos. Usa al menos 8 caracteres.';
  }
  return `No pudimos completar el ${action}. Revisa la conexión y vuelve a intentarlo.`;
}

function AppContent() {
  const navigate = useNavigate();
  const [theme, setTheme] = useState<Theme>('light');
  const [user, setUser] = useState<User | null>(null);
  const [workspace, setWorkspace] = useState<BusinessWorkspace | null>(null);
  const [authLoading, setAuthLoading] = useState(Boolean(supabase));
  const [workspaceLoading, setWorkspaceLoading] = useState(false);
  const [workspaceError, setWorkspaceError] = useState('');
  const [savingDesign, setSavingDesign] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState<PlanId>('growth');
  const [billingCycle, setBillingCycle] = useState<BillingCycle>('monthly');

  const [businessName, setBusinessName] = useState('');
  const [branchName, setBranchName] = useState('');
  const [cityState, setCityState] = useState('');
  const [maxStamps, setMaxStamps] = useState(10);
  const [bgColor, setBgColor] = useState('#16181D');
  const [accentColor, setAccentColor] = useState('#F2541B');
  const [rewardTitle, setRewardTitle] = useState('1 producto gratis');
  const [midpointRewardEnabled, setMidpointRewardEnabled] = useState(false);
  const [midpointRewardTitle, setMidpointRewardTitle] = useState('');
  const [badgeText, setBadgeText] = useState('');
  const [finish, setFinish] = useState<CardFinish>('matte');
  const [pattern, setPattern] = useState<CardPattern>('none');
  const [stampIcon, setStampIcon] = useState<StampIconKey>('coffee');
  const [stampShape, setStampShape] = useState<StampShape>('rounded');
  const [emptyStampStyle, setEmptyStampStyle] = useState<EmptyStampStyle>('numbers');
  const [emptyBorderDashed, setEmptyBorderDashed] = useState(false);
  const [showQr, setShowQr] = useState(true);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  useEffect(() => {
    let active = true;
    if (!supabase) return;

    void supabase.auth.getSession().then(({ data, error }) => {
      if (error) throw error;
      if (active) {
        setUser(data.session?.user ?? null);
        setWorkspaceLoading(Boolean(data.session?.user));
        setAuthLoading(false);
      }
    }).catch(() => {
      if (active) {
        setWorkspaceError('No pudimos revisar tu sesión. Recarga la página e inténtalo de nuevo.');
        setAuthLoading(false);
      }
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
      setWorkspaceLoading(Boolean(session?.user));
      if (!session) setWorkspace(null);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  const applyWorkspace = useCallback((loaded: BusinessWorkspace) => {
    setBusinessName(loaded.businessName);
    setBranchName(loaded.branchName);
    setCityState(loaded.cityState);
    setMaxStamps(loaded.maxStamps);
    setRewardTitle(loaded.rewardTitle);
    setMidpointRewardEnabled(loaded.midpointRewardEnabled);
    setMidpointRewardTitle(loaded.midpointRewardTitle);
    setBgColor(loaded.design.bgColor ?? '#16181D');
    setAccentColor(loaded.design.accentColor ?? '#F2541B');
    setBadgeText(loaded.design.badgeText ?? '');
    setFinish(loaded.design.finish ?? 'matte');
    setPattern(loaded.design.pattern ?? 'none');
    setStampIcon(loaded.design.stampIcon ?? 'coffee');
    setStampShape(loaded.design.stampShape ?? 'rounded');
    setEmptyStampStyle(loaded.design.emptyStampStyle ?? 'numbers');
    setEmptyBorderDashed(loaded.design.emptyBorderDashed ?? false);
    setShowQr(loaded.design.showQr ?? true);
  }, []);

  useEffect(() => {
    if (!user || !supabase) return;
    let active = true;
    void Promise.resolve().then(() => {
      if (active) {
        setWorkspaceLoading(true);
        setWorkspaceError('');
      }
      return loadBusinessWorkspace(user.id);
    }).then((loaded) => {
      if (active && loaded) applyWorkspace(loaded);
      if (active) setWorkspace(loaded);
    }).catch(() => {
      if (active) {
        setWorkspaceError('No pudimos cargar los datos de tu negocio. Revisa la conexión y vuelve a intentarlo.');
      }
    }).finally(() => {
      if (active) setWorkspaceLoading(false);
    });
    return () => { active = false; };
  }, [user, applyWorkspace]);

  const handleRegister = async (data: OnboardingPayload) => {
    const client = requireSupabase();
    const { data: result, error } = await client.auth.signUp({
      email: data.ownerEmail,
      password: data.ownerPassword,
      options: {
        data: {
          full_name: data.ownerName,
          phone: data.ownerPhone,
          business_name: data.businessName,
          business_category: data.businessCategory,
          branch_name: data.branchName,
          city_state: data.cityState,
          max_stamps: data.maxStamps,
          reward_title: data.rewardTitle,
          midpoint_reward_enabled: data.midpointRewardEnabled,
          midpoint_reward_title: data.midpointRewardTitle,
          accepted_terms: data.acceptedTerms,
        },
      },
    });
    if (error) throw new Error(friendlyAuthMessage(error.message, 'registro'));

    if (!result.session || !result.user) {
      navigate('/login', {
        state: { notice: 'Cuenta creada. Confirma tu correo y después inicia sesión.' },
      });
      return;
    }
    setUser(result.user);
    const loadedWorkspace = await loadBusinessWorkspace(result.user.id);
    if (!loadedWorkspace) {
      throw new Error('La cuenta se creó, pero falta preparar sus tablas. Aplica la migración de Supabase y vuelve a iniciar sesión.');
    }
    const workspaceWithDraftDesign: BusinessWorkspace = {
      ...loadedWorkspace,
      design: {
        ...loadedWorkspace.design,
        bgColor,
        accentColor,
        badgeText,
        finish,
        pattern,
        stampIcon,
        stampShape,
        emptyStampStyle,
        emptyBorderDashed,
        showQr,
      },
    };
    applyWorkspace(workspaceWithDraftDesign);
    setWorkspace(workspaceWithDraftDesign);
    navigate('/disenador');
  };

  const handleLogin = async (email: string, password: string) => {
    const client = requireSupabase();
    const { data, error } = await client.auth.signInWithPassword({ email, password });
    if (error) throw new Error(friendlyAuthMessage(error.message, 'sesión'));
    setUser(data.user);
    const loadedWorkspace = await loadBusinessWorkspace(data.user.id);
    if (!loadedWorkspace) {
      throw new Error('No encontramos un negocio vinculado a esta cuenta. Aplica la migración de Supabase o contacta a soporte.');
    }
    applyWorkspace(loadedWorkspace);
    setWorkspace(loadedWorkspace);
    navigate('/dashboard');
  };

  const handleSignOut = async () => {
    try {
      const client = requireSupabase();
      const { error } = await client.auth.signOut();
      if (error) throw error;
      setWorkspaceError('');
      setUser(null);
      setWorkspace(null);
      navigate('/');
    } catch {
      setWorkspaceError('No pudimos cerrar la sesión. Revisa tu conexión e inténtalo otra vez.');
    }
  };

  const handleSaveDesign = async () => {
    if (!workspace || !user) {
      throw new Error('Inicia sesión y carga tu negocio antes de guardar el diseño.');
    }
    if (!businessName.trim() || !branchName.trim() || !rewardTitle.trim()) {
      throw new Error('Completa el nombre del negocio, la sucursal y la recompensa antes de guardar.');
    }
    if (midpointRewardEnabled && !midpointRewardTitle.trim()) {
      throw new Error('Escribe la recompensa intermedia o desactívala antes de guardar.');
    }
    setSavingDesign(true);
    try {
      const currentWorkspace: BusinessWorkspace = {
        ...workspace,
        businessName,
        branchName,
        maxStamps,
        rewardTitle,
        midpointRewardEnabled,
        midpointRewardTitle,
      };
      await saveBusinessWorkspace({
        ...currentWorkspace,
        design: {
          bgColor,
          accentColor,
          badgeText,
          finish,
          pattern,
          stampIcon,
          stampShape,
          emptyStampStyle,
          emptyBorderDashed,
          showQr,
        },
      });
      setWorkspace(currentWorkspace);
    } catch (reason) {
      throw new Error(getUserFacingError(reason, 'guardar los cambios'), {
        cause: reason,
      });
    } finally {
      setSavingDesign(false);
    }
  };

  const protectedPage = (content: React.ReactNode) => {
    if (authLoading || workspaceLoading) {
      return (
        <p className="status-message status-warning" role="status">
          <LoaderCircle aria-hidden="true" />Cargando tu cuenta…
        </p>
      );
    }
    if (!user) return <Navigate to="/login" replace />;
    if (workspaceError) {
      return (
        <p className="status-message status-error" role="alert">
          <AlertCircle aria-hidden="true" />{workspaceError}
        </p>
      );
    }
    if (!workspace) {
      return (
        <div className="surface">
          <p className="status-message status-warning" role="status">
            <AlertCircle aria-hidden="true" />
            Tu negocio todavía no está disponible. Comprueba que aplicaste la migración de Supabase.
          </p>
          <Link className="secondary-button" to="/login">Volver a iniciar sesión</Link>
        </div>
      );
    }
    return content;
  };

  const guestOnlyPage = (content: React.ReactNode) => {
    if (authLoading) {
      return (
        <p className="status-message status-warning" role="status">
          <LoaderCircle aria-hidden="true" />Cargando tu cuenta…
        </p>
      );
    }
    if (user) return <Navigate to="/dashboard" replace />;
    return content;
  };

  const designProps = {
    businessName,
    branchName,
    maxStamps,
    bgColor,
    accentColor,
    rewardTitle,
    midpointRewardEnabled,
    midpointRewardTitle,
    badgeText,
    finish,
    pattern,
    stampIcon,
    stampShape,
    emptyStampStyle,
    emptyBorderDashed,
    showQr,
    onChangeBusinessName: setBusinessName,
    onChangeBranchName: setBranchName,
    onChangeMaxStamps: setMaxStamps,
    onChangeBgColor: setBgColor,
    onChangeAccentColor: setAccentColor,
    onChangeRewardTitle: setRewardTitle,
    onChangeMidpointRewardEnabled: setMidpointRewardEnabled,
    onChangeMidpointRewardTitle: setMidpointRewardTitle,
    onChangeBadgeText: setBadgeText,
    onChangeFinish: setFinish,
    onChangePattern: setPattern,
    onChangeStampIcon: setStampIcon,
    onChangeStampShape: setStampShape,
    onChangeEmptyStampStyle: setEmptyStampStyle,
    onChangeEmptyBorderDashed: setEmptyBorderDashed,
    onChangeShowQr: setShowQr,
  };

  return (
    <PassCoreShell
      isSignedIn={Boolean(user)}
      theme={theme}
      onToggleTheme={() => setTheme((current) => current === 'light' ? 'dark' : 'light')}
      onSignOut={() => void handleSignOut()}
    >
      {workspaceError && !user && (
        <p className="status-message status-error" role="alert">
          <AlertCircle aria-hidden="true" />{workspaceError}
        </p>
      )}
      <Suspense fallback={
        <p className="status-message status-warning" role="status">
          <LoaderCircle aria-hidden="true" />Cargando pantalla…
        </p>
      }>
      <Routes>
        <Route
          path="/"
          element={
            <LandingPage
              {...designProps}
              onStartDesigner={() => navigate('/disenador')}
              onGoToDashboard={() => navigate(user ? '/dashboard' : '/login')}
            />
          }
        />
        <Route
          path="/registro"
          element={guestOnlyPage(
            <BusinessOnboarding
              onComplete={handleRegister}
              onBackToLanding={() => navigate('/')}
              initialValues={{
                businessName,
                branchName,
                maxStamps,
                rewardTitle,
                midpointRewardEnabled,
                midpointRewardTitle,
              }}
            />
          )}
        />
        <Route
          path="/disenador"
          element={
            <CardDesigner
              {...designProps}
              isRegistered={Boolean(user)}
              saving={savingDesign}
              onSave={handleSaveDesign}
              onGoToOnboarding={() => navigate('/registro')}
            />
          }
        />
        <Route
          path="/planes"
          element={
            <BillingCheckout
              businessName={businessName}
              isRegistered={Boolean(user)}
              selectedPlan={selectedPlan}
              billingCycle={billingCycle}
              onSelectPlan={setSelectedPlan}
              onChangeBillingCycle={setBillingCycle}
              onGoToOnboarding={() => navigate('/registro')}
              onGoToDashboard={() => navigate('/dashboard')}
            />
          }
        />
        <Route
          path="/login"
          element={guestOnlyPage(<OwnerLogin onSuccess={handleLogin} />)}
        />
        <Route path="/terminos" element={<LegalDocument type="terms" />} />
        <Route path="/privacidad" element={<LegalDocument type="privacy" />} />
        <Route
          path="/dashboard"
          element={protectedPage(
            <OwnerDashboard
              {...designProps}
              ownerName={user?.user_metadata.full_name ?? ''}
              ownerEmail={user?.email ?? ''}
              cityState={cityState}
              onSave={handleSaveDesign}
              onSignOut={() => void handleSignOut()}
            />
          )}
        />
        <Route
          path="/scanner"
          element={protectedPage(
            workspace ? (
              <ScannerPWA
                businessId={workspace.businessId}
                branchId={workspace.branchId}
                businessName={businessName}
                branchName={branchName}
                maxStamps={maxStamps}
                rewardTitle={rewardTitle}
                theme={theme}
                onToggleTheme={() => setTheme((current) => current === 'light' ? 'dark' : 'light')}
              />
            ) : null
          )}
        />
        <Route
          path="/pase/:passCode"
          element={
            <CustomerPassInstall
              theme={theme}
              onToggleTheme={() => setTheme((current) => current === 'light' ? 'dark' : 'light')}
            />
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      </Suspense>
    </PassCoreShell>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AppContent />
    </BrowserRouter>
  );
}
