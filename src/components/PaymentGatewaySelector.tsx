import { ShieldCheck, Wallet } from 'lucide-react';

export type PaymentMethod = 'mercadopago' | 'paypal';

export interface PaymentGatewaySelectorProps {
  selectedMethod: PaymentMethod;
  totalCharge: number;
  planName: string;
  onSelectMethod: (method: PaymentMethod) => void;
}

export function PaymentGatewaySelector({
  selectedMethod,
  totalCharge,
  planName,
  onSelectMethod,
}: PaymentGatewaySelectorProps) {
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-xs font-bold text-[#16181D]">
          Selecciona una pasarela externa
        </span>
        <span className="text-[11px] font-medium text-[#565B66]">
          {planName} · ${totalCharge.toLocaleString('es-MX')} MXN
        </span>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <button
          type="button"
          onClick={() => onSelectMethod('mercadopago')}
          className={`flex cursor-pointer flex-col items-start justify-between rounded-[10px] border p-3.5 text-left transition ${
            selectedMethod === 'mercadopago'
              ? 'border-[#16181D] bg-[#F7F7F5] ring-2 ring-[#16181D]'
              : 'border-[#DEDDD8] bg-white hover:border-[#6B7280]'
          }`}
        >
          <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#16181D]">
            <Wallet className="h-4 w-4 text-[#565B66]" />
            <span>Mercado Pago</span>
          </span>
          <span className="mt-1.5 text-[11px] text-[#565B66]">
            Pago externo con saldo, tarjetas, débito o efectivo vía Mercado
            Libre / Mercado Pago.
          </span>
        </button>

        <button
          type="button"
          onClick={() => onSelectMethod('paypal')}
          className={`flex cursor-pointer flex-col items-start justify-between rounded-[10px] border p-3.5 text-left transition ${
            selectedMethod === 'paypal'
              ? 'border-[#16181D] bg-[#F7F7F5] ring-2 ring-[#16181D]'
              : 'border-[#DEDDD8] bg-white hover:border-[#6B7280]'
          }`}
        >
          <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#16181D]">
            <ShieldCheck className="h-4 w-4 text-[#565B66]" />
            <span>PayPal</span>
          </span>
          <span className="mt-1.5 text-[11px] text-[#565B66]">
            Pago externo seguro con cuenta PayPal o tarjeta vinculada en
            PayPal.
          </span>
        </button>
      </div>
    </div>
  );
}