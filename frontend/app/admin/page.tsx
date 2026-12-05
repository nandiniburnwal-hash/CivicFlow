'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { CategoryBadge } from '@/components/CategoryBadge';
import { IssueDetailModal } from '@/components/IssueDetailModal';
import { ToastNotification } from '@/components/ToastNotification';
import { Issue, IssueStatus } from '@/lib/types';
import { API_BASE_URL } from '@/lib/api';
import {
  Landmark,
  LogOut,
  ClipboardList,
  Search,
  Filter,
  SlidersHorizontal,
  FileText,
  AlertCircle,
  Clock,
  CheckCircle2,
  UserCheck,
  Menu,
  X,
  User,
} from 'lucide-react';

function AdminStatusBadge({ status }: { status: IssueStatus }) {
  const configs: Record<
    IssueStatus,
    {
      label: string;
      bg: string;
      text: string;
      border: string;
      dot: string;
      icon: React.ReactNode;
    }
  > = {
    REPORTED: {
      label: 'Reported',
      bg: 'bg-[#EAF0F8]',
      text: 'text-[#17365D]',
      border: 'border-[#C5D5E8]',
      dot: 'bg-[#17365D]',
      icon: <AlertCircle className="w-3.5 h-3.5" aria-hidden="true" />,
    },
    ASSIGNED: {
      label: 'Assigned',
      bg: 'bg-[#FEF6E7]',
      text: 'text-[#9A5B13]',
      border: 'border-[#F6D89C]',
      dot: 'bg-[#E9A23B]',
      icon: <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />,
    },
    IN_PROGRESS: {
      label: 'In Progress',
      bg: 'bg-[#FFF2E2]',
      text: 'text-[#9C4215]',
      border: 'border-[#F7C99B]',
      dot: 'bg-[#D97706]',
      icon: <Clock className="w-3.5 h-3.5" aria-hidden="true" />,
    },
    RESOLVED: {
      label: 'Resolved',
      bg: 'bg-[#EAF4EE]',
      text: 'text-[#287A48]',
      border: 'border-[#BBDCC7]',
      dot: 'bg-[#287A48]',
      icon: <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />,
    },
  };

  const config = configs[status] || configs.REPORTED;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-sm border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${config.bg} ${config.text} ${config.border}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${config.dot}`} />
      {config.icon}
      <span>{config.label}</span>
    </span>
  );
}

export default function AdminDashboardPage() {
  const [issues, setIssues] = useState<Issue[]>([]);
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [isLoading, setIsLoading] = useState(true);
  const [issuesError, setIssuesError] = useState('');
  const [isAssigning, setIsAssigning] = useState(false);
  const [selectedIssue, setSelectedIssue] = useState<Issue | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [adminDisplay, setAdminDisplay] = useState<string | null>(null);

  const [toast, setToast] = useState<{
    title: string;
    message: string;
    type: 'success' | 'info' | 'warning' | 'error';
  } | null>(null);

  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalIssues, setTotalIssues] = useState(0);
  const [summaryStats, setSummaryStats] = useState<{
    total: number;
    reported: number;
    inProgress: number;
    resolved: number;
  } | null>(null);

  const ITEMS_PER_PAGE = 10;
  const router = useRouter();

  // Fetch all issues when the Admin dashboard loads or filters/page change
  useEffect(() => {
    const fetchIssues = async () => {
      try {
        setIsLoading(true);
        setIssuesError('');
        const token = localStorage.getItem('access_token');

        // Check whether the user is logged in
        if (!token) {
          router.push('/login');
          return;
        }

        // Decode JWT to check the user's role
        const payload = JSON.parse(atob(token.split('.')[1]));

        if (payload.role !== 'ADMIN') {
          router.push('/dashboard');
          return;
        }

        const identity =
          typeof payload?.name === 'string' && payload.name.trim()
            ? payload.name.trim()
            : typeof payload?.email === 'string' && payload.email.trim()
              ? payload.email.trim()
              : null;

        // Build query params
        const params = new URLSearchParams({
          page: String(currentPage),
          limit: String(ITEMS_PER_PAGE),
        });

        // Add search only when the search box is not empty
        if (searchQuery.trim()) {
          params.set('search', searchQuery.trim());
        }

        // Add status only when a specific status is selected
        if (statusFilter !== 'ALL') {
          params.set('status', statusFilter);
        }

        // Fetch issues from the NestJS backend
        const response = await fetch(
          `${API_BASE_URL}/issues?${params.toString()}`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        );

        if (response.status === 401) {
          localStorage.removeItem('access_token');
          router.replace('/login');
          return;
        }

        if (!response.ok) {
          setIssuesError(
            response.status === 403
              ? 'You are not authorized to access these issues.'
              : `Unable to fetch issues. Server responded with status ${response.status}.`
          );
          setIsCheckingAuth(false);
          return;
        }
        const data = await response.json();

        if (!Array.isArray(data.data)) {
          throw new Error('Unexpected response format from server');
        }

        setAdminDisplay(identity);
        setIssues(data.data);
        setTotalPages(data.meta.totalPages);
        setTotalIssues(data.meta.totalIssues);

        if (
          typeof data.meta?.totalUserIssues === 'number' &&
          typeof data.meta?.totalAssignedAndInProgressIssues === 'number' &&
          typeof data.meta?.totalResolvedIssues === 'number'
        ) {
          const globalTotal = data.meta.totalUserIssues;
          const globalInProgress = data.meta.totalAssignedAndInProgressIssues;
          const globalResolved = data.meta.totalResolvedIssues;
          const globalReported = Math.max(
            0,
            globalTotal - globalInProgress - globalResolved
          );

          setSummaryStats({
            total: globalTotal,
            reported: globalReported,
            inProgress: globalInProgress,
            resolved: globalResolved,
          });
        } else {
          setSummaryStats(null);
        }

        setIsCheckingAuth(false);
      } catch (error) {
        console.warn('Issue fetching request failed:', error);
        setIssuesError('Unable to load issues. Please try again later.');
        setIsCheckingAuth(false);
      } finally {
        setIsLoading(false);
      }
    };

    fetchIssues();
  }, [router, currentPage, searchQuery, statusFilter]);

  const syncSummaryOnStatusChange = (
    prevStatus: IssueStatus | undefined,
    nextStatus: IssueStatus
  ) => {
    if (!prevStatus || prevStatus === nextStatus) return;

    setSummaryStats((prev) => {
      if (!prev) return prev;
      let { reported, inProgress, resolved } = prev;

      if (prevStatus === 'REPORTED') reported = Math.max(0, reported - 1);
      else if (prevStatus === 'ASSIGNED' || prevStatus === 'IN_PROGRESS')
        inProgress = Math.max(0, inProgress - 1);
      else if (prevStatus === 'RESOLVED') resolved = Math.max(0, resolved - 1);

      if (nextStatus === 'REPORTED') reported += 1;
      else if (nextStatus === 'ASSIGNED' || nextStatus === 'IN_PROGRESS')
        inProgress += 1;
      else if (nextStatus === 'RESOLVED') resolved += 1;

      return { ...prev, reported, inProgress, resolved };
    });
  };

  // Handle status changes via backend PATCH
  const handleStatusChange = async (
    issueId: string,
    newStatus: IssueStatus
  ) => {
    try {
      const token = localStorage.getItem('access_token');

      if (!token) {
        router.push('/login');
        return;
      }

      const targetIssue =
        issues.find((i) => i.id === issueId) ??
        (selectedIssue?.id === issueId ? selectedIssue : undefined);

      if (
        newStatus === 'ASSIGNED' &&
        !targetIssue?.assignedToId &&
        !targetIssue?.assignedTo
      ) {
        setToast({
          title: 'Officer Assignment Required',
          message: 'Assign an officer before marking this issue as assigned.',
          type: 'warning',
        });
        return;
      }

      const previousStatus = targetIssue?.status;

      const response = await fetch(
        `${API_BASE_URL}/issues/${issueId}/status`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            status: newStatus,
          }),
        }
      );

      if (!response.ok) {
        const errorData = await response.json().catch(() => null);

        setToast({
          title: 'Update Failed',
          message: Array.isArray(errorData?.message)
            ? errorData.message.join(', ')
            : errorData?.message || 'Unable to update issue status.',
          type: 'error',
        });

        return;
      }

      const updatedIssue: Issue = await response.json();

      setIssues((prevIssues) =>
        prevIssues.map((issue) =>
          issue.id === issueId ? { ...issue, ...updatedIssue } : issue
        )
      );
      setSelectedIssue((prevIssue) =>
        prevIssue?.id === issueId ? { ...prevIssue, ...updatedIssue } : prevIssue
      );
      syncSummaryOnStatusChange(previousStatus, updatedIssue.status);

      setToast({
        title: 'Status Updated',
        message: `Issue status changed to ${updatedIssue.status.replace('_', ' ')}.`,
        type: 'success',
      });
    } catch (error) {
      console.warn('Status update request failed:', error);

      setToast({
        title: 'Network Error',
        message: 'Unable to connect to the server. Please try again.',
        type: 'error',
      });
    }
  };

  const handleAssignIssue = async (issueId: string, officerId: string) => {
    try {
      setIsAssigning(true);
      const token = localStorage.getItem('access_token');

      if (!token) {
        router.push('/login');
        return;
      }

      const previousStatus = issues.find((i) => i.id === issueId)?.status;

      const response = await fetch(
        `${API_BASE_URL}/issues/${issueId}/assign`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            officerId: officerId,
          }),
        }
      );

      if (!response.ok) {
        const errorData = await response.json().catch(() => null);

        setToast({
          title: 'Assignment Failed',
          message: Array.isArray(errorData?.message)
            ? errorData.message.join(', ')
            : errorData?.message || 'Unable to assign issue.',
          type: 'error',
        });

        return;
      }

      const updatedIssue: Issue = await response.json();

      setIssues((prevIssues) =>
        prevIssues.map((issue) =>
          issue.id === issueId ? { ...issue, ...updatedIssue } : issue
        )
      );

      setSelectedIssue((prevIssue) =>
        prevIssue?.id === issueId
          ? { ...prevIssue, ...updatedIssue }
          : prevIssue
      );
      syncSummaryOnStatusChange(previousStatus, updatedIssue.status);

      setToast({
        title: 'Officer Assigned',
        message: 'The issue has been successfully assigned.',
        type: 'success',
      });
    } catch (error) {
      console.warn('Officer assignment request failed:', error);

      setToast({
        title: 'Network Error',
        message: 'Unable to connect to the server. Please try again.',
        type: 'error',
      });
    } finally {
      setIsAssigning(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('access_token');
    router.replace('/login');
  };

  if (isCheckingAuth) {
    return (
      <div className="min-h-screen flex flex-col bg-[#F3F5F7] text-[#25364A]">
        <div className="h-1 w-full bg-[#17365D] border-b border-[#E9A23B]" />
        <div className="flex-1 flex items-center justify-center p-6">
          <div className="bg-[#FFFFFF] border border-[#D5DCE4] rounded-sm px-6 py-5 shadow-[0_1px_2px_rgba(23,54,93,0.06)] text-center">
            <p className="text-sm font-semibold text-[#17365D]">
              Verifying administrator access...
            </p>
            <p className="mt-1 text-xs text-[#4A5B6E]">
              Please wait while the administration console loads.
            </p>
          </div>
        </div>
      </div>
    );
  }

  const hasActiveFilters =
    searchQuery.trim() !== '' || statusFilter !== 'ALL';
  const displayTotalPages = Math.max(totalPages, 1);

  return (
    <div className="min-h-screen flex flex-col bg-[#F3F5F7] text-[#25364A]">
      {toast && (
        <ToastNotification
          title={toast.title}
          message={toast.message}
          type={toast.type}
          onClose={() => setToast(null)}
        />
      )}

      {/* Detail & Manage Modal */}
      <IssueDetailModal
        issue={selectedIssue}
        onClose={() => setSelectedIssue(null)}
        isAdmin={true}
        onStatusChange={handleStatusChange}
        onAssignIssue={handleAssignIssue}
        isAssigning={isAssigning}
      />

      {/* Subtle Top Civic Accent Strip */}
      <div className="h-1 w-full bg-[#17365D] border-b border-[#E9A23B] shrink-0" />

      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-30 w-full bg-[#FFFFFF] border-b border-[#D5DCE4] shrink-0">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-2.5 sm:px-6 lg:px-8">
          {/* Left: Brand & Subtitle */}
          <Link href="/admin" className="flex items-center gap-3 shrink-0">
            <div className="flex h-9 w-9 items-center justify-center rounded-sm bg-[#17365D] text-[#FFFFFF] border border-[#102845] shrink-0">
              <Landmark className="h-4.5 w-4.5" aria-hidden="true" />
            </div>
            <div>
              <div className="text-base sm:text-lg font-bold tracking-tight text-[#17365D] leading-tight">
                CivicFlow
              </div>
              <p className="text-[11px] sm:text-xs font-medium text-[#4A5B6E] leading-tight">
                Administration Portal
              </p>
            </div>
          </Link>

          {/* Centre: Active Portal Indicator */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center"
          >
            <Link
              href="/admin"
              className="px-3.5 py-2 text-sm font-semibold text-[#17365D] border-b-2 border-[#17365D]"
            >
              Admin Portal
            </Link>
          </nav>

          {/* Right: Admin Identity & Logout */}
          <div className="hidden md:flex items-center gap-3">
            {adminDisplay && (
              <div className="inline-flex items-center gap-2 rounded-sm border border-[#D5DCE4] bg-[#F8FAFC] px-3 py-1.5 text-xs text-[#25364A]">
                <User
                  className="h-3.5 w-3.5 text-[#17365D] shrink-0"
                  aria-hidden="true"
                />
                <span className="max-w-[200px] truncate font-medium">
                  {adminDisplay}
                </span>
              </div>
            )}

            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-sm border border-[#D5DCE4] bg-[#FFFFFF] px-3 py-1.5 text-xs sm:text-sm font-semibold text-[#17365D] hover:bg-[#F3F5F7] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#17365D] transition-colors"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              <span>Logout</span>
            </button>
          </div>

          {/* Mobile Menu Toggle */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="md:hidden inline-flex items-center justify-center p-2 rounded-sm border border-[#D5DCE4] text-[#17365D] hover:bg-[#F3F5F7] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#17365D]"
            aria-expanded={mobileMenuOpen}
            aria-label="Toggle administration menu"
          >
            {mobileMenuOpen ? (
              <X className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Menu className="h-5 w-5" aria-hidden="true" />
            )}
          </button>
        </div>

        {/* Mobile Dropdown Menu */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-[#D5DCE4] bg-[#FFFFFF] px-4 py-3 space-y-2">
            {adminDisplay && (
              <div className="flex items-center gap-2 rounded-sm border border-[#D5DCE4] bg-[#F8FAFC] px-3 py-2 text-xs text-[#25364A]">
                <User
                  className="h-3.5 w-3.5 text-[#17365D] shrink-0"
                  aria-hidden="true"
                />
                <span className="truncate font-medium">{adminDisplay}</span>
              </div>
            )}
            <Link
              href="/admin"
              onClick={() => setMobileMenuOpen(false)}
              className="block px-3 py-2 text-sm font-semibold text-[#17365D] bg-[#EDF2F7] rounded-sm"
            >
              Admin Portal
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-sm border border-[#D5DCE4] bg-[#FFFFFF] px-3 py-2 text-sm font-semibold text-[#17365D] hover:bg-[#F3F5F7]"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              <span>Logout</span>
            </button>
          </div>
        )}
      </header>

      {/* Main Body Shell: Sidebar + Content */}
      <div className="flex-1 flex flex-col lg:flex-row max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-5 gap-5">
        {/* Left Sidebar */}
        <aside
          aria-label="Administration navigation"
          className="w-full lg:w-60 shrink-0"
        >
          <div className="bg-[#FFFFFF] border border-[#D5DCE4] rounded-sm shadow-[0_1px_2px_rgba(23,54,93,0.06)] overflow-hidden">
            <div className="bg-[#17365D] px-4 py-2.5 border-b border-[#102845]">
              <h2 className="text-[11px] font-bold uppercase tracking-wider text-[#FFFFFF]">
                ADMINISTRATION
              </h2>
            </div>

            <nav className="p-2">
              <Link
                href="/admin"
                aria-current="page"
                className="flex items-center gap-2.5 px-3 py-2.5 text-sm font-semibold rounded-sm bg-[#EDF2F7] text-[#17365D] border-l-4 border-l-[#17365D]"
              >
                <ClipboardList className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Issue Management</span>
              </Link>
            </nav>
          </div>
        </aside>

        {/* Main Administration Content */}
        <main className="flex-1 min-w-0 space-y-5">
          {/* Header Panel */}
          <section className="bg-[#FFFFFF] border border-[#D5DCE4] border-l-4 border-l-[#17365D] rounded-sm shadow-[0_1px_2px_rgba(23,54,93,0.06)] px-5 py-4">
            <div className="flex items-center gap-2 mb-1">
              <span
                className="inline-block h-2 w-2 rounded-full bg-[#E9A23B]"
                aria-hidden="true"
              />
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#17365D]">
                Municipal Administration Console
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#17365D]">
              Admin Dashboard
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-[#4A5B6E]">
              Monitor, review and manage civic issues reported by citizens.
            </p>
          </section>

          {/* Four Summary Statistic Cards (from backend meta counts) */}
          {summaryStats && (
            <section
              aria-label="System-wide issue summary"
              className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4"
            >
              {/* Card 1: Total Issues */}
              <div className="bg-[#FFFFFF] border border-[#D5DCE4] border-t-4 border-t-[#17365D] rounded-sm shadow-[0_1px_2px_rgba(23,54,93,0.06)] p-4 flex flex-col justify-between">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#4A5B6E]">
                    Total Issues
                  </span>
                  <div className="flex h-8 w-8 items-center justify-center rounded-sm bg-[#EDF2F7] text-[#17365D] border border-[#D5DCE4]">
                    <FileText className="h-4 w-4" aria-hidden="true" />
                  </div>
                </div>
                <div className="mt-2.5 text-2xl font-bold text-[#17365D]">
                  {summaryStats.total}
                </div>
                <p className="mt-1 text-xs text-[#4A5B6E]">
                  All reported civic issues
                </p>
              </div>

              {/* Card 2: Reported */}
              <div className="bg-[#FFFFFF] border border-[#D5DCE4] border-t-4 border-t-[#2563EB] rounded-sm shadow-[0_1px_2px_rgba(23,54,93,0.06)] p-4 flex flex-col justify-between">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#4A5B6E]">
                    Reported
                  </span>
                  <div className="flex h-8 w-8 items-center justify-center rounded-sm bg-[#EAF0F8] text-[#17365D] border border-[#C5D5E8]">
                    <AlertCircle className="h-4 w-4" aria-hidden="true" />
                  </div>
                </div>
                <div className="mt-2.5 text-2xl font-bold text-[#17365D]">
                  {summaryStats.reported}
                </div>
                <p className="mt-1 text-xs text-[#4A5B6E]">
                  Awaiting initial review
                </p>
              </div>

              {/* Card 3: In Progress */}
              <div className="bg-[#FFFFFF] border border-[#D5DCE4] border-t-4 border-t-[#E9A23B] rounded-sm shadow-[0_1px_2px_rgba(23,54,93,0.06)] p-4 flex flex-col justify-between">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#4A5B6E]">
                    In Progress
                  </span>
                  <div className="flex h-8 w-8 items-center justify-center rounded-sm bg-[#FEF6E7] text-[#9A5B13] border border-[#F6D89C]">
                    <Clock className="h-4 w-4" aria-hidden="true" />
                  </div>
                </div>
                <div className="mt-2.5 text-2xl font-bold text-[#17365D]">
                  {summaryStats.inProgress}
                </div>
                <p className="mt-1 text-xs text-[#4A5B6E]">
                  Assigned or under action
                </p>
              </div>

              {/* Card 4: Resolved */}
              <div className="bg-[#FFFFFF] border border-[#D5DCE4] border-t-4 border-t-[#287A48] rounded-sm shadow-[0_1px_2px_rgba(23,54,93,0.06)] p-4 flex flex-col justify-between">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#4A5B6E]">
                    Resolved
                  </span>
                  <div className="flex h-8 w-8 items-center justify-center rounded-sm bg-[#EAF4EE] text-[#287A48] border border-[#BBDCC7]">
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  </div>
                </div>
                <div className="mt-2.5 text-2xl font-bold text-[#17365D]">
                  {summaryStats.resolved}
                </div>
                <p className="mt-1 text-xs text-[#4A5B6E]">
                  Completed and closed
                </p>
              </div>
            </section>
          )}

          {/* Issue Management Section */}
          <section className="bg-[#FFFFFF] border border-[#D5DCE4] rounded-sm shadow-[0_1px_2px_rgba(23,54,93,0.06)] overflow-hidden">
            {/* Section Header & Search / Filter */}
            <div className="px-5 py-4 border-b border-[#D5DCE4] space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span
                    className="inline-block h-4 w-1 bg-[#E9A23B]"
                    aria-hidden="true"
                  />
                  <h2 className="text-base font-bold text-[#17365D]">
                    Issue Management
                  </h2>
                </div>
                <span className="text-xs font-medium text-[#4A5B6E]">
                  Showing {issues.length} of {totalIssues} record(s)
                </span>
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                <div className="relative flex-1">
                  <Search
                    className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#4A5B6E]"
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    aria-label="Search civic issues"
                    placeholder="Search issues by title, location, or description..."
                    value={searchQuery}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      setCurrentPage(1);
                    }}
                    className="w-full pl-9 pr-3.5 py-2 text-sm rounded-sm border border-[#CBD5E1] bg-[#FFFFFF] text-[#25364A] placeholder:text-[#64748B] focus:outline-none focus:border-[#17365D] focus-visible:ring-1 focus-visible:ring-[#17365D]"
                  />
                </div>

                <div className="relative sm:w-52">
                  <select
                    aria-label="Filter issues by status"
                    value={statusFilter}
                    onChange={(e) => {
                      setStatusFilter(e.target.value);
                      setCurrentPage(1);
                    }}
                    className="w-full pl-3 pr-8 py-2 text-sm rounded-sm border border-[#CBD5E1] bg-[#FFFFFF] text-[#25364A] focus:outline-none focus:border-[#17365D] focus-visible:ring-1 focus-visible:ring-[#17365D] appearance-none"
                  >
                    <option value="ALL">All Statuses</option>
                    <option value="REPORTED">Reported</option>
                    <option value="ASSIGNED">Assigned</option>
                    <option value="IN_PROGRESS">In Progress</option>
                    <option value="RESOLVED">Resolved</option>
                  </select>
                  <Filter
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#4A5B6E] pointer-events-none"
                    aria-hidden="true"
                  />
                </div>
              </div>
            </div>

            {/* Error State */}
            {issuesError && (
              <div
                role="alert"
                className="m-5 rounded-sm border border-[#FECACA] border-l-4 border-l-[#B91C1C] bg-[#FEF2F2] px-4 py-3 text-sm text-[#991B1B] flex items-center gap-2"
              >
                <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{issuesError}</span>
              </div>
            )}

            {/* Table / Loading / Empty Content */}
            {isLoading ? (
              <div className="px-5 py-12 text-center">
                <p className="text-sm font-medium text-[#17365D]">
                  Loading civic issue records...
                </p>
                <p className="mt-1 text-xs text-[#4A5B6E]">
                  Fetching latest reports from the server.
                </p>
              </div>
            ) : !issuesError && issues.length === 0 ? (
              <div className="px-5 py-12 text-center space-y-3">
                <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-sm bg-[#F3F5F7] border border-[#D5DCE4] text-[#17365D]">
                  <ClipboardList className="w-5 h-5" aria-hidden="true" />
                </div>

                {hasActiveFilters ? (
                  <>
                    <div>
                      <p className="text-sm font-semibold text-[#17365D]">
                        No issues match the current search or status filter
                      </p>
                      <p className="mt-1 text-xs text-[#4A5B6E]">
                        Clear filters or adjust your search query to view
                        reported issues.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery('');
                        setStatusFilter('ALL');
                        setCurrentPage(1);
                      }}
                      className="inline-flex items-center justify-center rounded-sm border border-[#D5DCE4] bg-[#FFFFFF] px-4 py-2 text-xs font-semibold text-[#17365D] hover:bg-[#F3F5F7] transition-colors"
                    >
                      Clear Filters
                    </button>
                  </>
                ) : (
                  <div>
                    <p className="text-sm font-semibold text-[#17365D]">
                      No civic issues have been reported yet
                    </p>
                    <p className="mt-1 text-xs text-[#4A5B6E]">
                      Citizen issue submissions will appear here for review and
                      officer assignment.
                    </p>
                  </div>
                )}
              </div>
            ) : !issuesError ? (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="border-b border-[#D5DCE4] bg-[#F8FAFC] text-[#17365D] font-bold uppercase tracking-wider text-[11px]">
                        <th scope="col" className="py-3 px-4">
                          Issue Title
                        </th>
                        <th scope="col" className="py-3 px-4 whitespace-nowrap">
                          Category
                        </th>
                        <th scope="col" className="py-3 px-4 whitespace-nowrap">
                          Date Reported
                        </th>
                        <th scope="col" className="py-3 px-4 whitespace-nowrap">
                          Current Status
                        </th>
                        <th
                          scope="col"
                          className="py-3 px-4 text-right whitespace-nowrap"
                        >
                          Action
                        </th>
                      </tr>
                    </thead>

                    <tbody className="divide-y divide-[#E2E8F0]">
                      {issues.map((issue) => (
                        <tr
                          key={issue.id}
                          className="hover:bg-[#F8FAFC] transition-colors"
                        >
                          <td className="py-3.5 px-4 min-w-[220px] max-w-md">
                            <div className="font-semibold text-[#17365D] line-clamp-2">
                              {issue.title}
                            </div>
                          </td>

                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <CategoryBadge category={issue.category} size="sm" />
                          </td>

                          <td className="py-3.5 px-4 text-xs text-[#4A5B6E] whitespace-nowrap">
                            {new Date(issue.createdAt).toLocaleDateString(
                              'en-US',
                              {
                                month: 'short',
                                day: 'numeric',
                                year: 'numeric',
                              }
                            )}
                          </td>

                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <AdminStatusBadge status={issue.status} />
                          </td>

                          <td className="py-3.5 px-4 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => setSelectedIssue(issue)}
                              className="inline-flex items-center gap-1.5 rounded-sm border border-[#17365D] bg-[#FFFFFF] px-3 py-1.5 text-xs font-semibold text-[#17365D] hover:bg-[#17365D] hover:text-[#FFFFFF] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#17365D] transition-colors"
                            >
                              <SlidersHorizontal
                                className="w-3.5 h-3.5"
                                aria-hidden="true"
                              />
                              <span>Manage</span>
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Pagination Controls */}
                <div className="px-4 py-3 border-t border-[#D5DCE4] bg-[#F8FAFC] flex flex-col sm:flex-row items-center justify-between gap-3">
                  <span className="text-xs font-medium text-[#4A5B6E]">
                    Page {currentPage} of {displayTotalPages}
                  </span>

                  <div className="flex items-center gap-2 w-full sm:w-auto">
                    <button
                      type="button"
                      disabled={currentPage <= 1 || isLoading}
                      onClick={() => setCurrentPage((prev) => prev - 1)}
                      className="flex-1 sm:flex-none rounded-sm border border-[#D5DCE4] bg-[#FFFFFF] px-4 py-1.5 text-xs font-semibold text-[#17365D] hover:bg-[#EDF2F7] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                    >
                      Previous
                    </button>

                    <button
                      type="button"
                      disabled={currentPage >= displayTotalPages || isLoading}
                      onClick={() => setCurrentPage((prev) => prev + 1)}
                      className="flex-1 sm:flex-none rounded-sm border border-[#D5DCE4] bg-[#FFFFFF] px-4 py-1.5 text-xs font-semibold text-[#17365D] hover:bg-[#EDF2F7] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                    >
                      Next
                    </button>
                  </div>
                </div>
              </>
            ) : null}
          </section>
        </main>
      </div>

      {/* Compact Portal Footer */}
      <footer className="w-full bg-[#17365D] text-[#FFFFFF] border-t-2 border-[#E9A23B] mt-auto shrink-0">
        <div className="mx-auto max-w-7xl px-4 py-2.5 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-1.5 text-xs">
          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-x-2 gap-y-0.5">
            <span className="font-bold tracking-tight">CivicFlow</span>
            <span className="text-[#B8C7D9]" aria-hidden="true">
              |
            </span>
            <span className="text-[#E2E8F0]">
              Administration Portal — Civic issue review and officer assignment.
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-center sm:justify-end gap-x-2 gap-y-0.5 text-[#DCE4EE] text-center sm:text-right">
            <span>© {new Date().getFullYear()} CivicFlow.</span>
            <span className="hidden sm:inline text-[#B8C7D9]" aria-hidden="true">
              •
            </span>
            <span>
              Independent civic issue management platform, not an official
              government website.
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}
