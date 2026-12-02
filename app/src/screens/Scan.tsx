import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { AnimatePresence, motion } from 'motion/react';
import { Camera, ScanLine, QrCode, Lock, LockOpen, CheckCircle2 } from 'lucide-react';
import QRCode from 'qrcode';
import { api } from '../api';
import { useT } from '../i18n';
import { useUI } from '../state/ui';
import { haptic, useSim } from '../state/useSim';
import { BackButton, Btn, DataTag } from '../components/ui';

type Phase = 'idle' | 'camera' | 'unlocking' | 'unlocked';

export function Scan() {
  const { t } = useT();
  const nav = useNavigate();
  const [params] = useSearchParams();
  const missionId = params.get('mission');
  const s = useSim();
  const toast = useUI((st) => st.showToast);
  const [phase, setPhase] = useState<Phase>('idle');
  const [qr, setQr] = useState<string | null>(null);
  const [manual, setManual] = useState('');
  const videoRef = useRef<HTMLVideoElement>(null);
  const stopRef = useRef<() => void>(() => {});
  const handled = useRef(false);

  const mission = missionId ? s.missions.find((m) => m.id === missionId) : undefined;
  const bikeId = mission?.bikeId ?? s.activeBooking?.bikeId;

  useEffect(() => () => stopRef.current(), []);

  const submit = async (code: string) => {
    if (handled.current) return;
    handled.current = true;
    stopRef.current();
    setPhase('unlocking');
    haptic(15);
    await new Promise((r) => setTimeout(r, 1300)); // SIMULATED lock round-trip
    const r = mission ? await api.pickupMission(mission.id, code) : s.activeBooking ? await api.startRide(s.activeBooking.id, code) : ({ ok: false, error: 'res.none' } as const);
    if (r.ok) {
      setPhase('unlocked');
      haptic([20, 60, 30]);
      setTimeout(() => nav(mission ? '/missions' : '/ride'), 900);
    } else {
      handled.current = false;
      setPhase('idle');
      toast(t(r.error, 'vars' in r ? r.vars : undefined), 'err');
    }
  };

  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      setPhase('camera');
      await new Promise((r) => requestAnimationFrame(r));
      const v = videoRef.current!;
      v.srcObject = stream;
      await v.play();
      let alive = true;
      stopRef.current = () => {
        alive = false;
        stream.getTracks().forEach((tr) => tr.stop());
      };
      const BD = (window as unknown as { BarcodeDetector?: new (o: { formats: string[] }) => { detect: (v: HTMLVideoElement) => Promise<{ rawValue: string }[]> } }).BarcodeDetector;
      if (BD) {
        const det = new BD({ formats: ['qr_code'] });
        const tick = async () => {
          if (!alive) return;
          try {
            const codes = await det.detect(v);
            if (codes[0]) return submit(codes[0].rawValue);
          } catch {
            /* frame not ready */
          }
          setTimeout(tick, 250);
        };
        tick();
      } else {
        // Fallback decoder (html5-qrcode) on video frames
        const { Html5Qrcode } = await import('html5-qrcode');
        stream.getTracks().forEach((tr) => tr.stop());
        setPhase('camera');
        const h = new Html5Qrcode('qr-fallback');
        await h.start({ facingMode: 'environment' }, { fps: 8, qrbox: 220 }, (text) => submit(text), () => {});
        stopRef.current = () => {
          h.stop().catch(() => {});
        };
      }
    } catch {
      toast(t('scan.noCamera'), 'warn');
      setPhase('idle');
    }
  };

  const showQr = async () => {
    if (!bikeId) return;
    setQr(await QRCode.toDataURL(api.bikeCode(bikeId), { margin: 1, width: 360, color: { dark: '#102A43', light: '#FFFFFF' } }));
  };

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="absolute inset-0 z-10 flex flex-col bg-[#07121d] text-white" data-testid="scan">
      <div className="flex items-center gap-3 px-4 pt-4">
        <BackButton to={mission ? '/missions' : '/reservation'} dark />
        <h1 className="flex-1 text-[19px] font-extrabold">{t('scan.title')}</h1>
        <span className="rounded-md bg-amber px-2 py-1 text-[10px] font-bold text-navy">{t('scan.lock')}</span>
      </div>

      <div className="relative mx-5 mt-4 aspect-square overflow-hidden rounded-[32px] bg-[#0d1f30] ring-1 ring-white/10">
        {phase === 'camera' && <video ref={videoRef} className="absolute inset-0 h-full w-full object-cover" playsInline muted />}
        <div id="qr-fallback" className="absolute inset-0" />
        {phase !== 'camera' && !qr && (
          <div className="absolute inset-0 grid place-items-center">
            <QrCode className="h-24 w-24 text-white/10" />
          </div>
        )}
        {qr && phase === 'idle' && (
          <div className="absolute inset-0 grid place-items-center bg-white p-6">
            <img src={qr} alt={`Test QR for bike ${bikeId}`} className="h-full w-full object-contain" />
          </div>
        )}
        {/* frame */}
        <div className="pointer-events-none absolute inset-10 rounded-3xl">
          {['top-0 start-0 border-t-4 border-s-4 rounded-ss-3xl', 'top-0 end-0 border-t-4 border-e-4 rounded-se-3xl', 'bottom-0 start-0 border-b-4 border-s-4 rounded-es-3xl', 'bottom-0 end-0 border-b-4 border-e-4 rounded-ee-3xl'].map((c) => (
            <span key={c} className={`absolute h-10 w-10 border-teal ${c}`} />
          ))}
          {phase === 'camera' && <motion.span className="absolute inset-x-2 h-0.5 bg-teal shadow-[0_0_12px_#16B8A6]" animate={{ top: ['8%', '92%', '8%'] }} transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }} />}
        </div>
        <AnimatePresence>
          {(phase === 'unlocking' || phase === 'unlocked') && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="absolute inset-0 grid place-items-center bg-navy/95" data-testid="unlock-state">
              <div className="flex flex-col items-center gap-3">
                <motion.div animate={phase === 'unlocking' ? { rotate: [0, -10, 10, -6, 0] } : { scale: [1, 1.2, 1] }} transition={{ duration: 0.8, repeat: phase === 'unlocking' ? Infinity : 0 }} className={`grid h-24 w-24 place-items-center rounded-full ${phase === 'unlocked' ? 'bg-teal' : 'bg-white/10'}`}>
                  {phase === 'unlocked' ? <LockOpen className="h-11 w-11" /> : <Lock className="h-11 w-11" />}
                </motion.div>
                <div className="text-lg font-extrabold">{phase === 'unlocked' ? t('scan.unlocked') : t('scan.unlocking')}</div>
                <span className="rounded-md bg-amber px-2 py-1 text-[10px] font-bold text-navy">{t('scan.lock')}</span>
                {phase === 'unlocked' && (
                  <div className="flex items-center gap-1.5 text-[13px] text-white/75">
                    <CheckCircle2 className="h-4 w-4 text-teal" /> {t('scan.check')}
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <p className="mt-3 px-6 text-center text-[13px] text-white/65">{t('scan.hint')}</p>
      {bikeId && (
        <p className="mt-1 flex items-center justify-center gap-2 text-center text-[13px] font-semibold">
          <span dir="ltr">{bikeId}</span> <DataTag kind="SIMULATED" dark />
        </p>
      )}

      <div className="mt-auto flex flex-col gap-2 px-5 pb-6">
        <Btn full onClick={() => (bikeId ? submit(api.bikeCode(bikeId)) : undefined)} icon={<ScanLine className="h-5 w-5" />} disabled={!bikeId || phase === 'unlocking'} testid="simulate-scan" coach="simulate-scan">
          {t('scan.simulate')}
        </Btn>
        <div className="flex gap-2">
          <Btn variant="ghost" className="flex-1 text-white ring-1 ring-white/15 hover:bg-white/10" onClick={startCamera} icon={<Camera className="h-4 w-4" />} disabled={phase !== 'idle'}>
            {t('scan.camera')}
          </Btn>
          <Btn variant="ghost" className="flex-1 text-white ring-1 ring-white/15 hover:bg-white/10" onClick={showQr} icon={<QrCode className="h-4 w-4" />} disabled={!bikeId}>
            {t('scan.testQr')}
          </Btn>
        </div>
        {qr && <p className="text-center text-[11.5px] text-white/55">{t('scan.testQrNote')}</p>}
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (manual.trim()) submit(manual.trim().toUpperCase());
          }}
        >
          <input value={manual} onChange={(e) => setManual(e.target.value)} placeholder="RH-000" aria-label="Bike ID" dir="ltr" className="min-h-[44px] flex-1 rounded-xl bg-white/10 px-3 text-[15px] font-semibold text-white outline-none ring-1 ring-white/15 placeholder:text-white/35 focus:ring-teal" />
          <Btn variant="ghost" type="submit" className="text-white ring-1 ring-white/15">
            OK
          </Btn>
        </form>
      </div>
    </motion.div>
  );
}
