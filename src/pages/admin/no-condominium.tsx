import { Link } from 'react-router'
import { Building2 } from 'lucide-react'
import { EmptyState } from '@/components/common/states'
import { Button } from '@/components/ui/button'

export function NoCondominiumSelected() {
  return (
    <EmptyState
      icon={Building2}
      title="Selecione um condomínio"
      description="Como administrador da plataforma, escolha um condomínio em que você tenha vínculo ou gerencie a lista de condomínios."
      action={
        <Button asChild>
          <Link to="/admin/condominios">Ver condomínios</Link>
        </Button>
      }
    />
  )
}
