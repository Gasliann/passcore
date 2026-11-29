import { useState } from 'react';
import { AlertCircle, ArrowRight, CheckCircle2, Shuffle } from 'lucide-react';
import { CardCustomizerControls } from '../components/CardCustomizerControls';
import {
  WalletCardPreview,
  type CardFinish,
  type CardPattern,
  type EmptyStampStyle,
  type StampIconKey,
  type StampShape,
} from '../components/WalletCardPreview';

interface CardDesignerProps {
  isRegistered: boolean;
  onGoToOnboarding: () => void;
  onSave: () => Promise<void>;
  saving: boolean;
  businessName: string;
  branchName: string;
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
}

const RANDOM_BGS = [
  '#16181D',
  '#232730',
  '#2B1B17',
  '#3A2318',
  '#132A22',
  '#1E2918',
  '#10213A',
  '#33121E',
  '#1E293B',
  '#EFECE6',
  '#F7F7F5',
  '#FFFFFF',
];
const RANDOM_ACCENTS = [
  '#F2541B',
  '#D97706',
  '#CA8A04',
  '#65A30D',
  '#15803D',
  '#0D9488',
  '#0284C7',
  '#2563EB',
  '#DB2777',
  '#E11D48',
];
const RANDOM_ICONS: StampIconKey[] = [
  'coffee',
  'star',
  'flame',
  'award',
  'gift',
  'heart',
  'crown',
  'zap',
  'cupSoda',
  'utensils',
  'iceCream',
  'cake',
  'shoppingBag',
  'gem',
  'leaf',
  'smile',
];
const RANDOM_SHAPES: StampShape[] = [
  'rounded',
  'circle',
  'squircle',
  'square',
  'diamond',
  'pill',
];
const RANDOM_PATTERNS: CardPattern[] = [
  'none',
  'dots',
  'grid',
  'diagonal',
  'waves',
];
const RANDOM_FINISHES: CardFinish[] = [
  'matte',
  'metallic',
  'glossy',
  'brushed',
];
const RANDOM_EMPTY_STYLES: EmptyStampStyle[] = ['numbers', 'dots', 'clean'];

function pickRandom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

export function CardDesigner({
  isRegistered,
  onGoToOnboarding,
  onSave,
  saving,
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
  onChangeBusinessName,
  onChangeBranchName,
  onChangeMaxStamps,
  onChangeBgColor,
  onChangeAccentColor,
  onChangeRewardTitle,
  onChangeMidpointRewardEnabled,
  onChangeMidpointRewardTitle,
  onChangeBadgeText,
  onChangeFinish,
  onChangePattern,
  onChangeStampIcon,
  onChangeStampShape,
  onChangeEmptyStampStyle,
  onChangeEmptyBorderDashed,
  onChangeShowQr,
}: CardDesignerProps) {
  const [sampleStamps, setSampleStamps] = useState(3);
  const [saveMessage, setSaveMessage] = useState('');
  const [saveError, setSaveError] = useState('');
  const effectiveSampleStamps = Math.min(maxStamps, Math.max(0, sampleStamps));

  const handleSave = async () => {
    setSaveMessage('');
    setSaveError('');
    try {
      await onSave();
      setSaveMessage('Diseño guardado correctamente.');
    } catch (reason) {
      setSaveError(
        reason instanceof Error ? reason.message : 'No pudimos guardar tu diseño.'
      );
    }
  };

  const handleRandomizeLook = () => {
    onChangeBgColor(pickRandom(RANDOM_BGS));
    onChangeAccentColor(pickRandom(RANDOM_ACCENTS));
    onChangeStampIcon(pickRandom(RANDOM_ICONS));
    onChangeStampShape(pickRandom(RANDOM_SHAPES));
    onChangePattern(pickRandom(RANDOM_PATTERNS));
    onChangeFinish(pickRandom(RANDOM_FINISHES));
    onChangeEmptyStampStyle(pickRandom(RANDOM_EMPTY_STYLES));
    onChangeEmptyBorderDashed(Math.random() > 0.5);
  };

  return (
    <div className="mx-auto max-w-6xl min-w-0 px-4 py-8 text-[#16181D] sm:px-6">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0 flex-1">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-[#C2410C]">
            Diseñador de tarjeta
          </span>
          <h1 className="break-words text-2xl font-extrabold tracking-tight text-[#16181D] sm:text-3xl">
            Personaliza el pase de {businessName || 'tu negocio'}
          </h1>
          <p className="mt-1 text-sm text-[#565B66]">
            Ajusta identidad, colores, acabado, sellos y QR antes de activar tu
            plan.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleRandomizeLook}
            className="inline-flex cursor-pointer items-center gap-2 rounded-[10px] border border-[#DEDDD8] bg-white px-4 py-2.5 text-xs font-semibold text-[#16181D] transition hover:bg-[#F7F7F5]"
          >
            <Shuffle className="h-3.5 w-3.5 text-[#C2410C]" />
            <span>Probar combinación</span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (isRegistered) void handleSave();
              else onGoToOnboarding();
            }}
            className="inline-flex cursor-pointer items-center gap-2 rounded-[10px] bg-[#16181D] px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-[#2B2F38]"
            disabled={saving}
          >
            <span>
              {saving ? 'Guardando…' : isRegistered ? 'Guardar diseño' : 'Crear cuenta para guardar'}
            </span>
            {!saving && <ArrowRight className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {!isRegistered && (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-[#DEDDD8] bg-white px-5 py-3.5 text-xs">
          <div className="flex min-w-0 flex-1 items-center gap-2 text-[#565B66]">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#C2410C]" />
            <span className="break-words">
              Estás probando el diseño. Crea una cuenta para guardarlo en tu negocio.
            </span>
          </div>
        </div>
      )}
      {saveError && (
        <p className="status-message status-error" role="alert">
          <AlertCircle aria-hidden="true" />{saveError}
        </p>
      )}
      {saveMessage && (
        <p className="status-message status-success" role="status">
          <CheckCircle2 aria-hidden="true" />{saveMessage}
        </p>
      )}

      <div className="grid gap-8 lg:grid-cols-12 lg:items-start">
        <div className="min-w-0 lg:col-span-7">
          <CardCustomizerControls
            businessName={businessName}
            branchName={branchName}
            showBranchInput={true}
            maxStamps={maxStamps}
            bgColor={bgColor}
            accentColor={accentColor}
            rewardTitle={rewardTitle}
            midpointRewardEnabled={midpointRewardEnabled}
            midpointRewardTitle={midpointRewardTitle}
            badgeText={badgeText}
            finish={finish}
            pattern={pattern}
            stampIcon={stampIcon}
            stampShape={stampShape}
            emptyStampStyle={emptyStampStyle}
            emptyBorderDashed={emptyBorderDashed}
            showQr={showQr}
            onChangeBusinessName={onChangeBusinessName}
            onChangeBranchName={onChangeBranchName}
            onChangeMaxStamps={onChangeMaxStamps}
            onChangeBgColor={onChangeBgColor}
            onChangeAccentColor={onChangeAccentColor}
            onChangeRewardTitle={onChangeRewardTitle}
            onChangeMidpointRewardEnabled={onChangeMidpointRewardEnabled}
            onChangeMidpointRewardTitle={onChangeMidpointRewardTitle}
            onChangeBadgeText={onChangeBadgeText}
            onChangeFinish={onChangeFinish}
            onChangePattern={onChangePattern}
            onChangeStampIcon={onChangeStampIcon}
            onChangeStampShape={onChangeStampShape}
            onChangeEmptyStampStyle={onChangeEmptyStampStyle}
            onChangeEmptyBorderDashed={onChangeEmptyBorderDashed}
            onChangeShowQr={onChangeShowQr}
          />
        </div>

        <div className="flex min-w-0 flex-col items-center rounded-[12px] border border-[#DEDDD8] bg-white p-5 sm:p-6 lg:sticky lg:top-6 lg:col-span-5">
          <div className="mb-4 flex w-full min-w-0 flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-widest text-[#565B66]">
              Vista previa en vivo
            </span>
            <label className="flex shrink-0 items-center gap-2 text-xs text-[#565B66]">
              <span>Sellos: {effectiveSampleStamps}</span>
              <input
                type="range"
                min={0}
                max={maxStamps}
                value={effectiveSampleStamps}
                onChange={(e) => setSampleStamps(Number(e.target.value))}
                aria-label="Simular cantidad de sellos en la tarjeta"
                className="w-20 cursor-pointer accent-[#F2541B] sm:w-24"
              />
            </label>
          </div>

          <WalletCardPreview
            businessName={businessName}
            branchName={branchName}
            stamps={effectiveSampleStamps}
            maxStamps={maxStamps}
            bgColor={bgColor}
            accentColor={accentColor}
            passCode="PREVIEW-001"
            rewardTitle={rewardTitle}
            midpointRewardEnabled={midpointRewardEnabled}
            midpointRewardTitle={midpointRewardTitle}
            badgeText={badgeText}
            finish={finish}
            pattern={pattern}
            stampIcon={stampIcon}
            stampShape={stampShape}
            emptyStampStyle={emptyStampStyle}
            emptyBorderDashed={emptyBorderDashed}
            showQr={showQr}
          />
        </div>
      </div>
    </div>
  );
}