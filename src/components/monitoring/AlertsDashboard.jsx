import { useState, useEffect } from 'react';
import { collection, query, orderBy, onSnapshot, doc, updateDoc, deleteDoc } from 'firebase/firestore';
import { db } from '../../firebase/config';
import { useAuth } from '../../contexts/AuthContext';
import { markAlertAsRead } from '../../utils/audit';
import { blockUserManual } from '../../utils/security';
import toast from 'react-hot-toast';

const AlertsDashboard = () => {
  const { user } = useAuth();
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showAll, setShowAll] = useState(false);

  useEffect(() => {
    if (!user) return;

    const q = query(
      collection(db, 'alerts'),
      orderBy('timestamp', 'desc')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const alertsData = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
      setAlerts(alertsData.slice(0, showAll ? 50 : 20));
      setLoading(false);
    });

    return () => unsubscribe();
  }, [user, showAll]);

  const handleMarkRead = async (alertId) => {
    await markAlertAsRead(alertId);
  };

  const handleDeleteAlert = async (alertId) => {
    if (!confirm('Yakin ingin menghapus alert ini?')) return;
    try {
      await deleteDoc(doc(db, 'alerts', alertId));
      toast.success('Alert dihapus!');
    } catch (error) {
      toast.error('Gagal menghapus alert');
    }
  };

  const handleBlockUserFromAlert = async (userId, reason) => {
    if (!confirm(`Yakin ingin memblokir user ini?`)) return;
    await blockUserManual(userId, reason);
  };

  const exportAlerts = () => {
    if (alerts.length === 0) {
      toast.error('Tidak ada alert untuk diexport');
      return;
    }

    const headers = ['Timestamp', 'User ID', 'Reason', 'Severity', 'Action', 'Read'];
    const csvRows = [headers.join(',')];

    alerts.forEach(alert => {
      const row = [
        alert.timestamp?.toDate?.()?.toLocaleString() || '',
        alert.userId || '',
        alert.reason || '',
        alert.severity || 'medium',
        alert.action || '',
        alert.read ? 'true' : 'false'
      ];
      csvRows.push(row.join(','));
    });

    const csv = csvRows.join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `alerts_${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);

    toast.success(`Berhasil export ${alerts.length} alert!`);
  };

  const markAllRead = async () => {
    const unreadAlerts = alerts.filter(a => !a.read);
    if (unreadAlerts.length === 0) {
      toast.info('Semua alert sudah dibaca');
      return;
    }

    try {
      await Promise.all(
        unreadAlerts.map(alert => markAlertAsRead(alert.id))
      );
      toast.success(`${unreadAlerts.length} alert ditandai dibaca!`);
    } catch (error) {
      toast.error('Gagal menandai semua alert');
    }
  };

  if (loading) {
    return <div className="text-center py-4">Loading alerts...</div>;
  }

  const unreadCount = alerts.filter(a => !a.read).length;

  // Hitung distribusi severity
  const highCount = alerts.filter(a => a.severity === 'high' && !a.read).length;
  const mediumCount = alerts.filter(a => a.severity === 'medium' && !a.read).length;

  return (
    <div className="bg-white p-6 rounded-xl shadow-md">
      {/* Header dengan Badge yang Elegan */}
      <div className="flex justify-between items-center mb-6">
        <div className="flex items-center gap-3">
          <div className="relative">
            <span className="text-2xl">🛡️</span>
            {unreadCount > 0 && (
              <span className="absolute -top-2 -right-2 bg-red-500 text-white text-xs font-bold px-2 py-0.5 rounded-full animate-pulse">
                {unreadCount}
              </span>
            )}
          </div>
          <div>
            <h3 className="text-lg font-bold text-gray-800">Security Alerts</h3>
            {unreadCount > 0 ? (
              <p className="text-sm text-red-600 font-medium">
                {unreadCount} alert baru memerlukan perhatian
              </p>
            ) : (
              <p className="text-sm text-green-600 font-medium">
                ✅ Semua aman, tidak ada alert baru
              </p>
            )}
          </div>
        </div>
        <div className="flex gap-2 flex-wrap">
          {unreadCount > 0 && (
            <button
              onClick={markAllRead}
              className="bg-blue-100 text-blue-700 px-3 py-1.5 rounded-lg text-sm font-medium hover:bg-blue-200 transition flex items-center gap-1"
            >
              <span>✅</span> Tandai semua
            </button>
          )}
          <button
            onClick={exportAlerts}
            className="bg-gray-100 text-gray-700 px-3 py-1.5 rounded-lg text-sm font-medium hover:bg-gray-200 transition flex items-center gap-1"
          >
            <span>📥</span> Export
          </button>
          <button
            onClick={() => setShowAll(!showAll)}
            className="bg-gray-100 text-gray-700 px-3 py-1.5 rounded-lg text-sm font-medium hover:bg-gray-200 transition"
          >
            {showAll ? 'Show Less' : 'Show All'}
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      {unreadCount > 0 && (
        <div className="grid grid-cols-3 gap-3 mb-4">
          <div className="bg-red-50 p-3 rounded-lg border border-red-200 text-center">
            <p className="text-2xl font-bold text-red-600">{unreadCount}</p>
            <p className="text-xs text-red-500 font-medium">Total Baru</p>
          </div>
          <div className="bg-orange-50 p-3 rounded-lg border border-orange-200 text-center">
            <p className="text-2xl font-bold text-orange-600">{highCount}</p>
            <p className="text-xs text-orange-500 font-medium">High Priority</p>
          </div>
          <div className="bg-yellow-50 p-3 rounded-lg border border-yellow-200 text-center">
            <p className="text-2xl font-bold text-yellow-600">{mediumCount}</p>
            <p className="text-xs text-yellow-500 font-medium">Medium</p>
          </div>
        </div>
      )}

      {/* Alert List */}
      {alerts.length === 0 ? (
        <div className="text-center py-8 text-gray-500">
          <p className="text-6xl mb-3">🛡️</p>
          <p className="font-medium text-gray-600">Tidak ada aktivitas mencurigakan</p>
          <p className="text-sm text-gray-400">Sistem dalam keadaan aman</p>
        </div>
      ) : (
        <div className="space-y-3 max-h-96 overflow-y-auto pr-1">
          {alerts.map((alert, index) => (
            <div
              key={alert.id}
              className={`p-4 rounded-xl border transition-all duration-200 ${
                alert.read 
                  ? 'bg-gray-50 border-gray-200 opacity-70' 
                  : 'bg-gradient-to-r from-red-50 to-orange-50 border-red-300 shadow-sm'
              }`}
            >
              <div className="flex flex-col md:flex-row md:justify-between md:items-start gap-2">
                {/* Kiri: Informasi Alert */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    {!alert.read && (
                      <span className="bg-red-500 text-white text-xs font-bold px-2 py-0.5 rounded-full animate-pulse">
                        NEW
                      </span>
                    )}
                    {alert.severity === 'high' && (
                      <span className="bg-red-100 text-red-700 text-xs font-bold px-2 py-0.5 rounded-full flex items-center gap-1">
                        <span>🔴</span> High
                      </span>
                    )}
                    {alert.severity === 'medium' && (
                      <span className="bg-yellow-100 text-yellow-700 text-xs font-bold px-2 py-0.5 rounded-full flex items-center gap-1">
                        <span>🟡</span> Medium
                      </span>
                    )}
                    {alert.severity === 'low' && (
                      <span className="bg-blue-100 text-blue-700 text-xs font-bold px-2 py-0.5 rounded-full flex items-center gap-1">
                        <span>🔵</span> Low
                      </span>
                    )}
                    <span className="text-xs text-gray-400">
                      #{alerts.length - index}
                    </span>
                  </div>

                  <p className={`font-semibold mt-1 ${!alert.read ? 'text-gray-800' : 'text-gray-500'}`}>
                    {alert.reason}
                  </p>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-gray-500 mt-1">
                    {alert.action && (
                      <span className="flex items-center gap-1">
                        <span>📌</span> {alert.action}
                      </span>
                    )}
                    {alert.timestamp && (
                      <span className="flex items-center gap-1">
                        <span>🕐</span>
                        {alert.timestamp?.toDate?.()?.toLocaleString() || 'Baru saja'}
                      </span>
                    )}
                  </div>

                  {alert.userId && (
                    <div className="text-xs text-gray-400 mt-1 font-mono">
                      User: {alert.userId.substring(0, 12)}...
                    </div>
                  )}
                </div>

                {/* Kanan: Tombol Aksi */}
                <div className="flex flex-wrap gap-1.5 flex-shrink-0">
                  {!alert.read && (
                    <button
                      onClick={() => handleMarkRead(alert.id)}
                      className="bg-blue-500 hover:bg-blue-600 text-white px-3 py-1.5 rounded-lg text-sm font-medium transition flex items-center gap-1"
                    >
                      <span>✅</span> Tandai
                    </button>
                  )}
                  <button
                    onClick={() => handleBlockUserFromAlert(alert.userId, alert.reason)}
                    className="bg-red-500 hover:bg-red-600 text-white px-3 py-1.5 rounded-lg text-sm font-medium transition flex items-center gap-1"
                  >
                    <span>🔒</span> Blokir
                  </button>
                  <button
                    onClick={() => handleDeleteAlert(alert.id)}
                    className="bg-gray-200 hover:bg-gray-300 text-gray-700 px-3 py-1.5 rounded-lg text-sm font-medium transition"
                  >
                    🗑️
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Footer */}
      {alerts.length > 0 && (
        <div className="text-center text-xs text-gray-400 mt-4 border-t pt-3">
          {alerts.length} alert terlihat • {
            alerts.filter(a => a.read).length
          } sudah dibaca • {unreadCount} belum dibaca
        </div>
      )}
    </div>
  );
};

export default AlertsDashboard;