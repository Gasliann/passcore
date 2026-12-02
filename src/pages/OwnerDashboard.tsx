import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  BarChart3,
  CheckCircle2,
  Copy,
  Download,
  Gift,
  RefreshCw,
  Save,
  Stamp,
  Store,
  UserPlus,
  Users,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import { CardCustomizerControls } from '../components/CardCustomizerControls';
import { BusinessInsights } from '../components/BusinessInsights';
import { getUserFacingError } from '../lib/errors';
import {
  getGoogleWalletEnrollmentUrl,
  loadBusinessDashboardMetrics,
  type BusinessDashboardMetrics,
} from '../lib/supabase';
import {
  WalletCardPreview,
  type CardFinish,
  type CardFrame,
  type CardPattern,
  type EmptyStampStyle,
  type StampIconKey,
  type StampShape,
} from '../components/WalletCardPreview';

export interface OwnerDashboardProps {
  businessId: string;
  ownerName: string;
  ownerEmail: string;
  businessName: string;
  branchName: string;
  cityState: string;
  maxStamps: number;
  bgColor: string;
  accentColor: string;
  rewardTitle: string;
  midpointRewardEnabled: boolean;
  midpointRewardTitle: string;
  badgeText: string;
  finish: CardFinish;
  frame: CardFrame;
  pattern: CardPattern;
  stampIcon: StampIconKey;
  stampShape: StampShape;
  emptyStampStyle: EmptyStampStyle;
  emptyBorderDashed: boolean;
  showQr: boolean;
  onChangeBusinessName: (value: string) => void;
  onChangeBranchName: (value: string) => void;
  onChangeMaxStamps: (value: number) => void;
  onChangeBgColor: (value: string) => void;
  onChangeAccentColor: (value: string) => void;
  onChangeRewardTitle: (value: string) => void;
  onChangeMidpointRewardEnabled: (value: boolean) => void;
  onChangeMidpointRewardTitle: (value: string) => void;
  onChangeBadgeText: (value: string) => void;
  onChangeFinish: (value: CardFinish) => void;
  onChangeFrame: (value: CardFrame) => void;
  onChangePattern: (value: CardPattern) => void;
  onChangeStampIcon: (value: StampIconKey) => void;
  onChangeStampShape: (value: StampShape) => void;
  onChangeEmptyStampStyle: (value: EmptyStampStyle) => void;
  onChangeEmptyBorderDashed: (value: boolean) => void;
  onChangeShowQr: (value: boolean) => void;
  onSave: () => Promise<void>;
  onSignOut: () => void;
}

export function OwnerDashboard(props: OwnerDashboardProps) {
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');
  const [qrFeedback, setQrFeedback] = useState('');
  const [qrError, setQrError] = useState('');
  const [metrics, setMetrics] = useState<BusinessDashboardMetrics | null>(null);
  const [metricsLoading, setMetricsLoading] = useState(true);
  const [metricsRefreshing, setMetricsRefreshing] = useState(false);
  const [metricsError, setMetricsError] = useState('');
  const enrollmentUrl = getGoogleWalletEnrollmentUrl(props.businessId);

  const refreshMetrics = useCallback(async () => {
    if (!props.businessId) return;
    setMetricsRefreshing(true);
    setMetricsError('');
    try {
      setMetrics(await loadBusinessDashboardMetrics(props.businessId));
    } catch (reason) {
      setMetricsError(getUserFacingError(reason, 'cargar las métricas del negocio'));
    } finally {
      setMetricsLoading(false);
      setMetricsRefreshing(false);
    }
  }, [props.businessId]);

  useEffect(() => {
    let active = true;
    void Promise.resolve().then(() => {
      if (active) void refreshMetrics();
    });
    const intervalId = window.setInterval(() => {
      if (active) void refreshMetrics();
    }, 60_000);
    return () => {
      active = false;
      window.clearInterval(intervalId);
    };
  }, [refreshMetrics]);

  const handleSave = async () => {
    setSaving(true);
    setFeedback('');
    setError('');
    try {
      await props.onSave();
      setFeedback('Cambios guardados. Tu pase ya muestra esta configuración.');
    } catch (reason) {
      setError(getUserFacingError(reason, 'guardar los cambios'));
    } finally {
      setSaving(false);
    }
  };

  const handleCopyEnrollmentUrl = async () => {
    setQrFeedback('');
    setQrError('');
    try {
      await navigator.clipboard.writeText(enrollmentUrl);
      setQrFeedback('Enlace copiado. Al abrirlo se creará un pase y se abrirá Google Wallet.');
    } catch {
      setQrError('No pudimos copiar el enlace en este dispositivo.');
    }
  };

  const handleDownloadEnrollmentQr = () => {
    setQrFeedback('');
    setQrError('');
    const qrSvg = document.getElementById('business-enrollment-qr');
    if (!(qrSvg instanceof SVGSVGElement)) {
      setQrError('No pudimos preparar el código QR para descargar.');
      return;
    }

    const file = new Blob([new XMLSerializer().serializeToString(qrSvg)], {
      type: 'image/svg+xml;charset=utf-8',
    });
    const fileUrl = URL.createObjectURL(file);
    const downloadLink = document.createElement('a');
    downloadLink.href = fileUrl;
    downloadLink.download = `passcore-google-wallet-${props.businessId}.svg`;
    document.body.append(downloadLink);
    downloadLink.click();
    downloadLink.remove();
    window.setTimeout(() => URL.revokeObjectURL(fileUrl), 1000);
    setQrFeedback('Código QR descargado. Puedes imprimirlo o colocarlo en tu negocio.');
  };

  return (
    <section className="screen">
      <div className="dashboard-heading">
        <div className="dashboard-title">
          <span className="dashboard-icon"><Store aria-hidden="true" /></span>
          <div>
            <span className="eyebrow">Tu negocio</span>
            <h1>{props.businessName}</h1>
          </div>
        </div>
        <p>
          {[props.branchName, props.cityState, props.ownerName, props.ownerEmail]
            .filter(Boolean)
            .join(' · ')}
        </p>
      </div>

      <div className="dashboard-actions">
        <Link className="secondary-button" to="/scanner">Abrir escáner</Link>
        <a className="secondary-button" href="#business-insights">
          <BarChart3 aria-hidden="true" /> Informes y Excel
        </a>
        <Link className="secondary-button" to="/planes">Ver planes</Link>
        <button className="text-link" type="button" onClick={props.onSignOut}>Cerrar sesión</button>
      </div>

      <section className="surface business-enrollment-card" aria-labelledby="business-enrollment-title">
        <div>
          <span className="eyebrow">Invita a tus clientes</span>
          <h2 id="business-enrollment-title">QR para agregar a Google Wallet</h2>
          <p>
            Al escanearlo, se crea un pase anónimo único para este negocio y se abre Google Wallet.
            Cada escaneo crea un pase nuevo; no queda asociado al correo o teléfono y no se puede recuperar si se pierde.
          </p>
        </div>
        <div className="business-enrollment-content">
          <div className="business-enrollment-qr">
            <QRCodeSVG
              id="business-enrollment-qr"
              value={enrollmentUrl}
              size={220}
              level="M"
              includeMargin
              title={`Código QR para obtener el pase de ${props.businessName}`}
            />
          </div>
          <div className="business-enrollment-link">
            <span className="eyebrow">Enlace directo de Google Wallet</span>
            <code>{enrollmentUrl}</code>
            <div className="business-enrollment-actions">
              <button className="primary-button" type="button" onClick={handleDownloadEnrollmentQr}>
                <Download aria-hidden="true" /> Descargar QR
              </button>
              <button className="secondary-button" type="button" onClick={() => void handleCopyEnrollmentUrl()}>
                <Copy aria-hidden="true" /> Copiar enlace
              </button>
            </div>
            {qrError && (
              <p className="status-message status-error" role="alert">
                <AlertCircle aria-hidden="true" />{qrError}
              </p>
            )}
            {qrFeedback && (
              <p className="status-message status-success" role="status">
                <CheckCircle2 aria-hidden="true" />{qrFeedback}
              </p>
            )}
            {['localhost', '127.0.0.1', '[::1]'].includes(new URL(enrollmentUrl).hostname) && (
              <p className="customer-enrollment-note">
                Este endpoint local solo funciona en este equipo. Configura una URL pública de Supabase para compartir este QR.
              </p>
            )}
          </div>
        </div>
      </section>

      <BusinessInsights businessId={props.businessId} />

      <section className="dashboard-metrics" aria-labelledby="dashboard-metrics-title">
        <div className="dashboard-metrics-header">
          <div>
            <span className="eyebrow">Actividad del programa</span>
            <h2 id="dashboard-metrics-title">Resumen de este mes</h2>
          </div>
          <button
            className="secondary-button dashboard-refresh"
            type="button"
            onClick={() => void refreshMetrics()}
            disabled={metricsRefreshing}
          >
            <RefreshCw className={metricsRefreshing ? 'spin' : ''} aria-hidden="true" />
            {metricsRefreshing ? 'Actualizando…' : 'Actualizar métricas'}
          </button>
        </div>
        {metricsError && (
          <p className="status-message status-error" role="alert">
            <AlertCircle aria-hidden="true" />{metricsError}
          </p>
        )}
        <div className="dashboard-metrics-grid" aria-busy={metricsLoading || metricsRefreshing}>
          <article className="dashboard-metric-card">
            <div className="dashboard-metric-top">
              <span className="dashboard-metric-icon"><Users aria-hidden="true" /></span>
              <span className="dashboard-metric-label">Pases activos</span>
            </div>
            <strong className="dashboard-metric-value">
              {metrics ? metrics.activePasses.toLocaleString('es-MX') : metricsLoading ? '…' : '—'}
            </strong>
            <span className="dashboard-metric-detail">Clientes con un pase vigente</span>
          </article>
          <article className="dashboard-metric-card">
            <div className="dashboard-metric-top">
              <span className="dashboard-metric-icon"><UserPlus aria-hidden="true" /></span>
              <span className="dashboard-metric-label">Pases nuevos</span>
            </div>
            <strong className="dashboard-metric-value">
              {metrics ? metrics.newPassesThisMonth.toLocaleString('es-MX') : metricsLoading ? '…' : '—'}
            </strong>
            <span className="dashboard-metric-detail">Inscripciones desde el inicio del mes</span>
          </article>
          <article className="dashboard-metric-card">
            <div className="dashboard-metric-top">
              <span className="dashboard-metric-icon"><Stamp aria-hidden="true" /></span>
              <span className="dashboard-metric-label">Sellos otorgados</span>
            </div>
            <strong className="dashboard-metric-value">
              {metrics ? metrics.stampsAwardedThisMonth.toLocaleString('es-MX') : metricsLoading ? '…' : '—'}
            </strong>
            <span className="dashboard-metric-detail">Registrados este mes</span>
          </article>
          <article className="dashboard-metric-card">
            <div className="dashboard-metric-top">
              <span className="dashboard-metric-icon"><Gift aria-hidden="true" /></span>
              <span className="dashboard-metric-label">Recompensas canjeadas</span>
            </div>
            <strong className="dashboard-metric-value">
              {metrics ? metrics.rewardsRedeemedThisMonth.toLocaleString('es-MX') : metricsLoading ? '…' : '—'}
            </strong>
            <span className="dashboard-metric-detail">Canjes registrados este mes</span>
          </article>
        </div>
      </section>

      <div className="dashboard-grid">
        <div className="dashboard-editor">
          <CardCustomizerControls
            businessName={props.businessName}
            branchName={props.branchName}
            showBranchInput={true}
            maxStamps={props.maxStamps}
            bgColor={props.bgColor}
            accentColor={props.accentColor}
            rewardTitle={props.rewardTitle}
            midpointRewardEnabled={props.midpointRewardEnabled}
            midpointRewardTitle={props.midpointRewardTitle}
            badgeText={props.badgeText}
            finish={props.finish}
            frame={props.frame}
            pattern={props.pattern}
            stampIcon={props.stampIcon}
            stampShape={props.stampShape}
            emptyStampStyle={props.emptyStampStyle}
            emptyBorderDashed={props.emptyBorderDashed}
            showQr={props.showQr}
            onChangeBusinessName={props.onChangeBusinessName}
            onChangeBranchName={props.onChangeBranchName}
            onChangeMaxStamps={props.onChangeMaxStamps}
            onChangeBgColor={props.onChangeBgColor}
            onChangeAccentColor={props.onChangeAccentColor}
            onChangeRewardTitle={props.onChangeRewardTitle}
            onChangeMidpointRewardEnabled={props.onChangeMidpointRewardEnabled}
            onChangeMidpointRewardTitle={props.onChangeMidpointRewardTitle}
            onChangeBadgeText={props.onChangeBadgeText}
            onChangeFinish={props.onChangeFinish}
            onChangeFrame={props.onChangeFrame}
            onChangePattern={props.onChangePattern}
            onChangeStampIcon={props.onChangeStampIcon}
            onChangeStampShape={props.onChangeStampShape}
            onChangeEmptyStampStyle={props.onChangeEmptyStampStyle}
            onChangeEmptyBorderDashed={props.onChangeEmptyBorderDashed}
            onChangeShowQr={props.onChangeShowQr}
          />
          {error && (
            <p className="status-message status-error" role="alert">
              <AlertCircle aria-hidden="true" />{error}
            </p>
          )}
          {feedback && (
            <p className="status-message status-success" role="status">
              <CheckCircle2 aria-hidden="true" />{feedback}
            </p>
          )}
          <button className="primary-button save-button" type="button" onClick={() => void handleSave()} disabled={saving}>
            <Save aria-hidden="true" />{saving ? 'Guardando…' : 'Guardar cambios'}
          </button>
        </div>

        <aside className="preview-panel">
          <div>
            <span className="eyebrow">{metrics?.latestPass ? 'Último pase activo' : 'Diseño actual'}</span>
            <p>
              {metrics?.latestPass
                ? 'Así luce el pase más reciente de tus clientes.'
                : 'El primer pase de un cliente aparecerá aquí cuando complete su inscripción.'}
            </p>
          </div>
          <WalletCardPreview
            businessName={props.businessName}
            branchName={props.branchName}
            stamps={metrics?.latestPass?.stamps ?? 0}
            maxStamps={props.maxStamps}
            bgColor={props.bgColor}
            accentColor={props.accentColor}
            passCode={metrics?.latestPass?.code ?? 'VISTA-PREVIA'}
            rewardTitle={props.rewardTitle}
            midpointRewardEnabled={props.midpointRewardEnabled}
            midpointRewardTitle={props.midpointRewardTitle}
            badgeText={props.badgeText}
            finish={props.finish}
            frame={props.frame}
            pattern={props.pattern}
            stampIcon={props.stampIcon}
            stampShape={props.stampShape}
            emptyStampStyle={props.emptyStampStyle}
            emptyBorderDashed={props.emptyBorderDashed}
            showQr={Boolean(metrics?.latestPass && props.showQr)}
          />
          {metrics?.latestPass && (
            <div className="latest-pass-details">
              <span>
                {metrics.latestPass.stamps} de {props.maxStamps} sellos ·{' '}
                {metrics.latestPass.completedCycles} recompensas completadas
              </span>
              <Link
                className="secondary-button"
                to={`/pase/${encodeURIComponent(metrics.latestPass.code)}`}
                target="_blank"
                rel="noreferrer"
              >
                Abrir pase del cliente
              </Link>
            </div>
          )}
        </aside>
      </div>
    </section>
  );
}
