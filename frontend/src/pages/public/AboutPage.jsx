import { Link } from 'react-router-dom';

const ARCHITECTURE_LAYERS = [
  {
    layer: 'Frontend Portal',
    stack: 'React 19 + Vite + Tailwind CSS + TanStack Query',
    responsibility:
      'Role-separated dashboards, accessible form validation, interactive GIS monitoring (Phase 3), and audit visualizations (Phase 8).',
  },
  {
    layer: 'Application API',
    stack: 'Node.js + Express + MongoDB + Mongoose + JWT',
    responsibility:
      'Strict input validation with Zod, refresh token family rotation, RBAC authorization, immutable ActivityLog recording, and audit workflows.',
  },
  {
    layer: 'AI Verification Service',
    stack: 'Python + FastAPI + OpenCV + ImageHash + Scikit-learn',
    responsibility:
      'Isolated microservice for perceptual image hashing, SSIM visual diffing, EXIF screening, progress classification, and anomaly scoring.',
  },
];

const PHASES = [
  { id: 'Phase 1', scope: 'Foundation, Auth, RBAC, Sessions & Admin Approval', status: 'Active' },
  { id: 'Phase 2', scope: 'Project Registration, Budgets & Status Lifecycle', status: 'Active' },
  { id: 'Phase 3', scope: 'Leaflet GIS Map & Geo-Tagged Evidence Upload', status: 'Scheduled' },
  { id: 'Phase 4', scope: 'AI Duplicate Detection, Before/After Diff & EXIF Screening', status: 'Scheduled' },
  { id: 'Phase 5-6', scope: 'Financial Anomaly Rules & 0–100 Risk Intelligence Engine', status: 'Scheduled' },
  { id: 'Phase 7-9', scope: 'Citizen Portal, Auditor Decisions, PDF/Excel Reports & Deployment', status: 'Scheduled' },
];

export function AboutPage() {
  return (
    <div
      className="py-12 sm:py-16"
      style={{
        background: 'linear-gradient(180deg, #EAF6EF 0%, #F6FAF8 240px, #FFFFFF 100%)',
      }}
    >
      <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 space-y-12">
        <div className="border-b border-slate-200 pb-8">
          <h1 className="font-display text-3xl font-bold text-[#044E31] sm:text-4xl">
            Built around verifiable evidence, not unchecked status updates.
          </h1>
          <p className="mt-4 text-base leading-relaxed text-slate-600 max-w-3xl">
            Nigrani AI treats public infrastructure accountability as a linked evidence problem:
            financial disbursements, geographical coordinates, construction photographs, and citizen
            reports must corroborate one another before a project is accepted as complete.
          </p>
        </div>

        <section className="space-y-4">
          <h2 className="font-display text-xl font-bold text-[#044E31]">
            Independent Three-Tier Architecture
          </h2>
          <div className="border border-slate-200 bg-white divide-y divide-slate-200 rounded-[4px]">
            {ARCHITECTURE_LAYERS.map((item) => (
              <div key={item.layer} className="p-6 grid gap-3 md:grid-cols-12">
                <div className="md:col-span-4">
                  <h3 className="font-display text-base font-semibold text-[#044E31]">{item.layer}</h3>
                  <p className="mt-1 font-mono text-xs text-[#059669]">{item.stack}</p>
                </div>
                <p className="md:col-span-8 text-sm leading-relaxed text-slate-600">
                  {item.responsibility}
                </p>
              </div>
            ))}
          </div>
        </section>

        <section className="space-y-4">
          <h2 className="font-display text-xl font-bold text-[#044E31]">
            Evidence &amp; AI Restraint Principles
          </h2>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="border border-slate-200 bg-white p-5 rounded-[4px]">
              <h3 className="text-sm font-semibold text-[#044E31]">
                Explainable Flags, Not Automated Accusations
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Perceptual hash matches, GPS distance checks, and expenditure-to-progress variances
                surface structured warnings for human auditors. They never automatically label an
                engineer or contractor as fraudulent.
              </p>
            </div>
            <div className="border border-slate-200 bg-white p-5 rounded-[4px]">
              <h3 className="text-sm font-semibold text-[#044E31]">
                Append-Only Evidence &amp; Audit History
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Original uploaded evidence files, cryptographic hashes, and administrative decisions are
                retained chronologically. No official can silently erase history or clear audit flags.
              </p>
            </div>
          </div>
        </section>

        <section className="space-y-4">
          <h2 className="font-display text-xl font-bold text-[#044E31]">
            Incremental Delivery Schedule
          </h2>
          <div className="overflow-x-auto border border-slate-200 bg-white rounded-[4px]">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-600">
                <tr>
                  <th className="px-5 py-3 font-mono">Stage</th>
                  <th className="px-5 py-3">Module Scope</th>
                  <th className="px-5 py-3 font-mono">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {PHASES.map((phase) => (
                  <tr key={phase.id}>
                    <td className="px-5 py-3.5 font-mono text-xs font-medium text-[#044E31]">
                      {phase.id}
                    </td>
                    <td className="px-5 py-3.5 text-slate-700">{phase.scope}</td>
                    <td className="px-5 py-3.5">
                      <span
                        className={`inline-flex rounded-[3px] border px-2 py-0.5 font-mono text-xs ${
                          phase.status === 'Active'
                            ? 'border-emerald-200 bg-emerald-50 text-[#16A34A]'
                            : 'border-slate-200 bg-slate-50 text-slate-600'
                        }`}
                      >
                        {phase.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <div className="pt-2 flex flex-wrap gap-3">
          <Link
            to="/login"
            className="rounded-[4px] bg-[#059669] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#047857] transition-colors"
          >
            Sign In to Portal
          </Link>
          <Link
            to="/register"
            className="rounded-[4px] border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-[#044E31] hover:bg-slate-50 transition-colors"
          >
            Register Account
          </Link>
        </div>
      </div>
    </div>
  );
}
