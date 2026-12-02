'use client';

import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import {
  GraduationCap,
  Laptop,
  Users,
  Upload,
  FileSpreadsheet,
  FileText,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Clock,
  Search,
  RefreshCw,
  ExternalLink,
  Trash2,
  X,
  Award,
  Calendar,
  Plus,
  AlertCircle,
} from 'lucide-react';
import Sidebar from '../components/Sidebar';
import Header from '../components/Header';
import { isManager } from '@/lib/permissions';
import {
  FACE_TO_FACE_COURSES,
  MONTH_NAMES,
  computeAutoNextDueDate,
  getTrainingRecordStatus,
} from '@/lib/trainingCourses';

export default function AdminTrainingPage() {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [activeArea, setActiveArea] = useState('face-to-face'); // 'face-to-face' | 'e-learning'
  const [notification, setNotification] = useState({ show: false, message: '', type: 'success' });

  // Face-to-Face Matrix state
  const [matrixRows, setMatrixRows] = useState([]);
  const [f2fSummary, setF2fSummary] = useState({
    totalStaff: 0,
    expired: 0,
    dueSoon: 0,
    valid: 0,
    certificates: 0,
  });
  const [loadingF2F, setLoadingF2F] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL'); // 'ALL' | 'EXPIRED' | 'DUE_SOON' | 'COMPLIANT'

  // Edit Face-to-Face Cell Modal state
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editTarget, setEditTarget] = useState(null); // { staff, course, record }
  const [editForm, setEditForm] = useState({
    lastCompletedDate: '',
    nextDueDate: '',
    isNotApplicable: false,
    certificateUrl: '',
    certificateName: '',
    notes: '',
    clearCertificate: false,
  });
  const [savingF2F, setSavingF2F] = useState(false);
  const [uploadingCert, setUploadingCert] = useState(false);
  const certInputRef = useRef(null);

  // E-Learning Monthly Matrix state
  const currentYear = new Date().getFullYear();
  const currentMonth = new Date().getMonth() + 1;
  const [selectedYear, setSelectedYear] = useState(currentYear);
  const [elearningList, setElearningList] = useState([]);
  const [loadingElearning, setLoadingElearning] = useState(true);
  const [showUploadMatrixModal, setShowUploadMatrixModal] = useState(false);
  const [matrixForm, setMatrixForm] = useState({
    month: currentMonth,
    year: currentYear,
    title: '',
    sourceSite: '',
    notes: '',
    file: null,
  });
  const [uploadingMatrix, setUploadingMatrix] = useState(false);
  const matrixFileRef = useRef(null);

  const showToast = (message, type = 'success') => {
    setNotification({ show: true, message, type });
    setTimeout(() => {
      setNotification({ show: false, message: '', type: 'success' });
    }, 4500);
  };

  useEffect(() => {
    const storedUser = localStorage.getItem('user');
    if (storedUser) {
      setUser(JSON.parse(storedUser));
    } else {
      router.push('/login');
    }
  }, [router]);

  const getAuthHeaders = () => {
    const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
    return {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };
  };

  const fetchFaceToFace = async () => {
    setLoadingF2F(true);
    try {
      const res = await fetch('/api/training/face-to-face', { headers: getAuthHeaders() });
      if (res.ok) {
        const json = await res.json();
        setMatrixRows(json.data || []);
        if (json.summary) setF2fSummary(json.summary);
      } else {
        showToast('Failed to load Face-to-Face training matrix', 'error');
      }
    } catch (err) {
      console.error(err);
      showToast('Network error loading Face-to-Face training matrix', 'error');
    } finally {
      setLoadingF2F(false);
    }
  };

  const fetchElearning = async () => {
    setLoadingElearning(true);
    try {
      const res = await fetch('/api/training/elearning?year=ALL', { headers: getAuthHeaders() });
      if (res.ok) {
        const json = await res.json();
        setElearningList(json.data || []);
      } else {
        showToast('Failed to load E-Learning matrices', 'error');
      }
    } catch (err) {
      console.error(err);
      showToast('Network error loading E-Learning matrices', 'error');
    } finally {
      setLoadingElearning(false);
    }
  };

  useEffect(() => {
    if (user) {
      fetchFaceToFace();
      fetchElearning();
    }
  }, [user]);

  const formatDateInput = (dateVal) => {
    if (!dateVal) return '';
    const d = new Date(dateVal);
    return isNaN(d.getTime()) ? '' : d.toISOString().split('T')[0];
  };

  const formatDisplayDate = (dateVal) => {
    if (!dateVal) return '';
    const d = new Date(dateVal);
    return isNaN(d.getTime()) ? '' : d.toLocaleDateString('en-GB');
  };

  // Open modal for a staff x course cell
  const openEditCellModal = (staffRow, course) => {
    const rec = staffRow.records?.[course.key] || null;
    setEditTarget({ staff: staffRow, course, record: rec });
    setEditForm({
      lastCompletedDate: formatDateInput(rec?.lastCompletedDate),
      nextDueDate: formatDateInput(rec?.nextDueDate),
      isNotApplicable: Boolean(rec?.isNotApplicable),
      certificateUrl: rec?.certificateUrl || '',
      certificateName: rec?.certificateName || '',
      notes: rec?.notes || '',
      clearCertificate: false,
    });
    setEditModalOpen(true);
  };

  const handleLastCompletedChange = (newDate) => {
    let autoNext = editForm.nextDueDate;
    if (editTarget?.course?.renewalMonths && newDate) {
      const computed = computeAutoNextDueDate(editTarget.course.key, newDate);
      if (computed) autoNext = computed.toISOString().split('T')[0];
    }
    setEditForm((prev) => ({
      ...prev,
      lastCompletedDate: newDate,
      nextDueDate: autoNext,
      isNotApplicable: false,
    }));
  };

  const handleCertificateFileSelect = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingCert(true);
    try {
      const reader = new FileReader();
      reader.onload = async () => {
        try {
          const uploadRes = await fetch('/api/upload', {
            method: 'POST',
            headers: getAuthHeaders(),
            body: JSON.stringify({ file: reader.result }),
          });
          if (!uploadRes.ok) {
            const err = await uploadRes.json().catch(() => ({}));
            showToast(err.error || 'Certificate upload failed', 'error');
            setUploadingCert(false);
            return;
          }
          const uploadData = await uploadRes.json();
          setEditForm((prev) => ({
            ...prev,
            certificateUrl: uploadData.fileUrl,
            certificateName: file.name,
            clearCertificate: false,
          }));
          showToast('Certificate uploaded — click Save Training Record to apply.', 'success');
        } catch (err) {
          console.error(err);
          showToast('Error uploading certificate', 'error');
        } finally {
          setUploadingCert(false);
        }
      };
      reader.readAsDataURL(file);
    } catch (err) {
      console.error(err);
      setUploadingCert(false);
    }
  };

  const handleSaveFaceToFace = async (e) => {
    e.preventDefault();
    if (!editTarget) return;

    setSavingF2F(true);
    try {
      const res = await fetch('/api/training/face-to-face', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          userId: editTarget.staff.id,
          courseKey: editTarget.course.key,
          lastCompletedDate: editForm.isNotApplicable ? null : editForm.lastCompletedDate || null,
          nextDueDate: editForm.isNotApplicable ? null : editForm.nextDueDate || null,
          isNotApplicable: editForm.isNotApplicable,
          certificateUrl: editForm.clearCertificate ? null : editForm.certificateUrl || null,
          certificateName: editForm.clearCertificate ? null : editForm.certificateName || null,
          clearCertificate: editForm.clearCertificate,
          notes: editForm.notes,
        }),
      });

      if (res.ok) {
        showToast(
          `Updated ${editTarget.course.name} for ${editTarget.staff.fullName}`,
          'success'
        );
        setEditModalOpen(false);
        setEditTarget(null);
        fetchFaceToFace();
      } else {
        const err = await res.json().catch(() => ({}));
        showToast(err.error || 'Failed to save training record', 'error');
      }
    } catch (err) {
      console.error(err);
      showToast('Network error saving training record', 'error');
    } finally {
      setSavingF2F(false);
    }
  };

  // Upload Monthly E-Learning Matrix
  const handleUploadElearningMatrix = async (e) => {
    e.preventDefault();
    if (!matrixForm.file) {
      showToast('Please select the monthly training matrix file to upload.', 'error');
      return;
    }

    setUploadingMatrix(true);
    try {
      const file = matrixForm.file;
      const reader = new FileReader();
      reader.onload = async () => {
        try {
          const uploadRes = await fetch('/api/upload', {
            method: 'POST',
            headers: getAuthHeaders(),
            body: JSON.stringify({ file: reader.result }),
          });
          if (!uploadRes.ok) {
            const err = await uploadRes.json().catch(() => ({}));
            showToast(err.error || 'File upload failed', 'error');
            setUploadingMatrix(false);
            return;
          }
          const uploadData = await uploadRes.json();

          const monthName = MONTH_NAMES[Number(matrixForm.month) - 1] || `Month ${matrixForm.month}`;
          const saveRes = await fetch('/api/training/elearning', {
            method: 'POST',
            headers: getAuthHeaders(),
            body: JSON.stringify({
              month: Number(matrixForm.month),
              year: Number(matrixForm.year),
              title:
                matrixForm.title.trim() ||
                `${monthName} ${matrixForm.year} E-Learning Training Matrix`,
              sourceSite: matrixForm.sourceSite.trim() || null,
              notes: matrixForm.notes.trim() || null,
              fileUrl: uploadData.fileUrl,
              fileName: file.name,
              fileSize: `${(file.size / 1024).toFixed(1)} KB`,
              fileType: file.type || null,
            }),
          });

          if (saveRes.ok) {
            showToast(`Uploaded ${monthName} ${matrixForm.year} E-Learning Matrix!`, 'success');
            setShowUploadMatrixModal(false);
            setMatrixForm({
              month: currentMonth,
              year: currentYear,
              title: '',
              sourceSite: '',
              notes: '',
              file: null,
            });
            if (matrixFileRef.current) matrixFileRef.current.value = '';
            fetchElearning();
          } else {
            const sErr = await saveRes.json().catch(() => ({}));
            showToast(sErr.error || 'Failed to save monthly matrix', 'error');
          }
        } catch (err) {
          console.error(err);
          showToast('Error saving monthly matrix', 'error');
        } finally {
          setUploadingMatrix(false);
        }
      };
      reader.readAsDataURL(file);
    } catch (err) {
      console.error(err);
      setUploadingMatrix(false);
    }
  };

  const handleDeleteElearningMatrix = async (id) => {
    if (!confirm('Delete this uploaded monthly E-Learning training matrix?')) return;
    try {
      const res = await fetch(`/api/training/elearning/${id}`, {
        method: 'DELETE',
        headers: getAuthHeaders(),
      });
      if (res.ok) {
        showToast('Monthly E-Learning matrix deleted', 'success');
        fetchElearning();
      } else {
        const err = await res.json().catch(() => ({}));
        showToast(err.error || 'Failed to delete matrix', 'error');
      }
    } catch (err) {
      console.error(err);
      showToast('Network error deleting matrix', 'error');
    }
  };

  if (!user) return null;

  const isUserManager = isManager(user);

  // Filtered Face-to-Face rows
  const filteredRows = matrixRows.filter((row) => {
    const matchesSearch =
      !searchTerm.trim() ||
      row.fullName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      row.jobRole.toLowerCase().includes(searchTerm.toLowerCase());

    if (!matchesSearch) return false;
    if (statusFilter === 'EXPIRED') return row.stats.expired > 0;
    if (statusFilter === 'DUE_SOON') return row.stats.dueSoon > 0;
    if (statusFilter === 'COMPLIANT') return row.stats.expired === 0 && row.stats.dueSoon === 0 && row.stats.valid > 0;
    return true;
  });

  // Year filter options for E-Learning
  const availableYears = Array.from(
    new Set([currentYear, currentYear - 1, currentYear + 1, ...elearningList.map((m) => m.year)])
  ).sort((a, b) => b - a);

  const matricesForYear = elearningList.filter((m) => m.year === Number(selectedYear));
  const currentMonthUploaded = elearningList.some(
    (m) => m.year === currentYear && m.month === currentMonth
  );

  return (
    <div className="flex h-screen bg-gray-50">
      <Sidebar user={user} />
      <div className="flex-1 flex flex-col overflow-hidden lg:ml-64">
        <Header user={user} />

        <main className="flex-1 overflow-y-auto p-4 sm:p-6">
          <div className="max-w-[1850px] mx-auto space-y-6">
            {/* TOP PAGE HEADER & 2-AREA SWITCHER */}
            <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="flex items-start gap-3.5">
                <div className="w-11 h-11 rounded-2xl bg-[#224fa6] text-white flex items-center justify-center shadow-sm shrink-0">
                  <GraduationCap className="w-6 h-6" />
                </div>
                <div>
                  <h1 className="text-xl sm:text-2xl font-bold text-gray-900 tracking-tight">
                    Staff Training Hub
                  </h1>
                  <p className="text-xs sm:text-sm text-gray-500 mt-0.5">
                    Manage monthly external E-Learning training matrices and track Face-to-Face training compliance &amp; certificates.
                  </p>
                </div>
              </div>

              {/* 2 Areas Switcher */}
              <div className="flex items-center gap-1.5 p-1.5 bg-gray-100 rounded-xl w-fit">
                <button
                  type="button"
                  onClick={() => setActiveArea('face-to-face')}
                  className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-bold transition-all flex items-center gap-2 cursor-pointer ${
                    activeArea === 'face-to-face'
                      ? 'bg-[#224fa6] text-white shadow-sm'
                      : 'text-gray-600 hover:text-gray-900'
                  }`}
                >
                  <Users className="w-4 h-4" />
                  <span>Face-to-Face Training</span>
                  {(f2fSummary.expired > 0 || f2fSummary.dueSoon > 0) && (
                    <span className="px-1.5 py-0.5 rounded-full text-[10px] font-extrabold bg-red-500 text-white">
                      {f2fSummary.expired + f2fSummary.dueSoon}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setActiveArea('e-learning')}
                  className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-bold transition-all flex items-center gap-2 cursor-pointer ${
                    activeArea === 'e-learning'
                      ? 'bg-[#224fa6] text-white shadow-sm'
                      : 'text-gray-600 hover:text-gray-900'
                  }`}
                >
                  <Laptop className="w-4 h-4" />
                  <span>E-Learning Matrix</span>
                  {!currentMonthUploaded && (
                    <span className="px-1.5 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-400 text-amber-950">
                      Due
                    </span>
                  )}
                </button>
              </div>
            </div>

            {/* =================================================================
                AREA 1: FACE-TO-FACE TRAINING MATRIX
               ================================================================= */}
            {activeArea === 'face-to-face' && (
              <div className="space-y-5">
                {/* Alert Banner if Expired or Due Soon */}
                {(f2fSummary.expired > 0 || f2fSummary.dueSoon > 0) && (
                  <div className="p-4 rounded-xl border border-red-200 bg-red-50/90 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <AlertTriangle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
                      <div className="text-xs sm:text-sm text-red-900">
                        <strong className="font-bold">Training Compliance Alerts: </strong>
                        {f2fSummary.expired > 0 && (
                          <span className="font-bold text-red-700">
                            {f2fSummary.expired} training item(s) EXPIRED / OVERDUE.{' '}
                          </span>
                        )}
                        {f2fSummary.dueSoon > 0 && (
                          <span className="font-semibold text-amber-800">
                            {f2fSummary.dueSoon} training item(s) due within 30 days.
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {f2fSummary.expired > 0 && (
                        <button
                          onClick={() => setStatusFilter('EXPIRED')}
                          className="px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-bold transition-colors cursor-pointer"
                        >
                          Show Overdue
                        </button>
                      )}
                      {f2fSummary.dueSoon > 0 && (
                        <button
                          onClick={() => setStatusFilter('DUE_SOON')}
                          className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold transition-colors cursor-pointer"
                        >
                          Show Due Soon
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {/* KPI Metric Cards */}
                <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4">
                  <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider">Active Staff</span>
                      <Users className="w-4 h-4 text-blue-600" />
                    </div>
                    <div className="mt-2 text-2xl font-black text-gray-900">{f2fSummary.totalStaff}</div>
                    <div className="text-[11px] text-gray-500 mt-0.5">Tracked across 10 courses</div>
                  </div>

                  <div
                    onClick={() => setStatusFilter(statusFilter === 'EXPIRED' ? 'ALL' : 'EXPIRED')}
                    className={`p-4 rounded-xl border shadow-sm cursor-pointer transition-all ${
                      statusFilter === 'EXPIRED'
                        ? 'bg-red-50 border-red-400 ring-1 ring-red-400'
                        : 'bg-white border-gray-200 hover:border-red-300'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-semibold text-red-600 uppercase tracking-wider">Expired / Overdue</span>
                      <XCircle className="w-4 h-4 text-red-600" />
                    </div>
                    <div className="mt-2 text-2xl font-black text-red-700">{f2fSummary.expired}</div>
                    <div className="text-[11px] text-red-600 mt-0.5">Immediate renewal needed</div>
                  </div>

                  <div
                    onClick={() => setStatusFilter(statusFilter === 'DUE_SOON' ? 'ALL' : 'DUE_SOON')}
                    className={`p-4 rounded-xl border shadow-sm cursor-pointer transition-all ${
                      statusFilter === 'DUE_SOON'
                        ? 'bg-amber-50 border-amber-400 ring-1 ring-amber-400'
                        : 'bg-white border-gray-200 hover:border-amber-300'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-semibold text-amber-700 uppercase tracking-wider">Due in &lt;30 Days</span>
                      <Clock className="w-4 h-4 text-amber-600" />
                    </div>
                    <div className="mt-2 text-2xl font-black text-amber-700">{f2fSummary.dueSoon}</div>
                    <div className="text-[11px] text-amber-600 mt-0.5">Book refresher session</div>
                  </div>

                  <div
                    onClick={() => setStatusFilter(statusFilter === 'COMPLIANT' ? 'ALL' : 'COMPLIANT')}
                    className={`p-4 rounded-xl border shadow-sm cursor-pointer transition-all ${
                      statusFilter === 'COMPLIANT'
                        ? 'bg-emerald-50 border-emerald-400 ring-1 ring-emerald-400'
                        : 'bg-white border-gray-200 hover:border-emerald-300'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-semibold text-emerald-700 uppercase tracking-wider">In Date / Valid</span>
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    </div>
                    <div className="mt-2 text-2xl font-black text-emerald-700">{f2fSummary.valid}</div>
                    <div className="text-[11px] text-emerald-600 mt-0.5">Compliant completions</div>
                  </div>

                  <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-semibold text-indigo-600 uppercase tracking-wider">Certificates</span>
                      <Award className="w-4 h-4 text-indigo-600" />
                    </div>
                    <div className="mt-2 text-2xl font-black text-indigo-700">{f2fSummary.certificates}</div>
                    <div className="text-[11px] text-indigo-600 mt-0.5">Uploaded on file</div>
                  </div>
                </div>

                {/* Search & Filter Controls */}
                <div className="bg-white p-4 rounded-2xl border border-gray-200 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div className="relative flex-1 max-w-md">
                    <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      placeholder="Search staff by name or job role..."
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      className="w-full pl-9 pr-4 py-2 rounded-xl text-xs sm:text-sm border border-gray-200 bg-gray-50/50 focus:outline-none focus:ring-2 focus:ring-[#224fa6]/20 focus:border-[#224fa6]"
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <div className="flex items-center gap-1 bg-gray-100 p-1 rounded-xl text-xs">
                      {[
                        { id: 'ALL', label: 'All Staff' },
                        { id: 'EXPIRED', label: 'Overdue' },
                        { id: 'DUE_SOON', label: 'Due Soon' },
                        { id: 'COMPLIANT', label: 'In Date' },
                      ].map((tab) => (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setStatusFilter(tab.id)}
                          className={`px-3 py-1.5 rounded-lg font-bold transition-colors cursor-pointer ${
                            statusFilter === tab.id
                              ? 'bg-white text-gray-900 shadow-xs'
                              : 'text-gray-600 hover:text-gray-900'
                          }`}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={fetchFaceToFace}
                      className="p-2 text-gray-500 hover:text-gray-800 hover:bg-gray-100 rounded-xl border border-gray-200 transition-colors cursor-pointer"
                      title="Refresh Matrix"
                    >
                      <RefreshCw className={`w-4 h-4 ${loadingF2F ? 'animate-spin' : ''}`} />
                    </button>
                  </div>
                </div>

                {/* Legend */}
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-gray-600 px-1">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="font-semibold text-gray-800">Click any course cell to edit dates or upload a certificate:</span>
                    <span className="inline-flex items-center gap-1">
                      <span className="w-3 h-3 rounded bg-red-600 inline-block"></span> Over Due / Expired
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="w-3 h-3 rounded bg-amber-200 border border-amber-400 inline-block"></span> Due in &le;30 days
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="w-3 h-3 rounded bg-emerald-100 border border-emerald-300 inline-block"></span> In Date / Completed
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Award className="w-3.5 h-3.5 text-blue-600" /> Certificate Uploaded
                    </span>
                  </div>
                </div>

                {/* FACE-TO-FACE SPREADSHEET MATRIX TABLE */}
                <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
                  <div className="overflow-x-auto max-h-[700px]">
                    <table className="w-full text-left border-collapse min-w-[2350px] text-xs">
                      <thead className="sticky top-0 z-20 select-none shadow-xs">
                        {/* Group Header Row 1 (Exact Excel Headers) */}
                        <tr className="bg-[#d9ead3] text-gray-900 border-b border-gray-300 divide-x divide-gray-300">
                          <th
                            rowSpan={2}
                            className="py-3 px-3.5 font-extrabold uppercase tracking-wider sticky left-0 z-30 bg-[#d9ead3] w-[190px] border-r border-gray-300"
                          >
                            Name
                          </th>
                          <th
                            rowSpan={2}
                            className="py-3 px-3 font-extrabold uppercase tracking-wider sticky left-[190px] z-30 bg-[#d9ead3] w-[145px] border-r-2 border-gray-400"
                          >
                            Job Role
                          </th>
                          {FACE_TO_FACE_COURSES.map((course) => (
                            <th
                              key={course.key}
                              colSpan={2}
                              className="py-2.5 px-2 text-center font-extrabold text-[11px] leading-tight"
                            >
                              {course.name} ({course.frequencyLabel})
                            </th>
                          ))}
                        </tr>

                        {/* Subheader Row 2: Last Completed | Next Due */}
                        <tr className="bg-[#eaf4e6] text-gray-700 border-b-2 border-gray-300 divide-x divide-gray-300">
                          {FACE_TO_FACE_COURSES.map((course) => (
                            <th
                              key={`${course.key}-sub-lc`}
                              className="py-1.5 px-2 text-center font-bold text-[10px] uppercase tracking-wider w-[100px]"
                            >
                              Last Completed
                            </th>
                          )).flatMap((lcTh, idx) => {
                            const course = FACE_TO_FACE_COURSES[idx];
                            return [
                              lcTh,
                              <th
                                key={`${course.key}-sub-nd`}
                                className="py-1.5 px-2 text-center font-bold text-[10px] uppercase tracking-wider w-[105px] border-r border-gray-300"
                              >
                                Next Due
                              </th>,
                            ];
                          })}
                        </tr>
                      </thead>

                      <tbody className="divide-y divide-gray-200 bg-white">
                        {loadingF2F ? (
                          <tr>
                            <td colSpan={22} className="text-center py-16 text-gray-500">
                              <div className="flex flex-col items-center gap-2">
                                <div className="w-8 h-8 border-4 border-[#224fa6] border-t-transparent rounded-full animate-spin" />
                                <span className="text-xs font-semibold">Loading Face-to-Face Training Matrix...</span>
                              </div>
                            </td>
                          </tr>
                        ) : filteredRows.length === 0 ? (
                          <tr>
                            <td colSpan={22} className="text-center py-16 text-gray-400">
                              No staff members match your current search/filter.
                            </td>
                          </tr>
                        ) : (
                          filteredRows.map((row) => (
                            <tr
                              key={row.id}
                              className="hover:bg-blue-50/30 transition-colors divide-x divide-gray-200"
                            >
                              {/* Sticky Name */}
                              <td className="py-2.5 px-3.5 font-bold text-gray-900 sticky left-0 z-10 bg-white border-r border-gray-200">
                                <div className="flex items-center justify-between gap-1">
                                  <span className="truncate max-w-[140px]" title={row.fullName}>
                                    {row.fullName}
                                  </span>
                                  {row.stats.expired > 0 && (
                                    <span
                                      className="px-1.5 py-0.5 rounded-full text-[9px] font-extrabold bg-red-100 text-red-700 border border-red-200 shrink-0"
                                      title={`${row.stats.expired} overdue course(s)`}
                                    >
                                      {row.stats.expired}!
                                    </span>
                                  )}
                                </div>
                              </td>

                              {/* Sticky Job Role */}
                              <td className="py-2.5 px-3 text-gray-600 font-medium sticky left-[190px] z-10 bg-white border-r-2 border-gray-300 truncate max-w-[145px]">
                                {row.jobRole}
                              </td>

                              {/* 10 Courses x (Last Completed + Next Due) */}
                              {FACE_TO_FACE_COURSES.flatMap((course) => {
                                const rec = row.records?.[course.key] || null;
                                const statusInfo = getTrainingRecordStatus(rec, course);
                                return [
                                  <td
                                    key={`${row.id}-${course.key}-lc`}
                                    onClick={() => isUserManager && openEditCellModal(row, course)}
                                    className={`py-2 px-2 text-center font-mono text-[11px] transition-colors ${
                                      isUserManager ? 'cursor-pointer hover:bg-blue-50' : ''
                                    } ${rec?.isNotApplicable ? 'bg-gray-50 text-gray-500 font-sans' : 'text-gray-700'}`}
                                    title={`Click to update ${course.name} for ${row.fullName}`}
                                  >
                                    <div className="flex flex-col items-center justify-center gap-0.5">
                                      <span>
                                        {rec?.isNotApplicable
                                          ? 'N/A'
                                          : rec?.lastCompletedDate
                                            ? formatDisplayDate(rec.lastCompletedDate)
                                            : '—'}
                                      </span>
                                      {rec?.certificateUrl && (
                                        <a
                                          href={rec.certificateUrl}
                                          target="_blank"
                                          rel="noreferrer"
                                          onClick={(e) => e.stopPropagation()}
                                          className="inline-flex items-center gap-0.5 text-[10px] font-sans font-bold text-[#224fa6] hover:underline"
                                          title={`View Certificate: ${rec.certificateName || course.name}`}
                                        >
                                          <Award className="w-3 h-3" /> Cert
                                        </a>
                                      )}
                                    </div>
                                  </td>,
                                  <td
                                    key={`${row.id}-${course.key}-nd`}
                                    onClick={() => isUserManager && openEditCellModal(row, course)}
                                    className={`py-2 px-2 text-center text-[11px] border-r border-gray-300 transition-opacity ${
                                      isUserManager ? 'cursor-pointer hover:opacity-85' : ''
                                    } ${statusInfo.cellBg}`}
                                    title={
                                      statusInfo.nextDueDate
                                        ? `${statusInfo.label} (Due: ${formatDisplayDate(statusInfo.nextDueDate)})`
                                        : statusInfo.label
                                    }
                                  >
                                    <div className="flex flex-col items-center justify-center leading-tight">
                                      <span>{statusInfo.shortLabel}</span>
                                      {statusInfo.status === 'expired' && statusInfo.nextDueDate && (
                                        <span className="text-[9px] font-mono opacity-90">
                                          {formatDisplayDate(statusInfo.nextDueDate)}
                                        </span>
                                      )}
                                      {statusInfo.status === 'due_soon' && statusInfo.nextDueDate && (
                                        <span className="text-[9px] font-mono">
                                          {formatDisplayDate(statusInfo.nextDueDate)}
                                        </span>
                                      )}
                                    </div>
                                  </td>,
                                ];
                              })}
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* =================================================================
                AREA 2: E-LEARNING MONTHLY MATRIX UPLOADS
               ================================================================= */}
            {activeArea === 'e-learning' && (
              <div className="space-y-6">
                {/* Monthly Reminder Banner */}
                {!currentMonthUploaded && (
                  <div className="p-4 rounded-xl border border-amber-300 bg-amber-50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                      <div className="text-xs sm:text-sm text-amber-950">
                        <strong>Monthly E-Learning Matrix Due:</strong> No copy of the external E-Learning training matrix has been uploaded yet for{' '}
                        <strong>
                          {MONTH_NAMES[currentMonth - 1]} {currentYear}
                        </strong>
                        .
                      </div>
                    </div>
                    {isUserManager && (
                      <button
                        type="button"
                        onClick={() => {
                          setMatrixForm({
                            month: currentMonth,
                            year: currentYear,
                            title: `${MONTH_NAMES[currentMonth - 1]} ${currentYear} E-Learning Training Matrix`,
                            sourceSite: '',
                            notes: '',
                            file: null,
                          });
                          setShowUploadMatrixModal(true);
                        }}
                        className="px-4 py-2 rounded-xl bg-[#224fa6] hover:bg-[#1a3d82] text-white text-xs font-bold flex items-center gap-1.5 shrink-0 cursor-pointer"
                      >
                        <Upload className="w-4 h-4" />
                        <span>Upload {MONTH_NAMES[currentMonth - 1]} Matrix</span>
                      </button>
                    )}
                  </div>
                )}

                {/* Year Selector + Upload Button */}
                <div className="bg-white p-5 rounded-2xl border border-gray-200 shadow-sm space-y-5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <h2 className="text-base sm:text-lg font-bold text-gray-900 flex items-center gap-2">
                        <FileSpreadsheet className="w-5 h-5 text-[#224fa6]" />
                        <span>Monthly E-Learning Training Matrix Tracker ({selectedYear})</span>
                      </h2>
                      <p className="text-xs text-gray-500 mt-0.5">
                        Upload a monthly copy of the training matrix exported from your external e-learning platform (Excel, CSV, or PDF).
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <select
                        value={selectedYear}
                        onChange={(e) => setSelectedYear(Number(e.target.value))}
                        className="px-3 py-2 rounded-xl border border-gray-200 text-xs font-bold text-gray-800 bg-gray-50 focus:outline-none focus:ring-2 focus:ring-[#224fa6]/20"
                      >
                        {availableYears.map((yr) => (
                          <option key={yr} value={yr}>
                            {yr}
                          </option>
                        ))}
                      </select>

                      {isUserManager && (
                        <button
                          type="button"
                          onClick={() => {
                            setMatrixForm({
                              month: currentMonth,
                              year: selectedYear,
                              title: '',
                              sourceSite: '',
                              notes: '',
                              file: null,
                            });
                            setShowUploadMatrixModal(true);
                          }}
                          className="px-4 py-2 rounded-xl bg-[#224fa6] hover:bg-[#1a3d82] text-white text-xs sm:text-sm font-bold flex items-center gap-2 shadow-sm transition-colors cursor-pointer"
                        >
                          <Plus className="w-4 h-4" />
                          <span>Upload Monthly Matrix</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* 12-Month Compliance Grid */}
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
                    {MONTH_NAMES.map((mName, idx) => {
                      const monthNum = idx + 1;
                      const uploads = matricesForYear.filter((m) => m.month === monthNum);
                      const isCurrent = selectedYear === currentYear && monthNum === currentMonth;
                      const isPast =
                        selectedYear < currentYear ||
                        (selectedYear === currentYear && monthNum < currentMonth);

                      return (
                        <div
                          key={mName}
                          className={`p-3.5 rounded-xl border transition-all flex flex-col justify-between gap-2 ${
                            uploads.length > 0
                              ? 'bg-emerald-50/70 border-emerald-200'
                              : isCurrent
                                ? 'bg-amber-50 border-amber-300 ring-1 ring-amber-300'
                                : isPast
                                  ? 'bg-rose-50/40 border-rose-200'
                                  : 'bg-gray-50/60 border-gray-200'
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-gray-900">{mName}</span>
                            {uploads.length > 0 ? (
                              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                            ) : isCurrent ? (
                              <Clock className="w-4 h-4 text-amber-600" />
                            ) : isPast ? (
                              <AlertCircle className="w-4 h-4 text-rose-500" />
                            ) : (
                              <Calendar className="w-4 h-4 text-gray-400" />
                            )}
                          </div>

                          {uploads.length > 0 ? (
                            <div className="space-y-1">
                              <span className="text-[11px] font-semibold text-emerald-700 block">
                                {uploads.length} copy uploaded
                              </span>
                              <a
                                href={uploads[0].fileUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 text-[11px] font-bold text-[#224fa6] hover:underline"
                              >
                                <ExternalLink className="w-3 h-3" /> Open Latest
                              </a>
                            </div>
                          ) : (
                            <div className="flex items-center justify-between">
                              <span
                                className={`text-[11px] font-semibold ${
                                  isCurrent
                                    ? 'text-amber-800'
                                    : isPast
                                      ? 'text-rose-600'
                                      : 'text-gray-400'
                                }`}
                              >
                                {isCurrent ? 'Due this month' : isPast ? 'Not uploaded' : 'Upcoming'}
                              </span>
                              {isUserManager && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setMatrixForm({
                                      month: monthNum,
                                      year: selectedYear,
                                      title: `${mName} ${selectedYear} E-Learning Training Matrix`,
                                      sourceSite: '',
                                      notes: '',
                                      file: null,
                                    });
                                    setShowUploadMatrixModal(true);
                                  }}
                                  className="text-[10px] font-bold text-[#224fa6] hover:underline cursor-pointer"
                                >
                                  + Upload
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Uploaded Monthly Copies Archive Table */}
                <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
                  <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
                    <h3 className="text-sm font-bold text-gray-900">
                      Uploaded E-Learning Matrices Archive ({elearningList.length})
                    </h3>
                    <button
                      type="button"
                      onClick={fetchElearning}
                      className="p-1.5 text-gray-500 hover:text-gray-800 hover:bg-gray-100 rounded-lg transition-colors cursor-pointer"
                    >
                      <RefreshCw className={`w-4 h-4 ${loadingElearning ? 'animate-spin' : ''}`} />
                    </button>
                  </div>

                  {loadingElearning ? (
                    <div className="py-16 text-center text-xs text-gray-500">
                      Loading monthly E-Learning matrices...
                    </div>
                  ) : elearningList.length === 0 ? (
                    <div className="py-16 text-center text-gray-400 space-y-2">
                      <FileSpreadsheet className="w-10 h-10 mx-auto text-gray-300" />
                      <p className="text-sm font-semibold text-gray-600">
                        No monthly E-Learning matrices uploaded yet
                      </p>
                      <p className="text-xs text-gray-400">
                        Click &ldquo;Upload Monthly Matrix&rdquo; above to attach your export from the external training site.
                      </p>
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-slate-50 border-b border-gray-200 text-gray-600 font-bold uppercase text-[11px]">
                          <tr>
                            <th className="py-3 px-4">Month / Year</th>
                            <th className="py-3 px-4">Title &amp; File</th>
                            <th className="py-3 px-4">External Training Site</th>
                            <th className="py-3 px-4">Uploaded By</th>
                            <th className="py-3 px-4">Date Uploaded</th>
                            <th className="py-3 px-4 text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                          {elearningList.map((item) => (
                            <tr key={item.id} className="hover:bg-blue-50/30 transition-colors">
                              <td className="py-3.5 px-4">
                                <span className="px-2.5 py-1 rounded-lg bg-blue-50 text-[#224fa6] border border-blue-200 font-bold">
                                  {MONTH_NAMES[item.month - 1]} {item.year}
                                </span>
                              </td>
                              <td className="py-3.5 px-4">
                                <div className="font-bold text-gray-900">{item.title}</div>
                                <div className="text-[11px] text-gray-500 flex items-center gap-1.5 mt-0.5">
                                  <FileText className="w-3 h-3" />
                                  <span>{item.fileName}</span>
                                  {item.fileSize && <span>• {item.fileSize}</span>}
                                </div>
                                {item.notes && (
                                  <p className="text-[11px] text-gray-500 mt-1 italic">{item.notes}</p>
                                )}
                              </td>
                              <td className="py-3.5 px-4 text-gray-700 font-medium">
                                {item.sourceSite || 'External Training Portal'}
                              </td>
                              <td className="py-3.5 px-4 text-gray-700">
                                {item.uploadedBy
                                  ? `${item.uploadedBy.firstName} ${item.uploadedBy.lastName}`
                                  : 'Admin'}
                              </td>
                              <td className="py-3.5 px-4 text-gray-500 font-mono">
                                {formatDisplayDate(item.createdAt)}
                              </td>
                              <td className="py-3.5 px-4 text-right">
                                <div className="inline-flex items-center gap-1.5">
                                  <a
                                    href={item.fileUrl}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="px-3 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-[#224fa6] font-bold inline-flex items-center gap-1 border border-blue-200 transition-colors"
                                  >
                                    <ExternalLink className="w-3.5 h-3.5" />
                                    <span>View / Download</span>
                                  </a>
                                  {isUserManager && (
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteElearningMatrix(item.id)}
                                      className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 transition-colors cursor-pointer"
                                      title="Delete Matrix"
                                    >
                                      <Trash2 className="w-4 h-4" />
                                    </button>
                                  )}
                                </div>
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
        </main>
      </div>

      {/* =================================================================
          MODAL 1: EDIT FACE-TO-FACE TRAINING CELL & UPLOAD CERTIFICATE
         ================================================================= */}
      {editModalOpen && editTarget && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-gray-200 w-full max-w-lg overflow-hidden">
            <div className="p-5 border-b border-gray-100 bg-slate-50 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#224fa6] text-white flex items-center justify-center">
                  <Award className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-gray-900 text-base">
                    {editTarget.course.name} ({editTarget.course.frequencyLabel})
                  </h3>
                  <p className="text-xs text-gray-500">
                    Staff: <strong className="text-gray-800">{editTarget.staff.fullName}</strong> ({editTarget.staff.jobRole})
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEditModalOpen(false)}
                className="p-1.5 text-gray-400 hover:text-gray-600 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveFaceToFace} className="p-6 space-y-4 text-xs sm:text-sm">
              {/* N/A Checkbox */}
              <label className="flex items-center gap-2.5 p-3 rounded-xl bg-gray-50 border border-gray-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={editForm.isNotApplicable}
                  onChange={(e) =>
                    setEditForm((prev) => ({
                      ...prev,
                      isNotApplicable: e.target.checked,
                    }))
                  }
                  className="w-4 h-4 rounded text-[#224fa6] focus:ring-[#224fa6]"
                />
                <span className="text-xs font-semibold text-gray-700">
                  Mark as Not Applicable (N/A) for this staff role
                </span>
              </label>

              {!editForm.isNotApplicable && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-gray-700 mb-1">
                      Last Completed Date
                    </label>
                    <input
                      type="date"
                      value={editForm.lastCompletedDate}
                      onChange={(e) => handleLastCompletedChange(e.target.value)}
                      className="w-full px-3.5 py-2 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-[#224fa6]/20 focus:border-[#224fa6]"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-gray-700 mb-1">
                      Next Due Date{' '}
                      {editTarget.course.renewalMonths ? (
                        <span className="text-[11px] font-normal text-gray-400">(Auto +1 yr)</span>
                      ) : (
                        <span className="text-[11px] font-normal text-gray-400">(Optional)</span>
                      )}
                    </label>
                    <input
                      type="date"
                      value={editForm.nextDueDate}
                      onChange={(e) =>
                        setEditForm((prev) => ({ ...prev, nextDueDate: e.target.value }))
                      }
                      className="w-full px-3.5 py-2 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-[#224fa6]/20 focus:border-[#224fa6]"
                    />
                  </div>
                </div>
              )}

              {/* Certificate Upload */}
              <div className="p-4 rounded-xl bg-blue-50/60 border border-dashed border-blue-200 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-blue-900 flex items-center gap-1.5">
                    <Upload className="w-4 h-4 text-blue-600" />
                    Training Certificate
                  </span>
                  {editForm.certificateUrl && !editForm.clearCertificate && (
                    <div className="flex items-center gap-2">
                      <a
                        href={editForm.certificateUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="text-xs font-bold text-[#224fa6] hover:underline flex items-center gap-1"
                      >
                        <ExternalLink className="w-3.5 h-3.5" /> View
                      </a>
                      <button
                        type="button"
                        onClick={() =>
                          setEditForm((prev) => ({
                            ...prev,
                            certificateUrl: '',
                            certificateName: '',
                            clearCertificate: true,
                          }))
                        }
                        className="text-xs font-semibold text-rose-600 hover:underline cursor-pointer"
                      >
                        Remove
                      </button>
                    </div>
                  )}
                </div>

                {editForm.certificateName && !editForm.clearCertificate && (
                  <div className="text-[11px] text-emerald-700 font-semibold flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Attached: {editForm.certificateName}</span>
                  </div>
                )}

                <input
                  ref={certInputRef}
                  type="file"
                  accept=".pdf,.png,.jpg,.jpeg,.doc,.docx"
                  onChange={handleCertificateFileSelect}
                  disabled={uploadingCert}
                  className="block w-full text-xs text-gray-500 file:mr-3 file:py-1.5 file:px-3.5 file:rounded-lg file:border-0 file:text-xs file:font-bold file:bg-[#224fa6] file:text-white hover:file:bg-[#1a3d82] cursor-pointer"
                />
                {uploadingCert && (
                  <div className="text-xs text-blue-700 font-semibold flex items-center gap-2">
                    <div className="w-3.5 h-3.5 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
                    <span>Uploading certificate...</span>
                  </div>
                )}
                <p className="text-[10px] text-gray-500">
                  Uploaded certificates are also automatically filed under this staff member&apos;s Documents in Staff Management.
                </p>
              </div>

              <div>
                <label className="block font-semibold text-gray-700 mb-1">Notes / Training Provider</label>
                <textarea
                  rows={2}
                  placeholder="Optional trainer name, venue, or refresher notes..."
                  value={editForm.notes}
                  onChange={(e) => setEditForm((prev) => ({ ...prev, notes: e.target.value }))}
                  className="w-full px-3.5 py-2 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-[#224fa6]/20 text-xs"
                />
              </div>

              <div className="flex justify-end gap-2.5 pt-3 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setEditModalOpen(false)}
                  className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-xl font-medium transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingF2F || uploadingCert}
                  className="px-5 py-2 bg-[#224fa6] hover:bg-[#1a3d82] text-white rounded-xl font-bold shadow-sm transition-colors disabled:opacity-50 cursor-pointer"
                >
                  {savingF2F ? 'Saving...' : 'Save Training Record'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =================================================================
          MODAL 2: UPLOAD MONTHLY E-LEARNING TRAINING MATRIX
         ================================================================= */}
      {showUploadMatrixModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-gray-200 w-full max-w-lg overflow-hidden">
            <div className="p-5 border-b border-gray-100 bg-slate-50 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#224fa6] text-white flex items-center justify-center">
                  <FileSpreadsheet className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-gray-900 text-base">
                    Upload Monthly E-Learning Matrix
                  </h3>
                  <p className="text-xs text-gray-500">
                    Attach the monthly matrix export from your external training site
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowUploadMatrixModal(false)}
                className="p-1.5 text-gray-400 hover:text-gray-600 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleUploadElearningMatrix} className="p-6 space-y-4 text-xs sm:text-sm">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">Month *</label>
                  <select
                    value={matrixForm.month}
                    onChange={(e) =>
                      setMatrixForm((prev) => ({ ...prev, month: Number(e.target.value) }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 bg-white focus:outline-none focus:ring-2 focus:ring-[#224fa6]/20"
                  >
                    {MONTH_NAMES.map((name, idx) => (
                      <option key={name} value={idx + 1}>
                        {name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">Year *</label>
                  <select
                    value={matrixForm.year}
                    onChange={(e) =>
                      setMatrixForm((prev) => ({ ...prev, year: Number(e.target.value) }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 bg-white focus:outline-none focus:ring-2 focus:ring-[#224fa6]/20"
                  >
                    {[currentYear - 1, currentYear, currentYear + 1].map((yr) => (
                      <option key={yr} value={yr}>
                        {yr}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-gray-700 mb-1">Title (Optional)</label>
                <input
                  type="text"
                  placeholder={`${MONTH_NAMES[matrixForm.month - 1]} ${matrixForm.year} E-Learning Training Matrix`}
                  value={matrixForm.title}
                  onChange={(e) => setMatrixForm((prev) => ({ ...prev, title: e.target.value }))}
                  className="w-full px-3.5 py-2 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-[#224fa6]/20"
                />
              </div>

              <div>
                <label className="block font-semibold text-gray-700 mb-1">
                  External Training Site / Provider
                </label>
                <input
                  type="text"
                  placeholder="e.g. Skills for Care, Care Skills Academy, Grey Matter Learning..."
                  value={matrixForm.sourceSite}
                  onChange={(e) =>
                    setMatrixForm((prev) => ({ ...prev, sourceSite: e.target.value }))
                  }
                  className="w-full px-3.5 py-2 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-[#224fa6]/20"
                />
              </div>

              <div className="p-4 rounded-xl bg-blue-50/60 border border-dashed border-blue-200 space-y-2">
                <label className="block text-xs font-bold text-blue-900">
                  Training Matrix File (.xlsx, .xls, .csv, .pdf, image) *
                </label>
                <input
                  ref={matrixFileRef}
                  type="file"
                  required
                  accept=".xlsx,.xls,.csv,.pdf,.png,.jpg,.jpeg,.doc,.docx"
                  onChange={(e) =>
                    setMatrixForm((prev) => ({ ...prev, file: e.target.files?.[0] || null }))
                  }
                  className="block w-full text-xs text-gray-500 file:mr-3 file:py-1.5 file:px-3.5 file:rounded-lg file:border-0 file:text-xs file:font-bold file:bg-[#224fa6] file:text-white hover:file:bg-[#1a3d82] cursor-pointer"
                />
              </div>

              <div>
                <label className="block font-semibold text-gray-700 mb-1">Notes</label>
                <textarea
                  rows={2}
                  placeholder="Optional summary of compliance % or actions from this month's matrix..."
                  value={matrixForm.notes}
                  onChange={(e) => setMatrixForm((prev) => ({ ...prev, notes: e.target.value }))}
                  className="w-full px-3.5 py-2 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-[#224fa6]/20 text-xs"
                />
              </div>

              <div className="flex justify-end gap-2.5 pt-3 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setShowUploadMatrixModal(false)}
                  className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-xl font-medium transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={uploadingMatrix}
                  className="px-5 py-2 bg-[#224fa6] hover:bg-[#1a3d82] text-white rounded-xl font-bold shadow-sm transition-colors disabled:opacity-50 cursor-pointer"
                >
                  {uploadingMatrix ? 'Uploading...' : 'Upload Monthly Matrix'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {notification.show && (
        <div
          className={`fixed bottom-5 right-5 z-50 px-4 py-3 rounded-xl shadow-lg border text-xs font-bold flex items-center gap-2 ${
            notification.type === 'error'
              ? 'bg-rose-600 text-white border-rose-700'
              : 'bg-emerald-600 text-white border-emerald-700'
          }`}
        >
          {notification.type === 'error' ? (
            <AlertCircle className="w-4 h-4" />
          ) : (
            <CheckCircle2 className="w-4 h-4" />
          )}
          <span>{notification.message}</span>
        </div>
      )}
    </div>
  );
}
