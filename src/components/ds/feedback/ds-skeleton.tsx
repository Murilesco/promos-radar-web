import { cn } from '@/lib/utils'

function DsSkeletonBase({ className }: { className?: string }) {
  return (
    <div
      className={cn('rounded animate-pulse', className)}
      style={{ background: 'var(--ds-surface-3)' }}
    />
  )
}

export function DsStatCardSkeleton() {
  return (
    <div
      className="rounded-xl border p-4 flex flex-col gap-3"
      style={{ background: 'var(--ds-surface)', borderColor: 'var(--ds-border)' }}
    >
      <DsSkeletonBase className="h-3 w-24" />
      <DsSkeletonBase className="h-7 w-32" />
      <DsSkeletonBase className="h-1.5 w-8" />
    </div>
  )
}

export function DsTableRowSkeleton({ cols = 4 }: { cols?: number }) {
  return (
    <div className="flex items-center gap-4 py-3 px-4">
      {Array.from({ length: cols }).map((_, i) => (
        <DsSkeletonBase
          key={i}
          className={cn('h-4 rounded', i === 0 ? 'w-32' : 'flex-1')}
        />
      ))}
    </div>
  )
}

export function DsChartSkeleton({ height = 200 }: { height?: number }) {
  return (
    <div
      className="rounded-xl border w-full animate-pulse"
      style={{
        height,
        background: 'var(--ds-surface)',
        borderColor: 'var(--ds-border)',
      }}
    >
      <div className="flex items-end justify-around h-full px-6 pb-6 pt-8">
        {[65, 40, 80, 55, 90, 70, 45].map((h, i) => (
          <div
            key={i}
            className="flex-1 mx-0.5 rounded-t"
            style={{ height: `${h}%`, background: 'var(--ds-surface-3)' }}
          />
        ))}
      </div>
    </div>
  )
}
