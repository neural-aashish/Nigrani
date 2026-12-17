import { AlertCircle, Loader2, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { formatDateInput } from '../../lib/format';

const CATEGORIES = [
  'Roads and bridges',
  'Drainage and sanitation',
  'Drinking water infrastructure',
  'Schools and educational buildings',
  'Community centres',
  'Public health facilities',
  'Streetlights',
  'Water tanks and reservoirs',
];

export function ProjectForm({
  initialProject = null,
  isEditing = false,
  onSubmit,
  submitting = false,
  serverError = '',
  fieldErrors = {},
}) {
  const [form, setForm] = useState({
    name: initialProject?.name || '',
    category: initialProject?.category || CATEGORIES[0],
    department: initialProject?.department || '',
    description: initialProject?.description || '',
    state: initialProject?.state || 'Rajasthan',
    district: initialProject?.district || '',
    block: initialProject?.block || '',
    gramPanchayat: initialProject?.gramPanchayat || '',
    village: initialProject?.village || '',
    exactLocation: initialProject?.exactLocation || '',
    latitude: initialProject?.latitude ?? initialProject?.location?.coordinates?.[1] ?? '26.9124',
    longitude: initialProject?.longitude ?? initialProject?.location?.coordinates?.[0] ?? '75.7873',
    contractorName: initialProject?.contractorName || '',
    registrationNumber: initialProject?.contractorDetails?.registrationNumber || '',
    contactPerson: initialProject?.contractorDetails?.contactPerson || '',
    phone: initialProject?.contractorDetails?.phone || '',
    address: initialProject?.contractorDetails?.address || '',
    sanctionedBudget: initialProject?.sanctionedBudget ?? '',
    fundsReleased: initialProject?.fundsReleased ?? '0',
    reportedExpenditure: initialProject?.reportedExpenditure ?? '0',
    physicalProgress: initialProject?.physicalProgress ?? '0',
    financialYear: '2026-27',
    startDate: formatDateInput(initialProject?.startDate) || '2026-06-01',
    expectedCompletionDate:
      formatDateInput(initialProject?.expectedCompletionDate) || '2026-12-31',
    initialStatus: 'Submitted',
    supportingDocuments: initialProject?.supportingDocuments?.length
      ? initialProject.supportingDocuments
      : [],
  });

  function updateField(key, value) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  function addDocRow() {
    setForm((prev) => ({
      ...prev,
      supportingDocuments: [
        ...prev.supportingDocuments,
        { title: '', documentType: 'Sanction Order', referenceNumber: '', url: '' },
      ],
    }));
  }

  function updateDocRow(index, key, value) {
    setForm((prev) => {
      const copy = [...prev.supportingDocuments];
      copy[index] = { ...copy[index], [key]: value };
      return { ...prev, supportingDocuments: copy };
    });
  }

  function removeDocRow(index) {
    setForm((prev) => ({
      ...prev,
      supportingDocuments: prev.supportingDocuments.filter((_, i) => i !== index),
    }));
  }

  function handleSubmit(e) {
    e.preventDefault();
    const cleanedDocs = form.supportingDocuments
      .filter((d) => d.title.trim())
      .map((d) => ({
        title: d.title.trim(),
        documentType: d.documentType.trim() || 'Work Order',
        referenceNumber: d.referenceNumber.trim(),
        url: d.url.trim(),
      }));

    const payload = {
      name: form.name.trim(),
      category: form.category,
      department: form.department.trim(),
      description: form.description.trim(),
      state: form.state.trim(),
      district: form.district.trim(),
      block: form.block.trim(),
      gramPanchayat: form.gramPanchayat.trim(),
      village: form.village.trim(),
      exactLocation: form.exactLocation.trim(),
      latitude: Number(form.latitude),
      longitude: Number(form.longitude),
      contractorName: form.contractorName.trim(),
      contractorDetails: {
        registrationNumber: form.registrationNumber.trim(),
        contactPerson: form.contactPerson.trim(),
        phone: form.phone.trim(),
        address: form.address.trim(),
      },
      physicalProgress: Number(form.physicalProgress || 0),
      startDate: form.startDate,
      expectedCompletionDate: form.expectedCompletionDate,
      supportingDocuments: cleanedDocs,
    };

    if (!isEditing) {
      payload.sanctionedBudget = Number(form.sanctionedBudget || 0);
      payload.fundsReleased = Number(form.fundsReleased || 0);
      payload.reportedExpenditure = Number(form.reportedExpenditure || 0);
      payload.financialYear = form.financialYear.trim() || '2026-27';
      payload.initialStatus = form.initialStatus;
    }

    onSubmit(payload);
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6" noValidate>
      {serverError ? (
        <div
          role="alert"
          className="rounded-[4px] border border-red-200 bg-red-50 p-4 text-sm text-[#991B1B] flex items-start gap-2.5"
        >
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-[#DC2626]" aria-hidden="true" />
          <span>{serverError}</span>
        </div>
      ) : null}

      <section className="border border-slate-200 bg-white p-6 rounded-[4px] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-base font-bold text-[#044E31]">
            1. Project Identity &amp; Classification
          </h2>
          {!isEditing ? (
            <button
              type="button"
              onClick={() =>
                setForm((prev) => ({
                  ...prev,
                  name: 'Sambhar Ward 5 Covered Drainage & Footpath',
                  category: 'Drainage and sanitation',
                  department: 'Panchayati Raj Engineering Cell',
                  description:
                    'Construction of 450m RCC stormwater drain with precast inspection covers and pedestrian kerb path.',
                  state: 'Rajasthan',
                  district: 'Jaipur',
                  block: 'Sambhar',
                  gramPanchayat: 'Sambhar Lake',
                  village: 'Sambhar',
                  exactLocation: 'Main Bus Stand to Tehsil Gate',
                  latitude: '26.9154',
                  longitude: '75.1846',
                  contractorName: 'Marwar Civil Infrastructure Pvt Ltd',
                  registrationNumber: 'RJ-PWD-44102',
                  contactPerson: 'Suresh Rathore',
                  phone: '+91 98290 44102',
                  sanctionedBudget: '1850000',
                  fundsReleased: '1100000',
                  reportedExpenditure: '420000',
                  physicalProgress: '25',
                  initialStatus: 'Submitted',
                }))
              }
              className="rounded-[4px] border border-[#047857] bg-[#ECFDF5] px-3 py-1 text-xs font-semibold text-[#064E3B] hover:bg-[#D1FAE5] cursor-pointer"
            >
              Auto-Fill Pitch Demo Project
            </button>
          ) : null}
        </div>

        <div>
          <label htmlFor="pf-name" className="block text-xs font-semibold text-[#044E31]">
            Project Name
          </label>
          <input
            id="pf-name"
            type="text"
            required
            value={form.name}
            onChange={(e) => updateField('name', e.target.value)}
            placeholder="e.g. Bassi–Kheri CC Link Road Widening"
            className="mt-1 block w-full rounded-[4px] border border-slate-300 px-3.5 py-2 text-sm"
          />
          {fieldErrors.name?.[0] ? (
            <p className="mt-1 text-xs text-[#DC2626]">{fieldErrors.name[0]}</p>
          ) : null}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="pf-cat" className="block text-xs font-semibold text-[#044E31]">
              Category
            </label>
            <select
              id="pf-cat"
              value={form.category}
              onChange={(e) => updateField('category', e.target.value)}
              className="mt-1 block w-full rounded-[4px] border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="pf-dept" className="block text-xs font-semibold text-[#044E31]">
              Government Department
            </label>
            <input
              id="pf-dept"
              type="text"
              required
              value={form.department}
              onChange={(e) => updateField('department', e.target.value)}
              placeholder="Public Works Department (PWD)"
              className="mt-1 block w-full rounded-[4px] border border-slate-300 px-3.5 py-2 text-sm"
            />
            {fieldErrors.department?.[0] ? (
              <p className="mt-1 text-xs text-[#DC2626]">{fieldErrors.department[0]}</p>
            ) : null}
          </div>
        </div>

        <div>
          <label htmlFor="pf-desc" className="block text-xs font-semibold text-[#044E31]">
            Scope &amp; Technical Description
          </label>
          <textarea
            id="pf-desc"
            rows={3}
            required
            value={form.description}
            onChange={(e) => updateField('description', e.target.value)}
            placeholder="Describe civil work specifications, length, capacity, and intended public benefit..."
            className="mt-1 block w-full rounded-[4px] border border-slate-300 px-3.5 py-2 text-sm"
          />
          {fieldErrors.description?.[0] ? (
            <p className="mt-1 text-xs text-[#DC2626]">{fieldErrors.description[0]}</p>
          ) : null}
        </div>
      </section>

      <section className="border border-slate-200 bg-white p-6 rounded-[4px] space-y-4">
        <h2 className="font-display text-base font-bold text-[#044E31]">
          2. Administrative &amp; Geographical Location
        </h2>

        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label htmlFor="pf-state" className="block text-xs font-semibold text-[#044E31]">
              State
            </label>
            <input
              id="pf-state"
              type="text"
              required
              value={form.state}
              onChange={(e) => updateField('state', e.target.value)}
              className="mt-1 block w-full rounded-[4px] border border-slate-300 px-3.5 py-2 text-sm"
            />
          </div>
          <div>
            <label htmlFor="pf-district" className="block text-xs font-semibold text-[#044E31]">
              District
            </label>
            <input
              id="pf-district"
              type="text"
              required
              value={form.district}
              onChange={(e) => updateField('district', e.target.value)}
              placeholder="Jaipur"
              className="mt-1 block w-full rounded-[4px] border border-slate-300 px-3.5 py-2 text-sm"
            />
            {fieldErrors.district?.[0] ? (
              <p className="mt-1 text-xs text-[#DC2626]">{fieldErrors.district[0]}</p>
            ) : null}
          </div>
          <div>
            <label htmlFor="pf-block" className="block text-xs font-semibold text-[#044E31]">
              Block
            </label>
            <input
              id="pf-block"
              type="text"
              required
              value={form.block}
              onChange={(e) => updateField('block', e.target.value)}
              placeholder="Bassi"
              className="mt-1 block w-full rounded-[4px] border border-slate-300 px-3.5 py-2 text-sm"
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="pf-gp" className="block text-xs font-semibold text-[#044E31]">
              Gram Panchayat
            </label>
            <input
              id="pf-gp"
              type="text"
              required
              value={form.gramPanchayat}
              onChange={(e) => updateField('gramPanchayat', e.target.value)}
              placeholder="Bassi"
              className="mt-1 block w-full rounded-[4px] border border-slate-300 px-3.5 py-2 text-sm"
            />
          </div>
          <div>
            <label htmlFor="pf-village" className="block text-xs font-semibold text-[#044E31]">
              Village
            </label>
            <input
              id="pf-village"
              type="text"
              required
              value={form.village}
              onChange={(e) => updateField('village', e.target.value)}
              placeholder="Kheri"
              className="mt-1 block w-full rounded-[4px] border border-slate-300 px-3.5 py-2 text-sm"
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-4">
          <div className="sm:col-span-2">
            <label htmlFor="pf-loc" className="block text-xs font-semibold text-[#044E31]">
              Exact Site Location / Landmark
            </label>
            <input
              id="pf-loc"
              type="text"
              required
              value={form.exactLocation}
              onChange={(e) => updateField('exactLocation', e.target.value)}
              placeholder="Near Govt School Junction"
              className="mt-1 block w-full rounded-[4px] border border-slate-300 px-3.5 py-2 text-sm"
            />
          </div>
          <div>
            <label htmlFor="pf-lat" className="block text-xs font-semibold text-[#044E31]">
              Latitude
            </label>
            <input
              id="pf-lat"
              type="number"
              step="any"
              required
              value={form.latitude}
              onChange={(e) => updateField('latitude', e.target.value)}
              className="mt-1 block w-full rounded-[4px] border border-slate-300 px-3 py-2 font-mono text-sm"
            />
          </div>
          <div>
            <label htmlFor="pf-lng" className="block text-xs font-semibold text-[#044E31]">
              Longitude
            </label>
            <input
              id="pf-lng"
              type="number"
              step="any"
              required
              value={form.longitude}
              onChange={(e) => updateField('longitude', e.target.value)}
              className="mt-1 block w-full rounded-[4px] border border-slate-300 px-3 py-2 font-mono text-sm"
            />
          </div>
        </div>
      </section>

      <section className="border border-slate-200 bg-white p-6 rounded-[4px] space-y-4">
        <h2 className="font-display text-base font-bold text-[#044E31]">
          3. Contractor &amp; Supporting Documents
        </h2>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="pf-cname" className="block text-xs font-semibold text-[#044E31]">
              Contractor Name
            </label>
            <input
              id="pf-cname"
              type="text"
              required
              value={form.contractorName}
              onChange={(e) => updateField('contractorName', e.target.value)}
              placeholder="Marwar Civil Infrastructure Pvt Ltd"
              className="mt-1 block w-full rounded-[4px] border border-slate-300 px-3.5 py-2 text-sm"
            />
          </div>
          <div>
            <label htmlFor="pf-creg" className="block text-xs font-semibold text-[#044E31]">
              Registration Number
            </label>
            <input
              id="pf-creg"
              type="text"
              value={form.registrationNumber}
              onChange={(e) => updateField('registrationNumber', e.target.value)}
              placeholder="RJ-PWD-44102"
              className="mt-1 block w-full rounded-[4px] border border-slate-300 px-3.5 py-2 font-mono text-sm"
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label htmlFor="pf-cperson" className="block text-xs font-semibold text-[#044E31]">
              Contact Person
            </label>
            <input
              id="pf-cperson"
              type="text"
              value={form.contactPerson}
              onChange={(e) => updateField('contactPerson', e.target.value)}
              className="mt-1 block w-full rounded-[4px] border border-slate-300 px-3.5 py-2 text-sm"
            />
          </div>
          <div>
            <label htmlFor="pf-cphone" className="block text-xs font-semibold text-[#044E31]">
              Contact Phone
            </label>
            <input
              id="pf-cphone"
              type="text"
              value={form.phone}
              onChange={(e) => updateField('phone', e.target.value)}
              className="mt-1 block w-full rounded-[4px] border border-slate-300 px-3.5 py-2 text-sm"
            />
          </div>
          <div>
            <label htmlFor="pf-caddr" className="block text-xs font-semibold text-[#044E31]">
              Office Address
            </label>
            <input
              id="pf-caddr"
              type="text"
              value={form.address}
              onChange={(e) => updateField('address', e.target.value)}
              className="mt-1 block w-full rounded-[4px] border border-slate-300 px-3.5 py-2 text-sm"
            />
          </div>
        </div>

        <div className="border-t border-slate-100 pt-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#044E31]">
              Work Orders &amp; Supporting Document References
            </span>
            <button
              type="button"
              onClick={addDocRow}
              className="inline-flex items-center gap-1 rounded-[4px] border border-slate-300 px-2.5 py-1 text-xs font-medium text-[#044E31] hover:bg-slate-50 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Add Reference</span>
            </button>
          </div>

          {form.supportingDocuments.map((doc, idx) => (
            <div key={idx} className="grid gap-2 sm:grid-cols-12 items-end border border-slate-200 p-3 rounded-[4px] bg-slate-50/50">
              <div className="sm:col-span-4">
                <label className="block text-[11px] font-medium text-slate-600">Title</label>
                <input
                  type="text"
                  value={doc.title}
                  onChange={(e) => updateDocRow(idx, 'title', e.target.value)}
                  placeholder="Technical Sanction Order"
                  className="mt-1 block w-full rounded-[4px] border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                />
              </div>
              <div className="sm:col-span-3">
                <label className="block text-[11px] font-medium text-slate-600">Type</label>
                <input
                  type="text"
                  value={doc.documentType}
                  onChange={(e) => updateDocRow(idx, 'documentType', e.target.value)}
                  className="mt-1 block w-full rounded-[4px] border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                />
              </div>
              <div className="sm:col-span-4">
                <label className="block text-[11px] font-medium text-slate-600">Reference No.</label>
                <input
                  type="text"
                  value={doc.referenceNumber}
                  onChange={(e) => updateDocRow(idx, 'referenceNumber', e.target.value)}
                  placeholder="TS-PWD-2026-114"
                  className="mt-1 block w-full rounded-[4px] border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs"
                />
              </div>
              <div className="sm:col-span-1 flex justify-end">
                <button
                  type="button"
                  onClick={() => removeDocRow(idx)}
                  aria-label="Remove document reference"
                  className="rounded-[4px] border border-slate-300 bg-white p-1.5 text-slate-600 hover:text-[#DC2626] cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="border border-slate-200 bg-white p-6 rounded-[4px] space-y-4">
        <h2 className="font-display text-base font-bold text-[#044E31]">
          4. {isEditing ? 'Schedule & Physical Progress' : 'Initial Budget, Schedule & Status'}
        </h2>

        {!isEditing ? (
          <div className="grid gap-4 sm:grid-cols-4">
            <div>
              <label htmlFor="pf-sanc" className="block text-xs font-semibold text-[#044E31]">
                Sanctioned Budget (INR)
              </label>
              <input
                id="pf-sanc"
                type="number"
                min="0"
                required
                value={form.sanctionedBudget}
                onChange={(e) => updateField('sanctionedBudget', e.target.value)}
                className="mt-1 block w-full rounded-[4px] border border-slate-300 px-3 py-2 font-mono text-sm"
              />
            </div>
            <div>
              <label htmlFor="pf-rel" className="block text-xs font-semibold text-[#044E31]">
                Initial Funds Released
              </label>
              <input
                id="pf-rel"
                type="number"
                min="0"
                value={form.fundsReleased}
                onChange={(e) => updateField('fundsReleased', e.target.value)}
                className="mt-1 block w-full rounded-[4px] border border-slate-300 px-3 py-2 font-mono text-sm"
              />
            </div>
            <div>
              <label htmlFor="pf-exp" className="block text-xs font-semibold text-[#044E31]">
                Initial Expenditure
              </label>
              <input
                id="pf-exp"
                type="number"
                min="0"
                value={form.reportedExpenditure}
                onChange={(e) => updateField('reportedExpenditure', e.target.value)}
                className="mt-1 block w-full rounded-[4px] border border-slate-300 px-3 py-2 font-mono text-sm"
              />
            </div>
            <div>
              <label htmlFor="pf-fy" className="block text-xs font-semibold text-[#044E31]">
                Financial Year
              </label>
              <input
                id="pf-fy"
                type="text"
                value={form.financialYear}
                onChange={(e) => updateField('financialYear', e.target.value)}
                className="mt-1 block w-full rounded-[4px] border border-slate-300 px-3 py-2 font-mono text-sm"
              />
            </div>
          </div>
        ) : (
          <p className="text-xs text-slate-600">
            Budget figures and fund release tranches are managed on the Project Detail → Budget &amp;
            Tranches tab to preserve audit revision logs.
          </p>
        )}

        <div className="grid gap-4 sm:grid-cols-4">
          <div>
            <label htmlFor="pf-start" className="block text-xs font-semibold text-[#044E31]">
              Start Date
            </label>
            <input
              id="pf-start"
              type="date"
              required
              value={form.startDate}
              onChange={(e) => updateField('startDate', e.target.value)}
              className="mt-1 block w-full rounded-[4px] border border-slate-300 px-3 py-2 font-mono text-sm"
            />
          </div>
          <div>
            <label htmlFor="pf-end" className="block text-xs font-semibold text-[#044E31]">
              Expected Completion
            </label>
            <input
              id="pf-end"
              type="date"
              required
              value={form.expectedCompletionDate}
              onChange={(e) => updateField('expectedCompletionDate', e.target.value)}
              className="mt-1 block w-full rounded-[4px] border border-slate-300 px-3 py-2 font-mono text-sm"
            />
            {fieldErrors.expectedCompletionDate?.[0] ? (
              <p className="mt-1 text-xs text-[#DC2626]">{fieldErrors.expectedCompletionDate[0]}</p>
            ) : null}
          </div>
          <div>
            <label htmlFor="pf-prog" className="block text-xs font-semibold text-[#044E31]">
              Physical Progress (%)
            </label>
            <input
              id="pf-prog"
              type="number"
              min="0"
              max="100"
              value={form.physicalProgress}
              onChange={(e) => updateField('physicalProgress', e.target.value)}
              className="mt-1 block w-full rounded-[4px] border border-slate-300 px-3 py-2 font-mono text-sm"
            />
          </div>
          {!isEditing ? (
            <div>
              <label htmlFor="pf-initst" className="block text-xs font-semibold text-[#044E31]">
                Initial Status
              </label>
              <select
                id="pf-initst"
                value={form.initialStatus}
                onChange={(e) => updateField('initialStatus', e.target.value)}
                className="mt-1 block w-full rounded-[4px] border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="Draft">Draft (Private)</option>
                <option value="Submitted">Submitted for Approval</option>
              </select>
            </div>
          ) : null}
        </div>
      </section>

      <div className="flex justify-end gap-3">
        <button
          type="submit"
          disabled={submitting}
          className="inline-flex items-center gap-2 rounded-[4px] bg-[#059669] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#047857] disabled:opacity-60 transition-colors cursor-pointer"
        >
          {submitting ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
          <span>{submitting ? 'Saving...' : isEditing ? 'Save Project Updates' : 'Register Project'}</span>
        </button>
      </div>
    </form>
  );
}
