import { MessageCircle } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { whatsAppUrl } from '../lib/whatsapp';

type Props = {
  className?: string;
  /** Override preset inquiry message */
  message?: string;
  children?: React.ReactNode;
};

export function WhatsAppButton({ className, message, children }: Props) {
  const { t } = useTranslation();
  const href = whatsAppUrl(message ?? t('whatsapp.inquiryMessage'));

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={
        className ??
        'inline-flex items-center justify-center gap-2 rounded-[4px] bg-[#25D366] px-8 py-4 text-xs font-medium uppercase tracking-[0.2em] text-ember-950 shadow-wood-sm transition-transform duration-300 hover:scale-[1.02] hover:bg-[#2ee572]'
      }
    >
      <MessageCircle className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden />
      {children ?? t('whatsapp.cta')}
    </a>
  );
}