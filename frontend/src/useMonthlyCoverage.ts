import { useQueries } from '@tanstack/react-query';
import { getYearCoverageOptions, type Bucket } from './api';

export type ArchiveYear = {
  year: number;
  months?: Bucket[];
  failed: boolean;
};

export const refreshInterval = 60_000;

export function useMonthlyCoverage(annualBuckets: Bucket[]) {
  // Read the archive's local year, independent of the visitor's time zone.
  const archiveYears = annualBuckets.map((bucket) => Number(bucket.start.slice(0, 4)));
  const queries = archiveYears.map((year, index) => ({
    ...getYearCoverageOptions({ path: { year } }),
    staleTime: refreshInterval,
    refetchInterval: index === archiveYears.length - 1 ? refreshInterval : undefined,
  }));

  const results = useQueries({ queries });
  const years: ArchiveYear[] = results.map((result, index) => ({
    year: archiveYears[index],
    months: result.data?.buckets,
    failed: result.isError,
  }));

  const failed = results.filter((result) => result.isError);
  function retry() {
    for (const result of failed) void result.refetch();
  }

  return { years, retryFailedYears: failed.length ? retry : undefined };
}
