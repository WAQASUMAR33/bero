'use client';

import { useState, useEffect, useRef } from 'react';
import { 
  UserPlus, 
  Search, 
  Filter, 
  Upload, 
  FileText, 
  CheckCircle2, 
  AlertTriangle, 
  XCircle, 
  Clock, 
  Eye, 
  Download, 
  ArrowRight, 
  Archive, 
  RefreshCw, 
  Plus, 
  X, 
  ShieldCheck, 
  AlertCircle,
  FileCheck,
  FileCode,
  Building,
  UserCheck,
  Calendar,
  ExternalLink,
  ChevronDown,
  Trash2
} from 'lucide-react';
import { isManager } from '@/lib/permissions';

export default function OnboardingTracker({ currentUser, onViewStaff, onTransferred }) {
  const [candidates, setCandidates] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('ACTIVE'); // 'ACTIVE' | 'ONBOARDED' | 'ARCHIVED'
  const [searchTerm, setSearchTerm] = useState('');
  const [notification, setNotification] = useState({ show: false, message: '', type: 'success' });
  
  // Modals
  const [showAddModal, setShowAddModal] = useState(false);
  const [showDocModal, setShowDocModal] = useState(false);
  const [selectedCandidate, setSelectedCandidate] = useState(null);
  const [showArchiveModal, setShowArchiveModal] = useState(false);
  const [candidateToArchive, setCandidateToArchive] = useState(null);
  const [withdrawalReason, setWithdrawalReason] = useState('');
  const [showTransferModal, setShowTransferModal] = useState(false);
  const [candidateToTransfer, setCandidateToTransfer] = useState(null);
  const [isActionLoading, setIsActionLoading] = useState(false);

  // Form States
  const [newCandidate, setNewCandidate] = useState({
    name: '',
    email: '',
    phone: '',
    positionAppliedFor: 'Care Worker',
    dateApplied: new Date().toISOString().split('T')[0],
    targetStartDate: '',
    address: '',
    postalCode: '',
    notes: '',
  });

  const [transferRole, setTransferRole] = useState(2); // Care Worker default
  const [transferEmpNo, setTransferEmpNo] = useState('');

  // Document Upload State
  const [uploadCategory, setUploadCategory] = useState('APPLICATION_FORM');
  const [uploadTitle, setUploadTitle] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef(null);

  const isUserManager = isManager(currentUser);

  const showNotification = (message, type = 'success') => {
    setNotification({ show: true, message, type });
    setTimeout(() => {
      setNotification({ show: false, message: '', type: 'success' });
    }, 4500);
  };

  const fetchCandidates = async () => {
    setIsLoading(true);
    try {
      const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
      const headers = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const res = await fetch(`/api/staff-onboarding?status=ALL`, { headers });
      if (res.ok) {
        const json = await res.json();
        setCandidates(json.data || []);
      } else {
        showNotification('Failed to load onboarding records', 'error');
      }
    } catch (err) {
      console.error('Error fetching candidates:', err);
      showNotification('Network error loading onboarding candidates', 'error');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchCandidates();
  }, []);

  // Update a single candidate field/status inline
  const updateCandidateField = async (candidateId, fieldData) => {
    try {
      const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
      const headers = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const res = await fetch(`/api/staff-onboarding/${candidateId}`, {
        method: 'PUT',
        headers,
        body: JSON.stringify(fieldData),
      });

      if (res.ok) {
        const json = await res.json();
        setCandidates(prev => prev.map(c => c.id === candidateId ? json.data : c));
        if (selectedCandidate && selectedCandidate.id === candidateId) {
          setSelectedCandidate(json.data);
        }
        showNotification('Updated successfully', 'success');
      } else {
        const err = await res.json();
        showNotification(err.error || 'Failed to update field', 'error');
      }
    } catch (error) {
      console.error('Update error:', error);
      showNotification('Network error updating candidate', 'error');
    }
  };

  // Add Candidate
  const handleAddCandidate = async (e) => {
    e.preventDefault();
    if (!newCandidate.name || !newCandidate.positionAppliedFor || !newCandidate.dateApplied) {
      showNotification('Please fill in required fields.', 'error');
      return;
    }

    setIsActionLoading(true);
    try {
      const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
      const headers = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const res = await fetch('/api/staff-onboarding', {
        method: 'POST',
        headers,
        body: JSON.stringify(newCandidate),
      });

      if (res.ok) {
        const json = await res.json();
        setCandidates(prev => [json.data, ...prev]);
        setShowAddModal(false);
        setNewCandidate({
          name: '',
          email: '',
          phone: '',
          positionAppliedFor: 'Care Worker',
          dateApplied: new Date().toISOString().split('T')[0],
          targetStartDate: '',
          address: '',
          postalCode: '',
          notes: '',
        });
        showNotification('Candidate added to onboarding dashboard!', 'success');
      } else {
        const err = await res.json();
        showNotification(err.error || 'Failed to add candidate', 'error');
      }
    } catch (error) {
      console.error('Error adding candidate:', error);
      showNotification('Network error adding candidate', 'error');
    } finally {
      setIsActionLoading(false);
    }
  };

  // Archive / Withdraw Candidate
  const handleArchiveCandidate = async () => {
    if (!candidateToArchive) return;
    if (!withdrawalReason.trim()) {
      showNotification('Please enter a reason for withdrawal in the box.', 'error');
      return;
    }

    setIsActionLoading(true);
    try {
      const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
      const headers = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const res = await fetch(`/api/staff-onboarding/${candidateToArchive.id}`, {
        method: 'PUT',
        headers,
        body: JSON.stringify({
          status: 'ARCHIVED',
          withdrawalReason: withdrawalReason.trim(),
        }),
      });

      if (res.ok) {
        const json = await res.json();
        setCandidates(prev => prev.map(c => c.id === candidateToArchive.id ? json.data : c));
        setShowArchiveModal(false);
        setCandidateToArchive(null);
        setWithdrawalReason('');
        showNotification('Candidate moved to Archived tab with reason recorded.', 'success');
      } else {
        const err = await res.json();
        showNotification(err.error || 'Failed to archive candidate', 'error');
      }
    } catch (error) {
      console.error('Error archiving candidate:', error);
      showNotification('Network error archiving candidate', 'error');
    } finally {
      setIsActionLoading(false);
    }
  };

  // Complete Onboarding & Transfer to Staff Management
  const handleTransferToStaff = async () => {
    if (!candidateToTransfer) return;

    setIsActionLoading(true);
    try {
      const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
      const headers = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const res = await fetch(`/api/staff-onboarding/${candidateToTransfer.id}/transfer`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          roleId: transferRole,
          employeeNumber: transferEmpNo,
        }),
      });

      if (res.ok) {
        const json = await res.json();
        setCandidates(prev => prev.map(c => c.id === candidateToTransfer.id ? json.candidate : c));
        setShowTransferModal(false);
        setCandidateToTransfer(null);
        if (onTransferred) onTransferred(json.staffUser);
        showNotification(json.message || 'Successfully transferred to Staff Management!', 'success');
      } else {
        const err = await res.json();
        showNotification(err.error || 'Failed to transfer to staff management', 'error');
      }
    } catch (error) {
      console.error('Error transferring candidate:', error);
      showNotification('Network error transferring candidate', 'error');
    } finally {
      setIsActionLoading(false);
    }
  };

  // Upload Supporting Document
  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !selectedCandidate) return;

    setIsUploading(true);
    try {
      const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
      
      // Convert to base64 for /api/upload
      const reader = new FileReader();
      reader.onload = async () => {
        try {
          const base64Data = reader.result;
          
          // 1. Upload file
          const uploadRes = await fetch('/api/upload', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              ...(token ? { 'Authorization': `Bearer ${token}` } : {})
            },
            body: JSON.stringify({ file: base64Data }),
          });

          if (!uploadRes.ok) {
            const err = await uploadRes.json();
            showNotification(err.error || 'File upload failed', 'error');
            setIsUploading(false);
            return;
          }

          const uploadData = await uploadRes.json();

          // 2. Attach document to onboarding candidate
          const attachRes = await fetch(`/api/staff-onboarding/${selectedCandidate.id}/documents`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              ...(token ? { 'Authorization': `Bearer ${token}` } : {})
            },
            body: JSON.stringify({
              category: uploadCategory,
              title: uploadTitle.trim() || `${uploadCategory.replace(/_/g, ' ')} - ${file.name}`,
              fileUrl: uploadData.fileUrl,
              fileName: file.name,
              fileSize: `${(file.size / 1024).toFixed(1)} KB`,
              fileType: file.type,
            }),
          });

          if (attachRes.ok) {
            showNotification('Supporting document uploaded and attached!', 'success');
            setUploadTitle('');
            if (fileInputRef.current) fileInputRef.current.value = '';
            // Refresh
            const refreshed = await fetch(`/api/staff-onboarding/${selectedCandidate.id}`, {
              headers: token ? { 'Authorization': `Bearer ${token}` } : {}
            });
            if (refreshed.ok) {
              const rJson = await refreshed.json();
              setSelectedCandidate(rJson.data);
              setCandidates(prev => prev.map(c => c.id === selectedCandidate.id ? rJson.data : c));
            }
          } else {
            const aErr = await attachRes.json();
            showNotification(aErr.error || 'Failed to attach document', 'error');
          }
        } catch (err) {
          console.error('Upload error:', err);
          showNotification('Error processing upload', 'error');
        } finally {
          setIsUploading(false);
        }
      };
      reader.readAsDataURL(file);
    } catch (err) {
      console.error('File selection error:', err);
      setIsUploading(false);
    }
  };

  // Delete Document
  const handleDeleteDocument = async (docId) => {
    if (!selectedCandidate) return;
    try {
      const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
      const res = await fetch(`/api/staff-onboarding/${selectedCandidate.id}/documents/${docId}`, {
        method: 'DELETE',
        headers: token ? { 'Authorization': `Bearer ${token}` } : {},
      });
      if (res.ok) {
        showNotification('Document deleted', 'success');
        const refreshed = await fetch(`/api/staff-onboarding/${selectedCandidate.id}`, {
          headers: token ? { 'Authorization': `Bearer ${token}` } : {}
        });
        if (refreshed.ok) {
          const rJson = await refreshed.json();
          setSelectedCandidate(rJson.data);
          setCandidates(prev => prev.map(c => c.id === selectedCandidate.id ? rJson.data : c));
        }
      }
    } catch (e) {
      showNotification('Failed to delete document', 'error');
    }
  };

  // Filter candidates
  const filteredCandidates = candidates.filter(c => {
    const matchesTab = activeTab === 'ALL' || c.status === activeTab;
    const matchesSearch = !searchTerm.trim() || 
      c.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.positionAppliedFor.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (c.email && c.email.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (c.phone && c.phone.includes(searchTerm));
    return matchesTab && matchesSearch;
  });

  // Counts
  const activeCount = candidates.filter(c => c.status === 'ACTIVE').length;
  const onboardedCount = candidates.filter(c => c.status === 'ONBOARDED').length;
  const archivedCount = candidates.filter(c => c.status === 'ARCHIVED').length;

  // Status Pill Helper (Green / Amber / Red / Gray)
  const getStatusBadge = (status) => {
    const s = (status || 'PENDING').toUpperCase();
    if (['RECEIVED', 'PASSED', 'VERIFIED', 'ACCEPTED', 'CLEAR', 'YES', 'COMPLETE', 'COMPLETED', '2_RECEIVED', 'EXPLAINED', 'CITIZEN', 'SHARE_CODE_CHECKED'].includes(s)) {
      return {
        bg: 'bg-emerald-50 text-emerald-700 border-emerald-200 ring-emerald-500/20',
        dot: 'bg-emerald-500',
        label: s.replace(/_/g, ' ')
      };
    }
    if (['PENDING', 'IN_PROGRESS', 'SENT', 'SCHEDULED', '1_RECEIVED', 'REQUESTED', 'AMBER'].includes(s)) {
      return {
        bg: 'bg-amber-50 text-amber-700 border-amber-200 ring-amber-500/20',
        dot: 'bg-amber-500',
        label: s.replace(/_/g, ' ')
      };
    }
    if (['RED', 'FAILED', 'DECLINED', 'EXPIRED', 'GAPS_IDENTIFIED', 'MISSING'].includes(s)) {
      return {
        bg: 'bg-rose-50 text-rose-700 border-rose-200 ring-rose-500/20',
        dot: 'bg-rose-500',
        label: s.replace(/_/g, ' ')
      };
    }
    return {
      bg: 'bg-gray-50 text-gray-600 border-gray-200 ring-gray-500/10',
      dot: 'bg-gray-400',
      label: s.replace(/_/g, ' ')
    };
  };

  // Has amber or red check
  const hasAmberOrRed = (c) => {
    const statuses = [
      c.applicationFormStatus,
      c.cvStatus,
      c.interviewInviteStatus,
      c.interviewRecordsStatus,
      c.fullEmploymentHistoryStatus,
      c.gapsExplainedStatus,
      c.offerLetterStatus,
      c.idTypePhoto1Status,
      c.idTypePhoto2Status,
      c.idTypeAddress1Status,
      c.idTypeAddress2Status,
      c.idType3Status,
      c.idType4Status,
      c.copiesStatus,
      c.reference1Status,
      c.reference2Status,
      c.dbsStatus,
      c.rightToWorkStatus,
    ];
    return statuses.some(st => ['AMBER', 'RED', 'FAILED', 'DECLINED', 'EXPIRED', 'GAPS_IDENTIFIED', 'PENDING'].includes((st || '').toUpperCase()));
  };

  return (
    <div className="space-y-6">
      {/* ─────────────────────────────────────────────────────────────
          1. EXCEL BANNER (MATCHING THE ATTACHED SPREADSHEET EXACTLY)
         ───────────────────────────────────────────────────────────── */}
      <div className="bg-[#e8f5e9] border-2 border-[#a5d6a7] p-4 rounded-xl shadow-sm text-gray-900">
        <div className="flex items-start gap-3">
          <ShieldCheck className="w-6 h-6 text-[#2e7d32] shrink-0 mt-0.5" />
          <div className="text-xs sm:text-sm font-semibold leading-relaxed text-[#1b5e20]">
            <strong>Please ensure this dashboard is fully completed for each new starter before moving to the staff sheets.</strong>{' '}
            If any areas are <span className="inline-flex items-center px-1.5 py-0.5 rounded font-bold bg-amber-200 text-amber-900 border border-amber-300 mx-0.5">amber</span> or{' '}
            <span className="inline-flex items-center px-1.5 py-0.5 rounded font-bold bg-rose-200 text-rose-900 border border-rose-300 mx-0.5">red</span>, ensure that it has been addressed and a risk assessment completed if necessary.{' '}
            Should a person withdraw from the onboarding process, please move them onto the <span className="underline font-bold">archived tab</span>, with a reason in the last box.
          </div>
        </div>
      </div>

      {/* ─────────────────────────────────────────────────────────────
          2. METRIC SUMMARY CARDS
         ───────────────────────────────────────────────────────────── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Active Starters</span>
            <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center font-bold">
              <UserPlus className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 text-2xl font-black text-gray-900">{activeCount}</div>
          <div className="text-xs text-gray-500 mt-1">In recruitment & checks</div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Transferred to Staff</span>
            <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold">
              <UserCheck className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 text-2xl font-black text-emerald-700">{onboardedCount}</div>
          <div className="text-xs text-emerald-600 mt-1">Files moved to Staff Management</div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Attention Required</span>
            <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center font-bold">
              <AlertTriangle className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 text-2xl font-black text-amber-700">
            {candidates.filter(c => c.status === 'ACTIVE' && hasAmberOrRed(c) && !c.riskAssessmentCompleted).length}
          </div>
          <div className="text-xs text-amber-600 mt-1">Amber/Red pending risk assessment</div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Withdrawn / Archived</span>
            <div className="w-8 h-8 rounded-lg bg-gray-100 text-gray-600 flex items-center justify-center font-bold">
              <Archive className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-2 text-2xl font-black text-gray-700">{archivedCount}</div>
          <div className="text-xs text-gray-500 mt-1">With recorded reasons</div>
        </div>
      </div>

      {/* ─────────────────────────────────────────────────────────────
          3. MAIN CONTROLS, TABS & ADD NEW STARTER BUTTON
         ───────────────────────────────────────────────────────────── */}
      <div className="bg-white p-4 rounded-2xl border border-gray-200 shadow-sm space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          {/* Tabs */}
          <div className="flex items-center gap-1.5 p-1 bg-gray-100/90 rounded-xl w-fit">
            <button
              type="button"
              onClick={() => setActiveTab('ACTIVE')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-2 ${
                activeTab === 'ACTIVE'
                  ? 'bg-white text-gray-900 shadow-sm'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              <span>Active Onboarding</span>
              <span className="px-1.5 py-0.2 rounded-full text-[11px] bg-blue-100 text-blue-700">
                {activeCount}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('ONBOARDED')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-2 ${
                activeTab === 'ONBOARDED'
                  ? 'bg-white text-emerald-800 shadow-sm'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              <span>Onboarded to Staff</span>
              <span className="px-1.5 py-0.2 rounded-full text-[11px] bg-emerald-100 text-emerald-700">
                {onboardedCount}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('ARCHIVED')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-2 ${
                activeTab === 'ARCHIVED'
                  ? 'bg-white text-gray-900 shadow-sm'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              <span>Archived / Withdrawn</span>
              <span className="px-1.5 py-0.2 rounded-full text-[11px] bg-gray-200 text-gray-700">
                {archivedCount}
              </span>
            </button>
          </div>

          {/* Action buttons */}
          <div className="flex items-center gap-2">
            <button
              onClick={fetchCandidates}
              className="p-2 text-gray-500 hover:text-gray-800 hover:bg-gray-100 rounded-xl border border-gray-200 transition-colors"
              title="Refresh Onboarding List"
            >
              <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
            </button>

            {isUserManager && (
              <button
                onClick={() => setShowAddModal(true)}
                className="px-4 py-2 bg-[#224fa6] text-white rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 shadow-sm shadow-[#224fa6]/30 hover:bg-[#1a3d82] transition-colors"
              >
                <Plus className="w-4 h-4" />
                <span>Add New Starter</span>
              </button>
            )}
          </div>
        </div>

        {/* Search Bar */}
        <div className="relative">
          <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search by candidate name, position, phone or email..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-4 py-2 rounded-xl text-xs sm:text-sm border border-gray-200 focus:outline-none focus:ring-2 focus:ring-[#224fa6]/20 focus:border-[#224fa6] transition-all bg-gray-50/50"
          />
        </div>
      </div>

      {/* ─────────────────────────────────────────────────────────────
          4. THE ONBOARDING EXCEL SPREADSHEET TABLE
         ───────────────────────────────────────────────────────────── */}
      <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto max-h-[750px]">
          <table className="w-full text-left border-collapse min-w-[2450px] text-xs">
            {/* Table Header (Styled like the Excel Sheet: Columns A–S + CQC Checks) */}
            <thead className="bg-[#e3eedd] text-gray-800 sticky top-0 z-20 shadow-sm select-none border-b border-gray-300">
              <tr className="divide-x divide-gray-300">
                <th className="py-3 px-3.5 font-bold uppercase tracking-wider text-gray-800 w-[180px]">
                  Name
                </th>
                <th className="py-3 px-3 font-bold uppercase tracking-wider text-gray-800 w-[140px]">
                  Position Applied For
                </th>
                <th className="py-3 px-3 font-bold uppercase tracking-wider text-gray-800 w-[105px]">
                  Date Applied
                </th>
                <th className="py-3 px-2.5 font-bold uppercase tracking-wider text-gray-800 text-center w-[120px]">
                  Application Form
                </th>
                <th className="py-3 px-2.5 font-bold uppercase tracking-wider text-gray-800 text-center w-[110px]">
                  CV
                </th>
                <th className="py-3 px-2.5 font-bold uppercase tracking-wider text-gray-800 text-center w-[120px]">
                  Interview Invite
                </th>
                <th className="py-3 px-2.5 font-bold uppercase tracking-wider text-gray-800 text-center w-[125px]">
                  Interview Records
                </th>
                <th className="py-3 px-2.5 font-bold uppercase tracking-wider text-gray-800 text-center w-[135px]">
                  Full Employment History
                </th>
                <th className="py-3 px-2.5 font-bold uppercase tracking-wider text-gray-800 text-center w-[140px]">
                  Gaps in Employment Explained
                </th>
                <th className="py-3 px-2.5 font-bold uppercase tracking-wider text-gray-800 text-center w-[115px]">
                  Offer Letter
                </th>
                <th className="py-3 px-2.5 font-bold uppercase tracking-wider text-gray-800 text-center w-[140px]">
                  ID Type (Photo)
                </th>
                <th className="py-3 px-2.5 font-bold uppercase tracking-wider text-gray-800 text-center w-[140px]">
                  ID Type (Photo)
                </th>
                <th className="py-3 px-2.5 font-bold uppercase tracking-wider text-gray-800 text-center w-[140px]">
                  ID Type
                </th>
                <th className="py-3 px-2.5 font-bold uppercase tracking-wider text-gray-800 text-center w-[140px]">
                  ID Type
                </th>
                <th className="py-3 px-2.5 font-bold uppercase tracking-wider text-gray-800 text-center w-[140px]">
                  ID Type
                </th>
                <th className="py-3 px-2.5 font-bold uppercase tracking-wider text-gray-800 text-center w-[140px]">
                  ID Type
                </th>
                <th className="py-3 px-2.5 font-bold uppercase tracking-wider text-gray-800 text-center w-[115px]">
                  Copies
                </th>
                <th className="py-3 px-2.5 font-bold uppercase tracking-wider text-gray-800 text-center w-[120px]">
                  Reference 1
                </th>
                <th className="py-3 px-2.5 font-bold uppercase tracking-wider text-gray-800 text-center w-[120px]">
                  Reference 2
                </th>
                <th className="py-3 px-2.5 font-bold uppercase tracking-wider text-gray-800 text-center w-[110px]">
                  DBS Check
                </th>
                <th className="py-3 px-2.5 font-bold uppercase tracking-wider text-gray-800 text-center w-[115px]">
                  Right To Work
                </th>
                <th className="py-3 px-3 font-bold uppercase tracking-wider text-gray-800 text-center w-[125px]">
                  Risk Assessment
                </th>
                {activeTab === 'ARCHIVED' && (
                  <th className="py-3 px-3.5 font-bold uppercase tracking-wider text-rose-800 bg-rose-50 w-[200px]">
                    Withdrawal Reason (Last Box)
                  </th>
                )}
                <th className="py-3 px-3 font-bold uppercase tracking-wider text-gray-800 text-center sticky right-0 bg-[#e3eedd] z-10 w-[185px]">
                  Action / Transfer
                </th>
              </tr>
            </thead>

            {/* Table Body */}
            <tbody className="divide-y divide-gray-200 bg-white">
              {isLoading ? (
                <tr>
                  <td colSpan={24} className="text-center py-16 text-gray-500">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <div className="w-8 h-8 border-3 border-[#224fa6] border-t-transparent rounded-full animate-spin"></div>
                      <span className="text-xs font-semibold">Loading onboarding starters...</span>
                    </div>
                  </td>
                </tr>
              ) : filteredCandidates.length === 0 ? (
                <tr>
                  <td colSpan={24} className="text-center py-16 text-gray-400">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <UserPlus className="w-10 h-10 text-gray-300 stroke-1" />
                      <span className="text-sm font-semibold text-gray-600">No candidates found in {activeTab.toLowerCase()} list</span>
                      <p className="text-xs text-gray-400">Add candidates to track their pre-employment checks.</p>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredCandidates.map((c) => {
                  const amberOrRed = hasAmberOrRed(c);
                  return (
                    <tr 
                      key={c.id} 
                      className={`hover:bg-blue-50/40 transition-colors divide-x divide-gray-100 ${
                        c.status === 'ARCHIVED' ? 'bg-gray-50/60 opacity-85' : ''
                      }`}
                    >
                      {/* Column A: Name */}
                      <td className="py-2.5 px-3.5">
                        <div className="font-bold text-gray-900 flex items-center gap-1.5">
                          <span>{c.name}</span>
                          {c.status === 'ONBOARDED' && (
                            <span className="inline-block px-1.5 py-0.2 rounded text-[10px] font-extrabold bg-emerald-100 text-emerald-800">
                              STAFF
                            </span>
                          )}
                        </div>
                        {(c.phone || c.email) && (
                          <div className="text-[11px] text-gray-500 mt-0.5 truncate max-w-[170px]">
                            {c.phone || c.email}
                          </div>
                        )}
                      </td>

                      {/* Column B: Position Applied For */}
                      <td className="py-2.5 px-3 font-semibold text-gray-800">
                        <span className="bg-slate-100 text-slate-800 px-2 py-0.5 rounded text-[11px] font-medium border border-slate-200/80">
                          {c.positionAppliedFor}
                        </span>
                      </td>

                      {/* Column C: Date Applied */}
                      <td className="py-2.5 px-3 text-gray-600 font-mono text-[11px]">
                        {new Date(c.dateApplied).toLocaleDateString('en-GB')}
                      </td>

                      {/* Column D: Application Form */}
                      <td className="py-2 px-2 text-center">
                        <div className="flex flex-col items-center gap-1">
                          <select
                            value={c.applicationFormStatus}
                            onChange={(e) => updateCandidateField(c.id, { applicationFormStatus: e.target.value })}
                            className={`text-[11px] font-semibold py-1 px-1.5 rounded-md border text-center cursor-pointer transition-all ${getStatusBadge(c.applicationFormStatus).bg}`}
                          >
                            <option value="RECEIVED">Received</option>
                            <option value="PENDING">Pending</option>
                            <option value="AMBER">Amber</option>
                            <option value="RED">Red</option>
                            <option value="NOT_APPLICABLE">N/A</option>
                          </select>
                          {c.applicationFormUrl ? (
                            <a href={c.applicationFormUrl} target="_blank" rel="noreferrer" className="text-[10px] text-blue-600 hover:underline flex items-center gap-0.5">
                              <Eye className="w-3 h-3" /> View Form
                            </a>
                          ) : (
                            <button
                              onClick={() => { setSelectedCandidate(c); setUploadCategory('APPLICATION_FORM'); setUploadTitle('Application Form'); setShowDocModal(true); }}
                              className="text-[10px] text-gray-400 hover:text-blue-600 flex items-center gap-0.5"
                            >
                              <Upload className="w-3 h-3" /> Upload
                            </button>
                          )}
                        </div>
                      </td>

                      {/* Column E: CV */}
                      <td className="py-2 px-2 text-center">
                        <div className="flex flex-col items-center gap-1">
                          <select
                            value={c.cvStatus}
                            onChange={(e) => updateCandidateField(c.id, { cvStatus: e.target.value })}
                            className={`text-[11px] font-semibold py-1 px-1.5 rounded-md border text-center cursor-pointer transition-all ${getStatusBadge(c.cvStatus).bg}`}
                          >
                            <option value="RECEIVED">Received</option>
                            <option value="PENDING">Pending</option>
                            <option value="AMBER">Amber</option>
                            <option value="RED">Red</option>
                            <option value="NOT_APPLICABLE">N/A</option>
                          </select>
                          {c.cvUrl ? (
                            <a href={c.cvUrl} target="_blank" rel="noreferrer" className="text-[10px] text-blue-600 hover:underline flex items-center gap-0.5">
                              <Eye className="w-3 h-3" /> View CV
                            </a>
                          ) : (
                            <button
                              onClick={() => { setSelectedCandidate(c); setUploadCategory('CV'); setUploadTitle('Candidate CV'); setShowDocModal(true); }}
                              className="text-[10px] text-gray-400 hover:text-blue-600 flex items-center gap-0.5"
                            >
                              <Upload className="w-3 h-3" /> Upload
                            </button>
                          )}
                        </div>
                      </td>

                      {/* Column F: Interview Invite */}
                      <td className="py-2 px-2 text-center">
                        <div className="flex flex-col items-center gap-1">
                          <select
                            value={c.interviewInviteStatus}
                            onChange={(e) => updateCandidateField(c.id, { interviewInviteStatus: e.target.value })}
                            className={`text-[11px] font-semibold py-1 px-1.5 rounded-md border text-center cursor-pointer transition-all ${getStatusBadge(c.interviewInviteStatus).bg}`}
                          >
                            <option value="SENT">Sent</option>
                            <option value="SCHEDULED">Scheduled</option>
                            <option value="PENDING">Pending</option>
                            <option value="AMBER">Amber</option>
                            <option value="RED">Red</option>
                          </select>
                          {c.interviewInviteUrl ? (
                            <a href={c.interviewInviteUrl} target="_blank" rel="noreferrer" className="text-[10px] text-blue-600 hover:underline flex items-center gap-0.5">
                              <Eye className="w-3 h-3" /> View
                            </a>
                          ) : (
                            <button
                              onClick={() => { setSelectedCandidate(c); setUploadCategory('INTERVIEW_INVITE'); setUploadTitle('Interview Invitation Letter'); setShowDocModal(true); }}
                              className="text-[10px] text-gray-400 hover:text-blue-600 flex items-center gap-0.5"
                            >
                              <Upload className="w-3 h-3" /> Attach
                            </button>
                          )}
                        </div>
                      </td>

                      {/* Column G: Interview Records */}
                      <td className="py-2 px-2 text-center">
                        <div className="flex flex-col items-center gap-1">
                          <select
                            value={c.interviewRecordsStatus}
                            onChange={(e) => updateCandidateField(c.id, { interviewRecordsStatus: e.target.value })}
                            className={`text-[11px] font-semibold py-1 px-1.5 rounded-md border text-center cursor-pointer transition-all ${getStatusBadge(c.interviewRecordsStatus).bg}`}
                          >
                            <option value="PASSED">Passed</option>
                            <option value="PENDING">Pending</option>
                            <option value="AMBER">Amber</option>
                            <option value="FAILED">Failed</option>
                            <option value="RED">Red</option>
                          </select>
                          {c.interviewRecordsUrl ? (
                            <a href={c.interviewRecordsUrl} target="_blank" rel="noreferrer" className="text-[10px] text-blue-600 hover:underline flex items-center gap-0.5">
                              <Eye className="w-3 h-3" /> Notes
                            </a>
                          ) : (
                            <button
                              onClick={() => { setSelectedCandidate(c); setUploadCategory('INTERVIEW_RECORD'); setUploadTitle('Interview Record Notes'); setShowDocModal(true); }}
                              className="text-[10px] text-gray-400 hover:text-blue-600 flex items-center gap-0.5"
                            >
                              <Upload className="w-3 h-3" /> Attach
                            </button>
                          )}
                        </div>
                      </td>

                      {/* Column H: Full Employment History */}
                      <td className="py-2 px-2 text-center">
                        <div className="flex flex-col items-center gap-1">
                          <select
                            value={c.fullEmploymentHistoryStatus}
                            onChange={(e) => updateCandidateField(c.id, { fullEmploymentHistoryStatus: e.target.value })}
                            className={`text-[11px] font-semibold py-1 px-1.5 rounded-md border text-center cursor-pointer transition-all ${getStatusBadge(c.fullEmploymentHistoryStatus).bg}`}
                          >
                            <option value="VERIFIED">Verified</option>
                            <option value="IN_PROGRESS">In Progress</option>
                            <option value="GAPS_IDENTIFIED">Gaps Found</option>
                            <option value="AMBER">Amber</option>
                            <option value="RED">Red</option>
                          </select>
                          {c.fullEmploymentHistoryUrl ? (
                            <a href={c.fullEmploymentHistoryUrl} target="_blank" rel="noreferrer" className="text-[10px] text-blue-600 hover:underline flex items-center gap-0.5">
                              <Eye className="w-3 h-3" /> View Doc
                            </a>
                          ) : (
                            <button
                              onClick={() => { setSelectedCandidate(c); setUploadCategory('EMPLOYMENT_HISTORY'); setUploadTitle('Full Employment History'); setShowDocModal(true); }}
                              className="text-[10px] text-gray-400 hover:text-blue-600 flex items-center gap-0.5"
                            >
                              <Upload className="w-3 h-3" /> Upload
                            </button>
                          )}
                        </div>
                      </td>

                      {/* Column I: Gaps in Employment Explained */}
                      <td className="py-2 px-2 text-center">
                        <div className="flex flex-col items-center gap-1">
                          <select
                            value={c.gapsExplainedStatus}
                            onChange={(e) => updateCandidateField(c.id, { gapsExplainedStatus: e.target.value })}
                            className={`text-[11px] font-semibold py-1 px-1.5 rounded-md border text-center cursor-pointer transition-all ${getStatusBadge(c.gapsExplainedStatus).bg}`}
                          >
                            <option value="EXPLAINED">Explained</option>
                            <option value="PENDING">Pending</option>
                            <option value="NOT_APPLICABLE">No Gaps (N/A)</option>
                            <option value="AMBER">Amber</option>
                            <option value="RED">Red</option>
                          </select>
                          <div className="flex items-center gap-1.5">
                            {c.gapsExplainedUrl ? (
                              <a href={c.gapsExplainedUrl} target="_blank" rel="noreferrer" className="text-[10px] text-blue-600 hover:underline flex items-center gap-0.5">
                                <Eye className="w-3 h-3" /> Doc
                              </a>
                            ) : (
                              <button
                                onClick={() => { setSelectedCandidate(c); setUploadCategory('GAPS_EXPLAINED'); setUploadTitle('Employment Gaps Explanation'); setShowDocModal(true); }}
                                className="text-[10px] text-gray-400 hover:text-blue-600 flex items-center gap-0.5"
                              >
                                <Upload className="w-3 h-3" /> File
                              </button>
                            )}
                            <button
                              onClick={() => {
                                const note = prompt('Enter explanation for employment gaps:', c.gapsExplainedNotes || '');
                                if (note !== null) updateCandidateField(c.id, { gapsExplainedNotes: note });
                              }}
                              className="text-[10px] text-gray-400 hover:text-blue-600 truncate max-w-[75px]"
                              title={c.gapsExplainedNotes || 'Add gap explanation note'}
                            >
                              {c.gapsExplainedNotes ? c.gapsExplainedNotes : '+ Note'}
                            </button>
                          </div>
                        </div>
                      </td>

                      {/* Column J: Offer Letter */}
                      <td className="py-2 px-2 text-center">
                        <div className="flex flex-col items-center gap-1">
                          <select
                            value={c.offerLetterStatus}
                            onChange={(e) => updateCandidateField(c.id, { offerLetterStatus: e.target.value })}
                            className={`text-[11px] font-semibold py-1 px-1.5 rounded-md border text-center cursor-pointer transition-all ${getStatusBadge(c.offerLetterStatus).bg}`}
                          >
                            <option value="ACCEPTED">Accepted</option>
                            <option value="SENT">Sent</option>
                            <option value="PENDING">Pending</option>
                            <option value="DECLINED">Declined</option>
                            <option value="AMBER">Amber</option>
                            <option value="RED">Red</option>
                          </select>
                          {c.offerLetterUrl ? (
                            <a href={c.offerLetterUrl} target="_blank" rel="noreferrer" className="text-[10px] text-blue-600 hover:underline flex items-center gap-0.5">
                              <Eye className="w-3 h-3" /> Signed
                            </a>
                          ) : (
                            <button
                              onClick={() => { setSelectedCandidate(c); setUploadCategory('OFFER_LETTER'); setUploadTitle('Signed Offer Letter'); setShowDocModal(true); }}
                              className="text-[10px] text-gray-400 hover:text-blue-600 flex items-center gap-0.5"
                            >
                              <Upload className="w-3 h-3" /> Attach
                            </button>
                          )}
                        </div>
                      </td>

                      {/* Column K: ID Type (Photo 1) */}
                      <td className="py-2 px-2 text-center">
                        <div className="flex flex-col items-center gap-1">
                          <select
                            value={c.idTypePhoto1Name || 'Passport'}
                            onChange={(e) => updateCandidateField(c.id, { idTypePhoto1Name: e.target.value })}
                            className="text-[10px] font-medium text-gray-600 bg-gray-50 border border-gray-200 rounded px-1 py-0.5 max-w-[128px] cursor-pointer"
                            title="Select Photo ID 1 Type"
                          >
                            <option value="Passport">Passport</option>
                            <option value="Driving Licence">Driving Licence</option>
                            <option value="BRP / eVisa">BRP / eVisa</option>
                            <option value="National ID Card">National ID Card</option>
                            <option value="Other Photo ID">Other Photo ID</option>
                          </select>
                          <select
                            value={c.idTypePhoto1Status}
                            onChange={(e) => updateCandidateField(c.id, { idTypePhoto1Status: e.target.value })}
                            className={`text-[11px] font-semibold py-1 px-1.5 rounded-md border text-center cursor-pointer transition-all ${getStatusBadge(c.idTypePhoto1Status).bg}`}
                          >
                            <option value="VERIFIED">Verified</option>
                            <option value="PENDING">Pending</option>
                            <option value="AMBER">Amber</option>
                            <option value="EXPIRED">Expired</option>
                            <option value="RED">Red</option>
                          </select>
                          {c.idTypePhoto1Url ? (
                            <a href={c.idTypePhoto1Url} target="_blank" rel="noreferrer" className="text-[10px] text-blue-600 hover:underline flex items-center gap-0.5">
                              <Eye className="w-3 h-3" /> View ID
                            </a>
                          ) : (
                            <button
                              onClick={() => { setSelectedCandidate(c); setUploadCategory('PHOTO_ID_1'); setUploadTitle(c.idTypePhoto1Name || 'Photo ID 1'); setShowDocModal(true); }}
                              className="text-[10px] text-gray-400 hover:text-blue-600 flex items-center gap-0.5"
                            >
                              <Upload className="w-3 h-3" /> Upload
                            </button>
                          )}
                        </div>
                      </td>

                      {/* Column L: ID Type (Photo 2) */}
                      <td className="py-2 px-2 text-center">
                        <div className="flex flex-col items-center gap-1">
                          <select
                            value={c.idTypePhoto2Name || 'Driving Licence / BRP'}
                            onChange={(e) => updateCandidateField(c.id, { idTypePhoto2Name: e.target.value })}
                            className="text-[10px] font-medium text-gray-600 bg-gray-50 border border-gray-200 rounded px-1 py-0.5 max-w-[128px] cursor-pointer"
                            title="Select Photo ID 2 Type"
                          >
                            <option value="Driving Licence / BRP">Driving Licence / BRP</option>
                            <option value="Passport">Passport</option>
                            <option value="Driving Licence">Driving Licence</option>
                            <option value="BRP / eVisa">BRP / eVisa</option>
                            <option value="National ID Card">National ID Card</option>
                            <option value="Other Photo ID">Other Photo ID</option>
                          </select>
                          <select
                            value={c.idTypePhoto2Status}
                            onChange={(e) => updateCandidateField(c.id, { idTypePhoto2Status: e.target.value })}
                            className={`text-[11px] font-semibold py-1 px-1.5 rounded-md border text-center cursor-pointer transition-all ${getStatusBadge(c.idTypePhoto2Status).bg}`}
                          >
                            <option value="VERIFIED">Verified</option>
                            <option value="PENDING">Pending</option>
                            <option value="AMBER">Amber</option>
                            <option value="NOT_APPLICABLE">N/A</option>
                            <option value="RED">Red</option>
                          </select>
                          {c.idTypePhoto2Url ? (
                            <a href={c.idTypePhoto2Url} target="_blank" rel="noreferrer" className="text-[10px] text-blue-600 hover:underline flex items-center gap-0.5">
                              <Eye className="w-3 h-3" /> View ID
                            </a>
                          ) : (
                            <button
                              onClick={() => { setSelectedCandidate(c); setUploadCategory('PHOTO_ID_2'); setUploadTitle(c.idTypePhoto2Name || 'Photo ID 2'); setShowDocModal(true); }}
                              className="text-[10px] text-gray-400 hover:text-blue-600 flex items-center gap-0.5"
                            >
                              <Upload className="w-3 h-3" /> Upload
                            </button>
                          )}
                        </div>
                      </td>

                      {/* Column M: ID Type (Address) */}
                      <td className="py-2 px-2 text-center">
                        <div className="flex flex-col items-center gap-1">
                          <select
                            value={c.idTypeAddress1Name || 'Proof of Address (Utility/Bank)'}
                            onChange={(e) => updateCandidateField(c.id, { idTypeAddress1Name: e.target.value })}
                            className="text-[10px] font-medium text-gray-600 bg-gray-50 border border-gray-200 rounded px-1 py-0.5 max-w-[128px] cursor-pointer"
                            title="Select ID Type (Column M)"
                          >
                            <option value="Proof of Address (Utility/Bank)">Utility / Bank Bill</option>
                            <option value="Bank Statement">Bank Statement</option>
                            <option value="Council Tax Bill">Council Tax Bill</option>
                            <option value="Utility Bill">Utility Bill</option>
                            <option value="Proof of NI">Proof of NI</option>
                            <option value="Birth Certificate">Birth Certificate</option>
                            <option value="Tenancy / Mortgage">Tenancy / Mortgage</option>
                            <option value="Other ID">Other ID</option>
                          </select>
                          <select
                            value={c.idTypeAddress1Status}
                            onChange={(e) => updateCandidateField(c.id, { idTypeAddress1Status: e.target.value })}
                            className={`text-[11px] font-semibold py-1 px-1.5 rounded-md border text-center cursor-pointer transition-all ${getStatusBadge(c.idTypeAddress1Status).bg}`}
                          >
                            <option value="VERIFIED">Verified (&lt;3m)</option>
                            <option value="PENDING">Pending</option>
                            <option value="AMBER">Amber</option>
                            <option value="EXPIRED">Old (&gt;3m)</option>
                            <option value="RED">Red</option>
                          </select>
                          {c.idTypeAddress1Url ? (
                            <a href={c.idTypeAddress1Url} target="_blank" rel="noreferrer" className="text-[10px] text-blue-600 hover:underline flex items-center gap-0.5">
                              <Eye className="w-3 h-3" /> View
                            </a>
                          ) : (
                            <button
                              onClick={() => { setSelectedCandidate(c); setUploadCategory('PROOF_ADDRESS_1'); setUploadTitle('Proof of Address'); setShowDocModal(true); }}
                              className="text-[10px] text-gray-400 hover:text-blue-600 flex items-center gap-0.5"
                            >
                              <Upload className="w-3 h-3" /> Upload
                            </button>
                          )}
                        </div>
                      </td>

                      {/* Column N: ID Type 2 */}
                      <td className="py-2 px-2 text-center">
                        <div className="flex flex-col items-center gap-1">
                          <select
                            value={c.idTypeAddress2Name || 'Proof of NI / Secondary ID'}
                            onChange={(e) => updateCandidateField(c.id, { idTypeAddress2Name: e.target.value })}
                            className="text-[10px] font-medium text-gray-600 bg-gray-50 border border-gray-200 rounded px-1 py-0.5 max-w-[128px] cursor-pointer"
                            title="Select ID Type (Column N)"
                          >
                            <option value="Proof of NI / Secondary ID">Proof of NI / Sec ID</option>
                            <option value="Bank Statement">Bank Statement</option>
                            <option value="Council Tax Bill">Council Tax Bill</option>
                            <option value="Utility Bill">Utility Bill</option>
                            <option value="Birth Certificate">Birth Certificate</option>
                            <option value="P45 / P60">P45 / P60</option>
                            <option value="Other ID">Other ID</option>
                          </select>
                          <select
                            value={c.idTypeAddress2Status}
                            onChange={(e) => updateCandidateField(c.id, { idTypeAddress2Status: e.target.value })}
                            className={`text-[11px] font-semibold py-1 px-1.5 rounded-md border text-center cursor-pointer transition-all ${getStatusBadge(c.idTypeAddress2Status).bg}`}
                          >
                            <option value="VERIFIED">Verified</option>
                            <option value="PENDING">Pending</option>
                            <option value="AMBER">Amber</option>
                            <option value="NOT_APPLICABLE">N/A</option>
                            <option value="RED">Red</option>
                          </select>
                          {c.idTypeAddress2Url ? (
                            <a href={c.idTypeAddress2Url} target="_blank" rel="noreferrer" className="text-[10px] text-blue-600 hover:underline flex items-center gap-0.5">
                              <Eye className="w-3 h-3" /> View
                            </a>
                          ) : (
                            <button
                              onClick={() => { setSelectedCandidate(c); setUploadCategory('PROOF_ADDRESS_2'); setUploadTitle(c.idTypeAddress2Name || 'ID Type 2'); setShowDocModal(true); }}
                              className="text-[10px] text-gray-400 hover:text-blue-600 flex items-center gap-0.5"
                            >
                              <Upload className="w-3 h-3" /> Upload
                            </button>
                          )}
                        </div>
                      </td>

                      {/* Column O: ID Type 3 */}
                      <td className="py-2 px-2 text-center">
                        <div className="flex flex-col items-center gap-1">
                          <select
                            value={c.idType3Name || 'ID Type 3'}
                            onChange={(e) => updateCandidateField(c.id, { idType3Name: e.target.value })}
                            className="text-[10px] font-medium text-gray-600 bg-gray-50 border border-gray-200 rounded px-1 py-0.5 max-w-[128px] cursor-pointer"
                            title="Select ID Type (Column O)"
                          >
                            <option value="ID Type 3">Select ID Type...</option>
                            <option value="Bank Statement">Bank Statement</option>
                            <option value="Utility Bill">Utility Bill</option>
                            <option value="Council Tax Bill">Council Tax Bill</option>
                            <option value="Birth Certificate">Birth Certificate</option>
                            <option value="Marriage Certificate">Marriage Certificate</option>
                            <option value="P45 / P60">P45 / P60</option>
                            <option value="Other ID">Other ID</option>
                          </select>
                          <select
                            value={c.idType3Status || 'PENDING'}
                            onChange={(e) => updateCandidateField(c.id, { idType3Status: e.target.value })}
                            className={`text-[11px] font-semibold py-1 px-1.5 rounded-md border text-center cursor-pointer transition-all ${getStatusBadge(c.idType3Status).bg}`}
                          >
                            <option value="VERIFIED">Verified</option>
                            <option value="PENDING">Pending</option>
                            <option value="AMBER">Amber</option>
                            <option value="NOT_APPLICABLE">N/A</option>
                            <option value="RED">Red</option>
                          </select>
                          {c.idType3Url ? (
                            <a href={c.idType3Url} target="_blank" rel="noreferrer" className="text-[10px] text-blue-600 hover:underline flex items-center gap-0.5">
                              <Eye className="w-3 h-3" /> View
                            </a>
                          ) : (
                            <button
                              onClick={() => { setSelectedCandidate(c); setUploadCategory('ID_TYPE_3'); setUploadTitle(c.idType3Name || 'ID Type 3'); setShowDocModal(true); }}
                              className="text-[10px] text-gray-400 hover:text-blue-600 flex items-center gap-0.5"
                            >
                              <Upload className="w-3 h-3" /> Upload
                            </button>
                          )}
                        </div>
                      </td>

                      {/* Column P: ID Type 4 */}
                      <td className="py-2 px-2 text-center">
                        <div className="flex flex-col items-center gap-1">
                          <select
                            value={c.idType4Name || 'ID Type 4'}
                            onChange={(e) => updateCandidateField(c.id, { idType4Name: e.target.value })}
                            className="text-[10px] font-medium text-gray-600 bg-gray-50 border border-gray-200 rounded px-1 py-0.5 max-w-[128px] cursor-pointer"
                            title="Select ID Type (Column P)"
                          >
                            <option value="ID Type 4">Select ID Type...</option>
                            <option value="Bank Statement">Bank Statement</option>
                            <option value="Utility Bill">Utility Bill</option>
                            <option value="Council Tax Bill">Council Tax Bill</option>
                            <option value="Birth Certificate">Birth Certificate</option>
                            <option value="Marriage Certificate">Marriage Certificate</option>
                            <option value="P45 / P60">P45 / P60</option>
                            <option value="Other ID">Other ID</option>
                          </select>
                          <select
                            value={c.idType4Status || 'PENDING'}
                            onChange={(e) => updateCandidateField(c.id, { idType4Status: e.target.value })}
                            className={`text-[11px] font-semibold py-1 px-1.5 rounded-md border text-center cursor-pointer transition-all ${getStatusBadge(c.idType4Status).bg}`}
                          >
                            <option value="VERIFIED">Verified</option>
                            <option value="PENDING">Pending</option>
                            <option value="AMBER">Amber</option>
                            <option value="NOT_APPLICABLE">N/A</option>
                            <option value="RED">Red</option>
                          </select>
                          {c.idType4Url ? (
                            <a href={c.idType4Url} target="_blank" rel="noreferrer" className="text-[10px] text-blue-600 hover:underline flex items-center gap-0.5">
                              <Eye className="w-3 h-3" /> View
                            </a>
                          ) : (
                            <button
                              onClick={() => { setSelectedCandidate(c); setUploadCategory('ID_TYPE_4'); setUploadTitle(c.idType4Name || 'ID Type 4'); setShowDocModal(true); }}
                              className="text-[10px] text-gray-400 hover:text-blue-600 flex items-center gap-0.5"
                            >
                              <Upload className="w-3 h-3" /> Upload
                            </button>
                          )}
                        </div>
                      </td>

                      {/* Column Q: Copies */}
                      <td className="py-2 px-2 text-center">
                        <div className="flex flex-col items-center gap-1">
                          <select
                            value={c.copiesStatus || 'PENDING'}
                            onChange={(e) => updateCandidateField(c.id, { copiesStatus: e.target.value })}
                            className={`text-[11px] font-semibold py-1 px-1.5 rounded-md border text-center cursor-pointer transition-all ${getStatusBadge(c.copiesStatus).bg}`}
                          >
                            <option value="VERIFIED">Verified</option>
                            <option value="PENDING">Pending</option>
                            <option value="AMBER">Amber</option>
                            <option value="NOT_APPLICABLE">N/A</option>
                            <option value="RED">Red</option>
                          </select>
                          {c.copiesUrl ? (
                            <a href={c.copiesUrl} target="_blank" rel="noreferrer" className="text-[10px] text-blue-600 hover:underline flex items-center gap-0.5">
                              <Eye className="w-3 h-3" /> Copies
                            </a>
                          ) : (
                            <button
                              onClick={() => { setSelectedCandidate(c); setUploadCategory('COPIES'); setUploadTitle('Verified ID Copies'); setShowDocModal(true); }}
                              className="text-[10px] text-gray-400 hover:text-blue-600 flex items-center gap-0.5"
                            >
                              <Upload className="w-3 h-3" /> Upload
                            </button>
                          )}
                        </div>
                      </td>

                      {/* Column R: Reference 1 */}
                      <td className="py-2 px-2 text-center">
                        <div className="flex flex-col items-center gap-1">
                          <select
                            value={c.reference1Status || 'PENDING'}
                            onChange={(e) => updateCandidateField(c.id, { reference1Status: e.target.value })}
                            className={`text-[11px] font-semibold py-1 px-1.5 rounded-md border text-center cursor-pointer transition-all ${getStatusBadge(c.reference1Status).bg}`}
                          >
                            <option value="RECEIVED">Received</option>
                            <option value="REQUESTED">Requested</option>
                            <option value="PENDING">Pending</option>
                            <option value="AMBER">Amber</option>
                            <option value="RED">Red</option>
                            <option value="NOT_APPLICABLE">N/A</option>
                          </select>
                          {c.reference1Url ? (
                            <a href={c.reference1Url} target="_blank" rel="noreferrer" className="text-[10px] text-blue-600 hover:underline flex items-center gap-0.5">
                              <Eye className="w-3 h-3" /> Ref 1
                            </a>
                          ) : (
                            <button
                              onClick={() => { setSelectedCandidate(c); setUploadCategory('REFERENCE_1'); setUploadTitle('Reference 1'); setShowDocModal(true); }}
                              className="text-[10px] text-gray-400 hover:text-blue-600 flex items-center gap-0.5"
                            >
                              <Upload className="w-3 h-3" /> Upload
                            </button>
                          )}
                        </div>
                      </td>

                      {/* Column S: Reference 2 */}
                      <td className="py-2 px-2 text-center">
                        <div className="flex flex-col items-center gap-1">
                          <select
                            value={c.reference2Status || 'PENDING'}
                            onChange={(e) => updateCandidateField(c.id, { reference2Status: e.target.value })}
                            className={`text-[11px] font-semibold py-1 px-1.5 rounded-md border text-center cursor-pointer transition-all ${getStatusBadge(c.reference2Status).bg}`}
                          >
                            <option value="RECEIVED">Received</option>
                            <option value="REQUESTED">Requested</option>
                            <option value="PENDING">Pending</option>
                            <option value="AMBER">Amber</option>
                            <option value="RED">Red</option>
                            <option value="NOT_APPLICABLE">N/A</option>
                          </select>
                          {c.reference2Url ? (
                            <a href={c.reference2Url} target="_blank" rel="noreferrer" className="text-[10px] text-blue-600 hover:underline flex items-center gap-0.5">
                              <Eye className="w-3 h-3" /> Ref 2
                            </a>
                          ) : (
                            <button
                              onClick={() => { setSelectedCandidate(c); setUploadCategory('REFERENCE_2'); setUploadTitle('Reference 2'); setShowDocModal(true); }}
                              className="text-[10px] text-gray-400 hover:text-blue-600 flex items-center gap-0.5"
                            >
                              <Upload className="w-3 h-3" /> Upload
                            </button>
                          )}
                        </div>
                      </td>

                      {/* DBS Check */}
                      <td className="py-2 px-2 text-center">
                        <div className="flex flex-col items-center gap-1">
                          <select
                            value={c.dbsStatus}
                            onChange={(e) => updateCandidateField(c.id, { dbsStatus: e.target.value })}
                            className={`text-[11px] font-semibold py-1 px-1.5 rounded-md border text-center cursor-pointer transition-all ${getStatusBadge(c.dbsStatus).bg}`}
                          >
                            <option value="CLEAR">Clear</option>
                            <option value="IN_PROGRESS">In Progress</option>
                            <option value="PENDING">Pending</option>
                            <option value="AMBER">Amber</option>
                            <option value="RED">Red</option>
                          </select>
                          {c.dbsCertificateUrl ? (
                            <a href={c.dbsCertificateUrl} target="_blank" rel="noreferrer" className="text-[10px] text-blue-600 hover:underline flex items-center gap-0.5">
                              <Eye className="w-3 h-3" /> Cert
                            </a>
                          ) : (
                            <button
                              onClick={() => { setSelectedCandidate(c); setUploadCategory('DBS'); setUploadTitle('DBS Certificate'); setShowDocModal(true); }}
                              className="text-[10px] text-gray-400 hover:text-blue-600 flex items-center gap-0.5"
                            >
                              <Upload className="w-3 h-3" /> Upload
                            </button>
                          )}
                        </div>
                      </td>

                      {/* Right to Work */}
                      <td className="py-2 px-2 text-center">
                        <div className="flex flex-col items-center gap-1">
                          <select
                            value={c.rightToWorkStatus}
                            onChange={(e) => updateCandidateField(c.id, { rightToWorkStatus: e.target.value })}
                            className={`text-[11px] font-semibold py-1 px-1.5 rounded-md border text-center cursor-pointer transition-all ${getStatusBadge(c.rightToWorkStatus).bg}`}
                          >
                            <option value="VERIFIED">Verified</option>
                            <option value="CITIZEN">UK Citizen</option>
                            <option value="SHARE_CODE_CHECKED">Share Code</option>
                            <option value="PENDING">Pending</option>
                            <option value="AMBER">Amber</option>
                            <option value="RED">Red</option>
                          </select>
                          {c.rightToWorkUrl ? (
                            <a href={c.rightToWorkUrl} target="_blank" rel="noreferrer" className="text-[10px] text-blue-600 hover:underline flex items-center gap-0.5">
                              <Eye className="w-3 h-3" /> RTW
                            </a>
                          ) : (
                            <button
                              onClick={() => { setSelectedCandidate(c); setUploadCategory('RIGHT_TO_WORK'); setUploadTitle('Right to Work Verification'); setShowDocModal(true); }}
                              className="text-[10px] text-gray-400 hover:text-blue-600 flex items-center gap-0.5"
                            >
                              <Upload className="w-3 h-3" /> Upload
                            </button>
                          )}
                        </div>
                      </td>

                      {/* Risk Assessment */}
                      <td className="py-2.5 px-3 text-center">
                        <div className="flex flex-col items-center gap-1">
                          {amberOrRed ? (
                            c.riskAssessmentCompleted ? (
                              <div className="inline-flex items-center gap-1 px-2 py-1 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 font-bold text-[10px]" title={c.riskAssessmentNotes || 'Risk assessment completed'}>
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                                <span>Completed</span>
                              </div>
                            ) : (
                              <button
                                onClick={() => {
                                  const note = prompt('Amber/Red area flagged. Enter Risk Assessment notes / mitigation:', c.riskAssessmentNotes || '');
                                  if (note !== null) {
                                    updateCandidateField(c.id, {
                                      riskAssessmentCompleted: true,
                                      riskAssessmentRequired: true,
                                      riskAssessmentNotes: note,
                                    });
                                  }
                                }}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded bg-amber-100 text-amber-900 border border-amber-300 font-bold text-[10px] hover:bg-amber-200 transition-colors animate-pulse"
                              >
                                <AlertTriangle className="w-3.5 h-3.5 text-amber-700" />
                                <span>Assess Risk</span>
                              </button>
                            )
                          ) : (
                            <span className="text-[11px] text-gray-400">Clear</span>
                          )}
                          {c.riskAssessmentUrl ? (
                            <a href={c.riskAssessmentUrl} target="_blank" rel="noreferrer" className="text-[10px] text-blue-600 hover:underline flex items-center gap-0.5">
                              <Eye className="w-3 h-3" /> View RA
                            </a>
                          ) : (
                            amberOrRed && (
                              <button
                                onClick={() => { setSelectedCandidate(c); setUploadCategory('RISK_ASSESSMENT'); setUploadTitle('Onboarding Risk Assessment'); setShowDocModal(true); }}
                                className="text-[10px] text-gray-400 hover:text-blue-600 flex items-center gap-0.5"
                              >
                                <Upload className="w-3 h-3" /> Upload RA
                              </button>
                            )
                          )}
                        </div>
                      </td>

                      {/* ARCHIVED TAB: Withdrawal Reason (Last Box from Spreadsheet) */}
                      {activeTab === 'ARCHIVED' && (
                        <td className="py-2.5 px-3.5 text-xs text-rose-900 bg-rose-50/40 font-medium">
                          <div className="flex items-start gap-1.5">
                            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                            <span>{c.withdrawalReason || 'No reason specified'}</span>
                          </div>
                          {c.archivedAt && (
                            <div className="text-[10px] text-gray-400 font-mono mt-1">
                              Withdrawn: {new Date(c.archivedAt).toLocaleDateString('en-GB')}
                            </div>
                          )}
                        </td>
                      )}

                      {/* Column Actions: Transfer & Docs */}
                      <td className="py-2.5 px-3 text-center sticky right-0 bg-white/95 backdrop-blur-sm z-10">
                        <div className="flex items-center justify-center gap-1.5">
                          {c.status === 'ACTIVE' && isUserManager && (
                            <button
                              onClick={() => {
                                setCandidateToTransfer(c);
                                setShowTransferModal(true);
                              }}
                              className="px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-lg text-[11px] flex items-center gap-1 shadow-sm transition-colors"
                              title="Complete Onboarding & Transfer to Staff Management"
                            >
                              <UserCheck className="w-3.5 h-3.5" />
                              <span>Transfer to Staff</span>
                            </button>
                          )}

                          {c.status === 'ONBOARDED' && (
                            <button
                              onClick={() => {
                                if (onViewStaff && c.transferredToStaffId) {
                                  onViewStaff(c.transferredToStaffId);
                                } else {
                                  window.location.href = `/admin/staff-management?viewStaff=${c.transferredToStaffId}`;
                                }
                              }}
                              className="px-2.5 py-1.5 bg-blue-50 text-blue-700 hover:bg-blue-100 font-bold rounded-lg text-[11px] flex items-center gap-1 border border-blue-200 transition-colors"
                              title="View file in Staff Management"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                              <span>View File</span>
                            </button>
                          )}

                          {/* Documents Manager Modal trigger */}
                          <button
                            onClick={() => {
                              setSelectedCandidate(c);
                              setShowDocModal(true);
                            }}
                            className="p-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg transition-colors relative"
                            title="Manage Supporting Documents"
                          >
                            <FileText className="w-3.5 h-3.5" />
                            {c.documents?.length > 0 && (
                              <span className="absolute -top-1 -right-1 w-4 h-4 bg-blue-600 text-white rounded-full text-[9px] font-bold flex items-center justify-center">
                                {c.documents.length}
                              </span>
                            )}
                          </button>

                          {/* Withdraw / Move to Archive */}
                          {c.status === 'ACTIVE' && isUserManager && (
                            <button
                              onClick={() => {
                                setCandidateToArchive(c);
                                setWithdrawalReason('');
                                setShowArchiveModal(true);
                              }}
                              className="p-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 rounded-lg transition-colors"
                              title="Withdraw Candidate (Move to Archive with reason)"
                            >
                              <Archive className="w-3.5 h-3.5" />
                            </button>
                          )}

                          {c.status === 'ARCHIVED' && isUserManager && (
                            <button
                              onClick={() => updateCandidateField(c.id, { status: 'ACTIVE' })}
                              className="p-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg text-[10px] font-bold"
                              title="Reactivate to Active Onboarding"
                            >
                              Reopen
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ─────────────────────────────────────────────────────────────
          MODAL 1: ADD NEW STARTER MODAL
         ───────────────────────────────────────────────────────────── */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl border border-gray-200 w-full max-w-lg overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="p-5 border-b border-gray-100 flex items-center justify-between bg-slate-50">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#224fa6] text-white flex items-center justify-center font-bold">
                  <UserPlus className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-gray-900 text-base">Add New Starter</h3>
                  <p className="text-xs text-gray-500">Add candidate to pre-employment onboarding dashboard</p>
                </div>
              </div>
              <button 
                onClick={() => setShowAddModal(false)}
                className="p-1.5 text-gray-400 hover:text-gray-600 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAddCandidate} className="p-6 space-y-4 text-xs sm:text-sm">
              <div>
                <label className="block font-semibold text-gray-700 mb-1">
                  Candidate Full Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Sarah Jenkins"
                  value={newCandidate.name}
                  onChange={(e) => setNewCandidate({ ...newCandidate, name: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-[#224fa6]/20 focus:border-[#224fa6]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">
                    Position Applied For <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={newCandidate.positionAppliedFor}
                    onChange={(e) => setNewCandidate({ ...newCandidate, positionAppliedFor: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-[#224fa6]/20 focus:border-[#224fa6] bg-white"
                  >
                    <option value="Care Worker">Care Worker</option>
                    <option value="Senior Care Worker">Senior Care Worker</option>
                    <option value="Support Worker">Support Worker</option>
                    <option value="Field Care Supervisor">Field Care Supervisor</option>
                    <option value="Care Coordinator">Care Coordinator</option>
                    <option value="Registered Manager">Registered Manager</option>
                    <option value="Deputy Manager">Deputy Manager</option>
                    <option value="HR Assistant">HR Assistant</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-gray-700 mb-1">
                    Date Applied <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="date"
                    required
                    value={newCandidate.dateApplied}
                    onChange={(e) => setNewCandidate({ ...newCandidate, dateApplied: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-[#224fa6]/20 focus:border-[#224fa6]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">Email Address</label>
                  <input
                    type="email"
                    placeholder="candidate@example.co.uk"
                    value={newCandidate.email}
                    onChange={(e) => setNewCandidate({ ...newCandidate, email: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-[#224fa6]/20 focus:border-[#224fa6]"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-gray-700 mb-1">Phone Number</label>
                  <input
                    type="tel"
                    placeholder="07123 456789"
                    value={newCandidate.phone}
                    onChange={(e) => setNewCandidate({ ...newCandidate, phone: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-[#224fa6]/20 focus:border-[#224fa6]"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-gray-700 mb-1">Target Start Date</label>
                <input
                  type="date"
                  value={newCandidate.targetStartDate}
                  onChange={(e) => setNewCandidate({ ...newCandidate, targetStartDate: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-[#224fa6]/20 focus:border-[#224fa6]"
                />
              </div>

              <div className="flex justify-end gap-2.5 pt-3 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-xl font-medium transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isActionLoading}
                  className="px-5 py-2 bg-[#224fa6] text-white rounded-xl font-bold shadow-sm hover:bg-[#1a3d82] transition-colors disabled:opacity-50"
                >
                  {isActionLoading ? 'Adding...' : 'Add to Onboarding'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          MODAL 2: SUPPORTING DOCUMENTS & FILE MANAGER
         ───────────────────────────────────────────────────────────── */}
      {showDocModal && selectedCandidate && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-gray-200 w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="p-5 border-b border-gray-100 flex items-center justify-between bg-slate-50">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center font-bold">
                  <FileText className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-gray-900 text-base">Supporting Documents & Files</h3>
                  <p className="text-xs text-gray-500">
                    Candidate: <strong className="text-gray-800">{selectedCandidate.name}</strong> ({selectedCandidate.positionAppliedFor})
                  </p>
                </div>
              </div>
              <button 
                onClick={() => setShowDocModal(false)}
                className="p-1.5 text-gray-400 hover:text-gray-600 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              {/* Upload section */}
              <div className="bg-blue-50/60 border-2 border-dashed border-blue-200 rounded-2xl p-5 space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-blue-900 flex items-center gap-1.5">
                  <Upload className="w-4 h-4 text-blue-600" />
                  <span>Upload Supporting Document</span>
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div>
                    <label className="block font-semibold text-gray-700 mb-1">Document Category</label>
                    <select
                      value={uploadCategory}
                      onChange={(e) => setUploadCategory(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-gray-200 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                    >
                      <option value="APPLICATION_FORM">Application Form</option>
                      <option value="CV">CV / Resume</option>
                      <option value="INTERVIEW_INVITE">Interview Invitation</option>
                      <option value="INTERVIEW_RECORD">Interview Record / Scorecard</option>
                      <option value="EMPLOYMENT_HISTORY">Full Employment History</option>
                      <option value="GAPS_EXPLAINED">Gaps in Employment Explained</option>
                      <option value="OFFER_LETTER">Offer Letter / Contract</option>
                      <option value="PHOTO_ID_1">ID Type (Photo 1 - e.g. Passport)</option>
                      <option value="PHOTO_ID_2">ID Type (Photo 2 - e.g. Driving Licence/BRP)</option>
                      <option value="PROOF_ADDRESS_1">ID Type 1 (Proof of Address)</option>
                      <option value="PROOF_ADDRESS_2">ID Type 2 (Proof of NI / Secondary ID)</option>
                      <option value="ID_TYPE_3">ID Type 3</option>
                      <option value="ID_TYPE_4">ID Type 4</option>
                      <option value="COPIES">Verified ID Copies</option>
                      <option value="REFERENCE_1">Reference 1</option>
                      <option value="REFERENCE_2">Reference 2</option>
                      <option value="DBS">DBS Certificate</option>
                      <option value="RIGHT_TO_WORK">Right to Work / Share Code</option>
                      <option value="REFERENCE">Additional Reference</option>
                      <option value="RISK_ASSESSMENT">Risk Assessment</option>
                      <option value="OTHER">Other Supporting File</option>
                    </select>
                  </div>

                  <div>
                    <label className="block font-semibold text-gray-700 mb-1">Document Title (Optional)</label>
                    <input
                      type="text"
                      placeholder="e.g. Passport Scan (Signed)"
                      value={uploadTitle}
                      onChange={(e) => setUploadTitle(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-gray-200 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                    />
                  </div>
                </div>

                <div>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".pdf,.png,.jpg,.jpeg,.doc,.docx"
                    onChange={handleFileUpload}
                    disabled={isUploading}
                    className="block w-full text-xs text-gray-500 file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-[#224fa6] file:text-white hover:file:bg-[#1a3d82] cursor-pointer"
                  />
                  {isUploading && (
                    <div className="flex items-center gap-2 mt-2 text-xs text-blue-600 font-semibold">
                      <div className="w-3.5 h-3.5 border-2 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
                      <span>Uploading to cloud storage and attaching to onboarding record...</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Uploaded Documents List */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-gray-700">
                    Uploaded Supporting Documents ({selectedCandidate.documents?.length || 0})
                  </h4>
                  <span className="text-[11px] text-gray-400">
                    All files are transferred to Staff Management upon onboarding.
                  </span>
                </div>

                {(!selectedCandidate.documents || selectedCandidate.documents.length === 0) ? (
                  <div className="text-center py-8 bg-gray-50 rounded-xl border border-gray-200/80 text-gray-400 text-xs">
                    No supporting documents uploaded yet. Use the upload box above to attach required files.
                  </div>
                ) : (
                  <div className="divide-y divide-gray-100 border border-gray-200 rounded-xl overflow-hidden bg-white">
                    {selectedCandidate.documents.map((doc) => (
                      <div key={doc.id} className="p-3.5 flex items-center justify-between hover:bg-gray-50/80 transition-colors">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center font-bold shrink-0">
                            <FileText className="w-4 h-4" />
                          </div>
                          <div>
                            <div className="font-bold text-gray-900 text-xs flex items-center gap-2">
                              <span>{doc.title || doc.fileName}</span>
                              <span className="px-1.5 py-0.2 rounded text-[10px] font-semibold bg-gray-100 text-gray-600 uppercase border border-gray-200">
                                {doc.category.replace(/_/g, ' ')}
                              </span>
                            </div>
                            <div className="text-[11px] text-gray-400 mt-0.5 flex items-center gap-2">
                              <span>{doc.fileName}</span>
                              {doc.fileSize && <span>• {doc.fileSize}</span>}
                              <span>• Uploaded by {doc.uploadedBy?.firstName || 'User'}</span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <a
                            href={doc.fileUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="p-1.5 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                            title="Preview file"
                          >
                            <ExternalLink className="w-4 h-4" />
                          </a>
                          <button
                            onClick={() => handleDeleteDocument(doc.id)}
                            className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg transition-colors"
                            title="Delete file"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="p-4 border-t border-gray-100 bg-gray-50/80 flex justify-end">
              <button
                onClick={() => setShowDocModal(false)}
                className="px-5 py-2 bg-gray-800 hover:bg-gray-900 text-white font-bold rounded-xl text-xs transition-colors"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          MODAL 3: WITHDRAWAL / ARCHIVE MODAL (LAST BOX REQUIREMENT)
         ───────────────────────────────────────────────────────────── */}
      {showArchiveModal && candidateToArchive && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl border border-gray-200 w-full max-w-md overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="p-5 border-b border-gray-100 bg-rose-50 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-rose-600 text-white flex items-center justify-center font-bold">
                  <Archive className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-gray-900 text-base">Withdraw Candidate</h3>
                  <p className="text-xs text-rose-700">Move candidate to the Archived tab</p>
                </div>
              </div>
              <button 
                onClick={() => setShowArchiveModal(false)}
                className="p-1.5 text-gray-400 hover:text-gray-600 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4 text-xs sm:text-sm">
              <div className="bg-rose-50/70 p-3 rounded-xl border border-rose-200/80 text-rose-900 text-xs">
                Candidate: <strong>{candidateToArchive.name}</strong> ({candidateToArchive.positionAppliedFor})
              </div>

              <div>
                <label className="block font-bold text-gray-800 mb-1">
                  Reason for Withdrawal <span className="text-rose-500">* (Required in last box)</span>
                </label>
                <textarea
                  rows={3}
                  required
                  placeholder="e.g. Candidate accepted another job offer; failed right-to-work verification; withdrew application before interview..."
                  value={withdrawalReason}
                  onChange={(e) => setWithdrawalReason(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500 text-xs"
                />
              </div>

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setShowArchiveModal(false)}
                  className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-xl font-medium transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleArchiveCandidate}
                  disabled={isActionLoading || !withdrawalReason.trim()}
                  className="px-5 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl font-bold transition-colors disabled:opacity-50"
                >
                  {isActionLoading ? 'Saving...' : 'Confirm Withdrawal & Move to Archive'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          MODAL 4: COMPLETE ONBOARDING & TRANSFER TO STAFF MANAGEMENT
         ───────────────────────────────────────────────────────────── */}
      {showTransferModal && candidateToTransfer && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-gray-200 w-full max-w-lg overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="p-5 border-b border-gray-100 bg-emerald-50 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center font-bold">
                  <UserCheck className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-gray-900 text-base">Transfer to Staff Management</h3>
                  <p className="text-xs text-emerald-800">Complete onboarding & create staff profile</p>
                </div>
              </div>
              <button 
                onClick={() => setShowTransferModal(false)}
                className="p-1.5 text-gray-400 hover:text-gray-600 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4 text-xs sm:text-sm">
              <div className="bg-emerald-50/70 p-3.5 rounded-xl border border-emerald-200/80 text-emerald-900 text-xs space-y-1">
                <div>Candidate: <strong>{candidateToTransfer.name}</strong></div>
                <div>Position: <strong>{candidateToTransfer.positionAppliedFor}</strong></div>
                <div>Documents Attached: <strong>{candidateToTransfer.documents?.length || 0} files</strong></div>
              </div>

              {hasAmberOrRed(candidateToTransfer) && !candidateToTransfer.riskAssessmentCompleted && (
                <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl flex items-start gap-2 text-amber-900 text-xs">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    <strong>Warning:</strong> One or more compliance areas are marked Amber/Red and have not been risk assessed. Ensure risk assessment is completed before proceeding.
                  </div>
                </div>
              )}

              <p className="text-gray-600 text-xs leading-relaxed">
                Completing onboarding will create a live staff profile in <strong>Staff Management</strong> with status <strong>CURRENT</strong>, and automatically transfer all supporting documents into their official staff document file.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">Staff Role</label>
                  <select
                    value={transferRole}
                    onChange={(e) => setTransferRole(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 text-xs font-semibold"
                  >
                    <option value={2}>Care Worker</option>
                    <option value={6}>Support Worker</option>
                    <option value={10}>Deputy Manager</option>
                    <option value={5}>Register Manager</option>
                    <option value={11}>Service Lead</option>
                    <option value={4}>HR</option>
                    <option value={1}>Administrator</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-gray-700 mb-1">Employee Number (Optional)</label>
                  <input
                    type="text"
                    placeholder="Auto-generated (EMP-XXXX)"
                    value={transferEmpNo}
                    onChange={(e) => setTransferEmpNo(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 text-xs"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2.5 pt-3 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setShowTransferModal(false)}
                  className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-xl font-medium transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleTransferToStaff}
                  disabled={isActionLoading}
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold shadow-sm transition-colors disabled:opacity-50 flex items-center gap-1.5"
                >
                  {isActionLoading ? 'Transferring...' : 'Complete & Transfer to Staff'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Notification Toast */}
      {notification.show && (
        <div className={`fixed bottom-5 right-5 z-50 px-4 py-3 rounded-xl shadow-lg border text-xs font-bold flex items-center gap-2 animate-in slide-in-from-bottom duration-200 ${
          notification.type === 'error' 
            ? 'bg-rose-600 text-white border-rose-700 shadow-rose-900/20' 
            : 'bg-emerald-600 text-white border-emerald-700 shadow-emerald-900/20'
        }`}>
          {notification.type === 'error' ? <AlertCircle className="w-4 h-4" /> : <CheckCircle2 className="w-4 h-4" />}
          <span>{notification.message}</span>
        </div>
      )}
    </div>
  );
}

