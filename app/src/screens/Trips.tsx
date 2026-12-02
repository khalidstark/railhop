import { useNavigate } from 'react-router';
import { Bike, ChevronRight, ChevronLeft, CalendarClock } from 'lucide-react';
import { api } from '../api';
import { fmtDate, fmtDist, fmtEgp, pointName, useT } from '../i18n';
import { useSim } from '../state/useSim';
import { Btn, Card, DataTag, Page } from '../components/ui';

export function Trips() {
  const { t, lang, rtl } = useT();
  const nav = useNavigate();
  const s = useSim();
  const Chev = rtl ? ChevronLeft : ChevronRight;
  const name = (id: string) => pointName(lang, api.data.pointById[id], true);

  return (
    <Page title={t('trips.title')} testid="trips" action={<DataTag kind="SIMULATED" />}>
      <div className="flex flex-col gap-3" data-coach="trips-list">
        {s.trips.length === 0 && s.bookings.length === 0 && (
          <Card className="flex flex-col items-center gap-3 py-8 text-center">
            <span className="grid h-14 w-14 place-items-center rounded-2xl bg-teal/10 text-teal-d">
              <Bike className="h-7 w-7" />
            </span>
            <p className="max-w-[240px] text-[14px] text-muted">{t('trips.empty')}</p>
            <Btn onClick={() => nav('/routes')}>{t('routes.book')}</Btn>
          </Card>
        )}
        {s.trips.map((tr) => (
          <Card key={tr.id} onClick={() => nav(tr.status === 'COMPLETED' ? `/receipt/${tr.id}` : '/ride')}>
            <div className="flex items-center gap-3">
              <span className={`grid h-11 w-11 place-items-center rounded-xl ${tr.status === 'COMPLETED' ? 'bg-cloud text-navy' : 'bg-teal text-white'}`}>
                <Bike className="h-5 w-5" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="truncate text-[14.5px] font-bold text-navy">
                  {name(tr.from)} → {name(tr.to)}
                </div>
                <div className="tnum mt-0.5 text-[12.5px] text-muted">
                  {fmtDate(lang, tr.startedAt)} · {fmtDist(lang, tr.distanceM ?? tr.plannedDistanceM)}
                </div>
              </div>
              <div className="text-end">
                <div className="tnum text-[15px] font-extrabold text-navy">{tr.fareEgp != null ? fmtEgp(lang, tr.fareEgp) : '—'}</div>
                <div className={`text-[11px] font-bold ${tr.status === 'COMPLETED' ? 'text-success' : 'text-teal-d'}`}>{t(`status.${tr.status}`)}</div>
              </div>
              <Chev className="h-4 w-4 text-muted" />
            </div>
          </Card>
        ))}
        {s.bookings.filter((b) => b.status !== 'CONSUMED').length > 0 && (
          <>
            <h2 className="mt-3 text-[12px] font-bold uppercase tracking-wider text-muted">{t('trips.reservations')}</h2>
            {s.bookings
              .filter((b) => b.status !== 'CONSUMED')
              .map((b) => (
                <Card key={b.id} onClick={b.status === 'CONFIRMED' ? () => nav('/reservation') : undefined}>
                  <div className="flex items-center gap-3">
                    <CalendarClock className="h-5 w-5 text-muted" />
                    <div className="min-w-0 flex-1 text-[13.5px] font-semibold text-navy">
                      <span dir="ltr">{b.id}</span> · {name(b.from)}
                      <div className="tnum text-[12px] font-normal text-muted">{fmtDate(lang, b.confirmedAt)}</div>
                    </div>
                    <span className="text-[11.5px] font-bold text-muted">{t(`status.${b.status}`)}</span>
                  </div>
                </Card>
              ))}
          </>
        )}
      </div>
    </Page>
  );
}
