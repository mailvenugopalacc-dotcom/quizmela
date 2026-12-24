"use client";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import { CheckCircle2, TriangleAlert } from "lucide-react";
import { createContext, useCallback, useContext, useState } from "react";

type Toast = { id: number; text: string; bad: boolean };
const Ctx = createContext<(text: string, bad?: boolean) => void>(() => {});
export const useToast = () => useContext(Ctx);

export default function Providers({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const push = useCallback((text: string, bad = false) => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t.slice(-2), { id, text, bad }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), bad ? 6000 : 3000);
  }, []);
  return (
    <MotionConfig reducedMotion="user">
      <Ctx.Provider value={push}>
        {children}
        <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-4 z-[60] flex flex-col items-center gap-2 px-4">
          <AnimatePresence>
            {toasts.map((t) => (
              <motion.p key={t.id} role={t.bad ? "alert" : "status"} initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ opacity: 0 }}
                className={`flex items-center gap-2 rounded-2xl px-4 py-2 font-semibold text-white shadow-lift ${t.bad ? "bg-bad" : "bg-good"}`}>
                {t.bad ? <TriangleAlert size={18} /> : <CheckCircle2 size={18} />}{t.text}
              </motion.p>
            ))}
          </AnimatePresence>
        </div>
      </Ctx.Provider>
    </MotionConfig>
  );
}
