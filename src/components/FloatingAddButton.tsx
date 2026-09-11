import { useNavigate } from 'react-router-dom';
import { PlusIcon } from './Icons';

export function FloatingAddButton() {
  const navigate = useNavigate();
  return (
    <button className="fab-floating" onClick={() => navigate('/add')} aria-label="Add transaction">
      <PlusIcon color="#c3b8f7" strokeWidth={2.4} />
    </button>
  );
}
