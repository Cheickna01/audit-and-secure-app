// Appelle l'API et renvoie le JSON, ou lève une erreur avec le message du serveur
async function request(method, path, body) {
  const res = await fetch(`/api${path}`, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : {},
    body: body ? JSON.stringify(body) : undefined,
  });

  const data = res.status === 204 ? null : await res.json().catch(() => null);
  if (!res.ok) {
    const error = new Error(data?.error || 'Le serveur ne répond pas');
    error.status = res.status;
    throw error;
  }
  return data;
}

export const login = (username, password) => request('POST', '/login', { username, password });
export const logout = () => request('POST', '/logout');
export const getMe = () => request('GET', '/me');
export const getClasses = () => request('GET', '/classes');
export const getStudents = (search) => request('GET', `/students?search=${encodeURIComponent(search)}`);
export const getGrades = (studentId) => request('GET', `/students/${studentId}/grades`);
export const createGrade = (studentId, grade) => request('POST', `/students/${studentId}/grades`, grade);
export const updateGrade = (gradeId, grade) => request('PUT', `/grades/${gradeId}`, grade);
export const reportUrl = (studentId) => `/api/students/${studentId}/report`;

// Inscription (demande en attente de validation par l'administrateur)
export const register = (data) => request('POST', '/register', data);
export const getPublicClasses = (unassignedOnly) =>
  request('GET', `/public/classes${unassignedOnly ? '?unassigned=true' : ''}`);

// Administration
export const getAdminOverview = () => request('GET', '/admin/overview');
export const getRegistrations = () => request('GET', '/admin/registrations');
export const approveRegistration = (id) => request('POST', `/admin/registrations/${id}/approve`);
export const rejectRegistration = (id) => request('POST', `/admin/registrations/${id}/reject`);
export const createClass = (data) => request('POST', '/admin/classes', data);
