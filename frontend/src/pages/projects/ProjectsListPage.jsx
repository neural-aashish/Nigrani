import { ProjectListView } from '../../components/projects/ProjectListView';
import { useAuth } from '../../context/AuthContext';

export function ProjectsListPage({ mode = 'public' }) {
  const { user } = useAuth();
  return <ProjectListView mode={mode} userRole={user?.role || null} />;
}
