import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CheckCircle2,
  Compass,
  Mail,
  MapPin,
  Phone,
  Plus,
  Search,
  Send,
  ShieldCheck,
  Star,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { EmptyState, ErrorState, LoadingState } from '../../components/common/StateBlocks';
import { DemoBadge, StatusBadge } from '../../components/common/StatusBadge';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { api, getApiErrorMessage } from '../../lib/api';
import { formatINR } from '../../lib/format';

export function DroneProvidersPage({ mode = 'workspace' }) {
  const { isAuthenticated, user } = useAuth();
  const { tx } = useLanguage();
  const queryClient = useQueryClient();
  const isWorkspace = mode === 'workspace';

  const [filters, setFilters] = useState({ search: '', district: '', capability: '' });
  const [bookingProvider, setBookingProvider] = useState(null);
  const [showRegisterForm, setShowRegisterForm] = useState(false);
  const [feedback, setFeedback] = useState(null);

  const [bookingForm, setBookingForm] = useState({
    projectId: 'NGR-RJ-2026-0001',
    surveyStage: 'After',
    preferredDate: '2026-12-28',
    siteAreaHectares: '4.5',
    deliverables: ['RTK Orthophoto', 'GeoJSON Boundary'],
    notes: '',
  });

  const [providerForm, setProviderForm] = useState({
    companyName: '',
    pilotName: '',
    dgcaUin: 'UAIN-IN-RJ-',
    equipmentModel: 'DJI Mavic 3 Enterprise RTK',
    accuracyLabel: '1.5 cm/px RTK',
    districtsText: 'Jaipur, Sikar',
    dailyRateInr: '12500',
    contactPhone: '',
    contactEmail: '',
    capabilities: ['RTK Orthophoto', 'Before/After Aerial Video'],
  });

  const providersQuery = useQuery({
    queryKey: ['drone-providers', filters],
    queryFn: async () => {
      const params = {};
      if (filters.search.trim()) params.search = filters.search.trim();
      if (filters.district) params.district = filters.district;
      if (filters.capability) params.capability = filters.capability;
      const res = await api.get('/drones', { params });
      return res.data?.data;
    },
  });

  const projectsQuery = useQuery({
    queryKey: ['projects-for-drones'],
    queryFn: async () => {
      const res = await api.get('/projects', { params: { limit: 30 } });
      return res.data?.data?.projects || [];
    },
    enabled: isAuthenticated,
  });

  const requestsQuery = useQuery({
    queryKey: ['drone-requests'],
    queryFn: async () => {
      const res = await api.get('/drones/requests');
      return res.data?.data?.requests || [];
    },
    enabled: isAuthenticated,
  });

  const bookMutation = useMutation({
    mutationFn: async (payload) => {
      const res = await api.post('/drones/requests', payload);
      return res.data;
    },
    onSuccess: async (res) => {
      setFeedback({ type: 'success', message: res.message });
      setBookingProvider(null);
      await queryClient.invalidateQueries({ queryKey: ['drone-requests'] });
    },
    onError: (err) => setFeedback({ type: 'error', message: getApiErrorMessage(err) }),
  });

  const registerProviderMutation = useMutation({
    mutationFn: async (payload) => {
      const res = await api.post('/drones', payload);
      return res.data;
    },
    onSuccess: async (res) => {
      setFeedback({ type: 'success', message: res.message });
      setShowRegisterForm(false);
      await queryClient.invalidateQueries({ queryKey: ['drone-providers'] });
    },
    onError: (err) => setFeedback({ type: 'error', message: getApiErrorMessage(err) }),
  });

  const providers = providersQuery.data?.providers || [];
  const capabilities = providersQuery.data?.capabilities || [];
  const districts = providersQuery.data?.districts || [];
  const requests = requestsQuery.data || [];
  const projects = projectsQuery.data || [];
  const canOnboardProvider =
    isAuthenticated && (user?.role === 'official' || user?.role === 'auditor' || user?.role === 'admin');

  const content = (
    <div className="space-y-6 animate-settle">
      <header className="border border-emerald-950 bg-[#033624] text-white p-6 rounded-[4px] flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <span className="font-mono text-xs text-[#6EE7B7]">
            {tx('DGCA Certified UAV Network · Aerial Audit Connect', 'DGCA प्रमाणित ड्रोन नेटवर्क · हवाई सर्वे कनेक्ट')}
          </span>
          <h1 className="mt-1.5 font-display text-2xl font-bold sm:text-3xl">
            {tx('Drone Survey Providers & Mapping Connect', 'ड्रोन सर्वे प्रदाता एवं मानचित्रण कनेक्ट')}
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-emerald-100/85">
            {tx(
              'Connect officials and auditors directly with verified RTK orthophoto, thermal canal, and corridor LiDAR drone operators for before/after infrastructure proof.',
              'सरकारी अधिकारियों और लेखा परीक्षकों को सड़क, बांध और ग्राम पंचायत कार्यों के सटीक हवाई सर्वे हेतु प्रमाणित ड्रोन ऑपरेटरों से सीधे जोड़ें।'
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <DemoBadge label={tx('Simulated Operator Directory', 'प्रदर्शन ऑपरेटर निर्देशिका')} />
          {canOnboardProvider ? (
            <button
              type="button"
              onClick={() => setShowRegisterForm((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-[4px] bg-white px-3.5 py-2 text-xs font-semibold text-[#033624] hover:bg-emerald-50 cursor-pointer"
            >
              {showRegisterForm ? <X className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
              <span>
                {showRegisterForm
                  ? tx('Close Form', 'फ़ॉर्म बंद करें')
                  : tx('Register Drone Operator', 'ड्रोन ऑपरेटर जोड़ें')}
              </span>
            </button>
          ) : null}
        </div>
      </header>

      {feedback ? (
        <div
          role="status"
          className={`rounded-[4px] border px-4 py-3 text-sm ${
            feedback.type === 'success'
              ? 'border-[#A7F3D0] bg-[#ECFDF5] text-[#064E3B]'
              : 'border-red-200 bg-red-50 text-[#991B1B]'
          }`}
        >
          {feedback.message}
        </div>
      ) : null}

      {showRegisterForm ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            registerProviderMutation.mutate({
              companyName: providerForm.companyName.trim(),
              pilotName: providerForm.pilotName.trim(),
              dgcaUin: providerForm.dgcaUin.trim(),
              equipmentModel: providerForm.equipmentModel.trim(),
              accuracyLabel: providerForm.accuracyLabel.trim(),
              districts: providerForm.districtsText
                .split(',')
                .map((s) => s.trim())
                .filter(Boolean),
              capabilities: providerForm.capabilities,
              dailyRateInr: Number(providerForm.dailyRateInr),
              contactPhone: providerForm.contactPhone.trim(),
              contactEmail: providerForm.contactEmail.trim(),
            });
          }}
          className="border border-[#A7F3D0] bg-white p-5 rounded-[4px] space-y-4"
        >
          <h2 className="font-display text-base font-bold text-[#092218]">
            {tx('Onboard Verified Drone Survey Provider', 'नया ड्रोन सर्वे प्रदाता पंजीकृत करें')}
          </h2>
          <div className="grid gap-3 sm:grid-cols-3">
            <input
              type="text"
              required
              placeholder={tx('Company / Studio Name', 'कंपनी का नाम')}
              value={providerForm.companyName}
              onChange={(e) => setProviderForm((p) => ({ ...p, companyName: e.target.value }))}
              className="rounded-[4px] border border-[#DCE7E0] px-3 py-2 text-sm"
            />
            <input
              type="text"
              required
              placeholder={tx('Chief Pilot Name', 'पायलट का नाम')}
              value={providerForm.pilotName}
              onChange={(e) => setProviderForm((p) => ({ ...p, pilotName: e.target.value }))}
              className="rounded-[4px] border border-[#DCE7E0] px-3 py-2 text-sm"
            />
            <input
              type="text"
              required
              placeholder="DGCA UIN (e.g. UAIN-IN-RJ-901)"
              value={providerForm.dgcaUin}
              onChange={(e) => setProviderForm((p) => ({ ...p, dgcaUin: e.target.value }))}
              className="rounded-[4px] border border-[#DCE7E0] px-3 py-2 font-mono text-sm"
            />
            <input
              type="text"
              required
              placeholder={tx('Drone Equipment Model', 'ड्रोन मॉडल')}
              value={providerForm.equipmentModel}
              onChange={(e) => setProviderForm((p) => ({ ...p, equipmentModel: e.target.value }))}
              className="rounded-[4px] border border-[#DCE7E0] px-3 py-2 text-sm"
            />
            <input
              type="text"
              required
              placeholder={tx('Covered Districts (comma separated)', 'जिले (कॉमा से अलग)')}
              value={providerForm.districtsText}
              onChange={(e) => setProviderForm((p) => ({ ...p, districtsText: e.target.value }))}
              className="rounded-[4px] border border-[#DCE7E0] px-3 py-2 text-sm"
            />
            <input
              type="number"
              required
              min="1000"
              placeholder={tx('Daily Survey Rate (INR)', 'दैनिक शुल्क (₹)')}
              value={providerForm.dailyRateInr}
              onChange={(e) => setProviderForm((p) => ({ ...p, dailyRateInr: e.target.value }))}
              className="rounded-[4px] border border-[#DCE7E0] px-3 py-2 font-mono text-sm"
            />
            <input
              type="text"
              required
              placeholder="+91 98XXXXXXXX"
              value={providerForm.contactPhone}
              onChange={(e) => setProviderForm((p) => ({ ...p, contactPhone: e.target.value }))}
              className="rounded-[4px] border border-[#DCE7E0] px-3 py-2 text-sm"
            />
            <input
              type="email"
              required
              placeholder="dispatch@operator.in"
              value={providerForm.contactEmail}
              onChange={(e) => setProviderForm((p) => ({ ...p, contactEmail: e.target.value }))}
              className="rounded-[4px] border border-[#DCE7E0] px-3 py-2 text-sm"
            />
            <button
              type="submit"
              disabled={registerProviderMutation.isPending}
              className="rounded-[4px] bg-[#047857] px-4 py-2 text-sm font-semibold text-white hover:bg-[#065F46] cursor-pointer"
            >
              {registerProviderMutation.isPending
                ? tx('Saving...', 'सहेजा जा रहा है...')
                : tx('Publish Operator Profile', 'ऑपरेटर प्रोफ़ाइल प्रकाशित करें')}
            </button>
          </div>
        </form>
      ) : null}

      <section className="border border-[#DCE7E0] bg-white p-4 rounded-[4px] grid gap-3 sm:grid-cols-3">
        <div>
          <label htmlFor="drone-search" className="block text-xs font-medium text-[#435A4F]">
            {tx('Search Company, Pilot, or Drone Model', 'कंपनी, पायलट या ड्रोन मॉडल खोजें')}
          </label>
          <div className="relative mt-1">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#435A4F]" />
            <input
              id="drone-search"
              type="search"
              value={filters.search}
              onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value }))}
              placeholder="SkyGrid, Thermal, Matrice..."
              className="block w-full rounded-[4px] border border-[#DCE7E0] py-2 pl-9 pr-3 text-sm focus:border-[#047857] focus:outline-none"
            />
          </div>
        </div>
        <div>
          <label htmlFor="drone-district" className="block text-xs font-medium text-[#435A4F]">
            {tx('District Coverage', 'जिला क्षेत्र')}
          </label>
          <select
            id="drone-district"
            value={filters.district}
            onChange={(e) => setFilters((f) => ({ ...f, district: e.target.value }))}
            className="mt-1 block w-full rounded-[4px] border border-[#DCE7E0] bg-white px-3 py-2 text-sm"
          >
            <option value="">{tx('All Districts', 'सभी जिले')}</option>
            {districts.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="drone-cap" className="block text-xs font-medium text-[#435A4F]">
            {tx('Survey Capability', 'सर्वे क्षमता')}
          </label>
          <select
            id="drone-cap"
            value={filters.capability}
            onChange={(e) => setFilters((f) => ({ ...f, capability: e.target.value }))}
            className="mt-1 block w-full rounded-[4px] border border-[#DCE7E0] bg-white px-3 py-2 text-sm"
          >
            <option value="">{tx('All Survey Types', 'सभी सर्वे प्रकार')}</option>
            {capabilities.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
      </section>

      {providersQuery.isLoading ? (
        <LoadingState label={tx('Loading DGCA-verified drone operators...', 'ड्रोन ऑपरेटर लोड हो रहे हैं...')} />
      ) : providersQuery.isError ? (
        <ErrorState message={getApiErrorMessage(providersQuery.error)} onRetry={() => providersQuery.refetch()} />
      ) : providers.length === 0 ? (
        <EmptyState title={tx('No drone operators match your filter', 'कोई ड्रोन ऑपरेटर नहीं मिला')} />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {providers.map((prov) => (
            <article
              key={prov.providerId}
              className="border border-[#DCE7E0] bg-white p-5 rounded-[4px] flex flex-col justify-between gap-4 hover:border-[#047857] transition-colors"
            >
              <div className="space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <span className="font-mono text-xs font-semibold text-[#047857]">
                      {prov.providerId} · {prov.dgcaUin}
                    </span>
                    <h2 className="mt-0.5 font-display text-lg font-bold text-[#092218]">
                      {prov.companyName}
                    </h2>
                  </div>
                  <span
                    className={`inline-flex items-center rounded-[3px] border px-2 py-0.5 font-mono text-xs font-medium ${
                      prov.availabilityStatus === 'Available'
                        ? 'border-[#A7F3D0] bg-[#ECFDF5] text-[#047857]'
                        : 'border-amber-200 bg-amber-50 text-[#B45309]'
                    }`}
                  >
                    {prov.availabilityStatus === 'Available'
                      ? tx('Available', 'उपलब्ध')
                      : tx(prov.availabilityStatus || 'On Standby', 'स्टैंडबाय पर')}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs text-[#435A4F]">
                  <div className="flex items-center gap-1.5">
                    <ShieldCheck className="h-3.5 w-3.5 text-[#047857]" />
                    <span>
                      {tx('Pilot:', 'पायलट:')} <strong className="text-[#092218]">{prov.pilotName}</strong>
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Compass className="h-3.5 w-3.5 text-[#047857]" />
                    <span>{prov.accuracyLabel}</span>
                  </div>
                  <div className="flex items-center gap-1.5 col-span-2">
                    <MapPin className="h-3.5 w-3.5 text-[#047857] shrink-0" />
                    <span>{(prov.districts || []).join(', ')}</span>
                  </div>
                </div>

                <p className="font-mono text-xs text-[#092218] bg-[#F7FAF8] border border-[#DCE7E0] rounded-[4px] px-3 py-2">
                  {prov.equipmentModel}
                </p>

                <div className="flex flex-wrap gap-1.5">
                  {(prov.capabilities || []).map((cap) => (
                    <span
                      key={cap}
                      className="rounded-[3px] border border-[#A7F3D0] bg-[#ECFDF5] px-2 py-0.5 font-mono text-[11px] font-medium text-[#064E3B]"
                    >
                      {cap}
                    </span>
                  ))}
                </div>
              </div>

              <div className="border-t border-[#DCE7E0] pt-3.5 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-mono text-xs text-[#435A4F]">
                    {tx('Survey Day Rate', 'दैनिक सर्वे शुल्क')} · ★ {prov.rating} ({prov.completedSurveys})
                  </p>
                  <p className="font-display text-lg font-bold text-[#092218]">
                    {formatINR(prov.dailyRateInr)}
                    <span className="text-xs font-normal text-[#435A4F]"> / {tx('day', 'दिन')}</span>
                  </p>
                </div>

                {isAuthenticated ? (
                  <button
                    type="button"
                    onClick={() => setBookingProvider(prov)}
                    className="inline-flex items-center gap-1.5 rounded-[4px] bg-[#047857] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#065F46] cursor-pointer"
                  >
                    <Send className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{tx('Connect & Book Survey', 'संपर्क करें / सर्वे बुक करें')}</span>
                  </button>
                ) : (
                  <Link
                    to="/login"
                    className="inline-flex items-center gap-1.5 rounded-[4px] border border-[#047857] px-3.5 py-2 text-xs font-semibold text-[#047857] hover:bg-[#ECFDF5]"
                  >
                    <span>{tx('Sign In to Book', 'बुकिंग हेतु लॉगिन करें')}</span>
                  </Link>
                )}
              </div>
            </article>
          ))}
        </div>
      )}

      {bookingProvider ? (
        <section className="border-2 border-[#047857] bg-white p-6 rounded-[4px] space-y-4">
          <div className="flex items-start justify-between gap-4">
            <div>
              <span className="font-mono text-xs text-[#047857]">
                {tx('Dispatch Drone Survey Request', 'ड्रोन सर्वे अनुरोध भेजें')} · {bookingProvider.providerId}
              </span>
              <h2 className="mt-1 font-display text-xl font-bold text-[#092218]">
                {bookingProvider.companyName}
              </h2>
              <p className="mt-1 font-mono text-xs text-[#435A4F] flex flex-wrap gap-4">
                <span className="inline-flex items-center gap-1">
                  <Phone className="h-3.5 w-3.5 text-[#047857]" /> {bookingProvider.contactPhone}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Mail className="h-3.5 w-3.5 text-[#047857]" /> {bookingProvider.contactEmail}
                </span>
              </p>
            </div>
            <button
              type="button"
              onClick={() => setBookingProvider(null)}
              className="rounded-[4px] border border-[#DCE7E0] p-1.5 text-[#435A4F] hover:bg-[#F7FAF8] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              bookMutation.mutate({
                providerId: bookingProvider.providerId,
                projectId: bookingForm.projectId,
                surveyStage: bookingForm.surveyStage,
                preferredDate: bookingForm.preferredDate,
                siteAreaHectares: Number(bookingForm.siteAreaHectares),
                deliverables: bookingForm.deliverables,
                notes: bookingForm.notes,
              });
            }}
            className="grid gap-4 sm:grid-cols-4"
          >
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[#092218]">
                {tx('Linked Project', 'परियोजना चुनें')}
              </label>
              <select
                value={bookingForm.projectId}
                onChange={(e) => setBookingForm((b) => ({ ...b, projectId: e.target.value }))}
                className="mt-1 block w-full rounded-[4px] border border-[#DCE7E0] bg-white px-3 py-2 text-sm"
              >
                {projects.length > 0 ? (
                  projects.map((proj) => (
                    <option key={proj.projectId} value={proj.projectId}>
                      {proj.projectId} — {proj.name}
                    </option>
                  ))
                ) : (
                  <option value="NGR-RJ-2026-0001">NGR-RJ-2026-0001</option>
                )}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#092218]">
                {tx('Audit Stage', 'सर्वे चरण')}
              </label>
              <select
                value={bookingForm.surveyStage}
                onChange={(e) => setBookingForm((b) => ({ ...b, surveyStage: e.target.value }))}
                className="mt-1 block w-full rounded-[4px] border border-[#DCE7E0] bg-white px-3 py-2 text-sm"
              >
                <option value="Before">Before</option>
                <option value="During">During</option>
                <option value="After">After</option>
                <option value="Audit">Audit</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#092218]">
                {tx('Preferred Flight Date', 'पसंदीदा उड़ान तिथि')}
              </label>
              <input
                type="date"
                required
                value={bookingForm.preferredDate}
                onChange={(e) => setBookingForm((b) => ({ ...b, preferredDate: e.target.value }))}
                className="mt-1 block w-full rounded-[4px] border border-[#DCE7E0] px-3 py-2 text-sm font-mono"
              />
            </div>
            <div className="sm:col-span-3">
              <input
                type="text"
                value={bookingForm.notes}
                onChange={(e) => setBookingForm((b) => ({ ...b, notes: e.target.value }))}
                placeholder={tx('Flight corridor coordinates, GCP requirements, or special notes...', 'उड़ान क्षेत्र, GCP आवश्यकता या विशेष निर्देश...')}
                className="block w-full rounded-[4px] border border-[#DCE7E0] px-3 py-2 text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={bookMutation.isPending}
              className="rounded-[4px] bg-[#047857] px-4 py-2 text-sm font-semibold text-white hover:bg-[#065F46] cursor-pointer"
            >
              {bookMutation.isPending ? tx('Sending...', 'भेजा जा रहा है...') : tx('Confirm Survey Request', 'सर्वे अनुरोध भेजें')}
            </button>
          </form>
        </section>
      ) : null}

      {isAuthenticated ? (
        <section className="border border-[#DCE7E0] bg-white rounded-[4px] overflow-hidden">
          <div className="border-b border-[#DCE7E0] px-5 py-4 flex items-center justify-between">
            <h2 className="font-display text-base font-bold text-[#092218]">
              {tx('Active Drone Survey Requests & Dispatches', 'सक्रिय ड्रोन सर्वे अनुरोध')}
            </h2>
            <span className="font-mono text-xs text-[#047857]">
              {requests.length} {tx('requests', 'अनुरोध')}
            </span>
          </div>

          {requests.length === 0 ? (
            <div className="p-5">
              <EmptyState title={tx('No drone requests dispatched yet', 'अभी कोई ड्रोन सर्वे अनुरोध नहीं भेजा गया')} />
            </div>
          ) : (
            <div className="divide-y divide-[#DCE7E0]">
              {requests.map((req) => (
                <div key={req._id} className="p-5 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-[#047857]">{req.requestCode}</span>
                      <StatusBadge
                        status={req.status === 'Confirmed' || req.status === 'Completed' ? 'Verified' : 'Pending Review'}
                      />
                    </div>
                    <p className="text-sm font-semibold text-[#092218]">
                      {req.providerName} → {req.projectId} ({req.projectName})
                    </p>
                    <p className="text-xs text-[#435A4F]">
                      {tx('Stage:', 'चरण:')} {req.surveyStage} · {tx('Flight Date:', 'तिथि:')} {req.preferredDate} ·{' '}
                      {tx('Pilot Contact:', 'पायलट संपर्क:')} {req.operatorContactSnapshot?.contactPhone}
                    </p>
                  </div>
                  <div className="font-mono text-sm font-bold text-[#092218]">
                    {formatINR(req.estimatedFeeInr)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      ) : null}
    </div>
  );

  return isWorkspace ? (
    content
  ) : (
    <div className="bg-[#F7FAF8] py-10">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">{content}</div>
    </div>
  );
}
