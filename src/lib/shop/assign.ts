export function assignedCounts(
  jobs: { status: string; assignedUserId?: string }[],
  userId: string,
  everyone: boolean,
): { fresh: number; waiting: number } {
  const rows = everyone ? jobs : jobs.filter((job) => userId !== "" && job.assignedUserId === userId);
  return {
    fresh: rows.filter((job) => job.status === "new").length,
    waiting: rows.filter((job) => job.status === "pending").length,
  };
}

export function techCanSeeJob(job: { status: string; assignedUserId?: string }, userId: string, role: string): boolean {
  if (role === "owner" || role === "dispatcher") return true;
  if (job.status === "completed" || job.status === "void") return true;
  return userId !== "" && job.assignedUserId === userId;
}
