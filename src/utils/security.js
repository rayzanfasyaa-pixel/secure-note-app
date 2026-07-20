import { collection, query, where, getDocs, doc, setDoc, updateDoc, serverTimestamp, deleteDoc } from 'firebase/firestore';
import { db } from '../firebase/config';
import toast from 'react-hot-toast';

// ========================================
// CEK STATUS BLOKIR USER
// ========================================

export const checkBlockStatus = async (userId) => {
  try {
    const q = query(
      collection(db, 'blocked_users'),
      where('userId', '==', userId),
      where('status', '==', 'blocked')
    );
    const snapshot = await getDocs(q);
    
    if (snapshot.empty) return null;
    
    const data = snapshot.docs[0].data();
    return {
      id: snapshot.docs[0].id,
      ...data,
      blockedAt: data.blockedAt?.toDate?.() || new Date()
    };
  } catch (error) {
    console.error('Gagal cek status blokir:', error);
    return null;
  }
};

// ========================================
// BLOKIR USER (MANUAL)
// ========================================

export const blockUserManual = async (userId, reason) => {
  try {
    // Cek apakah sudah diblokir
    const existing = await checkBlockStatus(userId);
    if (existing) {
      toast.info('Akun sudah diblokir sebelumnya');
      return existing;
    }
    
    await setDoc(doc(db, 'blocked_users', userId), {
      userId: userId,
      reason: reason || 'User memblokir akun sendiri',
      blockedAt: serverTimestamp(),
      status: 'blocked',
      unblockedAt: null
    });
    
    // Tambahkan alert
    const { addDoc, collection } = await import('firebase/firestore');
    await addDoc(collection(db, 'alerts'), {
      userId: userId,
      reason: `🔒 Akun diblokir: ${reason || 'User memblokir akun sendiri'}`,
      severity: 'medium',
      timestamp: serverTimestamp(),
      read: false
    });
    
    toast.success('✅ Akun berhasil diblokir!');
    return { blocked: true };
  } catch (error) {
    console.error('Gagal block user:', error);
    toast.error('Gagal memblokir akun');
    return null;
  }
};

// ========================================
// UNBLOCK USER (MANUAL)
// ========================================

export const unblockUserManual = async (userId) => {
  try {
    const q = query(
      collection(db, 'blocked_users'),
      where('userId', '==', userId),
      where('status', '==', 'blocked')
    );
    const snapshot = await getDocs(q);
    
    if (snapshot.empty) {
      toast.info('Akun tidak dalam status terblokir');
      return false;
    }
    
    await updateDoc(doc(db, 'blocked_users', snapshot.docs[0].id), {
      status: 'unblocked',
      unblockedAt: serverTimestamp()
    });
    
    // Tambahkan alert unblock
    const { addDoc, collection } = await import('firebase/firestore');
    await addDoc(collection(db, 'alerts'), {
      userId: userId,
      reason: `🔓 Akun diunblock (manual)`,
      severity: 'low',
      timestamp: serverTimestamp(),
      read: false
    });
    
    toast.success('✅ Akun berhasil diunblock!');
    return true;
  } catch (error) {
    console.error('Gagal unblock:', error);
    toast.error('Gagal unblock akun');
    return false;
  }
};

// ========================================
// EXPORT LOG SENDIRI (CSV)
// ========================================

export const exportMyLogs = async (userId) => {
  try {
    const { collection, query, where, orderBy, getDocs } = await import('firebase/firestore');
    const { db } = await import('../firebase/config');
    
    const q = query(
      collection(db, 'audit_logs'),
      where('userId', '==', userId),
      orderBy('timestamp', 'desc')
    );
    
    const snapshot = await getDocs(q);
    const logs = snapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    }));
    
    if (logs.length === 0) {
      toast.error('Tidak ada log untuk diexport');
      return;
    }
    
    // Convert ke CSV
    const headers = ['Timestamp', 'Action', 'Details', 'Suspicious'];
    const csvRows = [headers.join(',')];
    
    logs.forEach(log => {
      const row = [
        log.timestamp?.toDate?.()?.toLocaleString() || '',
        log.action || '',
        JSON.stringify(log.details || {}),
        log.suspicious ? 'true' : 'false'
      ];
      csvRows.push(row.join(','));
    });
    
    const csv = csvRows.join('\n');
    
    // Download file
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `my_audit_logs_${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    
    toast.success(`Berhasil export ${logs.length} log!`);
  } catch (error) {
    console.error('Gagal export log:', error);
    toast.error('Gagal export log');
  }
};

// ========================================
// STATISTIK USER SENDIRI
// ========================================

export const getUserStats = async (userId) => {
  try {
    const { collection, query, where, getDocs } = await import('firebase/firestore');
    const { db } = await import('../firebase/config');
    
    // Total aktivitas
    const logsSnapshot = await getDocs(query(
      collection(db, 'audit_logs'),
      where('userId', '==', userId)
    ));
    const totalActivity = logsSnapshot.size;
    
    // Total alert user
    const alertsSnapshot = await getDocs(query(
      collection(db, 'alerts'),
      where('userId', '==', userId)
    ));
    const totalAlerts = alertsSnapshot.size;
    
    // Alert unread
    const unreadSnapshot = await getDocs(query(
      collection(db, 'alerts'),
      where('userId', '==', userId),
      where('read', '==', false)
    ));
    const unreadAlerts = unreadSnapshot.size;
    
    return {
      totalActivity,
      totalAlerts,
      unreadAlerts
    };
  } catch (error) {
    console.error('Gagal ambil statistik:', error);
    return { totalActivity: 0, totalAlerts: 0, unreadAlerts: 0 };
  }
};