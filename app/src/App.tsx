import { lazy, Suspense, useEffect, useState, type ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes as RRoutes } from 'react-router';
import { api } from './api';
import { AppShell } from './components/Shell';
import { Welcome } from './screens/Welcome';
import { Home } from './screens/Home';
import { Search } from './screens/Search';
import { Routes } from './screens/Routes';
import { PointDetail } from './screens/PointDetail';
import { Quote } from './screens/Quote';
import { Reservation } from './screens/Reservation';
import { Ride } from './screens/Ride';
import { Receipt } from './screens/Receipt';
import { Trips } from './screens/Trips';
import { Wallet } from './screens/Wallet';
import { Missions } from './screens/Missions';
import { Profile } from './screens/Profile';
import { Owner } from './screens/Owner';
import { useUI } from './state/ui';
import { LogoMark } from './components/ui';

const Scan = lazy(() => import('./screens/Scan').then((m) => ({ default: m.Scan })));
const Ops = lazy(() => import('./ops/Ops').then((m) => ({ default: m.Ops })));

function Boot({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    api
      .ready()
      .then(async () => {
        // ?video=1: clean recording mode — fresh demo data, rider mode, start on Home
        if (new URLSearchParams(window.location.search).get('video') === '1') {
          await api.reset();
          useUI.setState({ onboarded: true, mode: 'rider', demo: { active: false, step: 0 } });
          window.history.replaceState(null, '', `${import.meta.env.BASE_URL}`);
        }
        setReady(true);
      })
      .catch((e) => setErr(String(e)));
  }, []);
  if (err) return <div className="grid h-full place-items-center bg-navy p-8 text-center text-white">Could not load RAILHOP data. {err}</div>;
  if (!ready)
    return (
      <div className="grid h-full place-items-center bg-navy" aria-busy="true">
        <div className="flex flex-col items-center gap-4">
          <LogoMark size={64} dark />
          <div className="h-1 w-32 overflow-hidden rounded-full bg-white/10">
            <div className="skeleton h-full w-full" />
          </div>
        </div>
      </div>
    );
  return <>{children}</>;
}

function Gate({ children }: { children: ReactNode }) {
  const onboarded = useUI((s) => s.onboarded);
  const q = new URLSearchParams(window.location.search);
  const demo = q.get('demo') === '1' || q.get('video') === '1';
  if (!onboarded && !demo) return <Navigate to="/welcome" replace />;
  return <>{children}</>;
}

export default function App() {
  return (
    <BrowserRouter basename="/app">
      <Boot>
        <Suspense fallback={<div className="h-full bg-navy" />}>
          <RRoutes>
            <Route path="/ops" element={<Ops />} />
            <Route
              path="/welcome"
              element={
                <div className="relative h-full">
                  <Welcome />
                </div>
              }
            />
            <Route
              element={
                <Gate>
                  <AppShell />
                </Gate>
              }
            >
              <Route index element={<Home />} />
              <Route path="search" element={<Search />} />
              <Route path="routes" element={<Routes />} />
              <Route path="point/:id" element={<PointDetail />} />
              <Route path="quote" element={<Quote />} />
              <Route path="reservation" element={<Reservation />} />
              <Route path="scan" element={<Scan />} />
              <Route path="ride" element={<Ride />} />
              <Route path="receipt/:id" element={<Receipt />} />
              <Route path="trips" element={<Trips />} />
              <Route path="wallet" element={<Wallet />} />
              <Route path="missions" element={<Missions />} />
              <Route path="profile" element={<Profile />} />
              <Route path="owner" element={<Owner />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
          </RRoutes>
        </Suspense>
      </Boot>
    </BrowserRouter>
  );
}
