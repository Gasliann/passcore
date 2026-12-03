import { useCallback, useEffect, useRef, useState } from 'react';
import { AlertCircle, Check, Copy, LoaderCircle, Moon, Share2, Smartphone, Sun, Wallet } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { useParams, useSearchParams } from 'react-router-dom';
import { PassCoreLogo } from '../components/PassCoreLogo';
import { LegalFooter } from '../components/LegalFooter';
import { WalletCardPreview } from '../components/WalletCardPreview';
import { getAppUrl } from '../lib/app-url';
import { isAppleMobileDevice } from '../lib/device';
import { getUserFacingError } from '../lib/errors';
import {
  createGoogleWalletSaveLink,
  loadPublicBusinessCampaigns,
  loadPublicCustomerPass,
  type PublicBusinessCampaign,
  type PublicCustomerPass,
} from '../lib/supabase';
import { featureFlags } from '../lib/features';

interface CustomerPassInstallProps {
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
}

export function CustomerPassInstall({ theme, onToggleTheme }: CustomerPassInstallProps) {
  const { passCode = '' } = useParams();
  const [searchParams] = useSearchParams();
  const addToGoogleWallet = searchParams.get('wallet') === 'google';
  const appleMobile = isAppleMobileDevice();
  const autoLaunchAttempted = useRef(false);
  const [customerPass, setCustomerPass] = useState<PublicCustomerPass | null>(null);
  const [campaigns, setCampaigns] = useState<PublicBusinessCampaign[]>([]);
  const [campaignError, setCampaignError] = useState('');
  const [loading, setLoading] = useState(Boolean(passCode));
  const [error, setError] = useState(
    passCode ? '' : 'El enlace no incluye un código de pase.'
  );
  const [notice, setNotice] = useState('');
  const [noticeError, setNoticeError] = useState(false);
  const [openingGoogleWallet, setOpeningGoogleWallet] = useState(false);
  const passUrl = getAppUrl(`/pase/${encodeURIComponent(passCode)}`);

  useEffect(() => {
    let active = true;
    if (!passCode) return;
    void loadPublicCustomerPass(passCode).then(async (pass) => {
      if (!active) return;
      if (!pass) setError('No encontramos este pase. Pide al negocio que te comparta un enlace nuevo.');
      else {
        setCustomerPass(pass);
        try {
          const businessCampaigns = await loadPublicBusinessCampaigns(pass.businessId);
          if (active) setCampaigns(businessCampaigns);
        } catch (reason) {
          if (active) {
            setCampaignError(getUserFacingError(reason, 'cargar las promociones'));
          }
        }
      }
    }).catch((reason: unknown) => {
      if (active) {
        setError(getUserFacingError(reason, 'abrir el pase'));
      }
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [passCode]);

  const handleShare = async () => {
    try {
      if (navigator.share) {
        await navigator.share({
          title: 'Mi pase de fidelidad',
          text: 'Guarda aquí tu pase para acumular sellos.',
          url: passUrl,
        });
        setNoticeError(false);
        setNotice('Listo. Compartiste el enlace de tu pase.');
        return;
      }
      await handleCopy();
    } catch (reason) {
      if (reason instanceof Error && reason.name === 'AbortError') return;
      setNoticeError(true);
      setNotice('No pudimos compartirlo. Puedes escanear el código QR para abrir tu pase.');
    }
  };

  const handleCopy = async () => {
    if (!navigator.clipboard) {
      setNoticeError(true);
      setNotice('Tu navegador no permite copiar el enlace. Puedes escanear el código QR para abrirlo.');
      return;
    }
    try {
      await navigator.clipboard.writeText(passUrl);
      setNoticeError(false);
      setNotice('Enlace copiado. Guárdalo para volver a tu pase.');
    } catch {
      setNoticeError(true);
      setNotice('No pudimos copiar el enlace en este dispositivo.');
    }
  };

  const handleGoogleWallet = useCallback(async () => {
    setOpeningGoogleWallet(true);
    setNotice('');
    setNoticeError(false);
    try {
      const saveUrl = await createGoogleWalletSaveLink(passCode);
      window.location.assign(saveUrl);
    } catch (reason) {
      setNoticeError(true);
      setNotice(getUserFacingError(reason, 'preparar el pase para Google Wallet'));
    } finally {
      setOpeningGoogleWallet(false);
    }
  }, [passCode]);

  useEffect(() => {
    if (
      !addToGoogleWallet ||
      !customerPass ||
      customerPass.subscriptionBlocked ||
      !featureFlags.googleWallet ||
      autoLaunchAttempted.current
    ) return;
    autoLaunchAttempted.current = true;
    void handleGoogleWallet();
  }, [addToGoogleWallet, customerPass, handleGoogleWallet]);

  return (
    <main className="customer-pass-page">
      <header className="customer-pass-header">
        <PassCoreLogo />
        <button
          type="button"
          className="icon-button"
          onClick={onToggleTheme}
          aria-label={`Cambiar a modo ${theme === 'light' ? 'oscuro' : 'claro'}`}
        >
          {theme === 'light' ? <Moon aria-hidden="true" /> : <Sun aria-hidden="true" />}
        </button>
      </header>
      <section className="customer-pass-content">
        <div className="screen-heading">
          <span className="eyebrow">Pase de fidelidad</span>
          <h1>{customerPass?.businessName ?? 'Tu pase digital'}</h1>
          <p>{customerPass ? `Muéstralo en ${customerPass.branchName} para acumular sellos.` : 'Abre tu pase para consultar tu progreso y recompensa.'}</p>
        </div>
        {loading && (
          <p className="status-message status-warning" role="status">
            <LoaderCircle aria-hidden="true" />Cargando tu pase…
          </p>
        )}
        {error && <p className="status-message status-error" role="alert"><AlertCircle aria-hidden="true" />{error}</p>}
        {customerPass && (
          <>
            {campaigns.length > 0 && (
              <section className="surface" aria-labelledby="customer-campaigns-title">
                <h2 id="customer-campaigns-title">Promociones vigentes</h2>
                <div className="campaign-list">
                  {campaigns.map((campaign) => (
                    <article key={campaign.id}>
                      <strong>{campaign.title}</strong>
                      {campaign.branchName && <span className="muted-copy"> · {campaign.branchName}</span>}
                      <p>{campaign.message}</p>
                      {campaign.endsAt && (
                        <small>Vigente hasta {new Date(campaign.endsAt).toLocaleDateString('es-MX')}</small>
                      )}
                    </article>
                  ))}
                </div>
              </section>
            )}
            {campaignError && (
              <p className="status-message status-error" role="alert">
                <AlertCircle aria-hidden="true" />{campaignError}
              </p>
            )}
            <WalletCardPreview
              businessName={customerPass.businessName}
              branchName={customerPass.branchName}
              stamps={customerPass.stamps}
              maxStamps={customerPass.maxStamps}
              bgColor={customerPass.design.bgColor ?? '#16181D'}
              accentColor={customerPass.design.accentColor ?? '#F2541B'}
              passCode={customerPass.code}
              rewardTitle={customerPass.rewardTitle}
              midpointRewardEnabled={customerPass.midpointRewardEnabled}
              midpointRewardTitle={customerPass.midpointRewardTitle}
              badgeText={customerPass.design.badgeText}
              finish={customerPass.design.finish}
              frame={customerPass.design.frame}
              pattern={customerPass.design.pattern}
              stampIcon={customerPass.design.stampIcon}
              stampShape={customerPass.design.stampShape}
              emptyStampStyle={customerPass.design.emptyStampStyle}
              emptyBorderDashed={customerPass.design.emptyBorderDashed}
              showQr={false}
            />
            {customerPass.subscriptionBlocked ? (
              <div className="surface customer-pass-actions">
                <p className="status-message status-error" role="alert">
                  <AlertCircle aria-hidden="true" />
                  Este negocio tiene el servicio suspendido por pago vencido. El pase está bloqueado hasta que regularice su suscripción.
                </p>
              </div>
            ) : (
            <div className="surface customer-pass-actions">
              <div className="qr-card" aria-label="Código QR de tu pase">
                <QRCodeSVG value={passUrl} size={180} level="M" />
              </div>
              <p className="pass-code">{customerPass.code}</p>
              <p className="muted-copy">
                Muéstralo al personal para registrar tus visitas.
              </p>
              <button type="button" className="primary-button" onClick={() => void handleShare()}>
                <Share2 aria-hidden="true" /> Guardar o compartir pase
              </button>
              {(featureFlags.googleWallet || featureFlags.appleWallet) && (
                <div className="wallet-buttons">
                {featureFlags.googleWallet && (
                <button
                  type="button"
                  className="google-wallet-button"
                  onClick={() => void handleGoogleWallet()}
                  disabled={openingGoogleWallet}
                >
                  {openingGoogleWallet
                    ? <LoaderCircle className="spin" aria-hidden="true" />
                    : <Wallet aria-hidden="true" />}
                  {openingGoogleWallet ? 'Preparando Google Wallet…' : 'Agregar a Google Wallet'}
                </button>
                )}
                {!featureFlags.appleWallet && (
                <button type="button" className="apple-wallet-button" disabled>
                  <Smartphone aria-hidden="true" />
                  Apple Wallet <span>Próximamente</span>
                </button>
                )}
                </div>
              )}
              <div className="install-hint">
                <Smartphone aria-hidden="true" />
                <span>
                  {appleMobile
                    ? 'Este pase web funciona en tu iPhone. Desde Safari puedes usar Compartir y “Añadir a pantalla de inicio”.'
                    : 'También puedes usar “Añadir a pantalla de inicio” desde el menú de tu navegador.'}
                </span>
              </div>
              {notice && (
                <p className={`status-message ${noticeError ? 'status-error' : 'status-success'}`} role={noticeError ? 'alert' : 'status'}>
                  {noticeError
                    ? <AlertCircle aria-hidden="true" />
                    : <Check aria-hidden="true" />}
                  {notice}
                </p>
              )}
              <button type="button" className="secondary-button" onClick={() => void handleCopy()}>
                <Copy aria-hidden="true" /> Copiar enlace
              </button>
            </div>
            )}
          </>
        )}
      </section>
      <LegalFooter />
    </main>
  );
}
