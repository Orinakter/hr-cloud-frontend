export const queryKeys = {
  auth: {
    me: ["auth", "me"] as const,
    sessions: ["auth", "sessions"] as const,
  },
  organization: {
    detail: ["organization"] as const,
    settings: ["organization", "settings"] as const,
  },
  plans: {
    all: ["plans"] as const,
    detail: (code: string) => ["plans", code] as const,
  },
  subscription: ["subscription"] as const,
  platform: {
    plans: ["platform", "plans"] as const,
    subscriptions: (params: unknown) => ["platform", "subscriptions", params] as const,
  },
  users: {
    all: ["users"] as const,
    list: (params: unknown) => ["users", "list", params] as const,
    detail: (id: string) => ["users", "detail", id] as const,
  },
  departments: {
    all: ["departments"] as const,
    headcount: ["departments", "headcount"] as const,
    list: (params: unknown) => ["departments", "list", params] as const,
    detail: (id: string) => ["departments", "detail", id] as const,
  },
  designations: {
    all: ["designations"] as const,
    list: (params: unknown) => ["designations", "list", params] as const,
    detail: (id: string) => ["designations", "detail", id] as const,
  },
  employees: {
    all: ["employees"] as const,
    list: (params: unknown) => ["employees", "list", params] as const,
    detail: (id: string) => ["employees", "detail", id] as const,
    history: (id: string, params: unknown) => ["employees", id, "history", params] as const,
    historyAll: (id: string) => ["employees", id, "history"] as const,
    me: ["employees", "me"] as const,
  },
  shifts: {
    all: ["shifts"] as const,
    list: (params: unknown) => ["shifts", "list", params] as const,
  },
  holidays: {
    all: ["holidays"] as const,
    list: (params: unknown) => ["holidays", "list", params] as const,
    calendar: (params: unknown) => ["holidays", "calendar", params] as const,
  },
  attendance: {
    all: ["attendance"] as const,
    list: (params: unknown) => ["attendance", "list", params] as const,
    me: (params: unknown) => ["attendance", "me", params] as const,
    summary: (params: unknown) => ["attendance", "summary", params] as const,
  },
  leave: {
    typesAll: ["leave", "types"] as const,
    types: (params: unknown) => ["leave", "types", params] as const,
    requests: (params: unknown) => ["leave", "requests", params] as const,
    myRequests: (params: unknown) => ["leave", "requests", "me", params] as const,
    balances: (params: unknown) => ["leave", "balances", params] as const,
    myBalances: (year: number | undefined) => ["leave", "balances", "me", year ?? "current"] as const,
  },
  workflows: {
    list: (params: unknown) => ["workflows", "list", params] as const,
  },
  payroll: {
    summary: (year: number | undefined) => ["payroll", "summary", year ?? "all"] as const,
    components: (params: unknown) => ["payroll", "components", params] as const,
    salaries: (params: unknown) => ["payroll", "salaries", params] as const,
    mySalary: ["payroll", "salaries", "me"] as const,
    runs: (params: unknown) => ["payroll", "runs", params] as const,
    run: (id: string) => ["payroll", "runs", "detail", id] as const,
    payslips: (params: unknown) => ["payroll", "payslips", params] as const,
    myPayslips: (params: unknown) => ["payroll", "payslips", "me", params] as const,
  },
  recruitment: {
    jobs: (params: unknown) => ["recruitment", "jobs", params] as const,
    funnel: (jobId: string) => ["recruitment", "jobs", jobId, "funnel"] as const,
    applicants: (params: unknown) => ["recruitment", "applicants", params] as const,
  },
  performance: {
    reviews: (params: unknown) => ["performance", "reviews", params] as const,
    myReviews: (params: unknown) => ["performance", "reviews", "me", params] as const,
    goals: (params: unknown) => ["performance", "goals", params] as const,
    myGoals: (params: unknown) => ["performance", "goals", "me", params] as const,
    feedback: (params: unknown) => ["performance", "feedback", params] as const,
    myFeedback: (params: unknown) => ["performance", "feedback", "me", params] as const,
  },
  documents: {
    list: (params: unknown) => ["documents", "list", params] as const,
  },
  notifications: {
    list: (params: unknown) => ["notifications", "list", params] as const,
    unreadCount: ["notifications", "unread-count"] as const,
  },
  auditLogs: {
    list: (params: unknown) => ["audit-logs", "list", params] as const,
  },
  analytics: {
    dashboard: ["analytics", "dashboard"] as const,
    headcountGrowth: (params: unknown) => ["analytics", "advanced", "headcount-growth", params] as const,
    attendanceAll: ["analytics", "advanced", "attendance"] as const,
    attendance: (params: unknown) => ["analytics", "advanced", "attendance", params] as const,
    leave: (params: unknown) => ["analytics", "advanced", "leave", params] as const,
    payroll: (params: unknown) => ["analytics", "advanced", "payroll", params] as const,
    recruitment: (params: unknown) => ["analytics", "advanced", "recruitment", params] as const,
    performance: (params: unknown) => ["analytics", "advanced", "performance", params] as const,
  },
  reports: {
    headcount: (params: unknown) => ["reports", "headcount", params] as const,
    attendance: (params: unknown) => ["reports", "attendance", params] as const,
    leave: (params: unknown) => ["reports", "leave", params] as const,
  },
} as const;
