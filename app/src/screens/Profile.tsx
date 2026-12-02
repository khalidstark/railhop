import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { Languages, RotateCcw, Play, MonitorDot, Download, Database, Clock, User, Bike } from 'lucide-react';
import { api } from '../api';
import { fmtTime, useT } from '../i18n';
import { useUI } from '../state/ui';
import { useSim } from '../state/useSim';
import { STEPS } from '../components/CoachMarks';
import { Btn, Card, DataTag, Page } from '../components/ui';

type BIPEvent = Event & { prompt: () => Promise<void> };
let deferred: BIPEvent | null = null;
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferred = e as BIPEvent;
});

export function Profile() {
  const { t, lang } = useT();
  const nav = useNavigate();
  const s = useSim();
  const { setLang, mode, setMode, setDemo, showToast } = useUI();
  const [canInstall, setCanInstall] = useState(!!deferred);
  useEffect(() => {
    const id = setInterval(() => setCanInstall(!!deferred), 1000);
    return () => clearInterval(id);
  }, []);

  const seg = (active: boolean) => `press min-h-[44px] flex-1 rounded-xl text-[14px] font-bold ${active ? 'bg-navy text-white shadow-card' : 'text-navy'}`;

  return (
    <Page title={t('prof.title')} testid="profile">
      <Card className="flex items-center gap-3">
        <span className="grid h-14 w-14 place-items-center rounded-2xl bg-navy text-white">
          <User className="h-7 w-7" />
        </span>
        <div className="flex-1">
          <div className="text-[17px] font-bold text-navy">{t('prof.guest')}</div>
          <div className="text-[12.5px] text-muted">{t('welcome.signinNote')}</div>
        </div>
      </Card>

      <h2 className="mb-2 mt-5 text-[12px] font-bold uppercase tracking-wider text-muted">{t('prof.mode')}</h2>
      <div className="flex gap-1 rounded-2xl bg-white p-1 ring-1 ring-line" role="radiogroup" data-coach="mode-switch">
        <button role="radio" aria-checked={mode === 'rider'} className={seg(mode === 'rider')} onClick={() => setMode('rider')}>
          {t('prof.rider')}
        </button>
        <button
          role="radio"
          aria-checked={mode === 'owner'}
          className={seg(mode === 'owner')}
          data-testid="mode-owner"
          onClick={() => {
            setMode('owner');
            nav('/owner');
          }}
        >
          <Bike className="me-1 inline h-4 w-4" /> {t('prof.owner')}
        </button>
      </div>

      <h2 className="mb-2 mt-5 text-[12px] font-bold uppercase tracking-wider text-muted">
        <Languages className="me-1 inline h-4 w-4" /> {t('prof.language')}
      </h2>
      <div className="flex gap-1 rounded-2xl bg-white p-1 ring-1 ring-line" role="radiogroup">
        <button role="radio" aria-checked={lang === 'en'} className={seg(lang === 'en')} onClick={() => setLang('en')} data-testid="set-en">
          English
        </button>
        <button role="radio" aria-checked={lang === 'ar'} className={seg(lang === 'ar')} onClick={() => setLang('ar')} data-testid="set-ar">
          العربية
        </button>
      </div>

      <h2 className="mb-2 mt-5 text-[12px] font-bold uppercase tracking-wider text-muted">{t('prof.demo')}</h2>
      <div className="flex flex-col gap-2">
        <Btn
          full
          icon={<Play className="h-4 w-4" />}
          onClick={() => {
            setMode('rider');
            setDemo({ active: true, step: 0 });
            nav(typeof STEPS[0].path === 'string' ? STEPS[0].path : '/');
          }}
        >
          {t('prof.demoStart')}
        </Btn>
        <a href={`${import.meta.env.BASE_URL}ops`} target="_blank" rel="noreferrer" data-coach="ops-link" className="press flex min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-white px-5 text-[15px] font-semibold text-navy ring-1 ring-line hover:bg-cloud">
          <MonitorDot className="h-4 w-4" /> {t('prof.ops')} ↗
        </a>
        <Btn
          full
          variant="danger"
          icon={<RotateCcw className="h-4 w-4" />}
          testid="reset-demo"
          onClick={async () => {
            await api.reset();
            setMode('rider');
            setDemo({ active: false, step: 0 });
            showToast(t('prof.resetDone'));
            nav('/');
          }}
        >
          {t('prof.reset')}
        </Btn>
        {canInstall && (
          <Btn
            full
            variant="secondary"
            icon={<Download className="h-4 w-4" />}
            onClick={async () => {
              await deferred?.prompt();
              deferred = null;
            }}
          >
            {t('prof.install')}
          </Btn>
        )}
      </div>

      <Card className="mt-5">
        <div className="flex items-center gap-2 text-[13px]">
          <Clock className="h-4 w-4 text-muted" />
          <span className="flex-1 text-navy">{t('prof.clock')}</span>
          <span className="tnum font-semibold text-navy">{fmtTime(lang, s.now)}</span>
          <span className="tnum text-[11px] text-muted">{api.rate()}×</span>
        </div>
        <div className="mt-2 flex items-center gap-2 text-[13px]">
          <Database className="h-4 w-4 text-muted" />
          <span className="flex-1 text-navy">{t('prof.storage')}</span>
          <span className="font-semibold text-navy">{api.persistent ? 'IndexedDB' : 'In-memory'}</span>
        </div>
      </Card>

      <h2 className="mb-2 mt-5 text-[12px] font-bold uppercase tracking-wider text-muted">{t('prof.labels')}</h2>
      <Card>
        {['OBSERVED', 'DERIVED', 'ESTIMATED', 'SIMULATED', 'UNKNOWN', 'ASSUMPTION'].map((k, i) => (
          <div key={k} className={`flex items-center gap-3 py-2 ${i ? 'border-t border-line' : ''}`}>
            <span className="w-24 shrink-0">
              <DataTag kind={k} />
            </span>
            <span className="text-[12.5px] text-navy">{t(`dk.${k}`)}</span>
          </div>
        ))}
      </Card>

      <h2 className="mb-2 mt-5 text-[12px] font-bold uppercase tracking-wider text-muted">{t('prof.sources')}</h2>
      <Card className="text-[12.5px] leading-relaxed text-navy">
        <p>Map data © OpenStreetMap contributors · basemap OpenFreeMap (OpenMapTiles).</p>
        <p className="mt-1">Buildings: GlobalBuildingAtlas (TUM), heights estimated.</p>
        <p className="mt-1">Monorail track and stations: OpenStreetMap; station status: Ahram Online, Egypt Today.</p>
        <p className="mt-1">Fares, fleet plan and owner share: team business case ({api.data.business._source.split(',')[0]}).</p>
        <p className="mt-1">Ridership 8,000/day vs 500,000 capacity: {api.data.business.line.source}.</p>
      </Card>
    </Page>
  );
}
