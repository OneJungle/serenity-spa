interface BrandLogoProps {
  className?: string;
  /** Visual size preset */
  size?: 'sm' | 'md' | 'lg' | 'hero';
  /** `false` = bare mark; `true` = cream plate; `dark` = matches site background */
  plate?: boolean | 'dark';
}

const sizeClass = {
  sm: 'h-11 w-auto max-h-12 md:h-12',
  md: 'h-16 md:h-20',
  lg: 'h-20 md:h-24',
  hero: 'h-32 w-auto max-w-[min(92vw,560px)] md:h-44 lg:h-52',
} as const;

const platePad = {
  sm: 'p-3',
  md: 'px-4 py-2.5',
  lg: 'px-5 py-3',
  hero: 'px-8 py-5 md:px-14 md:py-8',
} as const;

/** Official One J Spa wordmark */
export function BrandLogo({ className = '', size = 'md', plate = false }: BrandLogoProps) {
  const img = (
    <img
      src="/logo.png"
      alt="OneJ OneJungle Spa"
      className={`${sizeClass[size]} w-auto object-contain ${className}`}
      draggable={false}
    />
  );

  if (plate === 'dark') {
    return (
      <span
        className={`inline-flex items-center justify-center rounded-sm border border-bronze-500/20 bg-ember-950/95 shadow-[0_4px_24px_rgba(0,0,0,0.35)] ${platePad[size]}`}
      >
        {img}
      </span>
    );
  }

  if (!plate) {
    return (
      <span className={`inline-flex items-center justify-center ${platePad[size]}`}>{img}</span>
    );
  }

  return (
    <span
      className={`inline-flex items-center justify-center rounded-sm bg-cream/95 shadow-[0_8px_40px_rgba(0,0,0,0.35)] ${platePad[size]}`}
    >
      {img}
    </span>
  );
}