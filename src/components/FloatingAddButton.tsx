import { useNavigate } from 'react-router-dom';
import { PlusIcon } from './Icons';

export function FloatingAddButton() {
  const navigate = useNavigate();
  return (
    <button className="fab-floating" onClick={() => navigate('/add')} aria-label="Add transaction">
      <PlusIcon color="var(--accent-text)" strokeWidth={2.6} />
    </button>
  );
}
