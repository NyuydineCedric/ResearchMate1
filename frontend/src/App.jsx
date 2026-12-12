import { lazy } from 'react'
import { Route, Routes } from 'react-router-dom'
import AppShell from './components/layout/AppShell/AppShell'
import { GuestOnly, RequireAuth } from './components/auth/AuthRoutes'

// Each page is its own chunk: the heavy ones (editor, charts) load only when visited.
const Landing = lazy(() => import('./pages/Landing'))
const AuthPage = lazy(() => import('./pages/Auth/AuthPage'))
const Dashboard = lazy(() => import('./pages/Dashboard'))
const Projects = lazy(() => import('./pages/Projects'))
const ProjectWorkspace = lazy(() => import('./pages/ProjectWorkspace'))
const Editor = lazy(() => import('./pages/Editor'))
const References = lazy(() => import('./pages/References'))
const Questionnaire = lazy(() => import('./pages/Questionnaire'))
const PublicQuestionnaire = lazy(() => import('./pages/Questionnaire/PublicQuestionnaire'))
const Analysis = lazy(() => import('./pages/Analysis'))
const Assistant = lazy(() => import('./pages/Assistant'))
const Methodology = lazy(() => import('./pages/Methodology'))
const Settings = lazy(() => import('./pages/Settings'))
const NotFound = lazy(() => import('./pages/NotFound'))
const SharedDocument = lazy(() => import('./pages/SharedDocument/SharedDocument'))

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route element={<GuestOnly />}>
        <Route path="/signup" element={<AuthPage mode="signup" />} />
        <Route path="/login" element={<AuthPage mode="login" />} />
      </Route>
        <Route path="/share/:token" element={<SharedDocument />} />
        <Route path="/survey/:token" element={<PublicQuestionnaire />} />
      <Route element={<RequireAuth />}>
        <Route element={<AppShell />}>
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/projects" element={<Projects />} />
          <Route path="/projects/:projectId" element={<ProjectWorkspace />} />
          <Route path="/editor" element={<Editor />} />
          <Route path="/editor/:documentId" element={<Editor />} />
          <Route path="/references" element={<References />} />
          <Route path="/questionnaires" element={<Questionnaire />} />
          <Route path="/questionnaires/:questionnaireId" element={<Questionnaire />} />
          <Route path="/analysis" element={<Analysis />} />
          <Route path="/analysis/:datasetId" element={<Analysis />} />
          <Route path="/assistant" element={<Assistant />} />
          <Route path="/methodology" element={<Methodology />} />
          <Route path="/settings" element={<Settings />} />
        </Route>
      </Route>
      <Route path="*" element={<NotFound />} />
    </Routes>
  )
}
