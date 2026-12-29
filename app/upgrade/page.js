'use client'

import MainLayout from '@/components/layout/MainLayout'
import UpgradeFlow from '@/components/trial/UpgradeFlow'

export default function UpgradePage() {
  return (
    <MainLayout title="Upgrade" subtitle="Keep your account and unlock the full Cadance experience">
      <UpgradeFlow />
    </MainLayout>
  )
}
