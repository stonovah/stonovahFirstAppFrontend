import { Link } from 'react-router-dom';
import { FiArrowRight, FiMusic, FiPackage } from 'react-icons/fi';
import { useLoad } from '../admin/adminBits';
import { musicApi } from '../../api/music';
import { container, LinkButton, ErrorBox, EmptyState, Spinner } from '../talent/publicKit';
import { asArray } from './musicBits';

export default function MusicServices() {
  const q = useLoad(() => musicApi.services(), []);
  const groups = asArray(q.data?.groups);
  const full = q.data?.fullPackage;

  return (
    <div className={`${container} py-14`}>
      <p className="font-mono text-[10px] font-bold uppercase tracking-[0.25em] text-[#e10613]">Services</p>
      <h1 className="mt-3 text-4xl font-black tracking-tight">Music services</h1>
      <p className="mt-3 max-w-3xl text-white/60">Pick a service to see exactly what is included, how the process works and what you receive at the end.</p>

      {q.error && <div className="mt-6"><ErrorBox>{q.error}</ErrorBox></div>}
      {q.loading && <div className="mt-10 flex items-center gap-2 text-white/50"><Spinner /> Loading services…</div>}

      {!q.loading && groups.length === 0 && (
        <div className="mt-10">
          <EmptyState icon={FiMusic} eyebrow="Services" title="No services published yet" description="The catalogue is being prepared. You can still start a project request.">
            <LinkButton to="/music/request">Start a project</LinkButton>
          </EmptyState>
        </div>
      )}

      {full && (
        <Link to={`/music/services/${full.slug}`} className="mt-8 flex flex-col gap-4 rounded-2xl border border-[#e10613]/60 bg-gradient-to-r from-[#1a0204] to-[#141414] p-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-4">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-lg bg-[#e10613] text-white"><FiPackage size={20} /></span>
            <div>
              <p className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#e10613]">Full package</p>
              <h2 className="mt-1 text-2xl font-black">{full.name}</h2>
              {full.summary && <p className="mt-1 text-sm text-white/60">{full.summary}</p>}
            </div>
          </div>
          <span className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-white">View package <FiArrowRight /></span>
        </Link>
      )}

      <div className="mt-10 space-y-12">
        {groups.map((group) => (
          <section key={group.stage?.id || group.stage?.slug || group.stage?.name}>
            <div className="flex items-end justify-between gap-4 border-b border-white/10 pb-3">
              <div>
                <h2 className="text-2xl font-black tracking-tight">{group.stage?.name}</h2>
                {group.stage?.description && <p className="mt-1 max-w-2xl text-sm text-white/55">{group.stage.description}</p>}
              </div>
              <span className="font-mono text-[10px] uppercase tracking-wider text-white/40">{asArray(group.services).length} services</span>
            </div>
            <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {asArray(group.services).map((s) => (
                <Link key={s.id} to={`/music/services/${s.slug}`} className="group flex flex-col rounded-xl border border-white/10 bg-[#141414] p-5 transition-colors hover:border-[#e10613]">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-lg font-black">{s.name}</h3>
                    {s.featured && <span className="rounded bg-[#e10613]/15 px-2 py-0.5 font-mono text-[9px] font-bold uppercase text-[#ff5c66]">Featured</span>}
                  </div>
                  {s.summary && <p className="mt-2 flex-1 text-sm leading-relaxed text-white/50">{s.summary}</p>}
                  <span className="mt-4 inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-[#e10613]">Details <FiArrowRight /></span>
                </Link>
              ))}
            </div>
          </section>
        ))}
      </div>

      <section className="mt-14 rounded-2xl border border-white/10 bg-[#141414] p-8 text-center">
        <h2 className="text-2xl font-black">Not sure which service you need?</h2>
        <p className="mx-auto mt-2 max-w-xl text-sm text-white/55">Build a package from the services above or send us a project brief and we will recommend the right combination.</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <LinkButton to="/music/request">Start a project</LinkButton>
          <LinkButton to="/music/work" variant="ghost">Hear our work</LinkButton>
        </div>
      </section>
    </div>
  );
}
