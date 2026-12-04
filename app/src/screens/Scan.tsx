import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { AnimatePresence, motion } from 'motion/react';
import { Camera, ScanLine, QrCode } from 'lucide-react';
import QRCode from 'qrcode';
import { api } from '../api';
import { useT } from '../i18n';
import { useUI } from '../state/ui';
import { useMapScene } from '../state/mapScene';
import { CBD_ID } from '../lib/data';
import { haptic, useSim } from '../state/useSim';
import { DEBUG } from '../state/modes';
import { BackButton, Btn } from '../components/ui';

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
  const setScene = useMapScene((st) => st.setScene);
  useEffect(() => setScene({ kind: 'point', id: CBD_ID }), [setScene]);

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
      setTimeout(() => nav(mission ? '/missions' : '/ride'), 1300);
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
    <div className="rh-panel absolute inset-0 z-10 flex flex-col bg-[#081a2b] text-white" data-testid="scan">
      <div className="flex items-center gap-3 px-5 pt-5">
        <BackButton to={mission ? '/missions' : '/reservation'} dark />
        <h1 className="flex-1 text-[20px] font-extrabold">{t('scan.title')}</h1>
      </div>

      <div className="relative mx-6 mt-6 aspect-square overflow-hidden rounded-[28px] bg-white/[.04]">
        {phase === 'camera' && <video ref={videoRef} className="absolute inset-0 h-full w-full object-cover" playsInline muted />}
        <div id="qr-fallback" className="absolute inset-0" />
        {phase !== 'camera' && !qr && (
          <div className="absolute inset-0 grid place-items-center">
            <QrCode className="h-28 w-28 text-white/[.07]" strokeWidth={1.5} />
          </div>
        )}
        {qr && phase === 'idle' && (
          <div className="absolute inset-0 grid place-items-center bg-white p-6">
            <img src={qr} alt="Test QR" className="h-full w-full object-contain" />
          </div>
        )}
        <div className="pointer-events-none absolute inset-8">
          {['top-0 start-0 border-t-[5px] border-s-[5px] rounded-ss-[22px]', 'top-0 end-0 border-t-[5px] border-e-[5px] rounded-se-[22px]', 'bottom-0 start-0 border-b-[5px] border-s-[5px] rounded-es-[22px]', 'bottom-0 end-0 border-b-[5px] border-e-[5px] rounded-ee-[22px]'].map((c) => (
            <span key={c} className={`absolute h-12 w-12 border-teal ${c}`} />
          ))}
          {(phase === 'idle' || phase === 'camera') && !qr && (
            <motion.span className="absolute inset-x-3 h-[3px] rounded-full bg-teal shadow-[0_0_18px_#16B8A6]" animate={{ top: ['6%', '94%', '6%'] }} transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut' }} />
          )}
        </div>
        <AnimatePresence>
          {(phase === 'unlocking' || phase === 'unlocked') && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="absolute inset-0 grid place-items-center bg-[#081a2b]/95" data-testid="unlock-state">
              <div className="flex flex-col items-center gap-5">
                <div className="relative grid h-40 w-40 place-items-center">
                  {phase === 'unlocked' && (
                    <>
                      <motion.span className="absolute inset-0 rounded-full bg-teal/30" initial={{ scale: 0.6, opacity: 1 }} animate={{ scale: 1.6, opacity: 0 }} transition={{ duration: 0.9, ease: 'easeOut' }} />
                      <motion.span className="absolute inset-0 rounded-full bg-teal/20" initial={{ scale: 0.6, opacity: 1 }} animate={{ scale: 1.9, opacity: 0 }} transition={{ duration: 1.1, delay: 0.1, ease: 'easeOut' }} />
                    </>
                  )}
                  <motion.div
                    className="relative grid h-32 w-32 place-items-center rounded-full"
                    animate={{ backgroundColor: phase === 'unlocked' ? '#16B8A6' : 'rgba(255,255,255,0.08)', scale: phase === 'unlocked' ? [1, 1.08, 1] : 1 }}
                    transition={{ duration: 0.45 }}
                  >
                    <svg width="64" height="64" viewBox="0 0 64 64" fill="none" aria-hidden="true">
                      <motion.path
                        d="M20 30V21a12 12 0 0 1 24 0v9"
                        stroke="#fff"
                        strokeWidth="6"
                        strokeLinecap="round"
                        style={{ originX: '44px', originY: '30px' }}
                        animate={phase === 'unlocked' ? { y: -9, rotate: -28 } : { y: [0, -2, 0] }}
                        transition={phase === 'unlocked' ? { type: 'spring', stiffness: 260, damping: 14 } : { duration: 0.6, repeat: Infinity }}
                      />
                      <rect x="13" y="29" width="38" height="28" rx="8" fill="#fff" />
                      <motion.circle cx="32" cy="43" r="4" fill={phase === 'unlocked' ? '#16B8A6' : '#102A43'} />
                    </svg>
                  </motion.div>
                </div>
                <div className="text-center">
                  <div className="text-[24px] font-extrabold">{phase === 'unlocked' ? t('scan.unlocked') : t('scan.unlocking')}</div>
                  {phase === 'unlocked' && <div className="mt-1 text-[15px] text-white/70">{t('scan.enjoy')}</div>}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <p className="mt-5 px-8 text-center text-[15px] text-white/65">{t('scan.hint')}</p>

      <div className="mt-auto flex flex-col gap-2 px-6 pb-6">
        <Btn full onClick={() => (bikeId ? submit(api.bikeCode(bikeId)) : undefined)} icon={<ScanLine className="h-5 w-5" />} disabled={!bikeId || phase === 'unlocking' || phase === 'unlocked'} testid="simulate-scan" coach="simulate-scan" className="!min-h-[56px] !text-[16px]">
          {t('scan.go')}
        </Btn>
        <button onClick={startCamera} disabled={phase !== 'idle'} className="press flex min-h-[44px] items-center justify-center gap-2 rounded-[14px] text-[14px] font-semibold text-white/60 hover:text-white disabled:opacity-40">
          <Camera className="h-4 w-4" /> {t('scan.camera')}
        </button>
        {DEBUG && (
          <>
            <Btn variant="onDark" onClick={showQr} icon={<QrCode className="h-4 w-4" />} disabled={!bikeId}>
              {t('scan.testQr')}
            </Btn>
            <form
              className="flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                if (manual.trim()) submit(manual.trim().toUpperCase());
              }}
            >
              <input value={manual} onChange={(e) => setManual(e.target.value)} placeholder="RH-000" aria-label="Bike ID" dir="ltr" className="min-h-[44px] flex-1 rounded-xl bg-white/10 px-3 text-[15px] font-semibold text-white outline-none ring-1 ring-white/15 placeholder:text-white/35 focus:ring-teal" />
              <Btn variant="onDark" type="submit">
                OK
              </Btn>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
