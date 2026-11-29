import { useState } from 'react';
import { AlertCircle, CheckCircle2, Save, Store } from 'lucide-react';
import { Link } from 'react-router-dom';
import { CardCustomizerControls } from '../components/CardCustomizerControls';
import {
  WalletCardPreview,
  type CardFinish,
  type CardPattern,
  type EmptyStampStyle,
  type StampIconKey,
  type StampShape,
} from '../components/WalletCardPreview';

export interface OwnerDashboardProps {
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

  const handleSave = async () => {
    setSaving(true);
    setFeedback('');
    setError('');
    try {
      await props.onSave();
      setFeedback('Cambios guardados. Tu pase ya muestra esta configuración.');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'No pudimos guardar los cambios.');
    } finally {
      setSaving(false);
    }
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
        <Link className="secondary-button" to="/planes">Ver planes</Link>
        <button className="text-link" type="button" onClick={props.onSignOut}>Cerrar sesión</button>
      </div>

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
            <span className="eyebrow">Vista previa</span>
            <p>Así verán la tarjeta tus clientes.</p>
          </div>
          <WalletCardPreview
            businessName={props.businessName}
            branchName={props.branchName}
            stamps={3}
            maxStamps={props.maxStamps}
            bgColor={props.bgColor}
            accentColor={props.accentColor}
            passCode="VISTA-PREVIA"
            rewardTitle={props.rewardTitle}
            midpointRewardEnabled={props.midpointRewardEnabled}
            midpointRewardTitle={props.midpointRewardTitle}
            badgeText={props.badgeText}
            finish={props.finish}
            pattern={props.pattern}
            stampIcon={props.stampIcon}
            stampShape={props.stampShape}
            emptyStampStyle={props.emptyStampStyle}
            emptyBorderDashed={props.emptyBorderDashed}
            showQr={props.showQr}
          />
        </aside>
      </div>
    </section>
  );
}
