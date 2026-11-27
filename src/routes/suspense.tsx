import { Suspense } from 'react'
import { Outlet } from 'react-router'
import { FullPageLoader, ListSkeleton } from '@/components/common/states'

export function FullSuspense() {
  return (
    <Suspense fallback={<FullPageLoader />}>
      <Outlet />
    </Suspense>
  )
}

export function InnerSuspense() {
  return (
    <Suspense fallback={<ListSkeleton />}>
      <Outlet />
    </Suspense>
  )
}
