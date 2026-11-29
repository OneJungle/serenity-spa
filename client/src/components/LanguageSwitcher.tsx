import { useState } from 'react';

import { Languages } from 'lucide-react';

import { useTranslation } from 'react-i18next';

import { LanguagePickDialog } from './LanguagePickDialog';



type Props = {

  className?: string;

  iconClassName?: string;

};



export function LanguageSwitcher({ className = '', iconClassName = '' }: Props) {

  const { t } = useTranslation();

  const [open, setOpen] = useState(false);



  return (

    <div className={className}>

      <button

        type="button"

        onClick={() => setOpen(true)}

        className={`flex min-h-11 min-w-11 items-center justify-center rounded-full border border-spa-sage/30 bg-spa-sage/5 p-2 transition-all duration-300 active:scale-95 hover:border-spa-sage/50 hover:bg-spa-sage/10 ${iconClassName || 'text-cream-muted'}`}

        aria-haspopup="dialog"

        aria-expanded={open}

        aria-label={t('language.switchLabel')}

      >

        <Languages className="h-[1.15rem] w-[1.15rem] stroke-[1.75]" aria-hidden />

      </button>



      <LanguagePickDialog open={open} onOpenChange={setOpen} />

    </div>

  );

}
