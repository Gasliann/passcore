import { useEffect, useRef, useState } from 'react';
import { AlertCircle, ArrowRight, CheckCircle2, Maximize2, Shuffle, X } from 'lucide-react';
import { CardCustomizerControls } from '../components/CardCustomizerControls';
import { getUserFacingError } from '../lib/errors';
import { createRandomCardDesign } from '../lib/random-card-design';
import {
  WalletCardPreview,
  type CardFinish,
  type CardFrame,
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
  frame,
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
  onChangeFrame,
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
  const [fullPreviewOpen, setFullPreviewOpen] = useState(false);
  const [isDesktop, setIsDesktop] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(min-width: 1024px)').matches
  );
  const previewDialogRef = useRef<HTMLDialogElement>(null);
  const effectiveSampleStamps = Math.min(maxStamps, Math.max(0, sampleStamps));

  const handleClosePreview = () => {
    if (previewDialogRef.current?.open) {
      previewDialogRef.current.close();
    } else {
      setFullPreviewOpen(false);
    }
  };

  useEffect(() => {
    const desktopViewport = window.matchMedia('(min-width: 1024px)');
    const updateViewport = (event: MediaQueryListEvent) => setIsDesktop(event.matches);

    desktopViewport.addEventListener('change', updateViewport);
    return () => desktopViewport.removeEventListener('change', updateViewport);
  }, []);

  useEffect(() => {
    const dialog = previewDialogRef.current;
    if (fullPreviewOpen && dialog && !dialog.open) dialog.showModal();
  }, [fullPreviewOpen]);

  const handleSave = async () => {
    setSaveMessage('');
    setSaveError('');
    try {
      await onSave();
      setSaveMessage('Diseño guardado correctamente.');
    } catch (reason) {
      setSaveError(getUserFacingError(reason, 'guardar tu diseño'));
    }
  };

  const renderActions = () => (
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
  );

  const renderTrialNotice = () => (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-[#DEDDD8] bg-white px-5 py-3.5 text-xs">
      <div className="flex min-w-0 flex-1 items-center gap-2 text-[#565B66]">
        <CheckCircle2 className="h-4 w-4 shrink-0 text-[#C2410C]" />
        <span className="break-words">
          Estás probando el diseño. Crea una cuenta para guardarlo en tu negocio.
        </span>
      </div>
    </div>
  );

  const handleRandomizeLook = () => {
    const design = createRandomCardDesign();
    onChangeBgColor(design.bgColor);
    onChangeAccentColor(design.accentColor);
    onChangeStampIcon(design.stampIcon);
    onChangeStampShape(design.stampShape);
    onChangePattern(design.pattern);
    onChangeFinish(design.finish);
    onChangeFrame(design.frame);
    onChangeEmptyStampStyle(design.emptyStampStyle);
    onChangeEmptyBorderDashed(design.emptyBorderDashed);
  };

  const renderCard = () => (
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
      frame={frame}
      pattern={pattern}
      stampIcon={stampIcon}
      stampShape={stampShape}
      emptyStampStyle={emptyStampStyle}
      emptyBorderDashed={emptyBorderDashed}
      showQr={showQr}
    />
  );

  const renderPreview = (placement: 'mobile' | 'desktop') => {
    const isMobile = placement === 'mobile';

    return (
      <div
        className={
          isMobile
            ? 'pass-preview-mobile flex min-w-0 items-center gap-3 rounded-[12px] border border-[#DEDDD8] bg-white px-3 py-2'
            : 'pass-preview-sticky flex min-w-0 flex-col items-center rounded-[12px] border border-[#DEDDD8] bg-white p-5 lg:col-span-5 lg:p-6'
        }
      >
        {isMobile ? (
          <>
            <div className="pass-preview-mobile-card">{renderCard()}</div>
            <div className="pass-preview-mobile-tools">
              <span className="text-[11px] font-semibold uppercase tracking-widest text-[#565B66]">
                Vista previa en vivo
              </span>
              <label className="flex items-center gap-2 text-xs text-[#565B66]">
                <span>Sellos: {effectiveSampleStamps}</span>
                <input
                  type="range"
                  min={0}
                  max={maxStamps}
                  value={effectiveSampleStamps}
                  onChange={(e) => setSampleStamps(Number(e.target.value))}
                  aria-label="Simular cantidad de sellos en la tarjeta"
                  className="w-20 cursor-pointer accent-[#F2541B]"
                />
              </label>
              <button
                type="button"
                onClick={() => setFullPreviewOpen(true)}
                className="inline-flex min-h-11 w-fit items-center gap-2 rounded-lg border border-[#DEDDD8] px-3 text-xs font-semibold text-[#16181D]"
                aria-haspopup="dialog"
              >
                <Maximize2 aria-hidden="true" className="h-4 w-4" />
                Ampliar tarjeta
              </button>
            </div>
          </>
        ) : (
          <>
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
            <div className="w-full">{renderCard()}</div>
          </>
        )}
      </div>
    );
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

        {isDesktop && renderActions()}
      </div>

      {isDesktop && !isRegistered && <div className="mb-6">{renderTrialNotice()}</div>}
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
        {!isDesktop && renderPreview('mobile')}
        {!isDesktop && (
          <div className="grid gap-4">
            {renderActions()}
            {!isRegistered && renderTrialNotice()}
          </div>
        )}
        <div className="card-designer-controls min-w-0 lg:col-span-7">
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
            frame={frame}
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
            onChangeFrame={onChangeFrame}
            onChangePattern={onChangePattern}
            onChangeStampIcon={onChangeStampIcon}
            onChangeStampShape={onChangeStampShape}
            onChangeEmptyStampStyle={onChangeEmptyStampStyle}
            onChangeEmptyBorderDashed={onChangeEmptyBorderDashed}
            onChangeShowQr={onChangeShowQr}
          />
        </div>

        {isDesktop && renderPreview('desktop')}
      </div>

      {fullPreviewOpen && (
        <dialog
          ref={previewDialogRef}
          className="mobile-preview-dialog"
          aria-labelledby="mobile-preview-dialog-title"
          onCancel={(event) => {
            event.preventDefault();
            handleClosePreview();
          }}
          onKeyDown={(event) => {
            if (event.key !== 'Escape') return;
            event.preventDefault();
            handleClosePreview();
          }}
          onClose={() => setFullPreviewOpen(false)}
        >
          <div className="mobile-preview-dialog-content">
            <div className="mb-4 flex items-center justify-between gap-3">
              <h2 id="mobile-preview-dialog-title" className="text-lg font-bold">
                Vista previa de la tarjeta
              </h2>
              <button
                type="button"
                onClick={handleClosePreview}
                className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border border-[#DEDDD8]"
                aria-label="Cerrar vista previa"
                autoFocus
              >
                <X aria-hidden="true" className="h-5 w-5" />
              </button>
            </div>
            <div className="mobile-preview-dialog-card">{renderCard()}</div>
          </div>
        </dialog>
      )}
    </div>
  );
}