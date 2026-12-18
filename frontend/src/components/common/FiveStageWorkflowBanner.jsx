import {
  Camera,
  CheckCircle2,
  ClipboardCheck,
  FilePlus2,
  Gavel,
  Scale,
  ShieldAlert,
} from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext';

const PITCH_STAGES = [
  {
    step: '01',
    key: 'register',
    tab: 'overview',
    icon: FilePlus2,
    enTitle: 'REGISTER',
    hiTitle: 'पंजीकरण (REGISTER)',
    enSubtitle: 'Centralized Digital Identity',
    hiSubtitle: 'परियोजना डिजिटल पहचान',
    enCopy:
      'Officials enter the project name, approved budget, Panchayat GPS location, department, contractor details, and completion deadline — creating one trackable digital ID.',
    hiCopy:
      'अधिकारी परियोजना का नाम, स्वीकृत बजट, स्थान, विभाग, ठेकेदार विवरण और समय-सीमा दर्ज करते हैं जिससे एक केंद्रीकृत डिजिटल आईडी बनती है।',
    ctaTo: '/workspace/projects/new',
    enCta: 'Open Stage 1 Form',
    hiCta: 'परियोजना पंजीकरण खोलें',
  },
  {
    step: '02',
    key: 'capture',
    tab: 'evidence',
    icon: Camera,
    enTitle: 'CAPTURE',
    hiTitle: 'साक्ष्य संग्रह (CAPTURE)',
    enSubtitle: 'Geo-Tagged Photos & Docs',
    hiSubtitle: 'GPS व समय-मुद्रित साक्ष्य',
    enCopy:
      'Field workers and officials upload site photographs and supporting documents (measurement books, bills, work orders) stamped with timestamps and GPS coordinates.',
    hiCopy:
      'फील्ड अधिकारी सटीक समय और GPS निर्देशांकों के साथ साइट की फ़ोटो और सहायक दस्तावेज़ (माप पुस्तिका, बिल, कार्य आदेश) अपलोड करते हैं।',
    ctaTo: '/workspace/evidence',
    enCta: 'Open Field Capture',
    hiCta: 'फ़ोटो व दस्तावेज़ अपलोड करें',
  },
  {
    step: '03',
    key: 'verify',
    tab: 'evidence',
    icon: ShieldAlert,
    enTitle: 'VERIFY',
    hiTitle: 'AI सत्यापन (VERIFY)',
    enSubtitle: 'Duplicate, Metadata & Before/After AI',
    hiSubtitle: 'डुप्लीकेट, EXIF व तुलना जांच',
    enCopy:
      'The OpenCV & ImageHash engine detects reused or duplicate images across all projects, inspects EXIF/GPS drift, and compares Before vs After images for real visual progress.',
    hiCopy:
      'AI इंजन पुरानी या डुप्लीकेट फ़ोटो पकड़ता है, GPS/EXIF विसंगति जांचता है और पहले व बाद की तस्वीरों की तुलना कर वास्तविक प्रगति आंकता है।',
    ctaTo: '/workspace/evidence',
    enCta: 'Run AI Verification',
    hiCta: 'AI सत्यापन चलाएं',
  },
  {
    step: '04',
    key: 'audit',
    tab: 'audit-act',
    icon: Scale,
    enTitle: 'AUDIT',
    hiTitle: 'जोखिम व वित्तीय ऑडिट (AUDIT)',
    enSubtitle: 'Budget Rules & 0–100 Risk Score',
    hiSubtitle: 'बजट नियम व जोखिम स्कोर',
    enCopy:
      'Nigrani connects ground evidence with financial data, applies automated rules (spend vs progress variance, overbilling, missing proof, GPS drift), and generates a live 0–100 risk score.',
    hiCopy:
      'निगरानी वित्तीय व्यय और जमीनी प्रगति का मिलान कर स्वचालित नियमों से 0–100 जोखिम स्कोर तैयार करता है ताकि जोखिम वाले कार्य तुरंत दिखें।',
    ctaTo: '/projects/NGR-RJ-2026-0003',
    enCta: 'Inspect Risk Audit Example',
    hiCta: 'जोखिम ऑडिट उदाहरण देखें',
  },
  {
    step: '05',
    key: 'act',
    tab: 'audit-act',
    icon: Gavel,
    enTitle: 'ACT',
    hiTitle: 'कार्रवाई व जवाबदेही (ACT)',
    enSubtitle: 'Auditor Queue & Citizen Complaints',
    hiSubtitle: 'ऑडिटर जांच व नागरिक शिकायत',
    enCopy:
      'High-risk and flagged projects route to the Auditor Dashboard where auditors request official clarification and record findings, while citizens view works and submit public complaints.',
    hiCopy:
      'फ्लैग किए गए कार्य ऑडिटर डैशबोर्ड पर जाते हैं जहाँ स्पष्टीकरण व जांच दर्ज होती है, और नागरिक सार्वजनिक जानकारी देखकर शिकायत दर्ज कर सकते हैं।',
    ctaTo: '/login',
    enCta: 'Open Accountability Flow',
    hiCta: 'जवाबदेही कार्यप्रवाह खोलें',
  },
];

export function FiveStageWorkflowBanner({
  mode = 'pitch',
  project = null,
  activeTab = 'overview',
  onSelectStage,
}) {
  const { tx } = useLanguage();
  const [selectedPitchStep, setSelectedPitchStep] = useState(0);

  if (mode === 'project' && project) {
    const risk = project.riskAssessment || {
      riskScore: 15,
      riskLevel: 'Low',
      rulesTriggeredCount: 0,
      stages: {},
    };
    const st = risk.stages || {};

    const items = [
      {
        step: '1',
        tab: 'overview',
        enTitle: 'Register',
        hiTitle: 'पंजीकरण',
        done: Boolean(st.register?.completed ?? project.projectId),
        metric: project.projectId,
      },
      {
        step: '2',
        tab: 'evidence',
        enTitle: 'Capture',
        hiTitle: 'साक्ष्य संग्रह',
        done: Boolean(st.capture?.completed),
        metric: `${st.capture?.photoCount ?? 0} ${tx('photos', 'फ़ोटो')} · ${st.capture?.documentCount ?? project.supportingDocuments?.length ?? 0} ${tx('docs', 'दस्तावेज़')}`,
      },
      {
        step: '3',
        tab: 'evidence',
        enTitle: 'Verify (AI)',
        hiTitle: 'AI जांच',
        done: Boolean(st.verify?.completed),
        warning: Boolean(st.verify?.hasWarnings),
        metric: st.verify?.hasWarnings
          ? tx('Flags Detected', 'चेतावनी पाई गई')
          : st.verify?.completed
            ? tx('AI Screened', 'AI जांच पूर्ण')
            : tx('Awaiting Upload', 'अपलोड प्रतीक्षित'),
      },
      {
        step: '4',
        tab: 'audit-act',
        enTitle: 'Audit Risk',
        hiTitle: 'वित्तीय ऑडिट',
        done: true,
        warning: risk.riskScore >= 50,
        metric: `${tx('Score', 'स्कोर')} ${risk.riskScore}/100 (${risk.riskLevel})`,
      },
      {
        step: '5',
        tab: 'audit-act',
        enTitle: 'Act',
        hiTitle: 'कार्रवाई',
        done: Boolean(st.act?.completed),
        warning: Boolean(st.act?.needsInspection),
        metric:
          (st.act?.openComplaintsCount || 0) + (st.act?.openActionsCount || 0) > 0
            ? `${st.act?.openActionsCount || 0} ${tx('actions', 'कार्रवाई')} · ${st.act?.openComplaintsCount || 0} ${tx('complaints', 'शिकायत')}`
            : tx('Audit & Citizen Action', 'ऑडिट व शिकायत'),
      },
    ];

    return (
      <section className="border border-[#A7F3D0] bg-white rounded-[4px] overflow-hidden">
        <div className="bg-[#033624] px-5 py-3 text-white flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ClipboardCheck className="h-4 w-4 text-[#6EE7B7]" aria-hidden="true" />
            <span className="font-mono text-xs font-semibold tracking-wide text-[#6EE7B7]">
              {tx(
                'NIGRANI 5-STAGE INTERCONNECTED WORKFLOW',
                'निगरानी की 5-चरणीय पारदर्शिता कार्यप्रणाली'
              )}
            </span>
          </div>
          <span className="font-mono text-[11px] text-emerald-100/80">
            {tx('Click any stage below to inspect or act live', 'सीधे जांचने के लिए किसी भी चरण पर क्लिक करें')}
          </span>
        </div>
        <div className="grid gap-px bg-[#DCE7E0] sm:grid-cols-5">
          {items.map((item) => {
            const isCurrent = activeTab === item.tab;
            return (
              <button
                key={item.step}
                type="button"
                onClick={() => onSelectStage && onSelectStage(item.tab)}
                className={`p-3.5 text-left transition-colors cursor-pointer ${
                  isCurrent ? 'bg-[#ECFDF5]' : 'bg-white hover:bg-[#F7FAF8]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] font-bold text-[#047857]">
                    {tx(`STAGE ${item.step}`, `चरण ${item.step}`)}
                  </span>
                  {item.warning ? (
                    <span className="inline-block h-2 w-2 rounded-full bg-[#B91C1C]" title="Attention Required" />
                  ) : item.done ? (
                    <CheckCircle2 className="h-3.5 w-3.5 text-[#047857]" aria-hidden="true" />
                  ) : (
                    <span className="inline-block h-2 w-2 rounded-full bg-slate-300" />
                  )}
                </div>
                <p className="mt-1 font-display text-sm font-bold text-[#092218]">
                  {tx(item.enTitle, item.hiTitle)}
                </p>
                <p
                  className={`mt-0.5 font-mono text-[11px] truncate ${
                    item.warning ? 'text-[#B91C1C] font-semibold' : 'text-[#435A4F]'
                  }`}
                >
                  {item.metric}
                </p>
              </button>
            );
          })}
        </div>
      </section>
    );
  }

  const currentStage = PITCH_STAGES[selectedPitchStep];
  const IconComp = currentStage.icon;

  return (
    <section className="border border-emerald-950 surface-sidebar-emerald text-white rounded-3xl overflow-hidden shadow-[0_22px_50px_-24px_rgba(3,54,36,0.35)]">
      <div className="p-6 lg:p-8 border-b border-emerald-900 flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <span className="font-mono text-xs uppercase tracking-wider text-[#6EE7B7]">
            {tx('End-to-End Accountability Workflow', 'संपूर्ण जवाबदेही कार्यप्रणाली')}
          </span>
          <h2 className="mt-1.5 font-display text-2xl font-bold sm:text-3xl">
            {tx(
              'Nigrani works through five interconnected stages',
              'निगरानी पाँच परस्पर जुड़े चरणों में काम करता है'
            )}
          </h2>
        </div>
        <span className="font-mono text-xs text-emerald-100/80">
          {tx('Click any stage 1–5 to inspect', 'विवरण देखने के लिए चरण 1–5 चुनें')}
        </span>
      </div>

      <div className="grid gap-px bg-emerald-900 sm:grid-cols-5">
        {PITCH_STAGES.map((st, idx) => {
          const isSelected = idx === selectedPitchStep;
          return (
            <button
              key={st.step}
              type="button"
              onClick={() => setSelectedPitchStep(idx)}
              className={`p-4 text-left transition-colors cursor-pointer ${
                isSelected
                  ? 'bg-white text-[#092218]'
                  : 'bg-[#04412B] text-white hover:bg-[#064E3B]'
              }`}
            >
              <span
                className={`font-mono text-[11px] font-bold ${
                  isSelected ? 'text-[#047857]' : 'text-[#6EE7B7]'
                }`}
              >
                STAGE {st.step}
              </span>
              <p className="mt-1 font-display text-base font-bold">
                {tx(st.enTitle, st.hiTitle)}
              </p>
              <p
                className={`mt-1 text-xs ${
                  isSelected ? 'text-[#435A4F]' : 'text-emerald-100/80'
                }`}
              >
                {tx(st.enSubtitle, st.hiSubtitle)}
              </p>
            </button>
          );
        })}
      </div>

      <div className="bg-white text-[#092218] p-6 lg:p-8 flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-start gap-4 max-w-3xl">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[4px] bg-[#ECFDF5] border border-[#A7F3D0] text-[#047857]">
            <IconComp className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <span className="font-mono text-xs font-semibold text-[#047857]">
              STAGE {currentStage.step} · {tx(currentStage.enTitle, currentStage.hiTitle)}
            </span>
            <h3 className="mt-1 font-display text-xl font-bold text-[#092218]">
              {tx(currentStage.enSubtitle, currentStage.hiSubtitle)}
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-[#435A4F]">
              {tx(currentStage.enCopy, currentStage.hiCopy)}
            </p>
          </div>
        </div>
        <Link
          to={currentStage.ctaTo}
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full surface-emerald-pill px-6 py-2.5 text-sm font-semibold text-white transition-transform active:scale-[0.985]"
        >
          <span>{tx(currentStage.enCta, currentStage.hiCta)}</span>
        </Link>
      </div>
    </section>
  );
}
