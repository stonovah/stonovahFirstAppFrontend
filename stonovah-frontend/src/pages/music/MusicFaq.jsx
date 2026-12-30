import { useState } from 'react';
import { FiChevronDown, FiHelpCircle } from 'react-icons/fi';
import { useLoad } from '../admin/adminBits';
import { musicApi } from '../../api/music';
import { container, LinkButton, ErrorBox, EmptyState, Spinner } from '../talent/publicKit';
import { asArray } from './musicBits';

export default function MusicFaq() {
  const q = useLoad(() => musicApi.faqs(), []);
  const [open, setOpen] = useState(null);
  const faqs = asArray(q.data);

  return (
    <div className={`${container} max-w-4xl py-14`}>
      <p className="font-mono text-[10px] font-bold uppercase tracking-[0.25em] text-[#e10613]">FAQ</p>
      <h1 className="mt-3 text-4xl font-black tracking-tight">Questions</h1>
      <p className="mt-3 text-white/60">Common questions about working with the music team. Still stuck? Send us a brief.</p>

      {q.error && <div className="mt-6"><ErrorBox>{q.error}</ErrorBox></div>}
      {q.loading && <div className="mt-8 flex items-center gap-2 text-white/50"><Spinner /> Loading…</div>}

      {!q.loading && faqs.length === 0 && (
        <div className="mt-8"><EmptyState icon={FiHelpCircle} eyebrow="FAQ" title="No questions published yet" description="Send us your question and the team will help directly."><LinkButton to="/music/request">Contact the team</LinkButton></EmptyState></div>
      )}

      <div className="mt-8 divide-y divide-white/10 rounded-xl border border-white/10 bg-[#141414]">
        {faqs.map((f) => {
          const isOpen = open === f.id;
          return (
            <div key={f.id}>
              <button type="button" onClick={() => setOpen(isOpen ? null : f.id)} className="flex w-full items-center justify-between gap-4 p-5 text-left">
                <span className="font-bold">{f.question}</span>
                <FiChevronDown className={`shrink-0 text-white/40 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
              </button>
              {isOpen && <p className="whitespace-pre-line px-5 pb-5 text-sm leading-relaxed text-white/60">{f.answer}</p>}
            </div>
          );
        })}
      </div>

      <div className="mt-10 rounded-xl border border-white/10 bg-[#141414] p-6 text-center">
        <h2 className="text-xl font-black">Still have a question?</h2>
        <div className="mt-4"><LinkButton to="/music/request">Start a project</LinkButton></div>
      </div>
    </div>
  );
}
