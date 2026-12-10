import { useEffect, useState } from 'react';

export default function App() {
  const [apiStatus, setApiStatus] = useState('vérification…');

  useEffect(() => {
    fetch('/api/health')
      .then((res) => res.json())
      .then((data) => setApiStatus(data.status))
      .catch(() => setApiStatus('injoignable'));
  }, []);

  return (
    <main>
      <h1>Gestion d'école</h1>
      <p>État de l'API : {apiStatus}</p>
    </main>
  );
}
