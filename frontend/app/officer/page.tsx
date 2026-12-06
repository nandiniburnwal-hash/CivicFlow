'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Issue, IssueStatus } from '@/lib/types';
import { CategoryBadge } from '@/components/CategoryBadge';
import { IssueDetailModal } from '@/components/IssueDetailModal';
import { ToastNotification } from '@/components/ToastNotification';
import { API_BASE_URL } from '@/lib/api';
import {
  Landmark,
  LogOut,
  Search,
  Filter,
  SlidersHorizontal,
  ClipboardList,
  Clock,
  CheckCircle2,
  AlertCircle,
  UserCheck,
  Menu,
  X,
  User,
} from 'lucide-react';

function OfficerStatusBadge({ status }: { status: IssueStatus }) {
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

  const config = configs[status] || configs.ASSIGNED;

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

export default function OfficerDashboardPage() {
  const [issues, setIssues] = useState<Issue[]>([]);
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [isLoading, setIsLoading] = useState(true);
  const [issuesError, setIssuesError] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [selectedIssue, setSelectedIssue] = useState<Issue | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [officerDisplay, setOfficerDisplay] = useState<string | null>(null);

  const [toast, setToast] = useState<{
    title: string;
    message: string;
    type: 'success' | 'info' | 'warning' | 'error';
  } | null>(null);

  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalIssues, setTotalIssues] = useState(0);
  const [totalAssignedIssues, setTotalAssignedIssues] = useState(0);
  const [totalInProgressIssues, setTotalInProgressIssues] = useState(0);
  const [totalResolvedIssues, setTotalResolvedIssues] = useState(0);
  const [totalUserIssues, setTotalUserIssues] = useState(0);

  const ITEMS_PER_PAGE = 5;
  const router = useRouter();

  useEffect(() => {
    const fetchAssignedIssues = async () => {
      try {
        setIsLoading(true);
        setIssuesError('');
        const token = localStorage.getItem('access_token');

        if (!token) {
          router.push('/login');
          return;
        }

        const payload = JSON.parse(atob(token.split('.')[1]));

        if (payload.role !== 'OFFICER') {
          router.push('/dashboard');
          return;
        }

        const identity =
          typeof payload?.name === 'string' && payload.name.trim()
            ? payload.name.trim()
            : typeof payload?.email === 'string' && payload.email.trim()
              ? payload.email.trim()
              : null;

        const params = new URLSearchParams({
          page: String(currentPage),
          limit: String(ITEMS_PER_PAGE),
        });

        if (searchQuery.trim()) {
          params.set('search', searchQuery.trim());
        }

        if (statusFilter !== 'ALL') {
          params.set('status', statusFilter);
        }

        const response = await fetch(
          `${API_BASE_URL}/issues?${params.toString()}`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        );

        if (!response.ok) {
          throw new Error(`Failed to fetch issues ${response.status}`);
        }

        const data = await response.json();

        if (!Array.isArray(data.data)) {
          throw new Error('Unexpected response format from server');
        }

        setOfficerDisplay(identity);
        setIssues(data.data);
        setTotalIssues(data.meta.totalIssues);
        setTotalPages(data.meta.totalPages);

        setTotalUserIssues(data.meta.totalUserIssues);
        setTotalAssignedIssues(data.meta.totalAssignedIssues);
        setTotalInProgressIssues(data.meta.totalInProgressIssues);
        setTotalResolvedIssues(data.meta.totalResolvedIssues);
        setIsCheckingAuth(false);
      } catch (error) {
        console.error('Error:', error);
        setIssuesError(
          error instanceof Error
            ? error.message
            : 'Unable to load the issues.'
        );
        setIsCheckingAuth(false);
      } finally {
        setIsLoading(false);
      }
    };

    fetchAssignedIssues();
  }, [router, currentPage, searchQuery, statusFilter]);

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

      const previousStatus =
        issues.find((i) => i.id === issueId)?.status ??
        (selectedIssue?.id === issueId ? selectedIssue.status : undefined);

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
        throw new Error(
          errorData?.message || 'Unable to update the issue status.'
        );
      }

      const updatedIssue: Issue = await response.json();

      // Update the issue in dashboard
      setIssues((prevIssues) =>
        prevIssues.map((issue) =>
          issue.id === issueId ? { ...issue, ...updatedIssue } : issue
        )
      );

      // Update the currently selected issue
      setSelectedIssue((prevIssue) =>
        prevIssue?.id === issueId
          ? { ...prevIssue, ...updatedIssue }
          : prevIssue
      );

      // Sync metric cards with completed transition
      if (previousStatus && previousStatus !== updatedIssue.status) {
        if (previousStatus === 'ASSIGNED') {
          setTotalAssignedIssues((prev) => Math.max(0, prev - 1));
        } else if (previousStatus === 'IN_PROGRESS') {
          setTotalInProgressIssues((prev) => Math.max(0, prev - 1));
        }

        if (updatedIssue.status === 'IN_PROGRESS') {
          setTotalInProgressIssues((prev) => prev + 1);
        } else if (updatedIssue.status === 'RESOLVED') {
          setTotalResolvedIssues((prev) => prev + 1);
        }
      }

      setToast({
        title: 'Status Updated',
        message: `Issue status changed to ${updatedIssue.status.replace('_', ' ')}.`,
        type: 'success',
      });
    } catch (error) {
      console.error('Status update failed', error);
      setToast({
        title: 'Update Failed',
        message:
          error instanceof Error
            ? error.message
            : 'Something went wrong. Could not update the status.',
        type: 'error',
      });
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
              Verifying officer access...
            </p>
            <p className="mt-1 text-xs text-[#4A5B6E]">
              Please wait while the officer portal loads.
            </p>
          </div>
        </div>
      </div>
    );
  }

  const hasActiveFilters =
    searchQuery.trim() !== '' || statusFilter !== 'ALL';
  const displayTotalPages = Math.max(totalPages, 1);

  const stats = [
    {
      title: 'ASSIGNED ISSUES',
      value: totalUserIssues,
      description: 'Total issues assigned to you',
      icon: ClipboardList,
      borderTop: 'border-t-[#17365D]',
      iconBox: 'bg-[#EDF2F7] text-[#17365D] border-[#D5DCE4]',
    },
    {
      title: 'AWAITING ACTION',
      value: totalAssignedIssues,
      description: 'Issues requiring attention',
      icon: AlertCircle,
      borderTop: 'border-t-[#E9A23B]',
      iconBox: 'bg-[#FEF6E7] text-[#9A5B13] border-[#F6D89C]',
    },
    {
      title: 'IN PROGRESS',
      value: totalInProgressIssues,
      description: 'Currently being worked on',
      icon: Clock,
      borderTop: 'border-t-[#2563EB]',
      iconBox: 'bg-[#EAF0F8] text-[#17365D] border-[#C5D5E8]',
    },
    {
      title: 'RESOLVED',
      value: totalResolvedIssues,
      description: 'Successfully completed',
      icon: CheckCircle2,
      borderTop: 'border-t-[#287A48]',
      iconBox: 'bg-[#EAF4EE] text-[#287A48] border-[#BBDCC7]',
    },
  ];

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

      <IssueDetailModal
        issue={selectedIssue}
        onClose={() => setSelectedIssue(null)}
        isOfficer={true}
        onStatusChange={handleStatusChange}
      />

      {/* Subtle Top Civic Accent Strip */}
      <div className="h-1 w-full bg-[#17365D] border-b border-[#E9A23B] shrink-0" />

      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-30 w-full bg-[#FFFFFF] border-b border-[#D5DCE4] shrink-0">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-2.5 sm:px-6 lg:px-8">
          {/* Left: Brand & Subtitle */}
          <Link href="/officer" className="flex items-center gap-3 shrink-0">
            <div className="flex h-9 w-9 items-center justify-center rounded-sm bg-[#17365D] text-[#FFFFFF] border border-[#102845] shrink-0">
              <Landmark className="h-4.5 w-4.5" aria-hidden="true" />
            </div>
            <div>
              <div className="text-base sm:text-lg font-bold tracking-tight text-[#17365D] leading-tight">
                CivicFlow
              </div>
              <p className="text-[11px] sm:text-xs font-medium text-[#4A5B6E] leading-tight">
                Municipal Officer Portal
              </p>
            </div>
          </Link>

          {/* Centre: Active Portal Indicator */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center"
          >
            <Link
              href="/officer"
              className="px-3.5 py-2 text-sm font-semibold text-[#17365D] border-b-2 border-[#17365D]"
            >
              Officer Portal
            </Link>
          </nav>

          {/* Right: Officer Identity & Logout */}
          <div className="hidden md:flex items-center gap-3">
            {officerDisplay && (
              <div className="inline-flex items-center gap-2 rounded-sm border border-[#D5DCE4] bg-[#F8FAFC] px-3 py-1.5 text-xs text-[#25364A]">
                <User
                  className="h-3.5 w-3.5 text-[#17365D] shrink-0"
                  aria-hidden="true"
                />
                <span className="max-w-[200px] truncate font-medium">
                  {officerDisplay}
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
            aria-label="Toggle officer menu"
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
            {officerDisplay && (
              <div className="flex items-center gap-2 rounded-sm border border-[#D5DCE4] bg-[#F8FAFC] px-3 py-2 text-xs text-[#25364A]">
                <User
                  className="h-3.5 w-3.5 text-[#17365D] shrink-0"
                  aria-hidden="true"
                />
                <span className="truncate font-medium">{officerDisplay}</span>
              </div>
            )}
            <Link
              href="/officer"
              onClick={() => setMobileMenuOpen(false)}
              className="block px-3 py-2 text-sm font-semibold text-[#17365D] bg-[#EDF2F7] rounded-sm"
            >
              Officer Portal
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
          aria-label="Officer workspace navigation"
          className="w-full lg:w-60 shrink-0"
        >
          <div className="bg-[#FFFFFF] border border-[#D5DCE4] rounded-sm shadow-[0_1px_2px_rgba(23,54,93,0.06)] overflow-hidden">
            <div className="bg-[#17365D] px-4 py-2.5 border-b border-[#102845]">
              <h2 className="text-[11px] font-bold uppercase tracking-wider text-[#FFFFFF]">
                OFFICER WORKSPACE
              </h2>
            </div>

            <nav className="p-2">
              <Link
                href="/officer"
                aria-current="page"
                className="flex items-center gap-2.5 px-3 py-2.5 text-sm font-semibold rounded-sm bg-[#EDF2F7] text-[#17365D] border-l-4 border-l-[#17365D]"
              >
                <ClipboardList className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Assigned Issues</span>
              </Link>
            </nav>
          </div>
        </aside>

        {/* Main Officer Content */}
        <main className="flex-1 min-w-0 space-y-5">
          {/* Header Panel */}
          <section className="bg-[#FFFFFF] border border-[#D5DCE4] border-l-4 border-l-[#17365D] rounded-sm shadow-[0_1px_2px_rgba(23,54,93,0.06)] px-5 py-4">
            <div className="flex items-center gap-2 mb-1">
              <span
                className="inline-block h-2 w-2 rounded-full bg-[#E9A23B]"
                aria-hidden="true"
              />
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#17365D]">
                MUNICIPAL OFFICER CONSOLE
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#17365D]">
              Officer Dashboard
            </h1>
          </section>

          {/* Statistics Cards */}
          <section
            aria-label="Assigned issue summary"
            className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4"
          >
            {stats.map((stat) => {
              const Icon = stat.icon;
              return (
                <div
                  key={stat.title}
                  className={`bg-[#FFFFFF] border border-[#D5DCE4] border-t-4 ${stat.borderTop} rounded-sm shadow-[0_1px_2px_rgba(23,54,93,0.06)] p-4 flex flex-col justify-between`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-[#4A5B6E]">
                      {stat.title}
                    </span>
                    <div
                      className={`flex h-8 w-8 items-center justify-center rounded-sm border ${stat.iconBox}`}
                    >
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </div>
                  </div>
                  <div className="mt-2.5 text-2xl font-bold text-[#17365D]">
                    {stat.value}
                  </div>
                  <p className="mt-1 text-xs text-[#4A5B6E]">
                    {stat.description}
                  </p>
                </div>
              );
            })}
          </section>

          {/* Assigned Issue Management Section */}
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
                    Assigned Issue Management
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
                    aria-label="Search assigned issues"
                    placeholder="Search assigned issues by title, location, or description..."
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
                    aria-label="Filter assigned issues by status"
                    value={statusFilter}
                    onChange={(e) => {
                      setStatusFilter(e.target.value);
                      setCurrentPage(1);
                    }}
                    className="w-full pl-3 pr-8 py-2 text-sm rounded-sm border border-[#CBD5E1] bg-[#FFFFFF] text-[#25364A] focus:outline-none focus:border-[#17365D] focus-visible:ring-1 focus-visible:ring-[#17365D] appearance-none"
                  >
                    <option value="ALL">All Statuses</option>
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
                  Loading assigned issues...
                </p>
                <p className="mt-1 text-xs text-[#4A5B6E]">
                  Fetching issues assigned to your account.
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
                        No assigned issues match your search or status filter
                      </p>
                      <p className="mt-1 text-xs text-[#4A5B6E]">
                        Clear filters or adjust your search keywords to view
                        assigned issues.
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
                      No assigned issues found
                    </p>
                    <p className="mt-1 text-xs text-[#4A5B6E]">
                      Civic issues assigned to you by an administrator will
                      appear here.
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
                          ISSUE TITLE
                        </th>
                        <th scope="col" className="py-3 px-4 whitespace-nowrap">
                          CATEGORY
                        </th>
                        <th scope="col" className="py-3 px-4 whitespace-nowrap">
                          DATE REPORTED
                        </th>
                        <th scope="col" className="py-3 px-4 whitespace-nowrap">
                          CURRENT STATUS
                        </th>
                        <th
                          scope="col"
                          className="py-3 px-4 text-right whitespace-nowrap"
                        >
                          ACTION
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
                            <OfficerStatusBadge status={issue.status} />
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
              Municipal Officer Portal — Assigned civic issue progress and
              resolution updates.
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
