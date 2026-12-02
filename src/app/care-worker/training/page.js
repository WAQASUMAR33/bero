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
  ExternalLink,
  Award,
  X,
  AlertCircle,
  RefreshCw,
} from 'lucide-react';
import {
  FACE_TO_FACE_COURSES,
  MONTH_NAMES,
  computeAutoNextDueDate,
  getTrainingRecordStatus,
} from '@/lib/trainingCourses';

export default function CareWorkerTrainingPage() {
  const router = useRouter();
  const [activeArea, setActiveArea] = useState('face-to-face'); // 'face-to-face' | 'e-learning'
  const [myRow, setMyRow] = useState(null);
  const [elearningList, setElearningList] = useState([]);
  const [loadingF2F, setLoadingF2F] = useState(true);
  const [loadingElearning, setLoadingElearning] = useState(true);
  const [toast, setToast] = useState({ show: false, message: '', type: 'success' });

  // Certificate upload modal for own course
  const [uploadModalCourse, setUploadModalCourse] = useState(null);
  const [certForm, setCertForm] = useState({
    lastCompletedDate: '',
    nextDueDate: '',
    certificateUrl: '',
    certificateName: '',
    notes: '',
  });
  const [uploadingFile, setUploadingFile] = useState(false);
  const [savingRecord, setSavingRecord] = useState(false);
  const fileInputRef = useRef(null);

  const showToast = (message, type = 'success') => {
    setToast({ show: true, message, type });
    setTimeout(() => setToast({ show: false, message: '', type: 'success' }), 4000);
  };

  const getAuthHeaders = () => {
    const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
    return {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };
  };

  const fetchMyTraining = async () => {
    setLoadingF2F(true);
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        router.push('/care-worker-login');
        return;
      }
      const res = await fetch('/api/training/face-to-face?scope=my', {
        headers: getAuthHeaders(),
      });
      if (res.ok) {
        const json = await res.json();
        setMyRow(json.data?.[0] || null);
      }
    } catch (err) {
      console.error('Error fetching care worker training:', err);
    } finally {
      setLoadingF2F(false);
    }
  };

  const fetchElearning = async () => {
    setLoadingElearning(true);
    try {
      const res = await fetch('/api/training/elearning?year=ALL', {
        headers: getAuthHeaders(),
      });
      if (res.ok) {
        const json = await res.json();
        setElearningList(json.data || []);
      }
    } catch (err) {
      console.error('Error fetching e-learning matrices:', err);
    } finally {
      setLoadingElearning(false);
    }
  };

  useEffect(() => {
    fetchMyTraining();
    fetchElearning();
  }, []);

  const formatDate = (val) => {
    if (!val) return '—';
    const d = new Date(val);
    return isNaN(d.getTime()) ? '—' : d.toLocaleDateString('en-GB');
  };

  const formatDateInput = (val) => {
    if (!val) return '';
    const d = new Date(val);
    return isNaN(d.getTime()) ? '' : d.toISOString().split('T')[0];
  };

  const openCourseModal = (course) => {
    const rec = myRow?.records?.[course.key] || null;
    setUploadModalCourse(course);
    setCertForm({
      lastCompletedDate: formatDateInput(rec?.lastCompletedDate),
      nextDueDate: formatDateInput(rec?.nextDueDate),
      certificateUrl: rec?.certificateUrl || '',
      certificateName: rec?.certificateName || '',
      notes: rec?.notes || '',
    });
  };

  const handleLastCompletedChange = (newDate) => {
    let autoNext = certForm.nextDueDate;
    if (uploadModalCourse?.renewalMonths && newDate) {
      const computed = computeAutoNextDueDate(uploadModalCourse.key, newDate);
      if (computed) autoNext = computed.toISOString().split('T')[0];
    }
    setCertForm((prev) => ({
      ...prev,
      lastCompletedDate: newDate,
      nextDueDate: autoNext,
    }));
  };

  const handleCertFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingFile(true);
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
            showToast(err.error || 'Failed to upload certificate', 'error');
            setUploadingFile(false);
            return;
          }
          const uploadData = await uploadRes.json();
          setCertForm((prev) => ({
            ...prev,
            certificateUrl: uploadData.fileUrl,
            certificateName: file.name,
          }));
          showToast('Certificate uploaded! Tap Save to submit.', 'success');
        } catch (err) {
          console.error(err);
          showToast('Upload error', 'error');
        } finally {
          setUploadingFile(false);
        }
      };
      reader.readAsDataURL(file);
    } catch (err) {
      console.error(err);
      setUploadingFile(false);
    }
  };

  const handleSaveOwnTraining = async (e) => {
    e.preventDefault();
    if (!uploadModalCourse) return;

    setSavingRecord(true);
    try {
      const res = await fetch('/api/training/face-to-face', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          courseKey: uploadModalCourse.key,
          lastCompletedDate: certForm.lastCompletedDate || null,
          nextDueDate: certForm.nextDueDate || null,
          certificateUrl: certForm.certificateUrl || null,
          certificateName: certForm.certificateName || null,
          notes: certForm.notes,
        }),
      });
      if (res.ok) {
        showToast(`${uploadModalCourse.name} updated successfully!`, 'success');
        setUploadModalCourse(null);
        fetchMyTraining();
      } else {
        const err = await res.json().catch(() => ({}));
        showToast(err.error || 'Failed to save training record', 'error');
      }
    } catch (err) {
      console.error(err);
      showToast('Network error saving record', 'error');
    } finally {
      setSavingRecord(false);
    }
  };

  // Compute personal stats
  const courseRows = FACE_TO_FACE_COURSES.map((course) => {
    const rec = myRow?.records?.[course.key] || null;
    const status = getTrainingRecordStatus(rec, course);
    return { course, rec, status };
  });

  const expiredCount = courseRows.filter((r) => r.status.status === 'expired').length;
  const dueSoonCount = courseRows.filter((r) => r.status.status === 'due_soon').length;
  const validCount = courseRows.filter((r) => r.status.status === 'valid').length;
  const certCount = courseRows.filter((r) => Boolean(r.rec?.certificateUrl)).length;

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Header & 2-Area Tabs */}
      <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-2xl bg-[#224fa6] text-white flex items-center justify-center shrink-0">
            <GraduationCap className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-gray-900">My Training</h1>
            <p className="text-xs sm:text-sm text-gray-500 mt-0.5">
              Track your Face-to-Face training due dates, upload certificates, and view monthly E-Learning matrices.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 p-1.5 bg-gray-100 rounded-xl w-fit">
          <button
            type="button"
            onClick={() => setActiveArea('face-to-face')}
            className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-bold transition-all flex items-center gap-2 cursor-pointer ${
              activeArea === 'face-to-face'
                ? 'bg-[#224fa6] text-white shadow-sm'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            <Users className="w-4 h-4" />
            <span>Face-to-Face</span>
            {expiredCount + dueSoonCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-full text-[10px] font-extrabold bg-red-500 text-white">
                {expiredCount + dueSoonCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveArea('e-learning')}
            className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-bold transition-all flex items-center gap-2 cursor-pointer ${
              activeArea === 'e-learning'
                ? 'bg-[#224fa6] text-white shadow-sm'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            <Laptop className="w-4 h-4" />
            <span>E-Learning Matrix</span>
          </button>
        </div>
      </div>

      {/* =================================================================
          TAB 1: FACE-TO-FACE TRAINING
         ================================================================= */}
      {activeArea === 'face-to-face' && (
        <div className="space-y-5">
          {/* Personal Overdue / Due Soon Alert */}
          {(expiredCount > 0 || dueSoonCount > 0) && (
            <div className="p-4 rounded-xl border border-red-200 bg-red-50 flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
              <div className="text-xs sm:text-sm text-red-900">
                <strong className="font-bold">Action Required on Your Training: </strong>
                {expiredCount > 0 && (
                  <span className="font-bold text-red-700">
                    You have {expiredCount} expired / overdue Face-to-Face course(s).{' '}
                  </span>
                )}
                {dueSoonCount > 0 && (
                  <span className="font-semibold text-amber-800">
                    {dueSoonCount} course(s) are due for renewal within 30 days.{' '}
                  </span>
                )}
                Please contact your manager to book a refresher or upload your new certificate below.
              </div>
            </div>
          )}

          {/* Summary KPI Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-red-600 uppercase">Expired / Overdue</span>
                <XCircle className="w-4 h-4 text-red-600" />
              </div>
              <div className="mt-2 text-2xl font-black text-red-700">{expiredCount}</div>
            </div>
            <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-amber-700 uppercase">Due in &lt;30 Days</span>
                <Clock className="w-4 h-4 text-amber-600" />
              </div>
              <div className="mt-2 text-2xl font-black text-amber-700">{dueSoonCount}</div>
            </div>
            <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-emerald-700 uppercase">Up to Date</span>
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              </div>
              <div className="mt-2 text-2xl font-black text-emerald-700">{validCount}</div>
            </div>
            <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-indigo-600 uppercase">Certificates</span>
                <Award className="w-4 h-4 text-indigo-600" />
              </div>
              <div className="mt-2 text-2xl font-black text-indigo-700">{certCount}</div>
            </div>
          </div>

          {/* Courses Table / Cards */}
          <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
              <h2 className="text-sm font-bold text-gray-900">
                Face-to-Face Training Matrix ({FACE_TO_FACE_COURSES.length} Courses)
              </h2>
              <button
                type="button"
                onClick={fetchMyTraining}
                className="p-1.5 text-gray-500 hover:text-gray-800 hover:bg-gray-100 rounded-lg cursor-pointer"
                title="Refresh"
              >
                <RefreshCw className={`w-4 h-4 ${loadingF2F ? 'animate-spin' : ''}`} />
              </button>
            </div>

            {loadingF2F ? (
              <div className="py-16 text-center text-xs text-gray-500">
                Loading your training records...
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#eaf4e6] border-b border-gray-200 text-gray-700 font-bold uppercase text-[11px]">
                    <tr>
                      <th className="py-3 px-4">Training Course</th>
                      <th className="py-3 px-4">Frequency</th>
                      <th className="py-3 px-4">Last Completed</th>
                      <th className="py-3 px-4">Next Due</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4">Certificate</th>
                      <th className="py-3 px-4 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {courseRows.map(({ course, rec, status }) => (
                      <tr key={course.key} className="hover:bg-blue-50/30 transition-colors">
                        <td className="py-3.5 px-4 font-bold text-gray-900">{course.name}</td>
                        <td className="py-3.5 px-4">
                          <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold text-[10px] border border-slate-200">
                            {course.frequencyLabel}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 font-mono text-gray-700">
                          {rec?.isNotApplicable ? 'N/A' : formatDate(rec?.lastCompletedDate)}
                        </td>
                        <td className="py-3.5 px-4 font-mono text-gray-700">
                          {rec?.isNotApplicable
                            ? 'N/A'
                            : status.nextDueDate
                              ? formatDate(status.nextDueDate)
                              : '—'}
                        </td>
                        <td className="py-3.5 px-4">
                          <span
                            className={`inline-flex items-center px-2.5 py-1 rounded-full text-[10px] uppercase tracking-wider border ${status.badge}`}
                          >
                            {status.label}
                          </span>
                        </td>
                        <td className="py-3.5 px-4">
                          {rec?.certificateUrl ? (
                            <a
                              href={rec.certificateUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 text-[#224fa6] font-bold hover:underline"
                            >
                              <Award className="w-3.5 h-3.5" />
                              <span>View Cert</span>
                            </a>
                          ) : (
                            <span className="text-gray-400">None</span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          {!rec?.isNotApplicable && (
                            <button
                              type="button"
                              onClick={() => openCourseModal(course)}
                              className="px-3 py-1.5 rounded-lg bg-blue-50 hover:bg-[#224fa6] text-[#224fa6] hover:text-white font-bold border border-blue-200 transition-colors inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Upload className="w-3.5 h-3.5" />
                              <span>{rec?.certificateUrl ? 'Update' : 'Upload Cert'}</span>
                            </button>
                          )}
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

      {/* =================================================================
          TAB 2: MONTHLY E-LEARNING MATRIX
         ================================================================= */}
      {activeArea === 'e-learning' && (
        <div className="space-y-5">
          {elearningList.length > 0 && (
            <div className="bg-gradient-to-r from-[#224fa6] to-[#1a3d82] text-white rounded-2xl p-5 shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <span className="text-[11px] uppercase tracking-wider font-bold text-blue-200">
                  Latest Monthly E-Learning Matrix
                </span>
                <h2 className="text-lg font-bold">{elearningList[0].title}</h2>
                <p className="text-xs text-blue-100">
                  {MONTH_NAMES[elearningList[0].month - 1]} {elearningList[0].year} •{' '}
                  {elearningList[0].sourceSite || 'External Training Portal'} • Uploaded{' '}
                  {formatDate(elearningList[0].createdAt)}
                </p>
              </div>
              <a
                href={elearningList[0].fileUrl}
                target="_blank"
                rel="noreferrer"
                className="px-4 py-2.5 rounded-xl bg-white text-[#224fa6] hover:bg-blue-50 font-bold text-xs sm:text-sm inline-flex items-center gap-2 shrink-0 shadow-sm transition-colors"
              >
                <ExternalLink className="w-4 h-4" />
                <span>View Latest Matrix</span>
              </a>
            </div>
          )}

          <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
              <h3 className="text-sm font-bold text-gray-900 flex items-center gap-2">
                <FileSpreadsheet className="w-4 h-4 text-[#224fa6]" />
                <span>Monthly E-Learning Matrices ({elearningList.length})</span>
              </h3>
              <button
                type="button"
                onClick={fetchElearning}
                className="p-1.5 text-gray-500 hover:text-gray-800 hover:bg-gray-100 rounded-lg cursor-pointer"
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
                  Management uploads a copy of the external E-Learning matrix each month here.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-gray-100">
                {elearningList.map((item) => (
                  <div
                    key={item.id}
                    className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-blue-50/30 transition-colors"
                  >
                    <div className="flex items-start gap-3">
                      <div className="w-10 h-10 rounded-xl bg-blue-50 text-[#224fa6] flex items-center justify-center shrink-0">
                        <FileText className="w-5 h-5" />
                      </div>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-gray-900 text-sm">{item.title}</span>
                          <span className="px-2 py-0.5 rounded bg-blue-50 text-[#224fa6] border border-blue-200 text-[10px] font-bold">
                            {MONTH_NAMES[item.month - 1]} {item.year}
                          </span>
                        </div>
                        <div className="text-xs text-gray-500 mt-0.5">
                          {item.sourceSite || 'External Training Portal'} • {item.fileName} • Uploaded{' '}
                          {formatDate(item.createdAt)}
                        </div>
                        {item.notes && (
                          <p className="text-xs text-gray-500 mt-1 italic">{item.notes}</p>
                        )}
                      </div>
                    </div>

                    <a
                      href={item.fileUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="px-3.5 py-2 rounded-xl bg-blue-50 hover:bg-[#224fa6] text-[#224fa6] hover:text-white text-xs font-bold border border-blue-200 inline-flex items-center gap-1.5 self-start sm:self-auto transition-colors"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>Open / Download</span>
                    </a>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Upload Own Face-to-Face Certificate Modal */}
      {uploadModalCourse && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-gray-200 w-full max-w-md overflow-hidden">
            <div className="p-5 border-b border-gray-100 bg-slate-50 flex items-center justify-between">
              <div>
                <h3 className="font-bold text-gray-900 text-base">
                  {uploadModalCourse.name} ({uploadModalCourse.frequencyLabel})
                </h3>
                <p className="text-xs text-gray-500">Upload certificate &amp; completion date</p>
              </div>
              <button
                type="button"
                onClick={() => setUploadModalCourse(null)}
                className="p-1.5 text-gray-400 hover:text-gray-600 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveOwnTraining} className="p-5 space-y-4 text-xs sm:text-sm">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">Date Completed</label>
                  <input
                    type="date"
                    value={certForm.lastCompletedDate}
                    onChange={(e) => handleLastCompletedChange(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-[#224fa6]/20"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">Next Due Date</label>
                  <input
                    type="date"
                    value={certForm.nextDueDate}
                    onChange={(e) =>
                      setCertForm((prev) => ({ ...prev, nextDueDate: e.target.value }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-[#224fa6]/20"
                  />
                </div>
              </div>

              <div className="p-4 rounded-xl bg-blue-50/60 border border-dashed border-blue-200 space-y-2">
                <label className="block text-xs font-bold text-blue-900">
                  Certificate File (PDF, JPG, PNG, DOC)
                </label>
                {certForm.certificateName && (
                  <div className="text-[11px] font-semibold text-emerald-700 flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Attached: {certForm.certificateName}</span>
                  </div>
                )}
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf,.png,.jpg,.jpeg,.doc,.docx"
                  onChange={handleCertFileUpload}
                  disabled={uploadingFile}
                  className="block w-full text-xs text-gray-500 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-bold file:bg-[#224fa6] file:text-white cursor-pointer"
                />
                {uploadingFile && (
                  <p className="text-xs text-blue-700 font-semibold">Uploading certificate...</p>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setUploadModalCourse(null)}
                  className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-xl font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingRecord || uploadingFile}
                  className="px-5 py-2 bg-[#224fa6] hover:bg-[#1a3d82] text-white rounded-xl font-bold disabled:opacity-50 cursor-pointer"
                >
                  {savingRecord ? 'Saving...' : 'Save Training'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Toast */}
      {toast.show && (
        <div
          className={`fixed bottom-20 lg:bottom-5 right-5 z-50 px-4 py-3 rounded-xl shadow-lg border text-xs font-bold flex items-center gap-2 ${
            toast.type === 'error'
              ? 'bg-rose-600 text-white border-rose-700'
              : 'bg-emerald-600 text-white border-emerald-700'
          }`}
        >
          {toast.type === 'error' ? (
            <AlertCircle className="w-4 h-4" />
          ) : (
            <CheckCircle2 className="w-4 h-4" />
          )}
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  );
}
