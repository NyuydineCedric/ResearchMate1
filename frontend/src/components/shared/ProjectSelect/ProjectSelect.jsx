import { SelectField } from '../../ui/Field/Field'
import { useProjects } from '../../../context/ProjectsContext'

/** "Link to a research project" picker. `value` is a project id (number) or null. */
export default function ProjectSelect({ value, onChange, label = 'Research project', emptyLabel = 'No project', optional = true, ...rest }) {
  const { projects } = useProjects()
  return (
    <SelectField
      label={label}
      optional={optional}
      value={value ?? ''}
      onChange={(event) => onChange(event.target.value ? Number(event.target.value) : null)}
      {...rest}
    >
      <option value="">{emptyLabel}</option>
      {projects.map((project) => (
        <option key={project.id} value={project.id}>{project.title}</option>
      ))}
    </SelectField>
  )
}
