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
