import { useNavigate, useLocation } from 'react-router-dom';
import { HomeIcon, BarChartIcon, TrendingUpIcon, WalletIcon, TargetIcon } from './Icons';
import { haptics } from '../lib/haptics';

const TABS = [
  { path: '/', label: 'Home', Icon: HomeIcon },
  { path: '/analytics', label: 'Insights', Icon: BarChartIcon },
  { path: '/investments', label: 'Invest', Icon: TrendingUpIcon },
  { path: '/goals', label: 'Goals', Icon: TargetIcon },
  { path: '/accounts', label: 'Accounts', Icon: WalletIcon },
];

export function TabBar() {
  const navigate = useNavigate();
  const location = useLocation();
  const path = location.pathname;
  const activeIndex = Math.max(TABS.findIndex((t) => t.path === path), 0);

  return (
    <div className="tab-bar card">
      <div className="tab-indicator" style={{ transform: `translateX(${activeIndex * 100}%)` }}>
        <div className="tab-indicator-inner" />
      </div>
      {TABS.map(({ path: to, label, Icon }) => {
        const active = path === to;
        return (
          <button
            key={to}
            className={`tab-item ${active ? 'active' : ''}`}
            onClick={() => { if (!active) { haptics.light(); navigate(to); } }}
          >
            <Icon color={active ? '#ffffff' : 'rgba(255,255,255,0.4)'} />
            <span>{label}</span>
          </button>
        );
      })}
    </div>
  );
}
