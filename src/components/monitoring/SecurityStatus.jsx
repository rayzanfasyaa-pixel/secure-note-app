import { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { db } from '../firebase/config';
import { 
  collection, 
  addDoc, 
  query, 
  where, 
  getDocs, 
  deleteDoc, 
  doc,
  updateDoc,
  orderBy,
  serverTimestamp
} from 'firebase/firestore';
import toast from 'react-hot-toast';
import AlertsDashboard from '../components/monitoring/AlertsDashboard';
import ActivityLog from '../components/monitoring/ActivityLog';
import SecurityStatus from '../components/monitoring/SecurityStatus';
import { logActivity } from '../utils/audit';

const Dashboard = () => {
  const { user, logout } = useAuth();
  const [notes, setNotes] = useState([]);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [loading, setLoading] = useState(true);

  // Log aktivitas saat user login
  useEffect(() => {
    if (user) {
      logActivity(user.uid, user.email, 'user_login', { method: 'email_password' });
    }
  }, [user]);

  // Load notes
  useEffect(() => {
    const loadNotes = async () => {
      if (!user) return;
      
      try {
        console.log('Loading notes for user:', user.uid);
        const q = query(
          collection(db, 'notes'),
          where('userId', '==', user.uid),
          orderBy('createdAt', 'desc')
        );
        
        const querySnapshot = await getDocs(q);
        console.log('Jumlah catatan ditemukan:', querySnapshot.size);
        const notesData = querySnapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data()
        }));
        console.log('Data catatan:', notesData);
        setNotes(notesData);
      } catch (error) {
        console.error('Gagal memuat catatan:', error);
        toast.error('Gagal memuat catatan: ' + error.message);
      } finally {
        setLoading(false);
      }
    };

    loadNotes();
  }, [user]);

  // Add note
  const handleAddNote = async (e) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) {
      toast.error('Judul dan konten harus diisi!');
      return;
    }

    try {
      const noteData = {
        title,
        content,
        userId: user.uid,
        email: user.email,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      };
      console.log('Menyimpan catatan:', noteData);
      
      const docRef = await addDoc(collection(db, 'notes'), noteData);
      console.log('Catatan berhasil disimpan dengan ID:', docRef.id);
      
      toast.success('Catatan berhasil ditambahkan!');
      
      // Log aktivitas
      await logActivity(user.uid, user.email, 'create_note', { 
        noteId: docRef.id, 
        title: title 
      });
      
      setTitle('');
      setContent('');
      
      // Refresh notes
      const q = query(
        collection(db, 'notes'),
        where('userId', '==', user.uid),
        orderBy('createdAt', 'desc')
      );
      const querySnapshot = await getDocs(q);
      const notesData = querySnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
      setNotes(notesData);
    } catch (error) {
      console.error('Error detail:', error);
      toast.error('Gagal menambahkan catatan: ' + error.message);
    }
  };

  // Delete note
  const handleDeleteNote = async (id) => {
    if (!confirm('Yakin ingin menghapus catatan ini?')) return;
    
    try {
      await deleteDoc(doc(db, 'notes', id));
      setNotes(notes.filter(note => note.id !== id));
      
      // Log aktivitas
      await logActivity(user.uid, user.email, 'delete_note', { noteId: id });
      
      toast.success('Catatan dihapus!');
    } catch (error) {
      toast.error('Gagal menghapus catatan');
    }
  };

  // Edit note
  const handleEditNote = (note) => {
    setEditingId(note.id);
    setTitle(note.title);
    setContent(note.content);
  };

  const handleUpdateNote = async (e) => {
    e.preventDefault();
    
    try {
      const noteRef = doc(db, 'notes', editingId);
      await updateDoc(noteRef, {
        title,
        content,
        updatedAt: serverTimestamp()
      });

      setNotes(notes.map(note => 
        note.id === editingId ? { ...note, title, content } : note
      ));
      
      // Log aktivitas
      await logActivity(user.uid, user.email, 'update_note', { noteId: editingId, title });
      
      toast.success('Catatan diupdate!');
      setEditingId(null);
      setTitle('');
      setContent('');
    } catch (error) {
      toast.error('Gagal mengupdate catatan');
    }
  };

  const handleLogout = async () => {
    // Log aktivitas sebelum logout
    await logActivity(user.uid, user.email, 'user_logout', { method: 'manual' });
    await logout();
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <nav className="bg-white shadow-md sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 py-3 flex flex-wrap justify-between items-center gap-2">
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold text-gray-800">📝 SecureNote</h1>
            <span className="text-sm text-gray-500">
              Welcome, {user?.displayName || user?.email}
            </span>
          </div>
          <button
            onClick={handleLogout}
            className="bg-red-500 text-white px-4 py-2 rounded-lg hover:bg-red-600 transition"
          >
            Logout
          </button>
        </div>
      </nav>

      <div className="max-w-7xl mx-auto px-4 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Form */}
          <div className="lg:col-span-1">
            <div className="bg-white p-6 rounded-xl shadow-md">
              <h3 className="text-lg font-semibold mb-4">
                {editingId ? '✏️ Edit Catatan' : '📝 Buat Catatan Baru'}
              </h3>
              <form onSubmit={editingId ? handleUpdateNote : handleAddNote}>
                <div className="space-y-4">
                  <input
                    type="text"
                    placeholder="Judul"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  />
                  <textarea
                    placeholder="Konten..."
                    value={content}
                    onChange={(e) => setContent(e.target.value)}
                    rows="4"
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  />
                  <div className="flex gap-2">
                    <button
                      type="submit"
                      className="flex-1 bg-blue-600 text-white py-2 rounded-lg hover:bg-blue-700 transition"
                    >
                      {editingId ? 'Update' : 'Simpan'}
                    </button>
                    {editingId && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(null);
                          setTitle('');
                          setContent('');
                        }}
                        className="px-4 bg-gray-300 text-gray-700 rounded-lg hover:bg-gray-400 transition"
                      >
                        Batal
                      </button>
                    )}
                  </div>
                </div>
              </form>
            </div>
          </div>

          {/* Notes List */}
          <div className="lg:col-span-2">
            <div className="bg-white p-6 rounded-xl shadow-md">
              <h3 className="text-lg font-semibold mb-4">
                📚 Catatan Saya ({notes.length})
              </h3>
              
              {notes.length === 0 ? (
                <div className="text-center py-8 text-gray-500">
                  <p className="text-4xl mb-2">📭</p>
                  <p>Belum ada catatan. Buat catatan pertama Anda!</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {notes.map((note) => (
                    <div key={note.id} className="border-b pb-4 last:border-0">
                      <div className="flex justify-between items-start">
                        <div>
                          <h4 className="font-semibold text-lg">{note.title}</h4>
                          <p className="text-gray-600 mt-1">{note.content}</p>
                          <small className="text-gray-400 text-sm">
                            Dibuat: {note.createdAt?.toDate?.()?.toLocaleString() || 'Baru saja'}
                          </small>
                        </div>
                        <div className="flex gap-2">
                          <button
                            onClick={() => handleEditNote(note)}
                            className="text-blue-600 hover:text-blue-800 text-sm"
                          >
                            ✏️ Edit
                          </button>
                          <button
                            onClick={() => handleDeleteNote(note.id)}
                            className="text-red-600 hover:text-red-800 text-sm"
                          >
                            🗑️ Hapus
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Monitoring Section */}
        <div className="mt-8 grid grid-cols-1 lg:grid-cols-2 gap-6">
          <AlertsDashboard />
          <ActivityLog />
        </div>

        {/* Security Status Section */}
        <div className="mt-8">
          <SecurityStatus />
        </div>
      </div>
    </div>
  );
};

export default Dashboard;