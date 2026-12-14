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
