export interface PassCoreLogoProps {
  className?: string;
  showSubtext?: boolean;
}

export function PassCoreLogo({
  className = '',
  showSubtext = false,
}: PassCoreLogoProps) {
  return (
    <span className={`passcore-wordmark ${className}`}>
      PassC<span aria-label="o" className="wordmark-o" />re
      {showSubtext && <span className="wordmark-caption">Fidelidad digital</span>}
    </span>
  );
}