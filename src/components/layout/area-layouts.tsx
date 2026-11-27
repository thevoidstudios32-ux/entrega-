import { Link } from 'react-router'
import { PackagePlus, ScanLine } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { AppShell } from './app-shell'
import { BottomNav } from './bottom-nav'
import { ADMIN_NAV, RECEPTION_NAV, RESIDENT_NAV } from './nav-config'

export function AdminLayout() {
  return <AppShell sections={ADMIN_NAV} areaLabel="Administração" homePath="/admin" />
}

/** Portaria: ações rápidas sempre visíveis (otimizado para tablet). */
export function ReceptionLayout() {
  return (
    <AppShell
      sections={RECEPTION_NAV}
      areaLabel="Portaria"
      homePath="/portaria"
      headerAction={
        <>
          <Button asChild variant="outline" className="hidden sm:inline-flex">
            <Link to="/portaria/retirada">
              <ScanLine /> Retirada
            </Link>
          </Button>
          <Button asChild variant="accent">
            <Link to="/portaria/receber">
              <PackagePlus /> <span className="hidden sm:inline">Receber encomenda</span>
              <span className="sm:hidden">Receber</span>
            </Link>
          </Button>
        </>
      }
    />
  )
}

export function ResidentLayout() {
  return (
    <AppShell
      sections={RESIDENT_NAV}
      areaLabel="Morador"
      homePath="/morador"
      bottomNav={<BottomNav items={RESIDENT_NAV[0]!.items} />}
    />
  )
}
