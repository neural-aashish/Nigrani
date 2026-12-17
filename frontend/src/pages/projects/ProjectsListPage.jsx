import { ProjectListView } from '../../components/projects/ProjectListView';
import { useAuth } from '../../context/AuthContext';

export function ProjectsListPage({ mode = 'public' }) {
  const { user } = useAuth();
  if (mode === 'public') {
    return (
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <ProjectListView mode={mode} userRole={user?.role || null} />
      </div>
    );
  }
  return <ProjectListView mode={mode} userRole={user?.role || null} />;
}
