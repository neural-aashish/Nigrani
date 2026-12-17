import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { EmptyState, ErrorState, LoadingState } from '../../components/common/StateBlocks';
import { DemoBadge } from '../../components/common/StatusBadge';
import { useAuth } from '../../context/AuthContext';
import { api, getApiErrorMessage } from '../../lib/api';

export function DirectoryPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState('panchayats');
  const [feedback, setFeedback] = useState(null);

  const [panchayatForm, setPanchayatForm] = useState({
    name: '',
    code: '',
    block: '',
    district: '',
    state: 'Rajasthan',
    population: '',
  });

  const [contractorForm, setContractorForm] = useState({
    name: '',
    registrationNumber: '',
    contactPerson: '',
    phone: '',
    address: '',
  });

  const panchayatsQuery = useQuery({
    queryKey: ['directory-panchayats'],
    queryFn: async () => {
      const res = await api.get('/panchayats');
      return res.data?.data?.panchayats || [];
    },
  });

  const contractorsQuery = useQuery({
    queryKey: ['directory-contractors'],
    queryFn: async () => {
      const res = await api.get('/contractors');
      return res.data?.data?.contractors || [];
    },
  });

  const addPanchayat = useMutation({
    mutationFn: async (payload) => {
      const res = await api.post('/panchayats', payload);
      return res.data;
    },
    onSuccess: (res) => {
      setFeedback({ type: 'success', message: res.message });
      setPanchayatForm({ name: '', code: '', block: '', district: '', state: 'Rajasthan', population: '' });
      queryClient.invalidateQueries({ queryKey: ['directory-panchayats'] });
    },
    onError: (err) => setFeedback({ type: 'error', message: getApiErrorMessage(err) }),
  });

  const addContractor = useMutation({
    mutationFn: async (payload) => {
      const res = await api.post('/contractors', payload);
      return res.data;
    },
    onSuccess: (res) => {
      setFeedback({ type: 'success', message: res.message });
      setContractorForm({ name: '', registrationNumber: '', contactPerson: '', phone: '', address: '' });
      queryClient.invalidateQueries({ queryKey: ['directory-contractors'] });
    },
    onError: (err) => setFeedback({ type: 'error', message: getApiErrorMessage(err) }),
  });

  const isAdmin = user?.role === 'admin';
  const canAddContractor = user?.role === 'admin' || user?.role === 'official';

  return (
    <div className="space-y-6 animate-settle">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#044E31]">
          Gram Panchayats &amp; Contractor Registry
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Verified regional units and registered infrastructure contractors linked to public works.
        </p>
      </div>

      {feedback ? (
        <div
          role="status"
          className={`rounded-[4px] border px-4 py-3 text-sm ${
            feedback.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : 'border-red-200 bg-red-50 text-[#991B1B]'
          }`}
        >
          {feedback.message}
        </div>
      ) : null}

      <div className="border-b border-slate-200 flex gap-2">
        <button
          type="button"
          onClick={() => setTab('panchayats')}
          className={`px-4 py-2.5 text-sm font-semibold border-b-2 cursor-pointer ${
            tab === 'panchayats'
              ? 'border-[#059669] text-[#059669]'
              : 'border-transparent text-slate-600'
          }`}
        >
          Gram Panchayats
        </button>
        <button
          type="button"
          onClick={() => setTab('contractors')}
          className={`px-4 py-2.5 text-sm font-semibold border-b-2 cursor-pointer ${
            tab === 'contractors'
              ? 'border-[#059669] text-[#059669]'
              : 'border-transparent text-slate-600'
          }`}
        >
          Registered Contractors
        </button>
      </div>

      {tab === 'panchayats' ? (
        <div className="grid gap-6 lg:grid-cols-12">
          {isAdmin ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setFeedback(null);
                addPanchayat.mutate({
                  ...panchayatForm,
                  population: Number(panchayatForm.population || 0),
                });
              }}
              className="lg:col-span-4 border border-slate-200 bg-white p-5 rounded-[4px] space-y-3 self-start"
            >
              <h2 className="font-display text-base font-bold text-[#044E31]">Add Gram Panchayat</h2>
              <div>
                <label htmlFor="gp-name" className="block text-xs font-semibold">
                  Panchayat Name
                </label>
                <input
                  id="gp-name"
                  required
                  value={panchayatForm.name}
                  onChange={(e) => setPanchayatForm((p) => ({ ...p, name: e.target.value }))}
                  className="mt-1 block w-full rounded-[4px] border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="grid gap-3 grid-cols-2">
                <div>
                  <label htmlFor="gp-block" className="block text-xs font-semibold">
                    Block
                  </label>
                  <input
                    id="gp-block"
                    required
                    value={panchayatForm.block}
                    onChange={(e) => setPanchayatForm((p) => ({ ...p, block: e.target.value }))}
                    className="mt-1 block w-full rounded-[4px] border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="gp-dist" className="block text-xs font-semibold">
                    District
                  </label>
                  <input
                    id="gp-dist"
                    required
                    value={panchayatForm.district}
                    onChange={(e) => setPanchayatForm((p) => ({ ...p, district: e.target.value }))}
                    className="mt-1 block w-full rounded-[4px] border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div className="grid gap-3 grid-cols-2">
                <div>
                  <label htmlFor="gp-code" className="block text-xs font-semibold">
                    LGD Code
                  </label>
                  <input
                    id="gp-code"
                    value={panchayatForm.code}
                    onChange={(e) => setPanchayatForm((p) => ({ ...p, code: e.target.value }))}
                    className="mt-1 block w-full rounded-[4px] border border-slate-300 px-3 py-2 font-mono text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="gp-pop" className="block text-xs font-semibold">
                    Population
                  </label>
                  <input
                    id="gp-pop"
                    type="number"
                    min="0"
                    value={panchayatForm.population}
                    onChange={(e) => setPanchayatForm((p) => ({ ...p, population: e.target.value }))}
                    className="mt-1 block w-full rounded-[4px] border border-slate-300 px-3 py-2 font-mono text-sm"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={addPanchayat.isPending}
                className="w-full rounded-[4px] bg-[#059669] px-4 py-2 text-sm font-semibold text-white hover:bg-[#047857] cursor-pointer"
              >
                {addPanchayat.isPending ? 'Saving...' : 'Add Gram Panchayat'}
              </button>
            </form>
          ) : null}

          <div className={`${isAdmin ? 'lg:col-span-8' : 'lg:col-span-12'} border border-slate-200 bg-white rounded-[4px] overflow-hidden`}>
            {panchayatsQuery.isLoading ? (
              <div className="p-5">
                <LoadingState label="Loading Panchayats..." />
              </div>
            ) : panchayatsQuery.isError ? (
              <div className="p-5">
                <ErrorState message={getApiErrorMessage(panchayatsQuery.error)} />
              </div>
            ) : panchayatsQuery.data.length === 0 ? (
              <div className="p-5">
                <EmptyState title="No Gram Panchayats registered yet" />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-600">
                    <tr>
                      <th className="px-5 py-3">Gram Panchayat</th>
                      <th className="px-5 py-3">Block</th>
                      <th className="px-5 py-3">District</th>
                      <th className="px-5 py-3">State</th>
                      <th className="px-5 py-3 font-mono">Source</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {panchayatsQuery.data.map((gp) => (
                      <tr key={gp._id}>
                        <td className="px-5 py-3 font-semibold text-[#044E31]">{gp.name}</td>
                        <td className="px-5 py-3 text-slate-700">{gp.block}</td>
                        <td className="px-5 py-3 text-slate-700">{gp.district}</td>
                        <td className="px-5 py-3 text-slate-700">{gp.state}</td>
                        <td className="px-5 py-3">
                          {gp.isDemoData ? <DemoBadge /> : <span className="font-mono text-xs text-slate-500">Live</span>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          {canAddContractor ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setFeedback(null);
                addContractor.mutate(contractorForm);
              }}
              className="lg:col-span-4 border border-slate-200 bg-white p-5 rounded-[4px] space-y-3 self-start"
            >
              <h2 className="font-display text-base font-bold text-[#044E31]">Add Contractor</h2>
              <div>
                <label htmlFor="ct-name" className="block text-xs font-semibold">
                  Company / Firm Name
                </label>
                <input
                  id="ct-name"
                  required
                  value={contractorForm.name}
                  onChange={(e) => setContractorForm((c) => ({ ...c, name: e.target.value }))}
                  className="mt-1 block w-full rounded-[4px] border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label htmlFor="ct-reg" className="block text-xs font-semibold">
                  Registration Number
                </label>
                <input
                  id="ct-reg"
                  value={contractorForm.registrationNumber}
                  onChange={(e) =>
                    setContractorForm((c) => ({ ...c, registrationNumber: e.target.value }))
                  }
                  className="mt-1 block w-full rounded-[4px] border border-slate-300 px-3 py-2 font-mono text-sm"
                />
              </div>
              <div>
                <label htmlFor="ct-person" className="block text-xs font-semibold">
                  Contact Person
                </label>
                <input
                  id="ct-person"
                  value={contractorForm.contactPerson}
                  onChange={(e) =>
                    setContractorForm((c) => ({ ...c, contactPerson: e.target.value }))
                  }
                  className="mt-1 block w-full rounded-[4px] border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={addContractor.isPending}
                className="w-full rounded-[4px] bg-[#059669] px-4 py-2 text-sm font-semibold text-white hover:bg-[#047857] cursor-pointer"
              >
                {addContractor.isPending ? 'Saving...' : 'Add Contractor'}
              </button>
            </form>
          ) : null}

          <div
            className={`${
              canAddContractor ? 'lg:col-span-8' : 'lg:col-span-12'
            } border border-slate-200 bg-white rounded-[4px] overflow-hidden`}
          >
            {contractorsQuery.isLoading ? (
              <div className="p-5">
                <LoadingState label="Loading contractors..." />
              </div>
            ) : contractorsQuery.isError ? (
              <div className="p-5">
                <ErrorState message={getApiErrorMessage(contractorsQuery.error)} />
              </div>
            ) : contractorsQuery.data.length === 0 ? (
              <div className="p-5">
                <EmptyState title="No contractors registered yet" />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-600">
                    <tr>
                      <th className="px-5 py-3">Contractor</th>
                      <th className="px-5 py-3 font-mono">Registration</th>
                      <th className="px-5 py-3">Contact</th>
                      <th className="px-5 py-3 font-mono">Source</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {contractorsQuery.data.map((ct) => (
                      <tr key={ct._id}>
                        <td className="px-5 py-3 font-semibold text-[#044E31]">{ct.name}</td>
                        <td className="px-5 py-3 font-mono text-xs text-slate-600">
                          {ct.registrationNumber || '—'}
                        </td>
                        <td className="px-5 py-3 text-slate-700">{ct.contactPerson || '—'}</td>
                        <td className="px-5 py-3">
                          {ct.isDemoData ? <DemoBadge /> : <span className="font-mono text-xs text-slate-500">Live</span>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
