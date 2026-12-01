interface MagneticButtonProps {
  children: React.ReactNode;
  className?: string;
  href?: string;
  target?: React.HTMLAttributeAnchorTarget;
  rel?: string;
  type?: 'button' | 'submit';
  onClick?: () => void;
  'data-cursor'?: string;
}

/**
 * Plain anchor / button. It used to pull toward the pointer (spring displacement); the pull was removed because
 * a target that moves under the cursor is not calm and is harder to hit. The name is kept so callers stay untouched.
 */
export function MagneticButton({
  children,
  className = '',
  href,
  target,
  rel,
  type = 'button',
  onClick,
  'data-cursor': dataCursor,
}: MagneticButtonProps) {
  if (href) {
    return (
      <a href={href} target={target} rel={rel} className={className} data-cursor={dataCursor}>
        {children}
      </a>
    );
  }

  return (
    <button type={type} onClick={onClick} className={className} data-cursor={dataCursor}>
      {children}
    </button>
  );
}
