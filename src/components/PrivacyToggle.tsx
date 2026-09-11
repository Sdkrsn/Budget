import { EyeIcon, EyeOffIcon } from './Icons';
import { usePrivacy } from '../lib/privacy';
import { haptics } from '../lib/haptics';

export function PrivacyToggle() {
  const { enabled, hidden, reveal, hide } = usePrivacy();
  if (!enabled) return null;
  return (
    <button
      className="card icon-btn"
      onClick={() => { haptics.light(); hidden ? reveal() : hide(); }}
      aria-label={hidden ? 'Show numbers' : 'Hide numbers'}
    >
      {hidden ? <EyeOffIcon /> : <EyeIcon />}
    </button>
  );
}
