import { questionnairesApi } from '../../api'
import Modal from '../../components/ui/Modal/Modal'
import QuestionnaireResponseForm from './QuestionnaireResponseForm'
import './ResponseFormModal.css'

export default function ResponseFormModal({ open, questionnaire, onClose, onSubmitted }) {
  return (
    <Modal open={open} onClose={onClose} size="lg" title={questionnaire?.title ?? 'Questionnaire'}
      description="Preview the participant experience. This test response is stored in your project workspace.">
      {questionnaire && (
        <QuestionnaireResponseForm
          questionnaire={questionnaire}
          onSubmit={(payload) => questionnairesApi.submitResponse(questionnaire.id, payload)}
          onClose={onClose}
          onSubmitted={(result) => onSubmitted(result.responseCount)}
        />
      )}
    </Modal>
  )
}
