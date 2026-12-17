import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ErrorState, LoadingState } from '../../components/common/StateBlocks';
import { ProjectForm } from '../../components/projects/ProjectForm';
import { api, getApiErrorMessage, getApiFieldErrors } from '../../lib/api';

export function ProjectEditPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [serverError, setServerError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});

  const detailQuery = useQuery({
    queryKey: ['project-detail', id],
    queryFn: async () => {
      const res = await api.get(`/projects/${encodeURIComponent(id)}`);
      return res.data?.data;
    },
  });

  const updateMutation = useMutation({
    mutationFn: async (payload) => {
      const res = await api.put(`/projects/${encodeURIComponent(id)}`, payload);
      return res.data;
    },
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['project-detail', id] });
      queryClient.invalidateQueries({ queryKey: ['projects-list'] });
      const targetId = res.data?.project?.projectId || id;
      navigate(`/workspace/projects/${targetId}`);
    },
    onError: (err) => {
      setServerError(getApiErrorMessage(err, 'Unable to update project.'));
      setFieldErrors(getApiFieldErrors(err));
    },
  });

  if (detailQuery.isLoading) {
    return <LoadingState label="Loading project details..." />;
  }

  if (detailQuery.isError) {
    return (
      <ErrorState
        message={getApiErrorMessage(detailQuery.error)}
        onRetry={() => detailQuery.refetch()}
      />
    );
  }

  const project = detailQuery.data?.project;

  return (
    <div className="space-y-6 animate-settle max-w-4xl">
      <div>
        <Link
          to={`/workspace/projects/${project?.projectId || id}`}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-[#044E31]"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Back to {project?.projectId}</span>
        </Link>
        <h1 className="mt-2 font-display text-2xl font-bold text-[#044E31]">
          Edit Project: {project?.projectId}
        </h1>
      </div>

      <ProjectForm
        initialProject={project}
        isEditing
        onSubmit={(payload) => {
          setServerError('');
          setFieldErrors({});
          updateMutation.mutate(payload);
        }}
        submitting={updateMutation.isPending}
        serverError={serverError}
        fieldErrors={fieldErrors}
      />
    </div>
  );
}
