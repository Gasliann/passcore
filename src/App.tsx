import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { AlertCircle, LoaderCircle } from 'lucide-react';
import { BrowserRouter, Link, Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import type { User } from '@supabase/supabase-js';
import { PassCoreShell } from './components/PassCoreShell';
import { BusinessOnboarding, type OnboardingPayload } from './pages/BusinessOnboarding';
import { BillingCheckout, type BillingCycle, type PlanId } from './pages/BillingCheckout';
import type { PaymentMethod } from './components/PaymentGatewaySelector';
import { CardDesigner } from './pages/CardDesigner';
import { CustomerEnrollment } from './pages/CustomerEnrollment';
import { CustomerPassInstall } from './pages/CustomerPassInstall';
import { LegalDocument } from './pages/LegalDocument';
import { LandingPage } from './pages/LandingPage';
import { OwnerDashboard } from './pages/OwnerDashboard';
import { OwnerLogin } from './pages/OwnerLogin';
import { PasswordRecovery } from './pages/PasswordRecovery';
import { getAppUrl } from './lib/app-url';
import { getUserFacingError } from './lib/errors';
import {
  createBusinessBranch,
  deactivateBusinessBranch,
  loadBusinessWorkspace,
  requireSupabase,
  saveBusinessWorkspace,
  startPaymentCheckout,
  supabase,
  type BusinessWorkspace,
} from './lib/supabase';
import type {
  CardFinish,
  CardFrame,
  CardPattern,
  EmptyStampStyle,
  StampIconKey,
  StampShape,
} from './components/WalletCardPreview';

type Theme = 'light' | 'dark';
const THEME_STORAGE_KEY = 'passcore:theme';

function parseTheme(value: string | null): Theme | null {
  return value === 'light' || value === 'dark' ? value : null;
}

function readThemePreference(): Theme | null {
  try {
    return parseTheme(window.localStorage.getItem(THEME_STORAGE_KEY));
  } catch (error) {
    console.warn('PassCore no pudo leer la preferencia de color.', error);
    return null;
  }
}

function writeThemePreference(preference: Theme | null) {
  try {
    if (preference) {
      window.localStorage.setItem(THEME_STORAGE_KEY, preference);
    } else {
      window.localStorage.removeItem(THEME_STORAGE_KEY);
    }
  } catch (error) {
    console.warn('PassCore no pudo guardar la preferencia de color.', error);
  }
}

function getSystemTheme(): Theme {
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

const ScannerPWA = lazy(() =>
  import('./pages/ScannerPWA').then((module) => ({ default: module.ScannerPWA }))
);

function isCustomerAccount(account: User | null) {
  return account?.user_metadata?.passcore_account_type === 'customer';
}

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
  const [themePreference, setThemePreference] = useState<Theme | null>(readThemePreference);
  const [systemTheme, setSystemTheme] = useState<Theme>(getSystemTheme);
  const theme = themePreference ?? systemTheme;
  const [user, setUser] = useState<User | null>(null);
  const [workspace, setWorkspace] = useState<BusinessWorkspace | null>(null);
  const [authLoading, setAuthLoading] = useState(Boolean(supabase));
  const [workspaceLoading, setWorkspaceLoading] = useState(false);
  const [workspaceError, setWorkspaceError] = useState('');
  const [savingDesign, setSavingDesign] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState<PlanId>('growth');
  const [billingCycle, setBillingCycle] = useState<BillingCycle>('monthly');
  const [checkoutBusy, setCheckoutBusy] = useState(false);
  const [checkoutError, setCheckoutError] = useState('');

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
  const [frame, setFrame] = useState<CardFrame>('soft');
  const [pattern, setPattern] = useState<CardPattern>('none');
  const [stampIcon, setStampIcon] = useState<StampIconKey>('coffee');
  const [stampShape, setStampShape] = useState<StampShape>('rounded');
  const [emptyStampStyle, setEmptyStampStyle] = useState<EmptyStampStyle>('numbers');
  const [emptyBorderDashed, setEmptyBorderDashed] = useState(false);
  const [showQr, setShowQr] = useState(true);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    const colorSchemeMeta = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]');
    if (!colorSchemeMeta) {
      throw new Error('No encontramos la configuración de color del documento.');
    }
    colorSchemeMeta.content = themePreference ?? 'light dark';
  }, [theme, themePreference]);

  useEffect(() => {
    const systemColorScheme = window.matchMedia('(prefers-color-scheme: dark)');
    const updateSystemTheme = (event: MediaQueryListEvent) => {
      setSystemTheme(event.matches ? 'dark' : 'light');
    };
    const updateStoredTheme = (event: StorageEvent) => {
      if (event.key !== THEME_STORAGE_KEY && event.key !== null) return;
      setThemePreference(parseTheme(event.newValue));
    };

    systemColorScheme.addEventListener('change', updateSystemTheme);
    window.addEventListener('storage', updateStoredTheme);
    return () => {
      systemColorScheme.removeEventListener('change', updateSystemTheme);
      window.removeEventListener('storage', updateStoredTheme);
    };
  }, []);

  const handleToggleTheme = () => {
    const nextTheme = theme === 'light' ? 'dark' : 'light';
    const nextPreference = nextTheme === systemTheme ? null : nextTheme;
    setThemePreference(nextPreference);
    writeThemePreference(nextPreference);
  };

  useEffect(() => {
    let active = true;
    if (!supabase) return;

    void supabase.auth.getSession().then(({ data, error }) => {
      if (error) throw error;
      if (active) {
        const account = data.session?.user ?? null;
        const needsBusinessWorkspace = Boolean(account && !isCustomerAccount(account));
        setUser(account);
        setWorkspaceLoading(needsBusinessWorkspace);
        if (!needsBusinessWorkspace) {
          setWorkspace(null);
          setWorkspaceError('');
        }
        setAuthLoading(false);
      }
    }).catch(() => {
      if (active) {
        setWorkspaceError('No pudimos revisar tu sesión. Recarga la página e inténtalo de nuevo.');
        setAuthLoading(false);
      }
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      const account = session?.user ?? null;
      const needsBusinessWorkspace = Boolean(account && !isCustomerAccount(account));
      setUser(account);
      setWorkspaceLoading(needsBusinessWorkspace);
      if (!needsBusinessWorkspace) {
        setWorkspace(null);
        setWorkspaceError('');
      }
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
    setFrame(loaded.design.frame ?? 'soft');
    setPattern(loaded.design.pattern ?? 'none');
    setStampIcon(loaded.design.stampIcon ?? 'coffee');
    setStampShape(loaded.design.stampShape ?? 'rounded');
    setEmptyStampStyle(loaded.design.emptyStampStyle ?? 'numbers');
    setEmptyBorderDashed(loaded.design.emptyBorderDashed ?? false);
    setShowQr(loaded.design.showQr ?? true);
  }, []);

  useEffect(() => {
    if (!user || isCustomerAccount(user) || !supabase) return;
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
      if (import.meta.env.DEV) {
        console.error('[PassCore] La cuenta se creó, pero no se pudo cargar el espacio del negocio.');
      }
      throw new Error('No pudimos terminar de configurar tu negocio. Inténtalo de nuevo más tarde o contacta a soporte.');
    }
    const workspaceWithDraftDesign: BusinessWorkspace = {
      ...loadedWorkspace,
      design: {
        ...loadedWorkspace.design,
        bgColor,
        accentColor,
        badgeText,
        finish,
        frame,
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
    if (isCustomerAccount(data.user)) {
      setWorkspace(null);
      navigate('/');
      return;
    }
    const loadedWorkspace = await loadBusinessWorkspace(data.user.id);
    if (!loadedWorkspace) {
      if (import.meta.env.DEV) {
        console.error('[PassCore] No se encontró un negocio para la cuenta autenticada.');
      }
      throw new Error('No encontramos un negocio vinculado a esta cuenta. Contacta a soporte si necesitas ayuda.');
    }
    applyWorkspace(loadedWorkspace);
    setWorkspace(loadedWorkspace);
    navigate('/dashboard');
  };

  const handleResetPassword = async (email: string) => {
    const client = requireSupabase();
    const { error } = await client.auth.resetPasswordForEmail(email, {
      redirectTo: getAppUrl('/recuperar'),
    });
    if (error) throw new Error(getUserFacingError(error, 'solicitar la recuperación'));
  };

  const handleUpdatePassword = async (password: string) => {
    const client = requireSupabase();
    const { error } = await client.auth.updateUser({ password });
    if (error) throw new Error(getUserFacingError(error, 'actualizar la contraseña'));
  };

  const handleStartCheckout = async (provider: PaymentMethod) => {
    setCheckoutBusy(true);
    setCheckoutError('');
    try {
      const checkoutUrl = await startPaymentCheckout({
        provider,
        planId: selectedPlan,
        billingCycle,
      });
      window.location.assign(checkoutUrl);
    } catch (reason) {
      setCheckoutError(getUserFacingError(reason, 'iniciar el pago'));
      setCheckoutBusy(false);
    }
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
          frame,
          pattern,
          stampIcon,
          stampShape,
          emptyStampStyle,
          emptyBorderDashed,
          showQr,
        },
      });
      setWorkspace({
        ...currentWorkspace,
        branches: currentWorkspace.branches.map((branch) => (
          branch.id === currentWorkspace.branchId
            ? { ...branch, name: branchName }
            : branch
        )),
      });
    } catch (reason) {
      throw new Error(getUserFacingError(reason, 'guardar los cambios'), {
        cause: reason,
      });
    } finally {
      setSavingDesign(false);
    }
  };

  const reloadWorkspace = async (preferredBranchId?: string) => {
    if (!user || isCustomerAccount(user)) return;
    if (preferredBranchId) {
      window.localStorage.setItem(`passcore:branch:${workspace?.businessId ?? ''}`, preferredBranchId);
    }
    const loadedWorkspace = await loadBusinessWorkspace(user.id);
    if (!loadedWorkspace) {
      throw new Error('No encontramos el espacio de trabajo del negocio.');
    }
    applyWorkspace(loadedWorkspace);
    setWorkspace(loadedWorkspace);
  };

  const handleSelectBranch = (branchId: string) => {
    if (!workspace) return;
    const branch = workspace.branches.find((item) => item.id === branchId);
    if (!branch) return;
    window.localStorage.setItem(`passcore:branch:${workspace.businessId}`, branch.id);
    setWorkspace({ ...workspace, branchId: branch.id, branchName: branch.name });
    setBranchName(branch.name);
  };

  const handleAddBranch = async (name: string) => {
    if (!workspace) throw new Error('No encontramos el negocio activo.');
    const branch = await createBusinessBranch(workspace.businessId, name);
    await reloadWorkspace(branch.id);
  };

  const handleDeactivateBranch = async (branchId: string) => {
    if (!workspace) throw new Error('No encontramos el negocio activo.');
    await deactivateBusinessBranch(branchId);
    const nextBranchId = workspace.branchId === branchId
      ? workspace.branches.find((branch) => branch.id !== branchId)?.id
      : workspace.branchId;
    await reloadWorkspace(nextBranchId);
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
    if (isCustomerAccount(user)) return <Navigate to="/" replace />;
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
    if (workspace.subscriptionBlocked) {
      return (
        <div className="surface">
          <p className="status-message status-error" role="alert">
            <AlertCircle aria-hidden="true" />
            Tu suscripción está vencida. Los pases y el escáner están bloqueados hasta completar el pago.
          </p>
          <Link className="primary-button" to="/planes">Revisar pago</Link>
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
    if (user) return <Navigate to={isCustomerAccount(user) ? '/' : '/dashboard'} replace />;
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
    frame,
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
    onChangeFrame: setFrame,
    onChangePattern: setPattern,
    onChangeStampIcon: setStampIcon,
    onChangeStampShape: setStampShape,
    onChangeEmptyStampStyle: setEmptyStampStyle,
    onChangeEmptyBorderDashed: setEmptyBorderDashed,
    onChangeShowQr: setShowQr,
  };

  return (
    <PassCoreShell
      isSignedIn={Boolean(user && !isCustomerAccount(user))}
      theme={theme}
      onToggleTheme={handleToggleTheme}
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
              onStartDesigner={() => navigate('/disenador')}
              onGoToDashboard={() => navigate(
                user ? (isCustomerAccount(user) ? '/' : '/dashboard') : '/login'
              )}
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
              isRegistered={Boolean(user && !isCustomerAccount(user))}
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
              isRegistered={Boolean(user && !isCustomerAccount(user))}
              selectedPlan={selectedPlan}
              billingCycle={billingCycle}
              onSelectPlan={setSelectedPlan}
              onChangeBillingCycle={setBillingCycle}
              onGoToOnboarding={() => navigate('/registro')}
              onGoToDashboard={() => navigate('/dashboard')}
              onStartCheckout={(provider) => void handleStartCheckout(provider)}
              checkoutBusy={checkoutBusy}
              checkoutError={checkoutError}
            />
          }
        />
        <Route
          path="/login"
          element={guestOnlyPage(
            <OwnerLogin
              onSuccess={handleLogin}
              onResetPassword={handleResetPassword}
            />
          )}
        />
        <Route
          path="/recuperar"
          element={<PasswordRecovery onUpdatePassword={handleUpdatePassword} />}
        />
        <Route path="/terminos" element={<LegalDocument type="terms" />} />
        <Route path="/privacidad" element={<LegalDocument type="privacy" />} />
        <Route
          path="/dashboard"
          element={protectedPage(
            <OwnerDashboard
              {...designProps}
              businessId={workspace?.businessId ?? ''}
              ownerName={user?.user_metadata.full_name ?? ''}
              ownerEmail={user?.email ?? ''}
              cityState={cityState}
              branches={workspace?.branches ?? []}
              branchId={workspace?.branchId ?? ''}
              maxBranches={workspace?.maxBranches ?? 1}
              planId={workspace?.planId ?? 'starter'}
              campaignsEnabled={workspace?.campaignsEnabled ?? false}
              onSelectBranch={handleSelectBranch}
              onAddBranch={handleAddBranch}
              onDeactivateBranch={handleDeactivateBranch}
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
                onToggleTheme={handleToggleTheme}
              />
            ) : null
          )}
        />
        <Route
          path="/negocio/:businessId"
          element={
            <CustomerEnrollment
              theme={theme}
              onToggleTheme={handleToggleTheme}
            />
          }
        />
        <Route
          path="/pase/:passCode"
          element={
            <CustomerPassInstall
              theme={theme}
              onToggleTheme={handleToggleTheme}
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
