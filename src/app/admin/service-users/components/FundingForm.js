'use client';

import { useEffect, useState } from 'react';
import ServiceUserLedgerModal from '../../finances/components/ServiceUserLedgerModal';

const paymentTypes = [
  { value: 'BY_PERCENTAGE_SPENT', label: 'Per Percentage Split' },
  { value: 'PER_SHIFT', label: 'Per Shift' },
];

function formatCurrency(val) {
  if (val === undefined || val === null || isNaN(val)) return '£0.00';
  return new Intl.NumberFormat('en-GB', {
    style: 'currency',
    currency: 'GBP',
    minimumFractionDigits: 2,
  }).format(val);
}

export default function FundingForm({ serviceSeekerId, onNotification }) {
  const [rows, setRows] = useState([]);
  const [profile, setProfile] = useState(null);
  const [sources, setSources] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [syncing, setSyncing] = useState(false);

  // Modals
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [showManageSources, setShowManageSources] = useState(false);
  const [showHoldModal, setShowHoldModal] = useState(false);
  const [showResumeModal, setShowResumeModal] = useState(false);
  const [showStopAndNewModal, setShowStopAndNewModal] = useState(false);
  const [selectedFunding, setSelectedFunding] = useState(null);
  const [showLedgerModal, setShowLedgerModal] = useState(false);

  // Form Data for Add/Edit
  const [formData, setFormData] = useState({
    fundingSourceId: '',
    hourlyRate: '',
    hoursPerDay: '',
    hasSleepingNight: false,
    sleepingNightRate: '',
    startDate: new Date().toISOString().split('T')[0],
    percentageSplit: '100',
    contractNumber: '',
    typeOfService: 'Supported Living Care',
    costNotes: '',
    paymentType: 'BY_PERCENTAGE_SPENT',
    syncFinances: true,
    retrospective: true
  });

  // Form Data for Hold Payment
  const [holdData, setHoldData] = useState({
    holdReason: 'Hospital Admission',
    customNotes: '',
    holdStartDate: new Date().toISOString().split('T')[0],
    holdEndDate: ''
  });

  // Form Data for Resume Payment
  const [resumeData, setResumeData] = useState({
    resumeDate: new Date().toISOString().split('T')[0]
  });

  // Form Data for Stop & Add New (Change in Funded Hours)
  const [stopAndNewData, setStopAndNewData] = useState({
    stopDate: new Date().toISOString().split('T')[0],
    newStartDate: new Date().toISOString().split('T')[0],
    newFundingSourceId: '',
    newHourlyRate: '',
    newHoursPerDay: '',
    newHasSleepingNight: false,
    newSleepingNightRate: '',
    newContractNumber: '',
    newCostNotes: 'Revision of care package funded hours'
  });

  const [newSource, setNewSource] = useState({ name: '', organisation: '', contact: '', email: '', address: '' });

  const formatDate = (s) => {
    if (!s) return '-';
    try {
      const d = new Date(s);
      return d.toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' });
    } catch {
      return s || '-';
    }
  };

  useEffect(() => { fetchSources(); }, []);
  useEffect(() => { fetchRows(); }, [serviceSeekerId]);

  const fetchSources = async () => {
    try {
      const res = await fetch('/api/funding-sources');
      const data = await res.json();
      if (data.success) {
        let items = data.data;
        if (items.length === 0) {
          const defaults = ['Cheshire East Council', 'Warrington Borough Council', 'Halton Borough Council', 'NHS / ICB', 'Direct Payment'];
          for (const name of defaults) {
            await fetch('/api/funding-sources', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name }) });
          }
          const again = await fetch('/api/funding-sources');
          const againJson = await again.json();
          items = againJson.data || [];
        }
        setSources(items);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const fetchRows = async () => {
    if (!serviceSeekerId) return;
    setLoading(true);
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`/api/service-seekers/${serviceSeekerId}/funding`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setRows(data.fundings || (Array.isArray(data) ? data : []));
        setProfile(data.profile || null);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const openAdd = () => {
    setFormData({
      fundingSourceId: sources.length > 0 ? sources[0].id : '',
      hourlyRate: profile?.costPerHour || '',
      hoursPerDay: profile?.supportHoursPerDay || '',
      hasSleepingNight: profile?.sleepingNight || false,
      sleepingNightRate: profile?.costPerNight || '',
      startDate: new Date().toISOString().split('T')[0],
      percentageSplit: '100',
      contractNumber: '',
      typeOfService: 'Supported Living Care',
      costNotes: '',
      paymentType: 'BY_PERCENTAGE_SPENT',
      syncFinances: true,
      retrospective: true
    });
    setEditingId(null);
    setShowModal(true);
  };

  const openEdit = (row) => {
    setFormData({
      fundingSourceId: row.fundingSourceId?.toString() || '',
      hourlyRate: row.hourlyRate !== null && row.hourlyRate !== undefined ? row.hourlyRate.toString() : '',
      hoursPerDay: row.hoursPerDay !== null && row.hoursPerDay !== undefined ? row.hoursPerDay.toString() : '',
      hasSleepingNight: Boolean(row.hasSleepingNight),
      sleepingNightRate: row.sleepingNightRate !== null && row.sleepingNightRate !== undefined ? row.sleepingNightRate.toString() : '',
      startDate: row.startDate ? new Date(row.startDate).toISOString().split('T')[0] : '',
      percentageSplit: row.percentageSplit?.toString() || '100',
      contractNumber: row.contractNumber || '',
      typeOfService: row.typeOfService || '',
      costNotes: row.costNotes || '',
      paymentType: row.paymentType || 'BY_PERCENTAGE_SPENT',
      syncFinances: true,
      retrospective: true
    });
    setEditingId(row.id);
    setShowModal(true);
  };

  const saveRow = async () => {
    setSaving(true);
    try {
      const token = localStorage.getItem('token');
      const method = editingId ? 'PUT' : 'POST';
      const body = { ...formData, ...(editingId ? { id: editingId } : {}) };
      const res = await fetch(`/api/service-seekers/${serviceSeekerId}/funding`, {
        method,
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(body)
      });
      if (res.ok) {
        await fetchRows();
        setShowModal(false);
        if (onNotification) {
          onNotification({
            show: true,
            message: editingId
              ? 'Funding schedule updated & synced with finances in real time.'
              : 'Funding added & linked directly to finances sheet in real time.',
            type: 'success'
          });
        }
      } else {
        const err = await res.json();
        if (onNotification) onNotification({ show: true, message: err.error || 'Failed to save funding.', type: 'error' });
      }
    } catch (e) {
      console.error(e);
      if (onNotification) onNotification({ show: true, message: 'Failed to save funding.', type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const deleteRow = async (id) => {
    if (!confirm('Are you sure you want to delete this funding schedule? Service User finances will be recalculated.')) return;
    setSaving(true);
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`/api/service-seekers/${serviceSeekerId}/funding?id=${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        await fetchRows();
        if (onNotification) onNotification({ show: true, message: 'Funding schedule deleted & finances updated.', type: 'success' });
      }
    } catch (e) {
      console.error(e);
      if (onNotification) onNotification({ show: true, message: 'Failed to delete funding.', type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  // Action: Hold Payment
  const openHoldModal = (row) => {
    setSelectedFunding(row);
    setHoldData({
      holdReason: 'Hospital Admission',
      customNotes: '',
      holdStartDate: new Date().toISOString().split('T')[0],
      holdEndDate: ''
    });
    setShowHoldModal(true);
  };

  const submitHoldPayment = async () => {
    if (!selectedFunding) return;
    setSaving(true);
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`/api/service-seekers/${serviceSeekerId}/funding`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          id: selectedFunding.id,
          action: 'hold',
          holdReason: holdData.customNotes ? `${holdData.holdReason} - ${holdData.customNotes}` : holdData.holdReason,
          holdStartDate: holdData.holdStartDate,
          holdEndDate: holdData.holdEndDate || null
        })
      });
      if (res.ok) {
        await fetchRows();
        setShowHoldModal(false);
        if (onNotification) {
          onNotification({
            show: true,
            message: `Payment placed on hold (${holdData.holdReason}). Finances & 52-week ledger updated in real time.`,
            type: 'success'
          });
        }
      }
    } catch (e) {
      console.error(e);
    } finally {
      setSaving(false);
    }
  };

  // Action: Resume Payment
  const openResumeModal = (row) => {
    setSelectedFunding(row);
    setResumeData({
      resumeDate: new Date().toISOString().split('T')[0]
    });
    setShowResumeModal(true);
  };

  const submitResumePayment = async () => {
    if (!selectedFunding) return;
    setSaving(true);
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`/api/service-seekers/${serviceSeekerId}/funding`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          id: selectedFunding.id,
          action: 'resume',
          resumeDate: resumeData.resumeDate
        })
      });
      if (res.ok) {
        await fetchRows();
        setShowResumeModal(false);
        if (onNotification) {
          onNotification({
            show: true,
            message: 'Payment resumed. Finances and weekly ledger restored to live calculations in real time.',
            type: 'success'
          });
        }
      }
    } catch (e) {
      console.error(e);
    } finally {
      setSaving(false);
    }
  };

  // Action: Stop Payment & Add New (Change in Funded Hours)
  const openStopAndNewModal = (row) => {
    setSelectedFunding(row);
    const todayStr = new Date().toISOString().split('T')[0];
    setStopAndNewData({
      stopDate: todayStr,
      newStartDate: todayStr,
      newFundingSourceId: row.fundingSourceId?.toString() || (sources[0]?.id || ''),
      newHourlyRate: row.hourlyRate?.toString() || '',
      newHoursPerDay: row.hoursPerDay?.toString() || '',
      newHasSleepingNight: Boolean(row.hasSleepingNight),
      newSleepingNightRate: row.sleepingNightRate?.toString() || '',
      newContractNumber: row.contractNumber || '',
      newCostNotes: 'Change in funded hours'
    });
    setShowStopAndNewModal(true);
  };

  const submitStopAndNew = async () => {
    if (!selectedFunding) return;
    setSaving(true);
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`/api/service-seekers/${serviceSeekerId}/funding`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          id: selectedFunding.id,
          action: 'stop_and_new',
          ...stopAndNewData,
          retrospective: true
        })
      });
      if (res.ok) {
        await fetchRows();
        setShowStopAndNewModal(false);
        if (onNotification) {
          onNotification({
            show: true,
            message: 'Previous payment schedule stopped and new funded hours activated in finances in real time.',
            type: 'success'
          });
        }
      }
    } catch (e) {
      console.error(e);
    } finally {
      setSaving(false);
    }
  };

  // Action: Direct Manual Sync
  const handleManualSync = async () => {
    setSyncing(true);
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`/api/service-seekers/${serviceSeekerId}/funding`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ action: 'sync', retrospective: true })
      });
      if (res.ok) {
        await fetchRows();
        if (onNotification) {
          onNotification({
            show: true,
            message: 'Finances & 52-week ledger successfully synchronized with Care Plan funding (real-time & retrospective).',
            type: 'success'
          });
        }
      }
    } catch (e) {
      console.error(e);
    } finally {
      setSyncing(false);
    }
  };

  const addSource = async () => {
    try {
      const res = await fetch('/api/funding-sources', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newSource)
      });
      const data = await res.json();
      if (data.success) {
        setNewSource({ name: '', organisation: '', contact: '', email: '', address: '' });
        await fetchSources();
      }
    } catch (e) {
      console.error(e);
    }
  };

  const deleteSource = async (id) => {
    try {
      await fetch(`/api/funding-sources?id=${id}`, { method: 'DELETE' });
      await fetchSources();
    } catch (e) {
      console.error(e);
    }
  };

  // Calculate live modal values
  const modalHours = parseFloat(formData.hoursPerDay) || 0;
  const modalRate = parseFloat(formData.hourlyRate) || 0;
  const modalSleepRate = formData.hasSleepingNight ? (parseFloat(formData.sleepingNightRate) || 0) : 0;
  const modalDailyTotal = (modalHours * modalRate) + modalSleepRate;
  const modalWeeklyTotal = modalDailyTotal * 7;
  const modalAnnualTotal = modalWeeklyTotal * 52;

  // Active / Current Funding Summary
  const activeFunding = rows.find(r => r.status === 'ACTIVE' || r.status === 'ON_HOLD') || rows[0];

  return (
    <div className="bg-white rounded-xl shadow-lg border border-gray-200 overflow-hidden mb-8 border-t-4 border-[#224fa6]">
      {/* Blue Header */}
      <div className="bg-gradient-to-r from-[#224fa6] to-[#3270e9] text-white px-6 py-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center space-x-2">
            <h2 className="text-xl font-bold">Funding & Funded Care Hours</h2>
            {activeFunding && (
              <span className={`text-xs px-2.5 py-0.5 rounded-full font-bold ${
                activeFunding.status === 'ON_HOLD' ? 'bg-amber-400 text-amber-950 animate-pulse' :
                activeFunding.status === 'STOPPED' ? 'bg-gray-200 text-gray-800' :
                'bg-emerald-400 text-emerald-950'
              }`}>
                {activeFunding.status === 'ON_HOLD' ? '⏸ Payment On Hold' :
                 activeFunding.status === 'STOPPED' ? '⏹ Stopped' : '▶ Active & Live'}
              </span>
            )}
          </div>
          <p className="text-xs text-blue-100 mt-0.5">
            Hourly rates, hours per day, sleeping night shifts & real-time link to Service User Finances
          </p>
        </div>

        <div className="flex items-center space-x-2">
          <button
            type="button"
            onClick={handleManualSync}
            disabled={syncing}
            className="px-3 py-1.5 bg-white/20 hover:bg-white/30 text-white rounded-lg text-xs font-semibold backdrop-blur-sm transition-all flex items-center space-x-1.5 cursor-pointer disabled:opacity-50"
            title="Recalculate finances & 52-week ledger in real time and retrospectively"
          >
            <span>{syncing ? 'Syncing...' : '⚡ Sync Finances'}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowLedgerModal(true)}
            className="px-3 py-1.5 bg-white text-[#224fa6] hover:bg-blue-50 rounded-lg text-xs font-bold transition-all shadow-sm cursor-pointer"
          >
            📊 View 52-Week Ledger
          </button>
        </div>
      </div>

      <div className="p-6">
        {/* Real-time Finance Integration Notice Banner */}
        {activeFunding && (
          <div className={`p-4 rounded-xl border mb-6 flex flex-wrap items-center justify-between gap-4 ${
            activeFunding.status === 'ON_HOLD' ? 'bg-amber-50 border-amber-200 text-amber-900' :
            'bg-blue-50/70 border-blue-200 text-blue-900'
          }`}>
            <div className="flex items-start space-x-3">
              <span className="text-2xl mt-0.5">
                {activeFunding.status === 'ON_HOLD' ? '⏸' : '🔄'}
              </span>
              <div>
                <p className="font-bold text-sm">
                  {activeFunding.status === 'ON_HOLD'
                    ? `Payment Currently On Hold: ${activeFunding.holdReason || 'Hospital Admission'}`
                    : 'Real-Time Finance Sheet & 52-Week Ledger Active'}
                </p>
                <p className="text-xs mt-0.5 opacity-90">
                  {activeFunding.status === 'ON_HOLD'
                    ? `Payment was held starting ${formatDate(activeFunding.holdStartDate)}. Support charge is zeroed in the 52-week finances ledger.`
                    : `Care plan funding feeds ${(activeFunding.hoursPerDay || 0)} hrs/day @ ${formatCurrency(activeFunding.hourlyRate)}/hr ${activeFunding.hasSleepingNight ? `+ ${formatCurrency(activeFunding.sleepingNightRate)}/sleeping night` : ''} directly into Service User Finances.`}
                </p>
              </div>
            </div>

            <div className="flex items-center space-x-2">
              {activeFunding.status === 'ACTIVE' && (
                <button
                  type="button"
                  onClick={() => openHoldModal(activeFunding)}
                  className="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-xs font-bold shadow-sm transition-all cursor-pointer flex items-center space-x-1"
                >
                  <span>⏸ Hold Payment (Hospital)</span>
                </button>
              )}

              {activeFunding.status === 'ON_HOLD' && (
                <button
                  type="button"
                  onClick={() => openResumeModal(activeFunding)}
                  className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold shadow-sm transition-all cursor-pointer flex items-center space-x-1"
                >
                  <span>▶ Resume Payment</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => openStopAndNewModal(activeFunding)}
                className="px-3 py-1.5 bg-[#224fa6] hover:bg-[#1a3d85] text-white rounded-lg text-xs font-bold shadow-sm transition-all cursor-pointer flex items-center space-x-1"
              >
                <span>🔄 Change Hours (Stop & Add New)</span>
              </button>
            </div>
          </div>
        )}

        {loading ? (
          <div className="text-center py-8 text-gray-500">Loading funding details...</div>
        ) : rows.length === 0 ? (
          <div className="text-center py-12 border-2 border-dashed border-gray-200 rounded-xl bg-gray-50/50">
            <span className="text-3xl block mb-2">📋</span>
            <p className="text-base font-bold text-gray-800 mb-1">No funding schedules added yet</p>
            <p className="text-xs text-gray-500 max-w-md mx-auto mb-4">
              Add how much per hour, hours per day, and sleeping night rates to feed straight into service user finances in real time.
            </p>
            <button
              type="button"
              onClick={openAdd}
              className="px-4 py-2 bg-gradient-to-r from-[#224fa6] to-[#3270e9] text-white rounded-lg hover:from-[#1a3d85] hover:to-[#2859c7] text-xs font-bold shadow-md cursor-pointer"
            >
              + Add Funding Schedule
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-gray-200">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-200 text-xs font-bold text-gray-600 uppercase tracking-wider">
                  <th className="py-3 px-4">Funding Source</th>
                  <th className="py-3 px-4">Rate (£/hr)</th>
                  <th className="py-3 px-4">Hours / Day</th>
                  <th className="py-3 px-4">Sleeping Night</th>
                  <th className="py-3 px-4">Weekly Value</th>
                  <th className="py-3 px-4">Schedule Period</th>
                  <th className="py-3 px-4">Payment Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 text-xs">
                {rows.map((r, idx) => {
                  const h = parseFloat(r.hoursPerDay) || 0;
                  const rate = parseFloat(r.hourlyRate) || 0;
                  const sleepRate = r.hasSleepingNight ? (parseFloat(r.sleepingNightRate) || 0) : 0;
                  const dailyTotal = (h * rate) + sleepRate;
                  const weeklyTotal = dailyTotal * 7;

                  return (
                    <tr key={r.id} className={`${idx % 2 === 0 ? 'bg-white' : 'bg-gray-50/50'} hover:bg-blue-50/40 transition-colors`}>
                      <td className="py-3.5 px-4 font-semibold text-gray-900">
                        <div className="flex flex-col">
                          <span>{r.fundingSource?.name || 'Local Authority'}</span>
                          {r.contractNumber && (
                            <span className="text-[10px] text-gray-500 font-mono">Contract: {r.contractNumber}</span>
                          )}
                          {r.typeOfService && (
                            <span className="text-[10px] text-gray-400">{r.typeOfService}</span>
                          )}
                        </div>
                      </td>

                      <td className="py-3.5 px-4 font-bold text-gray-900 font-mono">
                        {formatCurrency(r.hourlyRate)}/hr
                      </td>

                      <td className="py-3.5 px-4 font-medium text-gray-800">
                        {r.hoursPerDay !== null ? `${r.hoursPerDay} hrs/day` : '—'}
                      </td>

                      <td className="py-3.5 px-4">
                        {r.hasSleepingNight ? (
                          <div className="flex flex-col">
                            <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200 w-max">
                              Yes ({formatCurrency(r.sleepingNightRate)}/sh)
                            </span>
                          </div>
                        ) : (
                          <span className="text-gray-400">None</span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 font-bold text-[#224fa6] font-mono text-sm">
                        {formatCurrency(weeklyTotal)}/wk
                        <span className="block text-[10px] font-normal text-gray-400">
                          {formatCurrency(dailyTotal)}/day
                        </span>
                      </td>

                      <td className="py-3.5 px-4 text-gray-600">
                        <div className="flex flex-col">
                          <span>From: {formatDate(r.startDate || r.createdAt)}</span>
                          {r.endDate ? (
                            <span className="text-rose-600 font-medium">To: {formatDate(r.endDate)}</span>
                          ) : (
                            <span className="text-emerald-700 font-medium">Ongoing (Current)</span>
                          )}
                        </div>
                      </td>

                      <td className="py-3.5 px-4">
                        {r.status === 'ON_HOLD' ? (
                          <div className="flex flex-col">
                            <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-300 w-max">
                              ⏸ On Hold
                            </span>
                            <span className="text-[10px] text-amber-900 font-medium mt-0.5">
                              {r.holdReason || 'Hospital Admission'}
                            </span>
                          </div>
                        ) : r.status === 'STOPPED' ? (
                          <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold bg-gray-100 text-gray-600 border border-gray-300">
                            ⏹ Stopped
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold bg-green-50 text-green-700 border border-green-200">
                            ▶ Active & Live
                          </span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end space-x-2">
                          {r.status === 'ACTIVE' && (
                            <button
                              type="button"
                              onClick={() => openHoldModal(r)}
                              className="px-2 py-1 bg-amber-50 text-amber-700 hover:bg-amber-100 rounded text-xs font-semibold border border-amber-200 cursor-pointer"
                              title="Hold Payment (Hospital Admission)"
                            >
                              Hold
                            </button>
                          )}

                          {r.status === 'ON_HOLD' && (
                            <button
                              type="button"
                              onClick={() => openResumeModal(r)}
                              className="px-2 py-1 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 rounded text-xs font-semibold border border-emerald-200 cursor-pointer"
                              title="Resume Live Payment"
                            >
                              Resume
                            </button>
                          )}

                          {r.status !== 'STOPPED' && (
                            <button
                              type="button"
                              onClick={() => openStopAndNewModal(r)}
                              className="px-2 py-1 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 rounded text-xs font-semibold border border-indigo-200 cursor-pointer"
                              title="Change Hours (Stop & Add New)"
                            >
                              Change Hours
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => openEdit(r)}
                            className="text-[#224fa6] hover:text-[#1a3d85] font-semibold cursor-pointer"
                          >
                            Edit
                          </button>

                          <button
                            type="button"
                            onClick={() => deleteRow(r.id)}
                            className="text-red-600 hover:text-red-800 font-semibold cursor-pointer"
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 pt-2">
          <div className="flex items-center space-x-2 text-xs text-gray-500">
            <span>ℹ️ Changes to funded hours and rates instantly update the 52-week finances ledger and P&L.</span>
          </div>

          <div className="flex items-center space-x-3">
            <button
              type="button"
              onClick={() => setShowManageSources(true)}
              className="px-3 py-2 border border-gray-300 rounded-lg text-xs font-semibold text-gray-700 hover:bg-gray-50 transition-all cursor-pointer"
            >
              ⚙️ Manage Funding Sources
            </button>

            <button
              type="button"
              onClick={openAdd}
              className="flex items-center space-x-1.5 px-4 py-2 bg-gradient-to-r from-[#224fa6] to-[#3270e9] text-white rounded-lg hover:from-[#1a3d85] hover:to-[#2859c7] transition-all shadow-md font-bold text-xs cursor-pointer"
            >
              <span>+ Add Funding Schedule</span>
            </button>
          </div>
        </div>
      </div>

      {/* MODAL 1: ADD / EDIT FUNDING */}
      {showModal && (
        <div className="fixed inset-0 backdrop-blur-md bg-black/40 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-hidden flex flex-col animate-in fade-in zoom-in-95">
            <div className="bg-gradient-to-r from-[#224fa6] to-[#3270e9] text-white p-5 flex items-center justify-between">
              <div>
                <h3 className="text-lg font-bold">
                  {editingId ? 'Edit Funding Schedule' : 'Add Funded Care Hours & Rates'}
                </h3>
                <p className="text-xs text-blue-100">Set care hours, rates and real-time finance links</p>
              </div>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="text-white/80 hover:text-white text-2xl leading-none cursor-pointer"
              >
                ×
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-5">
              {/* Live Rate Summary Card */}
              <div className="p-4 bg-gradient-to-r from-blue-50 to-indigo-50 rounded-xl border border-blue-200">
                <span className="text-[10px] uppercase font-bold text-blue-800 tracking-wider block mb-1">
                  Live Funding Calculation Preview
                </span>
                <div className="grid grid-cols-3 gap-3 text-center">
                  <div className="bg-white p-2.5 rounded-lg border border-blue-100 shadow-sm">
                    <span className="text-[10px] text-gray-500 block">Daily Total</span>
                    <span className="text-base font-bold text-gray-900 font-mono">
                      {formatCurrency(modalDailyTotal)}
                    </span>
                  </div>
                  <div className="bg-white p-2.5 rounded-lg border border-blue-100 shadow-sm">
                    <span className="text-[10px] text-gray-500 block">Weekly Total</span>
                    <span className="text-base font-bold text-[#224fa6] font-mono">
                      {formatCurrency(modalWeeklyTotal)}
                    </span>
                  </div>
                  <div className="bg-white p-2.5 rounded-lg border border-blue-100 shadow-sm">
                    <span className="text-[10px] text-gray-500 block">Annualised</span>
                    <span className="text-base font-bold text-emerald-700 font-mono">
                      {formatCurrency(modalAnnualTotal)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Funding Source & Schedule Start */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">Funding Source / Local Authority *</label>
                  <select
                    value={formData.fundingSourceId}
                    onChange={(e) => setFormData({ ...formData, fundingSourceId: e.target.value })}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm text-gray-900 font-medium"
                    required
                  >
                    <option value="">Please Select</option>
                    {sources.map((s) => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">Schedule Start Date *</label>
                  <input
                    type="date"
                    value={formData.startDate}
                    onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm text-gray-900"
                    required
                  />
                </div>
              </div>

              {/* Rates & Hours */}
              <div className="p-4 bg-gray-50 rounded-xl border border-gray-200 space-y-4">
                <h4 className="text-xs font-bold text-gray-900 uppercase tracking-wider">Funded Support Hours & Rates</h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">How Much Per Hour (£/hr) *</label>
                    <div className="relative">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 font-bold">£</span>
                      <input
                        type="number"
                        step="0.01"
                        value={formData.hourlyRate}
                        onChange={(e) => setFormData({ ...formData, hourlyRate: e.target.value })}
                        className="w-full pl-7 pr-3 py-2 border border-gray-300 rounded-lg text-sm text-gray-900 font-mono font-bold"
                        placeholder="22.50"
                        required
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">How Many Hours Per Day (hrs/day) *</label>
                    <input
                      type="number"
                      step="0.25"
                      value={formData.hoursPerDay}
                      onChange={(e) => setFormData({ ...formData, hoursPerDay: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm text-gray-900 font-mono font-bold"
                      placeholder="4.0"
                      required
                    />
                  </div>
                </div>

                {/* Sleeping Night Shift Toggle & Rate */}
                <div className="pt-2 border-t border-gray-200 space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs font-bold text-gray-900">Include Sleeping Night Shift (SN)</p>
                      <p className="text-[11px] text-gray-500">Check if care package includes overnight sleeping support</p>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input
                        type="checkbox"
                        checked={formData.hasSleepingNight}
                        onChange={(e) => setFormData({ ...formData, hasSleepingNight: e.target.checked })}
                        className="sr-only peer"
                      />
                      <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#224fa6]"></div>
                    </label>
                  </div>

                  {formData.hasSleepingNight && (
                    <div className="max-w-xs animate-in fade-in">
                      <label className="block text-xs font-semibold text-indigo-900 mb-1">
                        How Much Per Sleeping Night Shift (£/shift) *
                      </label>
                      <div className="relative">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 font-bold">£</span>
                        <input
                          type="number"
                          step="0.01"
                          value={formData.sleepingNightRate}
                          onChange={(e) => setFormData({ ...formData, sleepingNightRate: e.target.value })}
                          className="w-full pl-7 pr-3 py-2 border border-indigo-200 rounded-lg text-sm text-gray-900 font-mono font-bold bg-indigo-50/40"
                          placeholder="80.00"
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Contract / Reference Details */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Contract / PO Number</label>
                  <input
                    type="text"
                    value={formData.contractNumber}
                    onChange={(e) => setFormData({ ...formData, contractNumber: e.target.value })}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm text-gray-900 font-mono"
                    placeholder="e.g. CE-2026-998"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Type of Service</label>
                  <input
                    type="text"
                    value={formData.typeOfService}
                    onChange={(e) => setFormData({ ...formData, typeOfService: e.target.value })}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm text-gray-900"
                    placeholder="Supported Living Care"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Funder Notes & Allocation Details</label>
                <textarea
                  value={formData.costNotes}
                  onChange={(e) => setFormData({ ...formData, costNotes: e.target.value })}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm text-gray-900"
                  rows={2}
                  placeholder="Notes regarding agreed hours, assessment review date, etc."
                />
              </div>

              {/* Real-time Link & Retrospective Options */}
              <div className="p-3.5 bg-blue-50/70 rounded-xl border border-blue-200 text-xs space-y-2">
                <div className="flex items-center space-x-2">
                  <input
                    type="checkbox"
                    id="syncFinancesCheckbox"
                    checked={formData.syncFinances}
                    onChange={(e) => setFormData({ ...formData, syncFinances: e.target.checked })}
                    className="w-4 h-4 text-[#224fa6] rounded"
                  />
                  <label htmlFor="syncFinancesCheckbox" className="font-bold text-blue-950 cursor-pointer">
                    Feed directly into Service User Finances in real time
                  </label>
                </div>
                <div className="flex items-center space-x-2 pl-6">
                  <input
                    type="checkbox"
                    id="retrospectiveCheckbox"
                    checked={formData.retrospective}
                    onChange={(e) => setFormData({ ...formData, retrospective: e.target.checked })}
                    className="w-4 h-4 text-[#224fa6] rounded"
                  />
                  <label htmlFor="retrospectiveCheckbox" className="text-blue-900 cursor-pointer">
                    Apply retrospectively across weekly finance sheet if need be
                  </label>
                </div>
              </div>
            </div>

            <div className="p-5 border-t border-gray-200 flex justify-end space-x-3 bg-gray-50">
              <button
                type="button"
                onClick={() => setShowModal(false)}
                disabled={saving}
                className="px-5 py-2 rounded-lg border border-gray-300 text-gray-700 bg-white hover:bg-gray-50 font-medium text-xs cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={saveRow}
                disabled={saving || !formData.fundingSourceId || !formData.hourlyRate || !formData.hoursPerDay}
                className="px-6 py-2 rounded-lg bg-gradient-to-r from-[#224fa6] to-[#3270e9] text-white font-bold text-xs hover:from-[#1a3d85] hover:to-[#2859c7] transition-all shadow-md disabled:opacity-50 cursor-pointer"
              >
                {saving ? 'Saving...' : editingId ? 'Update & Sync Finances' : 'Save & Link to Finances'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 2: HOLD PAYMENT (e.g. Hospital Admission) */}
      {showHoldModal && selectedFunding && (
        <div className="fixed inset-0 backdrop-blur-md bg-black/40 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden animate-in fade-in zoom-in-95">
            <div className="bg-amber-600 text-white p-5 flex items-center justify-between">
              <div>
                <h3 className="text-lg font-bold">⏸ Hold Payment</h3>
                <p className="text-xs text-amber-100">Suspend funding payments in finances during temporary absence</p>
              </div>
              <button type="button" onClick={() => setShowHoldModal(false)} className="text-white text-2xl leading-none cursor-pointer">×</button>
            </div>

            <div className="p-6 space-y-4 text-xs">
              <div className="p-3 bg-amber-50 rounded-xl border border-amber-200 text-amber-900">
                <p className="font-bold">Hospital Admission / Absence Policy Notice:</p>
                <p className="mt-1">
                  Holding payment will set support due to <strong>£0.00</strong> in the Service User&apos;s 52-week finances ledger from the hold date, preventing incorrect billing in real time.
                </p>
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">Reason for Hold *</label>
                <select
                  value={holdData.holdReason}
                  onChange={(e) => setHoldData({ ...holdData, holdReason: e.target.value })}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm text-gray-900 font-semibold"
                >
                  <option value="Hospital Admission">Hospital Admission</option>
                  <option value="Temporary Absence / Leave">Temporary Absence / Leave</option>
                  <option value="Family Visit / Respite">Family Visit / Respite</option>
                  <option value="Funding Dispute / Review">Funding Dispute / Review</option>
                  <option value="Other">Other</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Hold Start Date *</label>
                  <input
                    type="date"
                    value={holdData.holdStartDate}
                    onChange={(e) => setHoldData({ ...holdData, holdStartDate: e.target.value })}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm text-gray-900"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">Expected Return Date</label>
                  <input
                    type="date"
                    value={holdData.holdEndDate}
                    onChange={(e) => setHoldData({ ...holdData, holdEndDate: e.target.value })}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm text-gray-900"
                    placeholder="Optional"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Admission Details / Notes</label>
                <textarea
                  value={holdData.customNotes}
                  onChange={(e) => setHoldData({ ...holdData, customNotes: e.target.value })}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm text-gray-900"
                  rows={2}
                  placeholder="e.g. Admitted to Leighton Hospital, Ward 4"
                />
              </div>
            </div>

            <div className="p-4 bg-gray-50 border-t border-gray-200 flex justify-end space-x-3">
              <button
                type="button"
                onClick={() => setShowHoldModal(false)}
                className="px-4 py-2 border rounded-lg text-xs font-medium text-gray-700 bg-white"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={submitHoldPayment}
                disabled={saving}
                className="px-5 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-xs font-bold transition-all shadow-md disabled:opacity-50 cursor-pointer"
              >
                {saving ? 'Holding...' : 'Confirm Hold in Finances'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 3: RESUME PAYMENT */}
      {showResumeModal && selectedFunding && (
        <div className="fixed inset-0 backdrop-blur-md bg-black/40 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden animate-in fade-in zoom-in-95">
            <div className="bg-emerald-600 text-white p-5 flex items-center justify-between">
              <div>
                <h3 className="text-lg font-bold">▶ Resume Funding Payment</h3>
                <p className="text-xs text-emerald-100">Restore normal care billing in finances sheet</p>
              </div>
              <button type="button" onClick={() => setShowResumeModal(false)} className="text-white text-2xl leading-none cursor-pointer">×</button>
            </div>

            <div className="p-6 space-y-4 text-xs">
              <p className="text-gray-700">
                Service user has returned or absence ended. This will resume weekly support calculations (<strong>{selectedFunding.hoursPerDay} hrs/day @ {formatCurrency(selectedFunding.hourlyRate)}/hr</strong>) in the 52-week finances ledger in real time.
              </p>

              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">Payment Resume Date *</label>
                <input
                  type="date"
                  value={resumeData.resumeDate}
                  onChange={(e) => setResumeData({ ...resumeData, resumeDate: e.target.value })}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm text-gray-900 font-semibold"
                  required
                />
              </div>
            </div>

            <div className="p-4 bg-gray-50 border-t border-gray-200 flex justify-end space-x-3">
              <button
                type="button"
                onClick={() => setShowResumeModal(false)}
                className="px-4 py-2 border rounded-lg text-xs font-medium text-gray-700 bg-white"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={submitResumePayment}
                disabled={saving}
                className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold transition-all shadow-md disabled:opacity-50 cursor-pointer"
              >
                {saving ? 'Resuming...' : 'Confirm Resume in Finances'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 4: STOP & ADD NEW (CHANGE IN FUNDED HOURS) */}
      {showStopAndNewModal && selectedFunding && (
        <div className="fixed inset-0 backdrop-blur-md bg-black/40 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-hidden flex flex-col animate-in fade-in zoom-in-95">
            <div className="bg-gradient-to-r from-indigo-700 to-[#224fa6] text-white p-5 flex items-center justify-between">
              <div>
                <h3 className="text-lg font-bold">🔄 Change Funded Hours (Stop & Add New)</h3>
                <p className="text-xs text-indigo-100">End current schedule and activate new hours/rates in finances</p>
              </div>
              <button type="button" onClick={() => setShowStopAndNewModal(false)} className="text-white text-2xl leading-none cursor-pointer">×</button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-4 text-xs">
              <div className="p-3 bg-indigo-50/70 rounded-xl border border-indigo-200 text-indigo-950">
                <span className="font-bold block mb-1">Current Active Schedule (To be Ended):</span>
                <p>
                  {selectedFunding.fundingSource?.name} • {selectedFunding.hoursPerDay} hrs/day @ {formatCurrency(selectedFunding.hourlyRate)}/hr
                  {selectedFunding.hasSleepingNight ? ` • Sleeping Night: ${formatCurrency(selectedFunding.sleepingNightRate)}/shift` : ''}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">End Date for Current Schedule *</label>
                  <input
                    type="date"
                    value={stopAndNewData.stopDate}
                    onChange={(e) => setStopAndNewData({ ...stopAndNewData, stopDate: e.target.value })}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm text-gray-900"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">Start Date for New Schedule *</label>
                  <input
                    type="date"
                    value={stopAndNewData.newStartDate}
                    onChange={(e) => setStopAndNewData({ ...stopAndNewData, newStartDate: e.target.value })}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm text-gray-900"
                    required
                  />
                </div>
              </div>

              {/* New Hours & Rates */}
              <div className="p-4 bg-gray-50 rounded-xl border border-gray-200 space-y-3">
                <h4 className="font-bold text-gray-900 uppercase tracking-wider text-[11px]">New Funded Hours & Rates</h4>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">New Hourly Rate (£/hr) *</label>
                    <input
                      type="number"
                      step="0.01"
                      value={stopAndNewData.newHourlyRate}
                      onChange={(e) => setStopAndNewData({ ...stopAndNewData, newHourlyRate: e.target.value })}
                      className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm font-mono font-bold"
                      placeholder="e.g. 25.00"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">New Hours Per Day *</label>
                    <input
                      type="number"
                      step="0.25"
                      value={stopAndNewData.newHoursPerDay}
                      onChange={(e) => setStopAndNewData({ ...stopAndNewData, newHoursPerDay: e.target.value })}
                      className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm font-mono font-bold"
                      placeholder="e.g. 6.0"
                      required
                    />
                  </div>
                </div>

                {/* Sleeping night on new schedule */}
                <div className="pt-2 border-t border-gray-200 flex items-center justify-between">
                  <div>
                    <p className="font-semibold text-gray-900">Include Sleeping Night Shift</p>
                    <p className="text-[10px] text-gray-500">Overnight sleeping support shift</p>
                  </div>
                  <input
                    type="checkbox"
                    checked={stopAndNewData.newHasSleepingNight}
                    onChange={(e) => setStopAndNewData({ ...stopAndNewData, newHasSleepingNight: e.target.checked })}
                    className="w-5 h-5 text-[#224fa6] rounded"
                  />
                </div>

                {stopAndNewData.newHasSleepingNight && (
                  <div className="max-w-xs">
                    <label className="block text-xs font-semibold text-gray-700 mb-1">New Sleeping Night Shift Rate (£)</label>
                    <input
                      type="number"
                      step="0.01"
                      value={stopAndNewData.newSleepingNightRate}
                      onChange={(e) => setStopAndNewData({ ...stopAndNewData, newSleepingNightRate: e.target.value })}
                      className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm font-mono font-bold"
                      placeholder="85.00"
                    />
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Reason for Hours Change</label>
                <textarea
                  value={stopAndNewData.newCostNotes}
                  onChange={(e) => setStopAndNewData({ ...stopAndNewData, newCostNotes: e.target.value })}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                  rows={2}
                />
              </div>

              <div className="p-3 bg-emerald-50 rounded-xl border border-emerald-200 text-emerald-950 font-medium">
                ✓ Once saved, the new hours will immediately update the Service User Finances profile and weekly ledger retrospectively and in real time.
              </div>
            </div>

            <div className="p-4 bg-gray-50 border-t border-gray-200 flex justify-end space-x-3">
              <button
                type="button"
                onClick={() => setShowStopAndNewModal(false)}
                className="px-4 py-2 border rounded-lg text-xs font-medium text-gray-700 bg-white"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={submitStopAndNew}
                disabled={saving || !stopAndNewData.newHourlyRate || !stopAndNewData.newHoursPerDay}
                className="px-5 py-2 bg-[#224fa6] hover:bg-[#1a3d85] text-white rounded-lg text-xs font-bold transition-all shadow-md disabled:opacity-50 cursor-pointer"
              >
                {saving ? 'Activating...' : 'Activate New Hours in Finances'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MANAGE SOURCES MODAL */}
      {showManageSources && (
        <div className="fixed inset-0 backdrop-blur-md bg-black/40 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-xl max-h-[90vh] overflow-hidden flex flex-col">
            <div className="bg-gradient-to-r from-[#224fa6] to-[#3270e9] text-white p-5 flex items-center justify-between">
              <h3 className="text-lg font-bold">Manage Funding Sources</h3>
              <button type="button" onClick={() => setShowManageSources(false)} className="text-white text-2xl leading-none cursor-pointer">×</button>
            </div>
            <div className="flex-1 overflow-y-auto p-6 space-y-4">
              <div className="space-y-2">
                {sources.map(s => (
                  <div key={s.id} className="border border-gray-200 rounded-lg px-3 py-2 flex items-center justify-between bg-gray-50/50">
                    <span className="font-semibold text-xs text-gray-900">{s.name}</span>
                    <button type="button" onClick={() => deleteSource(s.id)} className="text-red-600 hover:text-red-800 text-xs font-bold cursor-pointer">Delete</button>
                  </div>
                ))}
              </div>

              <div className="pt-4 border-t border-gray-200 space-y-2">
                <h5 className="text-xs font-bold text-gray-700">Add New Funding Source</h5>
                <div className="flex space-x-2">
                  <input
                    type="text"
                    value={newSource.name}
                    onChange={(e) => setNewSource({ ...newSource, name: e.target.value })}
                    className="flex-1 border border-gray-300 rounded-lg px-3 py-2 text-xs"
                    placeholder="e.g. Manchester City Council"
                  />
                  <button
                    type="button"
                    onClick={addSource}
                    disabled={!newSource.name.trim()}
                    className="px-4 py-2 bg-[#224fa6] text-white rounded-lg text-xs font-bold disabled:opacity-50 cursor-pointer"
                  >
                    Add
                  </button>
                </div>
              </div>
            </div>
            <div className="p-4 bg-gray-50 border-t border-gray-200 flex justify-end">
              <button
                type="button"
                onClick={() => setShowManageSources(false)}
                className="px-4 py-2 bg-gray-200 hover:bg-gray-300 rounded-lg text-xs font-bold text-gray-800 cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 52-WEEK LEDGER MODAL */}
      {showLedgerModal && (
        <ServiceUserLedgerModal
          serviceSeekerId={serviceSeekerId}
          serviceUserName="Service User"
          isOpen={showLedgerModal}
          onClose={() => {
            setShowLedgerModal(false);
            fetchRows();
          }}
          onNotification={onNotification}
        />
      )}
    </div>
  );
}
