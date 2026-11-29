import { LanguagePickDialog } from './LanguagePickDialog';

type Props = {
  onChosen: () => void;
};

export function LanguageModal({ onChosen }: Props) {
  return <LanguagePickDialog open welcome onApplied={onChosen} onOpenChange={() => undefined} />;
}