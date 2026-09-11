import { useEffect, useState } from 'react';
import { Routes, Route, Outlet, useLocation } from 'react-router-dom';
import { seedIfEmpty } from './db/seed';
import { backfillAccountBalances, fixCategoryColors } from './lib/migrations';
import { syncApprovedSms } from './lib/smsSync';
import { PrivacyProvider } from './lib/privacy';
import { TabBar } from './components/TabBar';
import { FloatingAddButton } from './components/FloatingAddButton';
import { Home } from './screens/Home';
import { Analytics } from './screens/Analytics';
import { Investments } from './screens/Investments';
import { Accounts } from './screens/Accounts';
import { Goals } from './screens/Goals';
import { AddConfirm } from './screens/AddConfirm';
import { Settings } from './screens/Settings';

function TabbedLayout() {
  const location = useLocation();
  return (
    <>
      <div key={location.pathname} className="screen-enter" style={{ height: '100%' }}>
        <Outlet />
      </div>
      <FloatingAddButton />
      <TabBar />
    </>
  );
}

function BareLayout() {
  return (
    <div className="screen" style={{ paddingBottom: 24 }}>
      <Outlet />
    </div>
  );
}

export default function App() {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    seedIfEmpty()
      .then(() => fixCategoryColors())
      .then(() => backfillAccountBalances())
      .then(() => syncApprovedSms())
      .finally(() => setReady(true));

    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        backfillAccountBalances().then(() => syncApprovedSms());
      }
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, []);

  if (!ready) return null;

  return (
    <div className="app-shell">
      <PrivacyProvider>
      <Routes>
        <Route element={<TabbedLayout />}>
          <Route path="/" element={<Home />} />
          <Route path="/analytics" element={<Analytics />} />
          <Route path="/investments" element={<Investments />} />
          <Route path="/accounts" element={<Accounts />} />
          <Route path="/goals" element={<Goals />} />
        </Route>
        <Route element={<BareLayout />}>
          <Route path="/add" element={<AddConfirm />} />
          <Route path="/settings" element={<Settings />} />
        </Route>
      </Routes>
      </PrivacyProvider>
    </div>
  );
}
