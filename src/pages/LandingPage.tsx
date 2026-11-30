import { useState } from 'react';
import { ArrowRight, CheckCircle2, Palette, QrCode, Smartphone } from 'lucide-react';
import { WalletCardPreview } from '../components/WalletCardPreview';
import { createRandomDemoPass } from '../lib/random-card-design';

export interface LandingPageProps {
  onStartDesigner: () => void;
  onGoToDashboard: () => void;
}

export function LandingPage({ onStartDesigner, onGoToDashboard }: LandingPageProps) {
  const [demoPass] = useState(createRandomDemoPass);

  return (
    <div className="mx-auto max-w-6xl px-6 py-12 text-[#16181D]">
      <section className="grid items-center gap-10 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-7">
          <span className="inline-block rounded-full border border-[#DEDDD8] bg-white px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#C2410C]">
            Tarjetas de fidelidad digitales
          </span>

          <h1 className="text-3xl font-extrabold leading-tight tracking-tight sm:text-5xl">
            Convierte visitas recurrentes en clientes frecuentes con tu propio pase
          </h1>

          <p className="max-w-xl text-sm leading-relaxed text-[#565B66] sm:text-base">
            Diseña tarjetas de sellos con tu identidad, escanea en caja con QR y
            administra recompensas desde un solo panel sin depender de tarjetas
            de cartón.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={onStartDesigner}
              className="inline-flex cursor-pointer items-center gap-2 rounded-[10px] bg-[#16181D] px-5 py-3 text-xs font-semibold text-white transition hover:bg-[#2B2F38]"
            >
              <span>Diseñar mi tarjeta</span>
              <ArrowRight className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={onGoToDashboard}
              className="inline-flex cursor-pointer items-center gap-2 rounded-[10px] border border-[#DEDDD8] bg-white px-5 py-3 text-xs font-semibold text-[#16181D] transition hover:bg-[#F7F7F5]"
            >
              <span>Abrir dashboard</span>
            </button>
          </div>

          <div className="grid gap-3 pt-4 sm:grid-cols-3">
            <div className="rounded-[12px] border border-[#DEDDD8] bg-white p-4">
              <Palette className="h-4 w-4 text-[#C2410C]" />
              <p className="mt-2 text-xs font-bold">Identidad visual</p>
              <p className="mt-1 text-[11px] text-[#565B66]">
                Colores, acabados, patrones, formas e íconos a tu medida.
              </p>
            </div>

            <div className="rounded-[12px] border border-[#DEDDD8] bg-white p-4">
              <QrCode className="h-4 w-4 text-[#C2410C]" />
              <p className="mt-2 text-xs font-bold">Sellado rápido</p>
              <p className="mt-1 text-[11px] text-[#565B66]">
                Código QR listo para sumar sellos y canjear premios en caja.
              </p>
            </div>

            <div className="rounded-[12px] border border-[#DEDDD8] bg-white p-4">
              <Smartphone className="h-4 w-4 text-[#C2410C]" />
              <p className="mt-2 text-xs font-bold">Sin papel perdido</p>
              <p className="mt-1 text-[11px] text-[#565B66]">
                Progreso visible al instante con premio principal e intermedio.
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-col items-center rounded-[16px] border border-[#DEDDD8] bg-white p-6 lg:col-span-5">
          <div className="mb-4 flex w-full items-center justify-between text-[11px] font-semibold uppercase tracking-widest text-[#565B66]">
            <span>Vista previa del pase</span>
            <span className="inline-flex items-center gap-1 text-[#15803D]">
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>Demo aleatoria</span>
            </span>
          </div>

          <WalletCardPreview
            businessName={demoPass.businessName}
            branchName={demoPass.branchName}
            stamps={demoPass.stamps}
            maxStamps={demoPass.maxStamps}
            bgColor={demoPass.bgColor}
            accentColor={demoPass.accentColor}
            passCode={demoPass.code}
            rewardTitle={demoPass.rewardTitle}
            midpointRewardEnabled={demoPass.midpointRewardEnabled}
            midpointRewardTitle={demoPass.midpointRewardTitle}
            badgeText={demoPass.badgeText}
            finish={demoPass.finish}
            frame={demoPass.frame}
            pattern={demoPass.pattern}
            stampIcon={demoPass.stampIcon}
            stampShape={demoPass.stampShape}
            emptyStampStyle={demoPass.emptyStampStyle}
            emptyBorderDashed={demoPass.emptyBorderDashed}
            showQr={true}
          />
          <p className="mt-3 text-center text-xs text-[#565B66]">
            Ejemplo aleatorio de {demoPass.businessCategory.toLowerCase()}; diseño, negocio,
            sucursal, recompensa, progreso y QR cambian al volver a abrir la página.
          </p>
        </div>
      </section>
    </div>
  );
}