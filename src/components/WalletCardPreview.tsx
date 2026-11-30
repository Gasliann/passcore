import { QRCodeSVG } from 'qrcode.react';
import { Check } from 'lucide-react';
import { getAppUrl } from '../lib/app-url';
import {
  getAccessibleCardColor,
  getReadableTextColor,
} from '../lib/card-colors';
import { renderStampIcon } from './StampIcon';

export type CardFinish =
  | 'matte'
  | 'metallic'
  | 'glossy'
  | 'brushed'
  | 'silk'
  | 'carbon'
  | 'holographic';
export type CardFrame = 'soft' | 'outline' | 'accent' | 'none';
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
  frame?: CardFrame;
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
  frame = 'soft',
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
  const progress = safeMax > 0 ? (safeStamps / safeMax) * 100 : 0;
  const stampColumns = safeMax <= 5 ? safeMax : 5;

  const qrValue = getAppUrl(`/pase/${encodeURIComponent(passCode || 'PREVIEW-001')}`);

  const finishOverlay: React.CSSProperties =
    finish === 'matte'
      ? {
          backgroundImage:
            'linear-gradient(180deg, rgba(255,255,255,0.025), rgba(0,0,0,0.015))',
          backgroundBlendMode: 'normal',
          boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.06)',
        }
      : finish === 'metallic'
        ? {
            backgroundImage:
              'linear-gradient(115deg, rgba(255,255,255,0.02) 4%, rgba(255,255,255,0.72) 22%, rgba(255,255,255,0.08) 38%, rgba(255,255,255,0.58) 58%, rgba(255,255,255,0.04) 78%, rgba(255,255,255,0.02) 92%), repeating-linear-gradient(90deg, rgba(255,255,255,0.08) 0 1px, transparent 1px 5px)',
            backgroundSize: '170% 100%, 100% 100%',
            mixBlendMode: 'screen',
          }
        : finish === 'glossy'
          ? {
              backgroundImage:
                'linear-gradient(135deg, rgba(255,255,255,0.82) 0%, rgba(255,255,255,0.22) 18%, rgba(255,255,255,0.02) 38%, rgba(255,255,255,0.54) 62%, rgba(255,255,255,0.12) 82%, rgba(255,255,255,0.48) 100%), radial-gradient(ellipse at 18% 12%, rgba(255,255,255,0.82), rgba(255,255,255,0) 42%)',
              mixBlendMode: 'screen',
              boxShadow: 'inset 0 2px 0 rgba(255,255,255,0.62), inset 0 -10px 28px rgba(255,255,255,0.10)',
            }
          : finish === 'brushed'
            ? {
                backgroundImage:
                  'repeating-linear-gradient(90deg, rgba(255,255,255,0.38) 0px, rgba(255,255,255,0.38) 1px, rgba(255,255,255,0.05) 2px, rgba(0,0,0,0.10) 3px, rgba(255,255,255,0.08) 5px), linear-gradient(100deg, rgba(255,255,255,0.06), rgba(255,255,255,0.22) 45%, rgba(0,0,0,0.12) 75%, rgba(255,255,255,0.12))',
                backgroundSize: '6px 100%, 100% 100%',
                mixBlendMode: 'overlay',
                boxShadow: 'inset 0 2px 0 rgba(255,255,255,0.28), inset 0 -1px 0 rgba(0,0,0,0.12)',
              }
            : finish === 'silk'
              ? {
                  backgroundImage:
                    'linear-gradient(125deg, rgba(255,255,255,0.04), rgba(255,255,255,0.42) 28%, rgba(255,255,255,0.06) 48%, rgba(255,255,255,0.30) 72%, transparent), repeating-linear-gradient(45deg, rgba(255,255,255,0.12) 0 1px, transparent 1px 4px)',
                  mixBlendMode: 'screen',
                  boxShadow: 'inset 0 2px 0 rgba(255,255,255,0.28), inset 0 -8px 24px rgba(255,255,255,0.08)',
                }
              : finish === 'carbon'
                ? {
                    backgroundImage:
                      'linear-gradient(45deg, rgba(255,255,255,0.32) 25%, transparent 25%, transparent 75%, rgba(255,255,255,0.32) 75%), linear-gradient(45deg, rgba(255,255,255,0.32) 25%, transparent 25%, transparent 75%, rgba(255,255,255,0.32) 75%), linear-gradient(135deg, rgba(0,0,0,0.16), transparent 70%)',
                    backgroundPosition: '0 0, 3px 3px, 0 0',
                    backgroundSize: '6px 6px, 6px 6px, 100% 100%',
                    mixBlendMode: 'overlay',
                    boxShadow: 'inset 0 0 24px rgba(0,0,0,0.28), inset 0 1px 0 rgba(255,255,255,0.16)',
                  }
                : {
                    backgroundImage:
                      'linear-gradient(115deg, rgba(255,70,70,0.48), rgba(255,235,90,0.42) 16%, rgba(70,255,190,0.44) 34%, rgba(80,150,255,0.48) 52%, rgba(220,90,255,0.48) 72%, rgba(255,255,255,0.34) 88%, rgba(255,90,150,0.38))',
                    backgroundSize: '180% 180%',
                    mixBlendMode: 'screen',
                    boxShadow: 'inset 0 2px 0 rgba(255,255,255,0.52), inset 0 -2px 0 rgba(255,255,255,0.18), inset 0 0 30px rgba(255,255,255,0.12)',
                  };

  const finishShadow =
    finish === 'glossy'
      ? '0 16px 34px rgba(0,0,0,0.20), 0 2px 8px rgba(0,0,0,0.12)'
      : finish === 'metallic'
        ? '0 14px 30px rgba(0,0,0,0.18), inset 0 0 0 1px rgba(255,255,255,0.08)'
        : finish === 'brushed'
          ? '0 12px 26px rgba(0,0,0,0.16)'
          : finish === 'silk'
            ? '0 12px 28px rgba(0,0,0,0.14), inset 0 1px 0 rgba(255,255,255,0.12)'
          : finish === 'carbon'
            ? '0 14px 28px rgba(0,0,0,0.22), inset 0 0 0 1px rgba(255,255,255,0.05)'
          : finish === 'holographic'
            ? '0 16px 34px rgba(0,0,0,0.16), 0 4px 18px rgba(100,120,255,0.10)'
          : '0 9px 20px rgba(0,0,0,0.13)';

  const frameStyle: React.CSSProperties =
    frame === 'none'
      ? { borderWidth: 0, borderStyle: 'solid', borderColor: 'transparent' }
      : frame === 'outline'
        ? {
            borderWidth: 3,
            borderStyle: 'solid',
            borderColor: isLightBg ? 'rgba(22,24,29,0.72)' : 'rgba(255,255,255,0.82)',
          }
        : frame === 'accent'
          ? {
              borderWidth: 3,
              borderStyle: 'solid',
              borderColor: accessibleAccentColor,
            }
          : {
              borderWidth: 1,
              borderStyle: 'solid',
              borderColor: isLightBg ? 'rgba(22,24,29,0.18)' : 'rgba(255,255,255,0.18)',
            };

  return (
    <div
      style={{
        backgroundColor: accessibleBgColor,
        color: backgroundTextColor,
        boxShadow: finishShadow,
        ...frameStyle,
      }}
      className={`wallet-card relative w-full max-w-[360px] min-w-0 overflow-hidden rounded-[16px] p-5 shadow-md transition-colors ${primaryTextClass} wallet-card-${finish}`}
      data-card-finish={finish}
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
          style={{
            ...finishOverlay,
            boxShadow: `${finishOverlay.boxShadow ?? ''}, inset 0 0 24px rgba(255,255,255,0.02)`,
          } as React.CSSProperties}
          className="pointer-events-none absolute inset-0"
        />
      )}

      <div className="relative z-10 min-w-0">
        <div className="flex min-w-0 items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <p className={`mb-1 text-[9px] font-extrabold uppercase tracking-[0.18em] ${secondaryTextClass}`} style={{ opacity: 0.72 }}>
              Programa de sellos
            </p>
            <p className="break-words text-base font-extrabold leading-snug tracking-tight">
              {businessName || 'Tu Negocio'}
            </p>
            <p className={`mt-0.5 break-words text-xs ${secondaryTextClass}`}>
              {branchName || 'Sucursal principal'}
            </p>
          </div>

          <div className="flex shrink-0 flex-col items-end gap-1">
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold tabular-nums ${
                isLightBg
                  ? 'bg-black/10 text-[#16181D]'
                  : 'bg-white/15 text-white'
              }`}
              title={`${safeStamps} de ${safeMax} sellos`}
            >
              {remaining === 0 ? 'Completo' : `${safeStamps}/${safeMax}`}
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

        <div className="mt-3" aria-label={`${safeStamps} de ${safeMax} sellos`}>
          <div
            className={`h-1.5 overflow-hidden rounded-full ${
              isLightBg ? 'bg-black/10' : 'bg-white/15'
            }`}
          >
            <div
              className="h-full rounded-full transition-[width] duration-300"
              style={{
                width: `${progress}%`,
                backgroundColor: accessibleAccentColor,
              }}
            />
          </div>
        </div>

        <div
          className="mt-3 grid gap-2"
          style={{ gridTemplateColumns: `repeat(${stampColumns}, minmax(0, 1fr))` }}
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={safeMax}
          aria-valuenow={safeStamps}
        >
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
                          ? ''
                          : isLightBg
                            ? 'bg-black/55'
                            : 'bg-white/55'
                      }`}
                      style={
                        isMidpoint || isFinal
                          ? { backgroundColor: accessibleAccentColor }
                          : undefined
                      }
                    />
                  ) : emptyStampStyle === 'clean' ? null : (
                    <span>{idx + 1}</span>
                  )}
                </span>
              </div>
            );
          })}
        </div>

        <div
          className={`mt-4 min-w-0 rounded-[10px] border px-3 py-2.5 ${dividerClass}`}
          style={{
            backgroundColor: isLightBg
              ? 'rgba(22,24,29,0.055)'
              : 'rgba(255,255,255,0.075)',
          }}
        >
          <div className="flex min-w-0 items-start justify-between gap-3">
            <div className="min-w-0">
              <p className={`text-[9px] font-extrabold uppercase tracking-[0.16em] ${secondaryTextClass}`} style={{ opacity: 0.72 }}>
                Recompensa
              </p>
              <p className="mt-0.5 break-words text-sm font-extrabold leading-snug">
                {rewardTitle || 'Recompensa'}
              </p>
            </div>
            {remaining === 0 && (
              <span
                className="shrink-0 rounded-full px-2 py-1 text-[10px] font-extrabold"
                style={{ backgroundColor: accessibleAccentColor, color: accentTextColor }}
              >
                Lista
              </span>
            )}
          </div>
          <p className={`mt-1.5 break-words text-[11px] ${secondaryTextClass}`}>
            {remaining === 0
              ? 'Meta alcanzada. Presenta tu pase para canjear.'
              : ''}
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
            className={`mt-3.5 flex flex-col items-center border-t pt-3.5 text-center ${dividerClass}`}
          >
            <div className="shrink-0 rounded-[10px] border border-black/15 bg-white p-2 shadow-sm">
              <QRCodeSVG
                value={qrValue}
                size={112}
                bgColor="#FFFFFF"
                fgColor="#16181D"
                level="M"
              />
            </div>
            <p className="mt-2 max-w-full break-all px-2 font-mono text-[11px] font-bold leading-tight">
              {passCode || 'PREVIEW-001'}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}