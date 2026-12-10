import Button from '../../components/ui/Button/Button'
import EmptyState from '../../components/ui/EmptyState/EmptyState'
import PageHeader from '../../components/ui/PageHeader/PageHeader'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'

export default function NotFound() {
  useDocumentTitle('Page not found')
  return (
    <>
      <PageHeader title="Page not found" />
      <EmptyState
        icon="search"
        title="That page doesn’t exist"
        message="The link may be out of date. Head back to your dashboard to pick up your work."
        action={<Button to="/dashboard" variant="primary">Go to dashboard</Button>}
      />
    </>
  )
}
