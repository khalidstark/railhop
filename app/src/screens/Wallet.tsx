import { useNavigate } from 'react-router';
import { motion } from 'motion/react';
import { Plus, Coins, ArrowDownLeft, ArrowUpRight, Sparkles } from 'lucide-react';
import { api } from '../api';
import { fmtDate, fmtEgp, fmtNum, useT } from '../i18n';
import { useUI } from '../state/ui';
import { useSim } from '../state/useSim';
import { Btn, Card, DataTag, Page } from '../components/ui';

export function Wallet() {
  const { t, lang } = useT();
  const nav = useNavigate();
  const s = useSim();
  const toast = useUI((st) => st.showToast);

  return (
    <Page title={t('wallet.title')} testid="wallet">
      <motion.div initial={{ y: 10, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="relative overflow-hidden rounded-[28px] bg-navy p-5 text-white shadow-float">
        <div className="absolute -end-10 -top-10 h-40 w-40 rounded-full bg-teal/20 blur-2xl" aria-hidden="true" />
        <div className="relative flex items-center justify-between">
          <span className="text-[13px] font-semibold text-white/70">{t('wallet.balance')}</span>
          <DataTag kind="SIMULATED" dark />
        </div>
        <div className="tnum relative mt-1 text-[36px] font-extrabold tracking-tight" data-testid="wallet-balance">
          {fmtEgp(lang, s.wallet.balanceEgp)}
        </div>
        <Btn
          className="relative mt-3"
          onClick={async () => {
            await api.topUp(100);
            toast(t('tx.topup'));
          }}
          icon={<Plus className="h-4 w-4" />}
        >
          {t('wallet.topup')}
        </Btn>
        <p className="relative mt-2 text-[11.5px] text-white/55">{t('wallet.topupNote')}</p>
      </motion.div>

      <Card className="mt-4" >
        <div data-coach="hop-card">
          <div className="flex items-center gap-2">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-amber text-navy">
              <Coins className="h-5 w-5" />
            </span>
            <span className="flex-1 text-[16px] font-bold text-navy">{t('wallet.hop')}</span>
            <DataTag kind="SIMULATED" note="Non-withdrawable demo credits" />
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <div className="rounded-2xl bg-cloud p-3">
              <div className="text-[11.5px] font-semibold text-muted">{t('wallet.available')}</div>
              <motion.div key={s.hopAvailable} initial={{ scale: 1.3, color: '#16B8A6' }} animate={{ scale: 1, color: '#102A43' }} className="tnum text-[28px] font-extrabold" data-testid="hop-available">
                {fmtNum(lang, s.hopAvailable)}
              </motion.div>
            </div>
            <div className="rounded-2xl bg-cloud p-3">
              <div className="text-[11.5px] font-semibold text-muted">{t('wallet.pending')}</div>
              <div className="tnum text-[28px] font-extrabold text-muted">{fmtNum(lang, s.hopPending)}</div>
            </div>
          </div>
          <p className="mt-2 text-[12px] text-muted">{t('wallet.hopNote')}</p>
          {s.ledger.map((l) => (
            <div key={l.id} className="mt-2 flex items-center gap-2 border-t border-line pt-2 text-[13px]">
              <Sparkles className="h-4 w-4 text-amber" />
              <span className="flex-1 text-navy">{t('hop.mission', { id: l.reason.split(':')[1] })}</span>
              <span className="text-[11px] font-bold text-muted">{l.state === 'AVAILABLE' ? t('wallet.available') : t('wallet.pending')}</span>
              <span className="tnum font-bold text-success">+{fmtNum(lang, l.points)}</span>
            </div>
          ))}
          <Btn variant="secondary" full className="mt-3" onClick={() => nav('/missions')}>
            {t('wallet.earn')}
          </Btn>
        </div>
      </Card>

      <h2 className="mb-2 mt-5 text-[12px] font-bold uppercase tracking-wider text-muted">{t('wallet.tx')}</h2>
      <Card>
        {s.wallet.tx.length === 0 && <p className="py-2 text-center text-[13px] text-muted">{t('wallet.noTx')}</p>}
        {s.wallet.tx.map((x, i) => (
          <div key={x.id} className={`flex items-center gap-3 py-2.5 ${i ? 'border-t border-line' : ''}`}>
            <span className={`grid h-9 w-9 place-items-center rounded-xl ${x.amountEgp > 0 ? 'bg-success/10 text-success' : 'bg-cloud text-navy'}`}>{x.amountEgp > 0 ? <ArrowDownLeft className="h-4 w-4" /> : <ArrowUpRight className="h-4 w-4" />}</span>
            <div className="min-w-0 flex-1">
              <div className="text-[13.5px] font-semibold text-navy">
                {x.kind === 'topup' ? t('tx.topup') : t('tx.fare')} {x.ref && <span className="text-muted" dir="ltr">· {x.ref}</span>}
              </div>
              <div className="tnum text-[12px] text-muted">{fmtDate(lang, x.at)}</div>
            </div>
            <span className={`tnum text-[14px] font-bold ${x.amountEgp > 0 ? 'text-success' : 'text-navy'}`}>
              {x.amountEgp > 0 ? '+' : '−'}
              {fmtEgp(lang, Math.abs(x.amountEgp))}
            </span>
          </div>
        ))}
      </Card>
    </Page>
  );
}
