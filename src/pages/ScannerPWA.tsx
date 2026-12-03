import { useEffect, useRef, useState, type FormEvent } from 'react';
import { BrowserQRCodeReader } from '@zxing/browser';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Camera,
  Gift,
  LoaderCircle,
  Moon,
  Plus,
  QrCode,
  Sun,
  UserRoundPlus,
  WifiOff,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { PassCoreLogo } from '../components/PassCoreLogo';
import { getUserFacingError } from '../lib/errors';
import {
  awardStamp,
  createCustomerPass,
  loadCustomerPass,
  redeemReward,
  syncGoogleWalletPass,
  type CustomerPass,
} from '../lib/supabase';

interface ScannerPWAProps {
  businessId: string;
  branchId: string;
  businessName: string;
  branchName: string;
  maxStamps: number;
  rewardTitle: string;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
}

function getPassCode(value: string) {
  const clean = value.trim();
  if (!clean) return '';
  if (clean.startsWith('passcore:')) return clean.slice('passcore:'.length);
  try {
    const url = new URL(clean);
    const match = url.pathname.match(/\/pase\/([^/]+)/);
    if (match) return decodeURIComponent(match[1]);
  } catch {
    return clean.toUpperCase();
  }
  return clean.toUpperCase();
}

export function ScannerPWA({
  businessId,
  branchId,
  businessName,
  branchName,
  maxStamps,
  rewardTitle,
  theme,
  onToggleTheme,
}: ScannerPWAProps) {
  const [codeInput, setCodeInput] = useState('');
  const [customerPass, setCustomerPass] = useState<CustomerPass | null>(null);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [creatingPass, setCreatingPass] = useState(false);
  const [customerName, setCustomerName] = useState('');
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const videoRef = useRef<HTMLVideoElement>(null);
  const controlsRef = useRef<{ stop: () => void } | null>(null);

  useEffect(() => () => controlsRef.current?.stop(), []);

  useEffect(() => {
    const updateConnection = () => {
      const online = navigator.onLine;
      setIsOnline(online);
      if (!online) {
        controlsRef.current?.stop();
        controlsRef.current = null;
        setScanning(false);
      }
    };
    window.addEventListener('online', updateConnection);
    window.addEventListener('offline', updateConnection);
    return () => {
      window.removeEventListener('online', updateConnection);
      window.removeEventListener('offline', updateConnection);
    };
  }, []);

  const stopCamera = () => {
    controlsRef.current?.stop();
    controlsRef.current = null;
    setScanning(false);
  };

  const lookupPass = async (rawValue: string) => {
    const code = getPassCode(rawValue);
    if (!code) {
      setError('Escribe o escanea el código que aparece en el pase del cliente.');
      return false;
    }

    setBusy(true);
    setError('');
    setNotice('');
    try {
      const pass = await loadCustomerPass(code, businessId);
      if (!pass) {
        setCustomerPass(null);
        setError('No encontramos ese pase para este negocio. Revisa el código o pide al cliente que abra su pase.');
        return false;
      }
      setCustomerPass(pass);
      setCodeInput(pass.code);
      setNotice('Pase encontrado. Confirma la acción antes de continuar.');
      return true;
    } catch (reason) {
      setError(getUserFacingError(reason, 'consultar el pase'));
      return false;
    } finally {
      setBusy(false);
    }
  };

  const startCamera = async () => {
    if (!videoRef.current) return;
    setError('');
    setNotice('');
    setScanning(true);
    try {
      const reader = new BrowserQRCodeReader();
      controlsRef.current = await reader.decodeFromVideoDevice(
        undefined,
        videoRef.current,
        (result, _scanError, controls) => {
          if (result) {
            setCodeInput(result.getText());
            controls.stop();
            controlsRef.current = null;
            setScanning(false);
            void lookupPass(result.getText());
          }
        }
      );
    } catch (reason) {
      setScanning(false);
      setError(
        reason instanceof Error && reason.name === 'NotAllowedError'
          ? 'No tenemos permiso para usar la cámara. Permítelo en tu navegador o escribe el código manualmente.'
          : 'No pudimos abrir la cámara. Revisa los permisos o escribe el código manualmente.'
      );
    }
  };

  const handleLookup = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void lookupPass(codeInput);
  };

  const handleCreatePass = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const code = await createCustomerPass(branchId, customerName.trim());
      const found = await lookupPass(code);
      if (!found) return;
      setCreatingPass(false);
      setCustomerName('');
      setNotice('Pase creado y listo para compartir con el cliente.');
    } catch (reason) {
      setError(getUserFacingError(reason, 'crear el pase'));
    } finally {
      setBusy(false);
    }
  };

  const handleAddStamp = async () => {
    if (!customerPass) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const stamps = await awardStamp(customerPass.code, branchId);
      setCustomerPass({ ...customerPass, stamps });
      let walletSyncNotice = '';
      try {
        await syncGoogleWalletPass(customerPass.code);
      } catch (reason: unknown) {
        if (import.meta.env.DEV) {
          console.warn('No pudimos sincronizar Google Wallet:', reason);
        }
        walletSyncNotice = ' Google Wallet no pudo actualizarse automáticamente.';
      }
      setNotice((stamps >= maxStamps
        ? `Sello registrado. El pase ya completó los ${maxStamps} sellos y puede canjearse.`
        : `Sello registrado. Lleva ${stamps} de ${maxStamps}.`) + walletSyncNotice);
    } catch (reason) {
      setError(getUserFacingError(reason, 'registrar el sello'));
    } finally {
      setBusy(false);
    }
  };

  const handleRedeem = async () => {
    if (!customerPass) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await redeemReward(customerPass.code, branchId);
      setCustomerPass({
        ...customerPass,
        stamps: 0,
        completedCycles: customerPass.completedCycles + 1,
      });
      let walletSyncNotice = '';
      try {
        await syncGoogleWalletPass(customerPass.code);
      } catch (reason: unknown) {
        if (import.meta.env.DEV) {
          console.warn('No pudimos sincronizar Google Wallet:', reason);
        }
        walletSyncNotice = ' Google Wallet no pudo actualizarse automáticamente.';
      }
      setNotice(`Recompensa canjeada: ${rewardTitle}. La tarjeta empieza un nuevo ciclo.${walletSyncNotice}`);
    } catch (reason) {
      setError(getUserFacingError(reason, 'registrar el canje'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="scanner-page">
      <header className="scanner-header">
        <PassCoreLogo />
        <div className="scanner-header-actions">
          <button
            type="button"
            className="icon-button"
            onClick={onToggleTheme}
            aria-label={`Cambiar a modo ${theme === 'light' ? 'oscuro' : 'claro'}`}
          >
            {theme === 'light' ? <Moon aria-hidden="true" /> : <Sun aria-hidden="true" />}
          </button>
          <Link className="icon-button" to="/dashboard" aria-label="Volver al negocio">
            <ArrowLeft aria-hidden="true" />
          </Link>
        </div>
      </header>
      <main className="scanner-content">
        <div className="screen-heading scanner-heading">
          <span className="eyebrow">Caja · {branchName}</span>
          <h1>Registrar una visita</h1>
          <p>{businessName}. Escanea el pase o escribe su código.</p>
        </div>

        <div className="surface scanner-card">
          {!isOnline && (
            <p className="status-message status-warning" role="status" aria-live="polite">
              <WifiOff aria-hidden="true" />
              Sin conexión. Los pases, sellos y canjes requieren internet; vuelve a conectarte para continuar.
            </p>
          )}
          {!customerPass ? (
            <>
              {scanning && (
                <div className="camera-frame">
                  <video ref={videoRef} muted playsInline aria-label="Vista de la cámara para escanear el pase" />
                  <button type="button" className="secondary-button" onClick={stopCamera}>
                    Detener cámara
                  </button>
                </div>
              )}
              {!scanning && (
                <button
                  type="button"
                  className="primary-button"
                  onClick={() => void startCamera()}
                  disabled={!isOnline}
                >
                  <Camera aria-hidden="true" /> Abrir cámara
                </button>
              )}
              {!scanning && (
                <button
                  type="button"
                  className="secondary-button"
                  onClick={() => setCreatingPass((current) => !current)}
                >
                  <UserRoundPlus aria-hidden="true" /> Crear pase para un cliente
                </button>
              )}
              {creatingPass && (
                <form className="scan-form" onSubmit={(event) => void handleCreatePass(event)}>
                  <label className="form-field">
                    <span>Nombre (opcional)</span>
                    <input
                      autoComplete="off"
                      value={customerName}
                      onChange={(event) => setCustomerName(event.target.value)}
                      placeholder="Solo si el cliente quiere compartirlo"
                    />
                  </label>
                  <button className="secondary-button" type="submit" disabled={busy || !isOnline}>
                    {busy ? 'Creando pase…' : 'Crear y abrir pase'}
                  </button>
                </form>
              )}
              <div className="or-divider"><span>o escribe el código</span></div>
              <form className="scan-form" onSubmit={handleLookup}>
                <label className="form-field">
                  <span>Código del pase</span>
                  <input
                    autoComplete="off"
                    autoCapitalize="characters"
                    value={codeInput}
                    onChange={(event) => setCodeInput(event.target.value)}
                    placeholder="Ej. PC-A1B2C3D4"
                  />
                </label>
                <button className="secondary-button" type="submit" disabled={busy || !isOnline}>
                  {busy ? <LoaderCircle className="spin" aria-hidden="true" /> : <QrCode aria-hidden="true" />}
                  Buscar pase
                </button>
              </form>
            </>
          ) : (
            <div className="pass-action">
              <div className="pass-summary">
                <span className="pass-summary-icon"><QrCode aria-hidden="true" /></span>
                <div>
                  <h2>Pase validado</h2>
                  <p className="pass-code">{customerPass.code}</p>
                </div>
              </div>
              <div className="stamp-progress" aria-label={`${customerPass.stamps} de ${maxStamps} sellos`}>
                <div className="stamp-progress-top">
                  <span>Progreso</span>
                  <strong>{customerPass.stamps} / {maxStamps}</strong>
                </div>
                <div className="stamp-track">
                  <span style={{ width: `${Math.min(100, customerPass.stamps / maxStamps * 100)}%` }} />
                </div>
                <p>Recompensa: <strong>{rewardTitle}</strong></p>
              </div>
              <Link
                className="secondary-button"
                to={`/pase/${encodeURIComponent(customerPass.code)}`}
                target="_blank"
                rel="noreferrer"
              >
                Mostrar pase al cliente
              </Link>
              {customerPass.stamps >= maxStamps ? (
                <button className="primary-button" type="button" onClick={() => void handleRedeem()} disabled={busy || !isOnline}>
                  <Gift aria-hidden="true" /> {busy ? 'Registrando canje…' : 'Canjear recompensa'}
                </button>
              ) : (
                <button className="primary-button" type="button" onClick={() => void handleAddStamp()} disabled={busy || !isOnline}>
                  {busy ? <LoaderCircle className="spin" aria-hidden="true" /> : <Plus aria-hidden="true" />}
                  {busy ? 'Registrando sello…' : 'Sumar 1 sello'}
                </button>
              )}
              <button
                className="text-link scanner-reset"
                type="button"
                onClick={() => {
                  setCustomerPass(null);
                  setCodeInput('');
                  setNotice('');
                  setError('');
                }}
              >
                Escanear otro pase
              </button>
            </div>
          )}

          {error && (
            <p className="status-message status-error" role="alert">
              <AlertCircle aria-hidden="true" />{error}
            </p>
          )}
          {notice && (
            <p className="status-message status-success" role="status" aria-live="polite">
              <CheckCircle2 aria-hidden="true" />{notice}
            </p>
          )}
        </div>
      </main>
    </div>
  );
}
