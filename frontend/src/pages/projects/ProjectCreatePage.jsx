import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ProjectForm } from '../../components/projects/ProjectForm';
import { api, getApiErrorMessage, getApiFieldErrors } from '../../lib/api';

export function ProjectCreatePage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [serverError, setServerError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});

  const createMutation = useMutation({
    mutationFn: async (payload) => {
      const res = await api.post('/projects', payload);
      return res.data;
    },
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['projects-list'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-overview'] });
      queryClient.invalidateQueries({ queryKey: ['admin-dashboard'] });
      const createdId = res.data?.project?.projectId || res.data?.project?._id;
      navigate(`/workspace/projects/${createdId}`);
    },
    onError: (err) => {
      setServerError(getApiErrorMessage(err, 'Failed to register project.'));
      setFieldErrors(getApiFieldErrors(err));
    },
  });

  return (
    <div className="space-y-6 animate-settle max-w-4xl">
      <div>
        <Link
          to="/workspace/projects"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-[#0B1220]"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Back to Project Registry</span>
        </Link>
        <h1 className="mt-2 font-display text-2xl font-bold text-[#0B1220]">
          Register Public Infrastructure Project
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Every registered project receives a permanent unique identifier, linked budget ledger, and
          chronological status history.
        </p>
      </div>

      <ProjectForm
        onSubmit={(payload) => {
          setServerError('');
          setFieldErrors({});
          createMutation.mutate(payload);
        }}
        submitting={createMutation.isPending}
        serverError={serverError}
        fieldErrors={fieldErrors}
      />
    </div>
  );
}
