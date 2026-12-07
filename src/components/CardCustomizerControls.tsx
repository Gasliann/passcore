import {
  Check,
  Circle,
  Diamond,
  Grid,
  Hash,
  Info,
  Minus,
  QrCode,
  Sparkles,
  Square,
  Waves,
} from 'lucide-react';
import {
  getAccessibleCardColor,
} from '../lib/card-colors';
import {
  type CardFinish,
  type CardFrame,
  type CardPattern,
  type EmptyStampStyle,
  type StampIconKey,
  type StampShape,
} from './WalletCardPreview';
import { renderStampIcon } from './StampIcon';

export interface CardCustomizerControlsProps {
  businessName: string;
  branchName?: string;
  showBranchInput?: boolean;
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
  onChangeBranchName?: (value: string) => void;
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

const BG_SWATCHES = [
  { label: 'Grafito', value: '#16181D' },
  { label: 'Carbón', value: '#232730' },
  { label: 'Espresso', value: '#2B1B17' },
  { label: 'Cacao', value: '#3A2318' },
  { label: 'Bosque', value: '#132A22' },
  { label: 'Oliva', value: '#1E2918' },
  { label: 'Marino', value: '#10213A' },
  { label: 'Vino', value: '#33121E' },
  { label: 'Pizarra', value: '#1E293B' },
  { label: 'Arena', value: '#EFECE6' },
  { label: 'Marfil', value: '#F7F7F5' },
  { label: 'Blanco', value: '#FFFFFF' },
];

const ACCENT_SWATCHES = [
  { label: 'Brasa', value: '#F2541B' },
  { label: 'Ámbar', value: '#D97706' },
  { label: 'Oro', value: '#CA8A04' },
  { label: 'Lima', value: '#65A30D' },
  { label: 'Esmeralda', value: '#15803D' },
  { label: 'Turquesa', value: '#0D9488' },
  { label: 'Cielo', value: '#0284C7' },
  { label: 'Cobalto', value: '#2563EB' },
  { label: 'Magenta', value: '#DB2777' },
  { label: 'Coral', value: '#E11D48' },
];

const STAMP_ICONS: { key: StampIconKey; label: string }[] = [
  { key: 'coffee', label: 'Café' },
  { key: 'star', label: 'Estrella' },
  { key: 'flame', label: 'Fuego' },
  { key: 'award', label: 'Medalla' },
  { key: 'gift', label: 'Regalo' },
  { key: 'heart', label: 'Corazón' },
  { key: 'crown', label: 'Corona' },
  { key: 'zap', label: 'Rayo' },
  { key: 'cupSoda', label: 'Bebida' },
  { key: 'utensils', label: 'Comida' },
  { key: 'iceCream', label: 'Helado' },
  { key: 'cake', label: 'Pastel' },
  { key: 'shoppingBag', label: 'Tienda' },
  { key: 'gem', label: 'Gema' },
  { key: 'leaf', label: 'Natural' },
  { key: 'smile', label: 'Cara feliz' },
];

const STAMP_SHAPES: { key: StampShape; label: string }[] = [
  { key: 'rounded', label: 'Redondeada' },
  { key: 'circle', label: 'Circular' },
  { key: 'squircle', label: 'Suave' },
  { key: 'square', label: 'Cuadrada' },
  { key: 'diamond', label: 'Rombo' },
  { key: 'pill', label: 'Cápsula' },
];

const PATTERNS: { key: CardPattern; label: string; icon: React.ReactNode }[] = [
  { key: 'none', label: 'Liso', icon: <Minus className="h-3.5 w-3.5" /> },
  { key: 'dots', label: 'Puntos', icon: <Sparkles className="h-3.5 w-3.5" /> },
  { key: 'grid', label: 'Cuadrícula', icon: <Grid className="h-3.5 w-3.5" /> },
  { key: 'diagonal', label: 'Diagonal', icon: <Check className="h-3.5 w-3.5" /> },
  { key: 'waves', label: 'Ondas', icon: <Waves className="h-3.5 w-3.5" /> },
];

const FINISHES: { key: CardFinish; label: string; previewClass: string }[] = [
  { key: 'matte', label: 'Mate', previewClass: 'finish-preview-matte' },
  { key: 'metallic', label: 'Metálico', previewClass: 'finish-preview-metallic' },
  { key: 'glossy', label: 'Brillante', previewClass: 'finish-preview-glossy' },
  { key: 'brushed', label: 'Cepillado', previewClass: 'finish-preview-brushed' },
  { key: 'silk', label: 'Seda', previewClass: 'finish-preview-silk' },
  { key: 'carbon', label: 'Fibra', previewClass: 'finish-preview-carbon' },
  { key: 'holographic', label: 'Holográfico', previewClass: 'finish-preview-holographic' },
];

const FRAMES: { key: CardFrame; label: string; previewClass: string }[] = [
  { key: 'soft', label: 'Suave', previewClass: 'border border-black/15' },
  { key: 'outline', label: 'Contorno', previewClass: 'border-2 border-current' },
  { key: 'accent', label: 'Acento', previewClass: 'border-2 border-[#F2541B]' },
  { key: 'none', label: 'Sin borde', previewClass: 'border border-transparent' },
];

function renderShapePreview(shape: StampShape) {
  switch (shape) {
    case 'circle':
      return <Circle className="h-4 w-4" strokeWidth={2.2} />;
    case 'square':
      return <Square className="h-4 w-4" strokeWidth={2.2} />;
    case 'diamond':
      return <Diamond className="h-4 w-4" strokeWidth={2.2} />;
    case 'pill':
      return <span className="h-2.5 w-5 rounded-full border-2 border-current" />;
    case 'squircle':
      return <span className="h-4 w-4 rounded-[6px] border-2 border-current" />;
    case 'rounded':
    default:
      return <span className="h-4 w-4 rounded-[4px] border-2 border-current" />;
  }
}

export function CardCustomizerControls({
  businessName,
  branchName = '',
  showBranchInput = false,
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
}: CardCustomizerControlsProps) {
  const backgroundAdjusted = getAccessibleCardColor(bgColor) !== bgColor.toUpperCase();
  const accentAdjusted = getAccessibleCardColor(accentColor) !== accentColor.toUpperCase();
  const colorNotice =
    backgroundAdjusted && accentAdjusted
      ? 'Ajustamos ligeramente el fondo y el acento en el pase para conservar el contraste del texto.'
      : backgroundAdjusted
        ? 'Ajustamos ligeramente el fondo en el pase para conservar el contraste del texto.'
        : accentAdjusted
          ? 'Ajustamos ligeramente el acento en el pase para conservar el contraste del texto.'
          : '';
  const updateCardColor = (
    value: string,
    update: (color: string) => void
  ) => {
    update(value);
  };

  return (
    <div className="space-y-6">
      <section className="space-y-4 rounded-[12px] border border-[#DEDDD8] bg-white p-6">
        <h2 className="text-base font-bold text-[#16181D]">
          Identidad, sellos y recompensas
        </h2>

        <div
          className={`grid gap-4 ${
            showBranchInput ? 'sm:grid-cols-2' : 'sm:grid-cols-1'
          }`}
        >
          <div className="space-y-1">
            <label htmlFor="card-business-name" className="block text-xs font-medium text-[#565B66]">
              Nombre del negocio
            </label>
            <input
              id="card-business-name"
              type="text"
              value={businessName}
              onChange={(e) => onChangeBusinessName(e.target.value)}
              className="w-full rounded-[8px] border border-[#6B7280] bg-white px-3 py-2 text-xs text-[#16181D] focus:border-[#16181D] focus:outline-none"
            />
          </div>

          {showBranchInput && onChangeBranchName && (
            <div className="space-y-1">
              <label htmlFor="card-branch-name" className="block text-xs font-medium text-[#565B66]">
                Sucursal
              </label>
              <input
                id="card-branch-name"
                type="text"
                value={branchName}
                onChange={(e) => onChangeBranchName(e.target.value)}
                className="w-full rounded-[8px] border border-[#6B7280] bg-white px-3 py-2 text-xs text-[#16181D] focus:border-[#16181D] focus:outline-none"
              />
            </div>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1">
            <label htmlFor="card-max-stamps" className="block text-xs font-medium text-[#565B66]">
              Cantidad de sellos del ciclo
            </label>
            <select
              id="card-max-stamps"
              value={maxStamps}
              onChange={(e) => onChangeMaxStamps(Number(e.target.value))}
              className="w-full cursor-pointer rounded-[8px] border border-[#6B7280] bg-white px-3 py-2 text-xs font-medium text-[#16181D] focus:border-[#16181D] focus:outline-none"
            >
              <option value={4}>4 sellos</option>
              <option value={5}>5 sellos</option>
              <option value={6}>6 sellos</option>
              <option value={8}>8 sellos</option>
              <option value={10}>10 sellos</option>
              <option value={12}>12 sellos</option>
              <option value={15}>15 sellos</option>
              <option value={20}>20 sellos</option>
            </select>
          </div>

          <div className="space-y-1">
            <label htmlFor="card-badge-text" className="block text-xs font-medium text-[#565B66]">
              Insignia o etiqueta superior
            </label>
            <input
              id="card-badge-text"
              type="text"
              value={badgeText}
              onChange={(e) => onChangeBadgeText(e.target.value)}
              placeholder="Ej. VIP, Fundador o Sucursal Centro"
              className="w-full rounded-[8px] border border-[#6B7280] bg-white px-3 py-2 text-xs text-[#16181D] focus:border-[#16181D] focus:outline-none"
            />
          </div>
        </div>

        <div className="space-y-1">
          <label htmlFor="card-reward-title" className="block text-xs font-medium text-[#565B66]">
            Recompensa principal al completar el ciclo
          </label>
          <input
            id="card-reward-title"
            type="text"
            value={rewardTitle}
            onChange={(e) => onChangeRewardTitle(e.target.value)}
            className="w-full rounded-[8px] border border-[#6B7280] bg-white px-3 py-2 text-xs text-[#16181D] focus:border-[#16181D] focus:outline-none"
          />
        </div>

        <div className="rounded-[10px] border border-[#DEDDD8] bg-[#F7F7F5] p-3.5">
          <label className="flex cursor-pointer items-center justify-between text-xs font-semibold text-[#16181D]">
            <span>Activar premio intermedio a medio camino</span>
            <input
              type="checkbox"
              checked={midpointRewardEnabled}
              onChange={(e) => onChangeMidpointRewardEnabled(e.target.checked)}
              className="h-4 w-4 cursor-pointer accent-[#F2541B]"
            />
          </label>

          {midpointRewardEnabled && (
            <div className="mt-3 space-y-1">
              <label htmlFor="card-midpoint-reward-title" className="block text-xs font-medium text-[#565B66]">
                Detalle del premio intermedio
              </label>
              <input
                id="card-midpoint-reward-title"
                type="text"
                value={midpointRewardTitle}
                onChange={(e) => onChangeMidpointRewardTitle(e.target.value)}
                placeholder="Ej. 1 extra o pan dulce gratis"
                className="w-full rounded-[8px] border border-[#6B7280] bg-white px-3 py-2 text-xs text-[#16181D] focus:border-[#16181D] focus:outline-none"
              />
            </div>
          )}
        </div>
      </section>

      <details className="rounded-[12px] border border-[#DEDDD8] bg-white p-6">
        <summary className="cursor-pointer text-base font-bold text-[#16181D]">
          Ícono del sello
          {' '}
          <span className="text-sm font-medium text-[#565B66]">
            {STAMP_ICONS.find((i) => i.key === stampIcon)?.label}
          </span>
        </summary>

        <div
          className="mt-4 grid grid-cols-4 gap-2 sm:grid-cols-8"
          role="group"
          aria-label="Ícono del sello"
        >
          {STAMP_ICONS.map((item) => {
            const active = stampIcon === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => onChangeStampIcon(item.key)}
                aria-pressed={active}
                title={item.label}
                aria-label={item.label}
                className={`flex h-11 cursor-pointer flex-col items-center justify-center rounded-[10px] border transition ${
                  active
                    ? 'border-[#16181D] bg-[#16181D] text-white shadow-sm'
                    : 'border-[#DEDDD8] bg-[#F7F7F5] text-[#16181D] hover:bg-[#EFEFE9]'
                }`}
              >
                {renderStampIcon(item.key, 'h-4 w-4')}
              </button>
            );
          })}
        </div>
      </details>

      <details className="space-y-5 rounded-[12px] border border-[#DEDDD8] bg-white p-6">
        <summary className="cursor-pointer text-base font-bold text-[#16181D]">
          Acabados y estilo
          <span className="mt-1 block text-sm font-normal text-[#565B66]">
            Forma de los sellos, patrones, acabado y marco.
          </span>
        </summary>
        <div className="space-y-2">
          <p className="text-xs font-medium text-[#565B66]">
            Forma de la casilla
          </p>
          <div className="grid grid-cols-3 gap-2" role="group" aria-label="Forma de la casilla">
            {STAMP_SHAPES.map((shapeItem) => {
              const active = stampShape === shapeItem.key;
              return (
                <button
                  key={shapeItem.key}
                  type="button"
                  onClick={() => onChangeStampShape(shapeItem.key)}
                  aria-pressed={active}
                  className={`flex w-full min-w-0 cursor-pointer flex-col items-center justify-center gap-1 rounded-[10px] border px-1.5 py-2.5 text-[11px] font-medium transition ${
                    active
                      ? 'border-[#16181D] bg-[#16181D] text-white'
                      : 'border-[#DEDDD8] bg-[#F7F7F5] text-[#16181D] hover:bg-[#EFEFE9]'
                  }`}
                >
                  {renderShapePreview(shapeItem.key)}
                  <span className="min-w-0 max-w-full break-words text-center leading-tight">
                    {shapeItem.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-2 border-t border-[#DEDDD8] pt-4">
          <p className="text-xs font-medium text-[#565B66]">
            Patrón de fondo
          </p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3" role="group" aria-label="Patrón de fondo">
            {PATTERNS.map((pat) => {
              const active = pattern === pat.key;
              return (
                <button
                  key={pat.key}
                  type="button"
                  onClick={() => onChangePattern(pat.key)}
                  aria-pressed={active}
                  className={`flex w-full min-w-0 cursor-pointer items-center justify-center gap-1.5 rounded-[10px] border px-2 py-2 text-xs font-semibold transition ${
                    active
                      ? 'border-[#16181D] bg-[#16181D] text-white'
                      : 'border-[#DEDDD8] bg-[#F7F7F5] text-[#16181D] hover:bg-[#EFEFE9]'
                  }`}
                >
                  <span className="shrink-0">{pat.icon}</span>
                  <span className="min-w-0 break-words text-center leading-tight">
                    {pat.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-2 border-t border-[#DEDDD8] pt-4">
          <p className="text-xs font-medium text-[#565B66]">
            Acabado superficial
          </p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3" role="group" aria-label="Acabado superficial">
            {FINISHES.map((fin) => {
              const active = finish === fin.key;
              return (
                <button
                  key={fin.key}
                  type="button"
                  onClick={() => onChangeFinish(fin.key)}
                  aria-pressed={active}
                  className={`flex w-full min-w-0 cursor-pointer items-center gap-2 rounded-[10px] border px-2 py-2 text-xs font-semibold transition ${
                    active
                      ? 'border-[#16181D] bg-[#16181D] text-white'
                      : 'border-[#DEDDD8] bg-[#F7F7F5] text-[#16181D] hover:bg-[#EFEFE9]'
                  }`}
                >
                  <span
                    className={`h-4 w-4 shrink-0 rounded-full border border-white/25 ${fin.previewClass}`}
                  />
                  <span className="min-w-0 break-words leading-tight">{fin.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-2 border-t border-[#DEDDD8] pt-4">
          <p className="text-xs font-medium text-[#565B66]">
            Estilo de marco
          </p>
          <div className="grid grid-cols-2 gap-2" role="group" aria-label="Estilo de marco">
            {FRAMES.map((frameItem) => {
              const active = frame === frameItem.key;
              return (
                <button
                  key={frameItem.key}
                  type="button"
                  onClick={() => onChangeFrame(frameItem.key)}
                  aria-pressed={active}
                  className={`flex w-full min-w-0 cursor-pointer items-center gap-2 rounded-[10px] border px-2 py-2 text-xs font-semibold transition ${
                    active
                      ? 'border-[#16181D] bg-[#16181D] text-white'
                      : 'border-[#DEDDD8] bg-[#F7F7F5] text-[#16181D] hover:bg-[#EFEFE9]'
                  }`}
                >
                  <span
                    className={`h-4 w-5 shrink-0 rounded-[4px] ${frameItem.previewClass}`}
                  />
                  <span className="min-w-0 break-words leading-tight">{frameItem.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-2 border-t border-[#DEDDD8] pt-4">
          <p className="text-xs font-medium text-[#565B66]">
            Estilo en casillas vacías
          </p>
          <div className="grid grid-cols-3 gap-2" role="group" aria-label="Estilo en casillas vacías">
            {(
              [
                {
                  key: 'numbers',
                  label: 'Números',
                  icon: <Hash className="h-3.5 w-3.5" />,
                },
                {
                  key: 'dots',
                  label: 'Puntos',
                  icon: <Sparkles className="h-3.5 w-3.5" />,
                },
                {
                  key: 'clean',
                  label: 'Limpias',
                  icon: <Minus className="h-3.5 w-3.5" />,
                },
              ] as {
                key: EmptyStampStyle;
                label: string;
                icon: React.ReactNode;
              }[]
            ).map((opt) => {
              const active = emptyStampStyle === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => onChangeEmptyStampStyle(opt.key)}
                  aria-pressed={active}
                  className={`flex w-full min-w-0 cursor-pointer items-center justify-center gap-1.5 rounded-[10px] border px-2 py-2 text-xs font-semibold transition ${
                    active
                      ? 'border-[#16181D] bg-[#16181D] text-white'
                      : 'border-[#DEDDD8] bg-[#F7F7F5] text-[#16181D] hover:bg-[#EFEFE9]'
                  }`}
                >
                  <span className="shrink-0">{opt.icon}</span>
                  <span className="min-w-0 break-words text-center leading-tight">{opt.label}</span>
                </button>
              );
            })}
          </div>

          <div className="space-y-2.5 pt-2">
            <label className="flex cursor-pointer items-center justify-between text-xs font-medium text-[#16181D]">
              <span>Borde punteado en casillas vacías</span>
              <input
                type="checkbox"
                checked={emptyBorderDashed}
                onChange={(e) => onChangeEmptyBorderDashed(e.target.checked)}
                className="h-4 w-4 cursor-pointer accent-[#F2541B]"
              />
            </label>

            <label className="flex cursor-pointer items-center justify-between text-xs font-medium text-[#16181D]">
              <span className="inline-flex items-center gap-1.5">
                <QrCode className="h-3.5 w-3.5 text-[#C2410C]" />
                <span>Mostrar código QR en la tarjeta</span>
              </span>
              <input
                type="checkbox"
                checked={showQr}
                onChange={(e) => onChangeShowQr(e.target.checked)}
                className="h-4 w-4 cursor-pointer accent-[#F2541B]"
              />
            </label>
          </div>
        </div>
      </details>

      <details className="rounded-[12px] border border-[#DEDDD8] bg-white p-6">
        <summary className="cursor-pointer text-base font-bold text-[#16181D]">
          Paleta de colores
        </summary>

        <div className="mt-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <label htmlFor="card-background-color" className="text-xs font-medium text-[#565B66]">
              Fondo de tarjeta (
              {BG_SWATCHES.find(
                (s) => s.value.toUpperCase() === bgColor.toUpperCase()
              )?.label ?? bgColor.toUpperCase()}
              )
            </label>
            <input
              type="color"
              id="card-background-color"
              value={bgColor}
              onChange={(e) => updateCardColor(e.target.value, onChangeBgColor)}
              aria-label="Color personalizado de fondo"
              className="h-11 w-11 shrink-0 cursor-pointer rounded-[6px] border border-[#6B7280] bg-white p-0.5"
            />
          </div>
          <div className="grid grid-cols-4 gap-2 sm:grid-cols-6" role="group" aria-label="Colores predefinidos de fondo">
            {BG_SWATCHES.map((swatch) => {
              const active =
                bgColor.toUpperCase() === swatch.value.toUpperCase();
              return (
                <button
                  key={swatch.value}
                  type="button"
                  onClick={() => updateCardColor(swatch.value, onChangeBgColor)}
                  aria-pressed={active}
                  title={swatch.label}
                  aria-label={`Fondo ${swatch.label}`}
                  style={{ backgroundColor: swatch.value }}
                  className={`flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border transition ${
                    active
                      ? 'scale-110 border-white ring-2 ring-white outline outline-2 outline-[#16181D]'
                      : 'border-black/20 hover:scale-105'
                  }`}
                />
              );
            })}
          </div>
        </div>

        <div className="space-y-2.5 border-t border-[#DEDDD8] pt-4">
          <div className="flex items-center justify-between">
            <label htmlFor="card-accent-color" className="text-xs font-medium text-[#565B66]">
              Color de acento (
              {ACCENT_SWATCHES.find(
                (s) => s.value.toUpperCase() === accentColor.toUpperCase()
              )?.label ?? accentColor.toUpperCase()}
              )
            </label>
            <input
              type="color"
              id="card-accent-color"
              value={accentColor}
              onChange={(e) => updateCardColor(e.target.value, onChangeAccentColor)}
              aria-label="Color personalizado de acento"
              className="h-11 w-11 shrink-0 cursor-pointer rounded-[6px] border border-[#6B7280] bg-white p-0.5"
            />
          </div>
          <div className="grid grid-cols-4 gap-2 sm:grid-cols-6" role="group" aria-label="Colores predefinidos de acento">
            {ACCENT_SWATCHES.map((swatch) => {
              const active =
                accentColor.toUpperCase() === swatch.value.toUpperCase();
              return (
                <button
                  key={swatch.value}
                  type="button"
                  onClick={() => updateCardColor(swatch.value, onChangeAccentColor)}
                  aria-pressed={active}
                  title={swatch.label}
                  aria-label={`Acento ${swatch.label}`}
                  style={{ backgroundColor: swatch.value }}
                  className={`flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border transition ${
                    active
                      ? 'scale-110 border-white ring-2 ring-white outline outline-2 outline-[#16181D]'
                      : 'border-black/15 hover:scale-105'
                  }`}
                />
              );
            })}
          </div>
        </div>
        {colorNotice && (
          <p className="status-message status-warning" role="status">
            <Info aria-hidden="true" />{colorNotice}
          </p>
        )}
      </details>
    </div>
  );
}