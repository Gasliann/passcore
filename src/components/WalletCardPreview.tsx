import { QRCodeSVG } from 'qrcode.react';
import { Check } from 'lucide-react';
import {
  getAccessibleCardColor,
  getReadableTextColor,
} from '../lib/card-colors';
import { renderStampIcon } from './StampIcon';

export type CardFinish = 'matte' | 'metallic' | 'glossy' | 'brushed';
export type CardPattern = 'none' | 'dots' | 'grid' | 'diagonal' | 'waves';
export type StampIconKey =
  | 'coffee'
  | 'star'
  | 'heart'
  | 'flame'
  | 'award'
  | 'gift'
  | 'crown'
  | 'zap'
  | 'cupSoda'
  | 'utensils'
  | 'iceCream'
  | 'cake'
  | 'shoppingBag'
  | 'gem'
  | 'leaf'
  | 'smile';
export type StampShape =
  | 'circle'
  | 'rounded'
  | 'squircle'
  | 'square'
  | 'diamond'
  | 'pill';
export type EmptyStampStyle = 'numbers' | 'dots' | 'clean';

export interface WalletCardPreviewProps {
  businessName: string;
  branchName: string;
  stamps: number;
  maxStamps: number;
  bgColor: string;
  accentColor: string;
  passCode: string;
  rewardTitle: string;
  midpointRewardEnabled?: boolean;
  midpointRewardTitle?: string;
  badgeText?: string;
  finish?: CardFinish;
  pattern?: CardPattern;
  stampIcon?: StampIconKey;
  stampShape?: StampShape;
  emptyStampStyle?: EmptyStampStyle;
  emptyBorderDashed?: boolean;
  showQr?: boolean;
}

function getStampShapeClasses(shape: StampShape): {
  slot: string;
  inner: string;
} {
  switch (shape) {
    case 'circle':
      return { slot: 'rounded-full', inner: '' };
    case 'square':
      return { slot: 'rounded-[3px]', inner: '' };
    case 'squircle':
      return { slot: 'rounded-[13px]', inner: '' };
    case 'pill':
      return { slot: 'rounded-full h-8', inner: '' };
    case 'diamond':
      return {
        slot: 'rounded-[6px] rotate-45 scale-[0.78]',
        inner: '-rotate-45',
      };
    case 'rounded':
    default:
      return { slot: 'rounded-[9px]', inner: '' };
  }
}

function getPatternStyle(
  pattern: CardPattern,
  isLightBg: boolean
): React.CSSProperties | undefined {
  const stroke = isLightBg
    ? 'rgba(22, 24, 29, 0.08)'
    : 'rgba(255, 255, 255, 0.08)';
  const tile = (width: number, height: number, content: string) => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${content}</svg>`;
    return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
  };
  switch (pattern) {
    case 'dots':
      return {
        backgroundImage: tile(14, 14, `<circle cx="2" cy="2" r="1.25" fill="${stroke}"/>`),
        backgroundSize: '14px 14px',
      };
    case 'grid':
      return {
        backgroundImage: tile(16, 16, `<path d="M16 0H0V16" fill="none" stroke="${stroke}" stroke-width="1"/>`),
        backgroundSize: '16px 16px',
      };
    case 'diagonal':
      return {
        backgroundImage: tile(12, 12, `<path d="M-3 3L3-3M0 12L12 0M9 15L15 9" fill="none" stroke="${stroke}" stroke-width="1"/>`),
        backgroundSize: '12px 12px',
      };
    case 'waves':
      return {
        backgroundImage: tile(20, 14, `<path d="M0 7Q5 0 10 7T20 7M-10 14Q-5 7 0 14T10 14T20 14T30 14" fill="none" stroke="${stroke}" stroke-width="1"/>`),
        backgroundSize: '20px 14px',
      };
    case 'none':
    default:
      return undefined;
  }
}

export function WalletCardPreview({
  businessName,
  branchName,
  stamps,
  maxStamps,
  bgColor,
  accentColor,
  passCode,
  rewardTitle,
  midpointRewardEnabled = false,
  midpointRewardTitle = '',
  badgeText = '',
  finish = 'metallic',
  pattern = 'none',
  stampIcon = 'coffee',
  stampShape = 'rounded',
  emptyStampStyle = 'numbers',
  emptyBorderDashed = false,
  showQr = true,
}: WalletCardPreviewProps) {
  const accessibleBgColor = getAccessibleCardColor(bgColor);
  const accessibleAccentColor = getAccessibleCardColor(accentColor);
  const backgroundTextColor = getReadableTextColor(accessibleBgColor);
  const accentTextColor = getReadableTextColor(accessibleAccentColor);
  const isLightBg = backgroundTextColor === '#16181D';

  const primaryTextClass = isLightBg ? 'text-[#16181D]' : 'text-white';
  const secondaryTextClass = primaryTextClass;
  const dividerClass = isLightBg ? 'border-black/15' : 'border-white/15';
  const stampTextOnAccent =
    accentTextColor === '#16181D' ? 'text-[#16181D]' : 'text-white';
  const shapeClasses = getStampShapeClasses(stampShape);
  const patternStyle = getPatternStyle(pattern, isLightBg);

  const safeMax = Math.max(1, Math.min(20, maxStamps));
  const safeStamps = Math.max(0, Math.min(safeMax, stamps));
  const midpointIndex = Math.ceil(safeMax / 2) - 1;
  const remaining = Math.max(0, safeMax - safeStamps);

  const qrValue = `${window.location.origin}/pase/${encodeURIComponent(
    passCode || 'PREVIEW-001'
  )}`;

  const finishOverlay =
    finish === 'metallic'
      ? 'bg-white/[0.08]'
      : finish === 'glossy'
        ? 'bg-white/[0.12]'
        : finish === 'brushed'
          ? 'bg-white/[0.05]'
          : '';

  return (
    <div
      style={{ backgroundColor: accessibleBgColor, color: backgroundTextColor }}
      className={`wallet-card relative w-full max-w-[360px] min-w-0 overflow-hidden rounded-[16px] border p-5 shadow-md transition-colors ${
        isLightBg ? 'border-black/15' : 'border-white/15'
      } ${primaryTextClass}`}
    >
      {patternStyle && (
        <div
          aria-hidden="true"
          style={patternStyle}
          className="pointer-events-none absolute inset-0"
        />
      )}

      {finishOverlay && (
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 ${finishOverlay}`}
        />
      )}

      <div className="relative z-10 min-w-0">
        <div className="flex min-w-0 items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <p className="break-words text-base font-extrabold leading-snug tracking-tight">
              {businessName || 'Tu Negocio'}
            </p>
            <p className={`mt-0.5 break-words text-xs ${secondaryTextClass}`}>
              {branchName || 'Sucursal principal'}
            </p>
          </div>

          <div className="flex shrink-0 flex-col items-end gap-1">
            <span
              className={`rounded-[6px] px-2 py-0.5 text-[11px] font-bold tabular-nums ${
                isLightBg
                  ? 'bg-black/10 text-[#16181D]'
                  : 'bg-white/15 text-white'
              }`}
            >
              {safeStamps}/{safeMax}
            </span>
            {badgeText.trim() && (
              <span
                style={{ backgroundColor: accessibleAccentColor, color: accentTextColor }}
                className={`max-w-[120px] truncate rounded-[6px] px-2 py-0.5 text-[10px] font-bold ${stampTextOnAccent}`}
              >
                {badgeText.trim()}
              </span>
            )}
          </div>
        </div>

        <div className="mt-4 grid grid-cols-5 gap-2">
          {Array.from({ length: safeMax }, (_, idx) => {
            const filled = idx < safeStamps;
            const isMidpoint = midpointRewardEnabled && idx === midpointIndex;
            const isFinal = idx === safeMax - 1;

            return (
              <div
                key={idx}
                style={
                  filled
                    ? {
                        backgroundColor: accessibleAccentColor,
                        borderColor: accessibleAccentColor,
                        color: accentTextColor,
                      }
                    : undefined
                }
                className={`flex h-9 min-w-0 items-center justify-center overflow-hidden border text-xs font-bold transition ${
                  shapeClasses.slot
                } ${
                  filled
                    ? stampTextOnAccent
                    : `${
                        emptyBorderDashed ? 'border-dashed' : 'border-solid'
                      } ${
                        isLightBg
                          ? 'border-black/60 bg-black/[0.03] text-[#16181D]'
                          : 'border-white/60 bg-white/[0.04] text-white'
                      }`
                }`}
              >
                <span className={shapeClasses.inner}>
                  {filled ? (
                    isFinal ? (
                      <Check className="h-4 w-4" strokeWidth={2.5} />
                    ) : (
                      renderStampIcon(stampIcon, 'h-4 w-4')
                    )
                  ) : emptyStampStyle === 'dots' ? (
                    <span
                      className={`block h-1.5 w-1.5 rounded-full ${
                        isMidpoint || isFinal
                          ? 'bg-[#F2541B]'
                          : isLightBg
                            ? 'bg-black/55'
                            : 'bg-white/55'
                      }`}
                    />
                  ) : emptyStampStyle === 'clean' ? null : (
                    <span>{idx + 1}</span>
                  )}
                </span>
              </div>
            );
          })}
        </div>

        <div className={`mt-4 min-w-0 border-t pt-3 text-xs ${dividerClass}`}>
          <div className="flex min-w-0 items-baseline justify-between gap-2">
            <span className={`shrink-0 ${secondaryTextClass}`}>
              Recompensa:
            </span>
            <span className="min-w-0 break-words text-right font-bold">
              {rewardTitle || 'Recompensa'}
            </span>
          </div>
          <p className={`mt-1 break-words text-[11px] ${secondaryTextClass}`}>
            {remaining === 0
              ? '¡Meta alcanzada! Lista para canjear.'
              : `Te ${remaining === 1 ? 'falta 1 sello' : `faltan ${remaining} sellos`} para canjear.`}
          </p>
          {midpointRewardEnabled && midpointRewardTitle.trim() && (
            <p className={`mt-1 break-words text-[11px] ${secondaryTextClass}`}>
              A medio camino:{' '}
              <strong className="break-words">
                {midpointRewardTitle.trim()}
              </strong>
            </p>
          )}
        </div>

        {showQr && (
          <div
            className={`mt-3.5 flex min-w-0 items-center justify-between gap-3 border-t pt-3.5 ${dividerClass}`}
          >
            <div className="min-w-0 flex-1">
              <p
                className={`text-[10px] font-semibold uppercase tracking-wider ${secondaryTextClass}`}
              >
                Pase digital
              </p>
              <p className="mt-0.5 break-all font-mono text-xs font-bold">
                {passCode || 'PREVIEW-001'}
              </p>
              <p className={`mt-1 break-words text-[11px] ${secondaryTextClass}`}>
                Escanea en caja para sumar sellos.
              </p>
            </div>

            <div className="shrink-0 rounded-[10px] border border-black/15 bg-white p-2 shadow-sm">
              <QRCodeSVG
                value={qrValue}
                size={92}
                bgColor="#FFFFFF"
                fgColor="#16181D"
                level="M"
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}