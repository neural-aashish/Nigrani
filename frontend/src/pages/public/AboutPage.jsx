import { Link } from 'react-router-dom';

const ARCHITECTURE_LAYERS = [
  {
    layer: 'Frontend Portal',
    stack: 'React 19 + Vite + Tailwind CSS + TanStack Query',
    responsibility:
      'Role-separated emerald and white workspaces, Resend OTP sign-in, interactive satellite swipe and geo-tag inspection, and Access ID profile management.',
  },
  {
    layer: 'Application API',
    stack: 'Node.js + Express + MongoDB + Mongoose + JWT',
    responsibility:
      'Zod input validation, HMAC-SHA256 email OTP verification via Resend, refresh token family rotation, RBAC enforcement, and immutable ActivityLog recording.',
  },
  {
    layer: 'AI Verification Service',
    stack: 'Python + FastAPI + OpenCV + ImageHash + Scikit-learn',
    responsibility:
      'Isolated microservice for perceptual image hashing, SSIM visual diffing, EXIF screening, progress classification, and anomaly scoring.',
  },
];

const MODULES = [
  { id: 'Auth & OTP', scope: 'Resend 6-digit Random OTP, Author/Judge IDs, RBAC & Session Rotation', status: 'Active' },
  { id: 'Projects & Funds', scope: 'Project Registration, Budget Tranches & Role-Enforced Lifecycle', status: 'Active' },
  { id: 'Geo & Satellite', scope: 'Satellite Before/After Passes, EXIF GPS Drift & Auditor Verification', status: 'Active' },
  { id: 'AI Screening', scope: 'Perceptual Hashing, Duplicate Photo Detection & Visual Diff Engine', status: 'Integrated' },
];

export function AboutPage() {
  return (
    <div className="bg-[#F7FAF8] py-12 sm:py-16">
      <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 space-y-12 animate-settle">
        <div className="border-b border-[#DCE7E0] pb-8">
          <h1 className="font-display text-3xl font-bold text-[#092218] sm:text-4xl">
            Built around verifiable evidence, not unchecked status updates.
          </h1>
          <p className="mt-4 text-base leading-relaxed text-[#435A4F] max-w-3xl">
            Nigrani treats public infrastructure accountability as a linked evidence problem:
            financial disbursements, geographical coordinates, satellite passes, and ground
            photographs must corroborate one another before a project is marked complete.
          </p>
        </div>

        <section className="space-y-4">
          <h2 className="font-display text-xl font-bold text-[#092218]">
            Independent Three-Tier Architecture
          </h2>
          <div className="border border-[#DCE7E0] bg-white divide-y divide-[#DCE7E0] rounded-[4px]">
            {ARCHITECTURE_LAYERS.map((item) => (
              <div key={item.layer} className="p-6 grid gap-3 md:grid-cols-12">
                <div className="md:col-span-4">
                  <h3 className="font-display text-base font-semibold text-[#092218]">{item.layer}</h3>
                  <p className="mt-1 font-mono text-xs text-[#047857]">{item.stack}</p>
                </div>
                <p className="md:col-span-8 text-sm leading-relaxed text-[#435A4F]">
                  {item.responsibility}
                </p>
              </div>
            ))}
          </div>
        </section>

        <section className="space-y-4">
          <h2 className="font-display text-xl font-bold text-[#092218]">
            Evidence &amp; AI Restraint Principles
          </h2>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="border border-[#DCE7E0] bg-white p-5 rounded-[4px]">
              <h3 className="text-sm font-semibold text-[#092218]">
                Explainable Flags, Not Automated Accusations
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#435A4F]">
                Perceptual hash matches, GPS distance checks, and expenditure-to-progress variances
                surface structured warnings for human auditors rather than automating legal claims.
              </p>
            </div>
            <div className="border border-[#A7F3D0] bg-[#ECFDF5] p-5 rounded-[4px]">
              <h3 className="text-sm font-semibold text-[#064E3B]">
                Append-Only Evidence &amp; Audit History
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#092218]">
                Uploaded evidence metadata, cryptographic hashes, and verification decisions are
                retained chronologically. Officials cannot silently erase history or clear flags.
              </p>
            </div>
          </div>
        </section>

        <section className="space-y-4">
          <h2 className="font-display text-xl font-bold text-[#092218]">
            Active Platform Capabilities
          </h2>
          <div className="overflow-x-auto border border-[#DCE7E0] bg-white rounded-[4px]">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#DCE7E0] bg-[#F7FAF8] text-xs text-[#435A4F]">
                <tr>
                  <th className="px-5 py-3 font-mono">Module</th>
                  <th className="px-5 py-3">Capability Scope</th>
                  <th className="px-5 py-3 font-mono">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DCE7E0]">
                {MODULES.map((mod) => (
                  <tr key={mod.id}>
                    <td className="px-5 py-3.5 font-mono text-xs font-medium text-[#092218]">
                      {mod.id}
                    </td>
                    <td className="px-5 py-3.5 text-[#435A4F]">{mod.scope}</td>
                    <td className="px-5 py-3.5">
                      <span className="inline-flex rounded-[3px] border border-[#A7F3D0] bg-[#ECFDF5] px-2 py-0.5 font-mono text-xs text-[#047857]">
                        {mod.status}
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
            className="rounded-[4px] bg-[#047857] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#065F46] transition-colors"
          >
            Sign In / Judge IDs
          </Link>
          <Link
            to="/register"
            className="rounded-[4px] border border-[#DCE7E0] bg-white px-5 py-2.5 text-sm font-semibold text-[#092218] hover:bg-[#F2F8F5] transition-colors"
          >
            Register via OTP
          </Link>
        </div>
      </div>
    </div>
  );
}
