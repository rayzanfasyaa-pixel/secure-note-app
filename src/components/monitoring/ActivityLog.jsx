import { useState, useEffect } from 'react';
import { collection, query, orderBy, limit, onSnapshot, where } from 'firebase/firestore';
import { db } from '../../firebase/config';
import { useAuth } from '../../contexts/AuthContext';

const ActivityLog = () => {
  const { user } = useAuth();
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showAll, setShowAll] = useState(false);

  useEffect(() => {
    if (!user) return;

    const maxLogs = showAll ? 50 : 10;
    const q = query(
      collection(db, 'audit_logs'),
      where('userId', '==', user.uid),
      orderBy('timestamp', 'desc'),
      limit(maxLogs)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const logsData = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
      setLogs(logsData);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [user, showAll]);

  if (loading) {
    return <div className="text-center py-4">Loading logs...</div>;
  }

  return (
    <div className="bg-white p-6 rounded-xl shadow-md">
      <div className="flex justify-between items-center mb-4">
        <h3 className="text-lg font-semibold">📋 Aktivitas Saya</h3>
        <button
          onClick={() => setShowAll(!showAll)}
          className="text-blue-600 hover:text-blue-800 text-sm"
        >
          {showAll ? 'Tampilkan 10 terbaru' : 'Tampilkan semua'}
        </button>
      </div>

      {logs.length === 0 ? (
        <div className="text-center py-4 text-gray-500">
          <p className="text-4xl mb-2">📭</p>
          <p>Belum ada aktivitas</p>
        </div>
      ) : (
        <div className="space-y-2 max-h-72 overflow-y-auto">
          {logs.map((log) => (
            <div key={log.id} className="border-b pb-2 last:border-0">
              <div className="flex justify-between items-start">
                <div>
                  <span className="font-medium">{log.action}</span>
                  {log.details && (
                    <span className="text-gray-600 text-sm ml-2">
                      {typeof log.details === 'string' ? log.details : JSON.stringify(log.details)}
                    </span>
                  )}
                </div>
                <span className="text-xs text-gray-400">
                  {log.timestamp?.toDate?.()?.toLocaleString() || 'Baru saja'}
                </span>
              </div>
              {log.suspicious && (
                <div className="text-xs text-red-500">⚠️ Aktivitas mencurigakan</div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default ActivityLog;