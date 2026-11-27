import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import { BrandSymbol, Logo } from '@/components/brand/logo'
import { PackageList } from '@/components/packages/package-list'
import { StatusBadge } from '@/components/packages/status-badge'
import { demoPackages } from '@/services/preview-data'

describe('componentes', () => {
  it('logo é acessível e usa a escrita oficial', () => {
    render(
      <>
        <Logo />
        <BrandSymbol tone="mono" />
      </>,
    )
    expect(screen.getAllByRole('img', { name: 'entregaí' })).toHaveLength(2)
  })

  it('badge traduz status', () => {
    render(<StatusBadge status="DELIVERED" />)
    expect(screen.getByText('Retirada')).toBeInTheDocument()
  })

  it('lista de encomendas mostra número, destinatário e link de detalhe', () => {
    const items = demoPackages.slice(0, 2)
    render(
      <MemoryRouter>
        <PackageList items={items} hrefBase="/portaria/encomendas" />
      </MemoryRouter>,
    )
    expect(screen.getByText('#0128')).toBeInTheDocument()
    const links = screen.getAllByRole('link')
    expect(links[0]).toHaveAttribute('href', `/portaria/encomendas/${items[0]!.id}`)
  })
})
