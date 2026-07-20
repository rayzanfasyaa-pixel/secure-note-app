import { collection, addDoc, serverTimestamp, getDocs, query, where, doc, updateDoc } from 'firebase/firestore';
import { db } from '../firebase/config';

// Fungsi untuk mencatat aktivitas user
export const logActivity = async (userId, email, action, details = {}) => {
  try {
    const docRef = await addDoc(collection(db, 'audit_logs'), {
      userId,
      email,
      action,
      details,
      timestamp: serverTimestamp(),
      userAgent: navigator.userAgent,
      suspicious: false
    });
    console.log('Log aktivitas berhasil dicatat:', docRef.id);
    
    // Setelah log dicatat, cek anomali
    await detectSuspicious(userId, action);
    
    return docRef.id;
  } catch (error) {
    console.error('Gagal mencatat log:', error);
    return null;
  }
};

// Fungsi untuk mendeteksi aktivitas mencurigakan
export const detectSuspicious = async (userId, action) => {
  try {
    // Cek aktivitas dalam 1 menit terakhir
    const oneMinuteAgo = new Date(Date.now() - 60000);
    
    const q = query(
      collection(db, 'audit_logs'),
      where('userId', '==', userId),
      where('timestamp', '>', oneMinuteAgo)
    );
    
    const snapshot = await getDocs(q);
    const activityCount = snapshot.size;
    
    // Jika lebih dari 10 aktivitas dalam 1 menit, anggap mencurigakan
    if (activityCount > 10) {
      await addDoc(collection(db, 'alerts'), {
        userId,
        reason: `Aktivitas mencurigakan: ${activityCount} aksi dalam 1 menit`,
        severity: 'high',
        timestamp: serverTimestamp(),
        action: action,
        read: false
      });
      
      console.log('⚠️ Alert: Aktivitas mencurigakan terdeteksi!');
      return true;
    }
    
    return false;
  } catch (error) {
    console.error('Gagal mendeteksi anomali:', error);
    return false;
  }
};

// Fungsi untuk menandai alert sudah dibaca
export const markAlertAsRead = async (alertId) => {
  try {
    const alertRef = doc(db, 'alerts', alertId);
    await updateDoc(alertRef, { read: true });
    console.log('✅ Alert berhasil ditandai dibaca');
  } catch (error) {
    console.error('Gagal menandai alert:', error);
  }
};