/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo, Component } from 'react';
import { 
  collection, 
  onSnapshot, 
  addDoc, 
  updateDoc, 
  deleteDoc,
  doc, 
  query, 
  orderBy, 
  Timestamp,
  getDocFromServer,
  setDoc
} from 'firebase/firestore';
import { 
  signInWithPopup, 
  GoogleAuthProvider, 
  onAuthStateChanged, 
  signOut,
  User as FirebaseUser
} from 'firebase/auth';
import { getToken, onMessage } from 'firebase/messaging';
import { db, auth, messaging } from './firebase';
import { 
  Hotel, 
  LogOut, 
  Plus, 
  User, 
  Clock, 
  AlertCircle,
  Search,
  ChevronRight,
  ChevronDown,
  X,
  Phone,
  Mail,
  LayoutDashboard,
  Users,
  Bell,
  Contact,
  Info,
  MessageSquareWarning,
  CheckCircle2,
  Trash2,
  Filter,
  Pencil,
  FileDown
} from 'lucide-react';
import { format } from 'date-fns';
import { motion, AnimatePresence } from 'motion/react';
import { exportToDoc } from './utils/exportUtils';

// Types
type Category = "Particulares" | "Grupos" | "Despertadores" | "Contactos" | "Info Importante" | "Incidencias";

interface GroupDetails {
  code: string;
  bono: string;
  tasa: string;
  tasaDecl: string;
  deposito: string;
  picnics: string;
  alergias: string;
  phones: string;
  color?: string;
}

interface LogComment {
  id: string;
  content: string;
  createdAt: any;
  createdBy: string;
  authorName: string;
}

interface ContactDetails {
  name: string;
  phone: string;
  email: string;
  company: string;
  position: string;
  notes: string;
}

interface LogEntry {
  id: string;
  category: Category;
  title: string;
  content: string;
  priority: 'low' | 'medium' | 'high';
  createdAt: any;
  createdBy: string;
  authorName: string;
  isResolved: boolean;
  showInDashboard: boolean;
  groupDetails?: GroupDetails;
  contactDetails?: ContactDetails;
  highlightColor?: string;
}

interface UserProfile {
  name: string;
  email: string;
  role: 'admin' | 'receptionist';
}

// Error Handling
enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId: string | undefined;
    email: string | null | undefined;
  }
}

function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
    },
    operationType,
    path
  }
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

interface ErrorBoundaryProps {
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error };
  }

  render() {
    if (this.state.hasError) {
      let errorMessage = "Algo salió mal.";
      try {
        const parsed = JSON.parse(this.state.error?.message || "{}");
        if (parsed.error && parsed.error.includes("insufficient permissions")) {
          errorMessage = "No tienes permisos suficientes para realizar esta acción.";
        }
      } catch (e) {}

      return (
        <div className="min-h-screen flex items-center justify-center bg-[#F5F5F0] p-8">
          <div className="max-w-md w-full bg-white rounded-[32px] p-12 shadow-xl text-center border border-rose-100">
            <AlertCircle className="w-16 h-16 text-rose-500 mx-auto mb-6" />
            <h2 className="text-2xl font-serif mb-4">Error del Sistema</h2>
            <p className="text-[#002147]/70 mb-8">{errorMessage}</p>
            <button 
              onClick={() => window.location.reload()}
              className="px-8 py-3 bg-[#002147] text-white rounded-full font-bold"
            >
              Reintentar
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function NewEntryModal({ isOpen, onClose, user, profile, initialCategory, entry }: { isOpen: boolean, onClose: () => void, user: any, profile: any, initialCategory: Category | 'Dashboard', entry?: LogEntry }) {
  const [category, setCategory] = useState<Category>(entry?.category || (initialCategory === 'Dashboard' ? 'Particulares' : initialCategory as Category));
  const [showInDashboard, setShowInDashboard] = useState(entry?.showInDashboard ?? true);
  const [highlightColor, setHighlightColor] = useState(entry?.highlightColor || 'transparent');
  
  // Sync category if initialCategory changes (e.g. user switches sidebar tab)
  useEffect(() => {
    if (!entry) {
      setCategory(initialCategory === 'Dashboard' ? 'Particulares' : initialCategory as Category);
    }
  }, [initialCategory, isOpen, entry]);

  const [groupData, setGroupData] = useState({
    code: entry?.groupDetails?.code || '',
    bono: entry?.groupDetails?.bono || 'pendiente',
    tasa: entry?.groupDetails?.tasa || 'agencia',
    tasaDecl: entry?.groupDetails?.tasaDecl || 'pendiente',
    deposito: entry?.groupDetails?.deposito || 'no tiene',
    picnics: entry?.groupDetails?.picnics || 'no tiene',
    alergias: entry?.groupDetails?.alergias || 'pendiente',
    phones: entry?.groupDetails?.phones || '',
    color: entry?.groupDetails?.color || '#002147'
  });

  const groupColors = [
    { name: 'Azul 4R', hex: '#002147' },
    { name: 'Azul Claro', hex: '#3B82F6' },
    { name: 'Rojo', hex: '#EF4444' },
    { name: 'Verde', hex: '#10B981' },
    { name: 'Amarillo', hex: '#F59E0B' },
    { name: 'Morado', hex: '#8B5CF6' },
    { name: 'Rosa', hex: '#EC4899' },
    { name: 'Naranja', hex: '#F97316' },
  ];

  const highlightColors = [
    { name: 'Ninguno', hex: 'transparent' },
    { name: 'Amarillo', hex: '#FEF9C3' },
    { name: 'Azul', hex: '#DBEAFE' },
    { name: 'Verde', hex: '#DCFCE7' },
    { name: 'Rojo', hex: '#FEE2E2' },
    { name: 'Naranja', hex: '#FFEDD5' },
    { name: 'Morado', hex: '#F3E8FF' },
  ];

  const [customFields, setCustomFields] = useState<Record<string, string>>({});

  const groupOptions = {
    bono: ["pendiente", "recibido"],
    tasa: ["agencia", "hotel", "falta pagar", "tasa agencia parcial"],
    tasaDecl: ["no necesaria", "falta firmar", "completa y firmada", "pendiente"],
    deposito: ["no tiene", "pagado", "devuelto", "planilla consentimiento"],
    picnics: ["no tiene", "memo ok"],
    alergias: ["pendiente", "memo ok", "sin alergias", "faltan confirmar"]
  };

  // Check for custom values in existing entry
  useEffect(() => {
    if (entry?.groupDetails) {
      const newCustomFields: Record<string, string> = {};
      Object.entries(entry.groupDetails).forEach(([key, value]) => {
        if (key !== 'code' && key !== 'phones') {
          const options = (groupOptions as any)[key];
          if (options && !options.includes(value)) {
            newCustomFields[key] = value;
            setGroupData(prev => ({ ...prev, [key]: 'custom' }));
          }
        }
      });
      setCustomFields(newCustomFields);
    }
  }, [entry]);

  const handleGroupChange = (field: string, value: string) => {
    setGroupData(prev => ({ ...prev, [field]: value }));
  };

  const handleCustomChange = (field: string, value: string) => {
    setCustomFields(prev => ({ ...prev, [field]: value }));
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <motion.div 
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="absolute inset-0 bg-black/40 backdrop-blur-sm"
      />
      <motion.div 
        initial={{ opacity: 0, scale: 0.9, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.9, y: 20 }}
        className="relative bg-white w-full max-w-3xl rounded-[40px] p-10 shadow-2xl overflow-y-auto max-h-[90vh]"
      >
        <button 
          onClick={onClose}
          className="absolute top-8 right-8 p-2 hover:bg-[#F5F5F0] rounded-full transition-colors"
        >
          <X className="w-6 h-6" />
        </button>

        <h3 className="text-3xl font-serif mb-8">{entry ? 'Editar Ingreso' : (category === 'Contactos' ? 'Nuevo Contacto' : 'Nuevo Ingreso en el Libro')}</h3>

        <form onSubmit={async (e) => {
          e.preventDefault();
          const formData = new FormData(e.currentTarget);
          
          const finalGroupDetails = category === 'Grupos' ? {
            code: formData.get('group_code') as string,
            bono: groupData.bono === 'custom' ? customFields.bono : groupData.bono,
            tasa: groupData.tasa === 'custom' ? customFields.tasa : groupData.tasa,
            tasaDecl: groupData.tasaDecl === 'custom' ? customFields.tasaDecl : groupData.tasaDecl,
            deposito: groupData.deposito === 'custom' ? customFields.deposito : groupData.deposito,
            picnics: groupData.picnics === 'custom' ? customFields.picnics : groupData.picnics,
            alergias: groupData.alergias === 'custom' ? customFields.alergias : groupData.alergias,
            phones: formData.get('group_phones') as string,
            color: groupData.color,
          } : null;

          const finalContactDetails = category === 'Contactos' ? {
            name: formData.get('contact_name') as string,
            phone: formData.get('contact_phone') as string,
            email: formData.get('contact_email') as string,
            company: formData.get('contact_company') as string,
            position: formData.get('contact_position') as string,
            notes: '', // Notes can be in the content field
          } : null;

          try {
            const data = {
              category: category,
              title: category === 'Contactos' ? (formData.get('contact_name') as string) : (formData.get('title') as string),
              content: formData.get('content') as string,
              priority: category === 'Contactos' ? 'low' : (formData.get('priority') as 'low' | 'medium' | 'high'),
              showInDashboard: showInDashboard,
              highlightColor: highlightColor,
              ...(finalGroupDetails && { groupDetails: finalGroupDetails }),
              ...(finalContactDetails && { contactDetails: finalContactDetails })
            };

            if (entry) {
              await updateDoc(doc(db, 'logs', entry.id), data);
            } else {
              await addDoc(collection(db, 'logs'), {
                ...data,
                createdAt: Timestamp.now(),
                createdBy: user.uid,
                authorName: profile?.name || 'Anónimo',
                isResolved: false,
              });
            }
            onClose();
          } catch (err) {
            handleFirestoreError(err, entry ? OperationType.UPDATE : OperationType.CREATE, entry ? `logs/${entry.id}` : 'logs');
          }
        }} className="space-y-6">
          {category !== 'Contactos' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <label className="text-[10px] uppercase font-bold tracking-widest text-[#002147] ml-1">Apartado</label>
                <select 
                  name="category" 
                  required 
                  value={category}
                  onChange={(e) => setCategory(e.target.value as Category)}
                  className="w-full px-6 py-4 bg-[#F5F5F0] rounded-2xl border-none focus:ring-2 focus:ring-[#002147]/20 appearance-none"
                >
                  {["Particulares", "Grupos", "Despertadores", "Contactos", "Info Importante", "Incidencias"].map(c => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <div className="space-y-2">
                <label className="text-[10px] uppercase font-bold tracking-widest text-[#002147] ml-1">Prioridad</label>
                <select 
                  name="priority" 
                  required 
                  defaultValue={entry?.priority || 'low'}
                  className="w-full px-6 py-4 bg-[#F5F5F0] rounded-2xl border-none focus:ring-2 focus:ring-[#002147]/20 appearance-none"
                >
                  <option value="low">Baja</option>
                  <option value="medium">Media</option>
                  <option value="high">Alta / Urgente</option>
                </select>
              </div>
            </div>
          )}

          {category !== 'Contactos' && (
            <div className="space-y-2">
              <label className="text-[10px] uppercase font-bold tracking-widest text-[#002147] ml-1">
                {category === 'Grupos' ? 'Nombre del Grupo' : 'Título / Asunto'}
              </label>
              <input 
                required 
                name="title" 
                type="text" 
                defaultValue={entry?.title || ''}
                placeholder={category === 'Grupos' ? "Ej: Grupo Escolar Madrid" : "Ej: Problema con aire acondicionado hab 204"}
                className="w-full px-6 py-4 bg-[#F5F5F0] rounded-2xl border-none focus:ring-2 focus:ring-[#002147]/20" 
              />
            </div>
          )}

          {category === 'Grupos' && (
            <motion.div 
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              className="grid grid-cols-1 md:grid-cols-2 gap-6 p-6 bg-[#F5F5F0]/50 rounded-[32px] border border-black/5"
            >
              <div className="space-y-2">
                <label className="text-[10px] uppercase font-bold tracking-widest text-[#002147] ml-1">Código de Grupo</label>
                <input name="group_code" type="text" defaultValue={entry?.groupDetails?.code || ''} placeholder="Ej: GRP-2024-001" className="w-full px-4 py-3 bg-white rounded-xl border-none text-sm" />
              </div>

              {Object.entries(groupOptions).map(([field, options]) => {
                const labels: Record<string, string> = {
                  bono: 'Bono',
                  tasa: 'Tasa',
                  tasaDecl: 'Declaración Tasa',
                  deposito: 'Depósito',
                  picnics: 'Picnics',
                  alergias: 'Alergias'
                };
                return (
                  <div key={field} className="space-y-2">
                    <label className="text-[10px] uppercase font-bold tracking-widest text-[#002147] ml-1">
                      {labels[field] || field}
                    </label>
                    <select 
                      value={(groupData as any)[field]}
                      onChange={(e) => handleGroupChange(field, e.target.value)}
                      className="w-full px-4 py-3 bg-white rounded-xl border-none text-sm appearance-none"
                    >
                      {options.map(opt => <option key={opt} value={opt}>{opt}</option>)}
                      <option value="custom">Personalizado...</option>
                    </select>
                    {(groupData as any)[field] === 'custom' && (
                      <input 
                        type="text" 
                        placeholder="Escribe opción personalizada..." 
                        className="w-full px-4 py-2 mt-2 bg-white rounded-xl border border-black/10 text-xs"
                        value={customFields[field] || ''}
                        onChange={(e) => handleCustomChange(field, e.target.value)}
                        required
                      />
                    )}
                  </div>
                );
              })}

              <div className="space-y-2 md:col-span-2">
                <label className="text-[10px] uppercase font-bold tracking-widest text-[#002147] ml-1">Teléfonos Responsables</label>
                <input name="group_phones" type="text" defaultValue={entry?.groupDetails?.phones || ''} placeholder="Ej: +34 600... (Juan), +34 611... (Maria)" className="w-full px-4 py-3 bg-white rounded-xl border-none text-sm" />
              </div>

              <div className="space-y-3 md:col-span-2 pt-2 border-t border-black/5">
                <label className="text-[10px] uppercase font-bold tracking-widest text-[#002147] ml-1">Color Identificativo del Grupo</label>
                <div className="flex flex-wrap gap-3">
                  {groupColors.map(color => (
                    <button
                      key={color.hex}
                      type="button"
                      onClick={() => setGroupData(prev => ({ ...prev, color: color.hex }))}
                      className={`w-8 h-8 rounded-full transition-all border-2 ${groupData.color === color.hex ? 'border-[#002147] scale-110 shadow-md' : 'border-transparent hover:scale-105'}`}
                      style={{ backgroundColor: color.hex }}
                      title={color.name}
                    />
                  ))}
                </div>
              </div>
            </motion.div>
          )}

          {category === 'Contactos' && (
            <motion.div 
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              className="grid grid-cols-1 md:grid-cols-2 gap-6 p-6 bg-[#F5F5F0]/50 rounded-[32px] border border-black/5"
            >
              <div className="space-y-2 md:col-span-2">
                <label className="text-[10px] uppercase font-bold tracking-widest text-[#002147] ml-1">Nombre Completo</label>
                <input name="contact_name" required type="text" defaultValue={entry?.contactDetails?.name || entry?.title || ''} placeholder="Ej: Juan Pérez" className="w-full px-4 py-3 bg-white rounded-xl border-none text-sm" />
              </div>
              <div className="space-y-2">
                <label className="text-[10px] uppercase font-bold tracking-widest text-[#002147] ml-1">Teléfono</label>
                <input name="contact_phone" type="text" defaultValue={entry?.contactDetails?.phone || ''} placeholder="Ej: +34 600 000 000" className="w-full px-4 py-3 bg-white rounded-xl border-none text-sm" />
              </div>
              <div className="space-y-2">
                <label className="text-[10px] uppercase font-bold tracking-widest text-[#002147] ml-1">Email</label>
                <input name="contact_email" type="email" defaultValue={entry?.contactDetails?.email || ''} placeholder="Ej: contacto@empresa.com" className="w-full px-4 py-3 bg-white rounded-xl border-none text-sm" />
              </div>
              <div className="space-y-2">
                <label className="text-[10px] uppercase font-bold tracking-widest text-[#002147] ml-1">Empresa</label>
                <input name="contact_company" type="text" defaultValue={entry?.contactDetails?.company || ''} placeholder="Nombre de la empresa" className="w-full px-4 py-3 bg-white rounded-xl border-none text-sm" />
              </div>
              <div className="space-y-2">
                <label className="text-[10px] uppercase font-bold tracking-widest text-[#002147] ml-1">Cargo / Puesto</label>
                <input name="contact_position" type="text" defaultValue={entry?.contactDetails?.position || ''} placeholder="Ej: Director Comercial" className="w-full px-4 py-3 bg-white rounded-xl border-none text-sm" />
              </div>
            </motion.div>
          )}

          <div className="space-y-2">
            <label className="text-[10px] uppercase font-bold tracking-widest text-[#002147] ml-1">Información Detallada</label>
            <textarea 
              required 
              name="content" 
              rows={4}
              defaultValue={entry?.content || ''}
              placeholder="Escribe aquí todos los detalles necesarios..."
              className="w-full px-6 py-6 bg-[#F5F5F0] rounded-3xl border-none focus:ring-2 focus:ring-[#002147]/20 resize-none" 
            />
          </div>

          <div className="flex items-center gap-3 p-4 bg-[#F5F5F0]/30 rounded-2xl border border-black/5">
            <input 
              type="checkbox" 
              id="showInDashboard"
              checked={showInDashboard}
              onChange={(e) => setShowInDashboard(e.target.checked)}
              className="w-5 h-5 rounded border-gray-300 text-[#002147] focus:ring-[#002147]"
            />
            <label htmlFor="showInDashboard" className="text-sm font-bold text-[#002147] cursor-pointer">
              Mostrar en el Tabloide / Dashboard principal
            </label>
          </div>

          <div className="space-y-3 p-6 bg-[#F5F5F0]/30 rounded-[32px] border border-black/5">
            <label className="text-[10px] uppercase font-bold tracking-widest text-[#002147] ml-1">Resaltar con Color de Fondo</label>
            <div className="flex flex-wrap gap-3">
              {highlightColors.map(color => (
                <button
                  key={color.hex}
                  type="button"
                  onClick={() => setHighlightColor(color.hex)}
                  className={`w-10 h-10 rounded-2xl transition-all border-2 flex items-center justify-center ${highlightColor === color.hex ? 'border-[#002147] scale-110 shadow-md' : 'border-transparent hover:scale-105'}`}
                  style={{ backgroundColor: color.hex === 'transparent' ? '#F5F5F0' : color.hex }}
                  title={color.name}
                >
                  {color.hex === 'transparent' && <X className="w-4 h-4 text-[#002147]/40" />}
                </button>
              ))}
            </div>
          </div>

          <div className="pt-4">
            <button type="submit" className="w-full bg-[#002147] text-white py-5 rounded-full font-bold text-lg shadow-lg shadow-[#002147]/20 hover:bg-[#001a3a] transition-all">
              {entry ? 'Guardar Cambios' : 'Publicar en el Libro'}
            </button>
          </div>
        </form>
      </motion.div>
    </div>
  );
}

function ConfirmModal({ isOpen, title, message, onConfirm, onCancel }: { isOpen: boolean, title: string, message: string, onConfirm: () => void, onCancel: () => void }) {
  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
      <motion.div 
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="bg-white rounded-[32px] p-8 max-w-sm w-full shadow-2xl border border-black/5"
      >
        <div className="w-12 h-12 bg-rose-50 rounded-2xl flex items-center justify-center text-rose-600 mb-6">
          <Trash2 className="w-6 h-6" />
        </div>
        <h3 className="text-xl font-bold mb-2">{title}</h3>
        <p className="text-sm text-[#002147]/60 mb-8 leading-relaxed">{message}</p>
        <div className="flex gap-3">
          <button 
            onClick={onCancel}
            className="flex-1 py-3 rounded-full font-bold text-sm bg-[#F5F5F0] text-[#002147] hover:bg-[#EBEBE5] transition-all"
          >
            Cancelar
          </button>
          <button 
            onClick={onConfirm}
            className="flex-1 py-3 rounded-full font-bold text-sm bg-rose-600 text-white hover:bg-rose-700 transition-all shadow-lg shadow-rose-600/20"
          >
            Eliminar
          </button>
        </div>
      </motion.div>
    </div>
  );
}

function LogEntryCard({ log, user, profile, onEdit, categories }: { log: LogEntry, user: any, profile: any, onEdit: (log: LogEntry) => void, categories: any[] }) {
  const [comments, setComments] = useState<LogComment[]>([]);
  const [newComment, setNewComment] = useState('');
  const [showComments, setShowComments] = useState(false);
  const [confirmDeleteComment, setConfirmDeleteComment] = useState<{ id: string } | null>(null);
  const [confirmDeleteLog, setConfirmDeleteLog] = useState(false);
  const [isGroupExpanded, setIsGroupExpanded] = useState(false);

  useEffect(() => {
    const q = query(collection(db, 'logs', log.id, 'comments'), orderBy('createdAt', 'asc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      setComments(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as LogComment)));
    });
    return () => unsubscribe();
  }, [log.id]);

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newComment.trim()) return;

    try {
      await addDoc(collection(db, 'logs', log.id, 'comments'), {
        content: newComment,
        createdAt: Timestamp.now(),
        createdBy: user.uid,
        authorName: profile?.name || 'Anónimo'
      });
      setNewComment('');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `logs/${log.id}/comments`);
    }
  };

  const handleDeleteComment = async (commentId: string) => {
    try {
      await deleteDoc(doc(db, 'logs', log.id, 'comments', commentId));
      setConfirmDeleteComment(null);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `logs/${log.id}/comments/${commentId}`);
    }
  };

  const handleDeleteLog = async () => {
    try {
      await deleteDoc(doc(db, 'logs', log.id));
      setConfirmDeleteLog(false);
    } catch (e) {
      handleFirestoreError(e, OperationType.DELETE, `logs/${log.id}`);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.95 }}
      className={`bg-white rounded-[32px] p-8 border border-black/5 shadow-sm relative overflow-hidden group ${log.isResolved ? 'opacity-60' : ''}`}
      style={{
        ...(log.category === 'Grupos' && log.groupDetails?.color ? { borderLeft: `8px solid ${log.groupDetails.color}` } : {}),
        ...(log.highlightColor && log.highlightColor !== 'transparent' ? { backgroundColor: log.highlightColor } : {})
      }}
    >
      {/* Category Badge */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest bg-[#F5F5F0] ${
            categories.find(c => c.name === log.category)?.color || 'text-[#5A5A40]'
          }`}>
            {log.category}
          </span>
          {log.priority === 'high' && (
            <span className="flex items-center gap-1 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest bg-rose-50 text-rose-600">
              <AlertCircle className="w-3 h-3" />
              Urgente
            </span>
          )}
          {!log.showInDashboard && (
            <span className="px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest bg-gray-100 text-gray-400">
              Oculto del Tabloide
            </span>
          )}
        </div>
        <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
          <button 
            onClick={() => onEdit(log)}
            className="p-2 hover:bg-blue-50 text-blue-600 rounded-full transition-colors"
            title="Editar"
          >
            <Pencil className="w-5 h-5" />
          </button>
          <button 
            onClick={async () => {
              try {
                await updateDoc(doc(db, 'logs', log.id), { isResolved: !log.isResolved });
              } catch (e) {
                handleFirestoreError(e, OperationType.UPDATE, `logs/${log.id}`);
              }
            }}
            className={`p-2 rounded-full transition-colors ${log.isResolved ? 'bg-emerald-50 text-emerald-600' : 'hover:bg-emerald-50 text-emerald-600'}`}
            title={log.isResolved ? "Marcar como pendiente" : "Marcar como resuelto"}
          >
            <CheckCircle2 className="w-5 h-5" />
          </button>
          {(profile?.role === 'admin' || log.createdBy === user.uid) && (
            <button 
              onClick={() => setConfirmDeleteLog(true)}
              className="p-2 hover:bg-rose-50 text-rose-600 rounded-full transition-colors"
            >
              <Trash2 className="w-5 h-5" />
            </button>
          )}
        </div>
      </div>

      <ConfirmModal 
        isOpen={confirmDeleteLog}
        title="¿Eliminar este ingreso?"
        message="Esta acción eliminará permanentemente el registro del libro de recepción."
        onConfirm={handleDeleteLog}
        onCancel={() => setConfirmDeleteLog(false)}
      />

      <h3 className={`text-2xl font-serif mb-3 ${log.isResolved ? 'line-through' : ''}`}>{log.title}</h3>
      
      {log.groupDetails && (
        <div className="mb-6 bg-[#F5F5F0]/50 rounded-[24px] border border-black/5 overflow-hidden">
          {/* Collapsed Header / Summary */}
          <button 
            onClick={() => setIsGroupExpanded(!isGroupExpanded)}
            className="w-full flex items-center justify-between p-5 hover:bg-black/5 transition-colors text-left"
          >
            <div className="flex items-center gap-4">
              <div 
                className="w-4 h-4 rounded-full shadow-sm" 
                style={{ backgroundColor: log.groupDetails.color || '#6B7280' }} 
              />
              <div className="space-y-0.5">
                <span className="text-[10px] font-black uppercase text-[#002147]/40 block tracking-tighter">Código de Grupo</span>
                <span className="text-sm font-bold text-[#002147]">{log.groupDetails.code || '---'}</span>
              </div>
            </div>
            <div className="flex items-center gap-2 text-[#002147]/60">
              <span className="text-[10px] font-bold uppercase tracking-widest">{isGroupExpanded ? 'Ocultar detalles' : 'Ver detalles'}</span>
              <ChevronDown className={`w-4 h-4 transition-transform duration-300 ${isGroupExpanded ? 'rotate-180' : ''}`} />
            </div>
          </button>

          {/* Expanded Content */}
          <AnimatePresence>
            {isGroupExpanded && (
              <motion.div 
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="px-5 pb-5 grid grid-cols-2 md:grid-cols-4 gap-4 text-[11px] border-t border-black/5 pt-4"
              >
                <div className="space-y-1">
                  <span className="font-black uppercase text-[#002147]/40 block tracking-tighter">Bono</span>
                  <span className="font-bold text-[#002147]">{log.groupDetails.bono}</span>
                </div>
                <div className="space-y-1">
                  <span className="font-black uppercase text-[#002147]/40 block tracking-tighter">Tasa</span>
                  <span className="font-bold text-[#002147]">{log.groupDetails.tasa}</span>
                </div>
                <div className="space-y-1">
                  <span className="font-black uppercase text-[#002147]/40 block tracking-tighter">Decl. Tasa</span>
                  <span className="font-bold text-[#002147]">{log.groupDetails.tasaDecl}</span>
                </div>
                <div className="space-y-1">
                  <span className="font-black uppercase text-[#002147]/40 block tracking-tighter">Depósito</span>
                  <span className="font-bold text-[#002147]">{log.groupDetails.deposito}</span>
                </div>
                <div className="space-y-1">
                  <span className="font-black uppercase text-[#002147]/40 block tracking-tighter">Picnics</span>
                  <span className="font-bold text-[#002147]">{log.groupDetails.picnics}</span>
                </div>
                <div className="space-y-1">
                  <span className="font-black uppercase text-[#002147]/40 block tracking-tighter">Alergias</span>
                  <span className="font-bold text-[#002147]">{log.groupDetails.alergias}</span>
                </div>
                <div className="space-y-1 md:col-span-2">
                  <span className="font-black uppercase text-[#002147]/40 block tracking-tighter">Teléfonos</span>
                  <span className="font-bold text-[#002147] break-words block">{log.groupDetails.phones || '---'}</span>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}

      {log.contactDetails && (
        <div className="mb-6 p-5 bg-emerald-50/50 rounded-[24px] grid grid-cols-1 md:grid-cols-2 gap-4 text-[11px] border border-emerald-100/50">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-emerald-100 flex items-center justify-center text-emerald-600">
              <Contact className="w-4 h-4" />
            </div>
            <div className="space-y-0.5">
              <span className="font-black uppercase text-emerald-600/40 block tracking-tighter">Empresa / Cargo</span>
              <span className="font-bold text-emerald-900">{log.contactDetails.company || '---'} {log.contactDetails.position ? `(${log.contactDetails.position})` : ''}</span>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="space-y-0.5">
              <span className="font-black uppercase text-emerald-600/40 block tracking-tighter">Información de Contacto</span>
              <span className="font-bold text-emerald-900">{log.contactDetails.phone || '---'} | {log.contactDetails.email || '---'}</span>
            </div>
          </div>
        </div>
      )}

      <p className="text-[#5A5A40] leading-relaxed mb-6 whitespace-pre-wrap">{log.content}</p>

      <div className="flex items-center justify-between pt-6 border-t border-black/5">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 bg-[#F5F5F0] rounded-full flex items-center justify-center">
            <User className="w-4 h-4 text-[#5A5A40]" />
          </div>
          <div>
            <p className="text-xs font-bold">{log.authorName}</p>
            <p className="text-[10px] text-[#5A5A40] uppercase tracking-wider">Recepcionista</p>
          </div>
        </div>
        <div className="flex items-center gap-4">
          <button 
            onClick={() => setShowComments(!showComments)}
            className="flex items-center gap-2 px-4 py-2 bg-[#F5F5F0] hover:bg-[#EBEBE5] rounded-full text-[#5A5A40] transition-all group/btn"
          >
            <MessageSquareWarning className="w-4 h-4" />
            <span className="text-xs font-bold">{comments.length} Comentarios</span>
            <ChevronDown className={`w-4 h-4 transition-transform duration-300 ${showComments ? 'rotate-180' : ''}`} />
          </button>
          <div className="flex items-center gap-2 text-[#5A5A40]">
            <Clock className="w-4 h-4" />
            <span className="text-xs font-medium">
              {log.createdAt?.toDate ? format(log.createdAt.toDate(), 'HH:mm • dd MMM') : 'Recién ahora'}
            </span>
          </div>
        </div>
      </div>

      {/* Comments Section */}
      <AnimatePresence>
        {showComments && (
          <motion.div 
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="mt-6 pt-6 border-t border-black/5 space-y-4"
          >
            <div className="space-y-3">
              {comments.map(comment => (
                <div key={comment.id} className="bg-[#F5F5F0]/50 p-4 rounded-2xl group/comment relative">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[10px] font-black uppercase tracking-wider text-[#002147]/60">{comment.authorName}</span>
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] text-[#002147]/40 font-bold">
                        {comment.createdAt?.toDate ? format(comment.createdAt.toDate(), 'HH:mm • dd/MM') : 'Ahora'}
                      </span>
                      {(user?.uid === comment.createdBy || profile?.role === 'admin') && (
                        <button 
                          onClick={() => setConfirmDeleteComment({ id: comment.id })}
                          className="opacity-0 group-hover/comment:opacity-100 p-1 hover:bg-rose-100 text-rose-600 rounded-md transition-all"
                          title="Eliminar comentario"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </div>
                  <p className="text-xs text-[#1A1A1A]">{comment.content}</p>
                </div>
              ))}
            </div>
            
            <form onSubmit={handleAddComment} className="flex gap-2">
              <input 
                type="text" 
                value={newComment}
                onChange={(e) => setNewComment(e.target.value)}
                placeholder="Escribe un comentario..."
                className="flex-1 px-4 py-2 bg-[#F5F5F0] border-none rounded-xl text-xs focus:ring-2 focus:ring-[#002147]/20"
              />
              <button 
                type="submit"
                className="bg-[#002147] text-white px-4 py-2 rounded-xl text-xs font-bold hover:bg-[#001a3a] transition-all"
              >
                Enviar
              </button>
            </form>

            <ConfirmModal 
              isOpen={!!confirmDeleteComment}
              title="¿Eliminar comentario?"
              message="Esta acción no se puede deshacer. El comentario desaparecerá del libro."
              onConfirm={() => confirmDeleteComment && handleDeleteComment(confirmDeleteComment.id)}
              onCancel={() => setConfirmDeleteComment(null)}
            />

            {comments.length > 3 && (
              <button 
                onClick={() => setShowComments(false)}
                className="w-full py-2 text-[10px] uppercase font-bold tracking-widest text-[#5A5A40]/40 hover:text-[#5A5A40] transition-colors"
              >
                Contraer comentarios
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <HotelLogApp />
    </ErrorBoundary>
  );
}

function ContactAgendaItem({ log, onEdit }: { log: LogEntry, onEdit: (log: LogEntry) => void }) {
  const [confirmDelete, setConfirmDelete] = useState(false);

  const handleDelete = async () => {
    try {
      await deleteDoc(doc(db, 'logs', log.id));
      setConfirmDelete(false);
    } catch (e) {
      handleFirestoreError(e, OperationType.DELETE, `logs/${log.id}`);
    }
  };

  return (
    <motion.div 
      initial={{ opacity: 0, x: -20 }}
      animate={{ opacity: 1, x: 0 }}
      className="bg-white p-4 rounded-2xl border border-black/5 shadow-sm flex items-center justify-between group hover:shadow-md transition-all"
    >
      <div className="flex items-center gap-4 flex-1">
        <div className="w-12 h-12 rounded-full bg-emerald-50 flex items-center justify-center text-emerald-600 font-serif text-xl font-bold">
          {log.title.charAt(0).toUpperCase()}
        </div>
        <div className="flex-1 min-w-0">
          <h4 className="font-serif text-lg truncate">{log.title}</h4>
          <div className="flex items-center gap-3 text-[10px] text-[#5A5A40]/60 uppercase font-bold tracking-wider">
            <span className="flex items-center gap-1">
              <Phone className="w-3 h-3" />
              {log.contactDetails?.phone || 'Sin teléfono'}
            </span>
            <span className="flex items-center gap-1">
              <Mail className="w-3 h-3" />
              {log.contactDetails?.email || 'Sin email'}
            </span>
            {log.contactDetails?.company && (
              <span className="flex items-center gap-1">
                <Hotel className="w-3 h-3" />
                {log.contactDetails.company}
              </span>
            )}
          </div>
        </div>
      </div>
      <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
        <button 
          onClick={() => onEdit(log)}
          className="p-2 hover:bg-[#F5F5F0] rounded-full text-[#5A5A40] transition-colors"
        >
          <Pencil className="w-4 h-4" />
        </button>
        <button 
          onClick={() => setConfirmDelete(true)}
          className="p-2 hover:bg-rose-50 rounded-full text-rose-600 transition-colors"
        >
          <Trash2 className="w-4 h-4" />
        </button>
      </div>

      <ConfirmModal 
        isOpen={confirmDelete}
        title="¿Eliminar contacto?"
        message="Esta acción eliminará permanentemente este contacto de la agenda."
        onConfirm={handleDelete}
        onCancel={() => setConfirmDelete(false)}
      />
    </motion.div>
  );
}

function HotelLogApp() {
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [isAuthReady, setIsAuthReady] = useState(false);
  const [activeCategory, setActiveCategory] = useState<Category | 'Dashboard'>('Dashboard');
  const [searchTerm, setSearchTerm] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editingEntry, setEditingEntry] = useState<LogEntry | undefined>(undefined);
  const [fcmToken, setFcmToken] = useState<string | null>(null);

  // FCM Setup
  useEffect(() => {
    if (!user || !messaging) return;

    const setupFCM = async () => {
      try {
        const permission = await Notification.requestPermission();
        if (permission === 'granted') {
          // Note: VAPID key is required for web push. 
          // User must provide this in .env as VITE_VAPID_KEY
          const vapidKey = import.meta.env.VITE_VAPID_KEY;
          if (vapidKey) {
            const token = await getToken(messaging, { vapidKey });
            if (token) {
              setFcmToken(token);
              await setDoc(doc(db, 'fcm_tokens', user.uid), {
                token,
                updatedAt: Timestamp.now(),
                email: user.email,
                name: profile?.name
              });
            }
          } else {
            console.warn('FCM: VITE_VAPID_KEY not found in environment variables.');
          }
        }
      } catch (err) {
        console.error('Error setting up FCM:', err);
      }
    };

    setupFCM();

    const unsubscribe = onMessage(messaging, (payload) => {
      if (Notification.permission === 'granted') {
        new Notification(payload.notification?.title || 'Salou Park - Aviso', {
          body: payload.notification?.body,
          icon: 'https://media.licdn.com/dms/image/v2/C4D0BAQG_X_X_X_X/company-logo_200_200/company-logo_200_200/0/1630652646464?e=2147483647&v=beta&t=X_X_X_X'
        });
      }
    });

    return () => unsubscribe();
  }, [user, profile]);

  // High Priority Local Notifications (Fallback/Simulated)
  useEffect(() => {
    if (!user || logs.length === 0) return;

    // Only notify for logs created in the last 10 seconds (to avoid spam on initial load)
    const now = Date.now();
    const recentHighPriority = logs.filter(log => 
      log.priority === 'high' && 
      !log.isResolved && 
      log.createdBy !== user.uid &&
      (now - log.createdAt.toMillis()) < 10000
    );

    recentHighPriority.forEach(log => {
      if (Notification.permission === 'granted') {
        new Notification(`¡URGENTE! - ${log.category}`, {
          body: log.title,
          icon: 'https://media.licdn.com/dms/image/v2/C4D0BAQG_X_X_X_X/company-logo_200_200/company-logo_200_200/0/1630652646464?e=2147483647&v=beta&t=X_X_X_X'
        });
      }
    });
  }, [logs, user]);

  const handleEdit = (entry: LogEntry) => {
    setEditingEntry(entry);
    setShowModal(true);
  };

  const handleCloseModal = () => {
    setShowModal(false);
    setEditingEntry(undefined);
  };

  // Auth Listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setIsAuthReady(true);
      if (u) {
        const isAdmin = u.email === 'sergio.esteve01@gmail.com';
        setProfile({
          name: u.displayName || 'User',
          email: u.email || '',
          role: isAdmin ? 'admin' : 'receptionist'
        });
      } else {
        setProfile(null);
      }
    });
    return () => unsubscribe();
  }, []);

  // Data Listeners
  useEffect(() => {
    if (!user || !isAuthReady) return;

    const logsQuery = query(collection(db, 'logs'), orderBy('createdAt', 'desc'));
    const unsubscribe = onSnapshot(logsQuery, (snapshot) => {
      const logsData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as LogEntry));
      setLogs(logsData);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'logs');
    });

    return () => unsubscribe();
  }, [user, isAuthReady]);

  const handleLogin = async () => {
    const provider = new GoogleAuthProvider();
    try {
      await signInWithPopup(auth, provider);
    } catch (error) {
      console.error("Login failed", error);
    }
  };

  const handleLogout = () => signOut(auth);

  const stats = useMemo(() => {
    const openLogs = logs.filter(l => !l.isResolved);
    return {
      totalOpen: openLogs.length,
      urgent: openLogs.filter(l => l.priority === 'high').length,
      incidencias: openLogs.filter(l => l.category === 'Incidencias').length,
      despertadores: openLogs.filter(l => l.category === 'Despertadores').length,
    };
  }, [logs]);

  const filteredLogs = useMemo(() => {
    let result = logs.filter(log => {
      const matchesCategory = activeCategory === 'Dashboard' 
        ? (log.showInDashboard !== false)
        : log.category === activeCategory;
      const matchesSearch = log.title.toLowerCase().includes(searchTerm.toLowerCase()) || 
                            log.content.toLowerCase().includes(searchTerm.toLowerCase()) ||
                            log.authorName.toLowerCase().includes(searchTerm.toLowerCase());
      return matchesCategory && matchesSearch;
    });

    if (activeCategory === 'Contactos') {
      return [...result].sort((a, b) => a.title.localeCompare(b.title));
    }
    return result;
  }, [logs, activeCategory, searchTerm]);

  const categories: { name: Category; icon: any; color: string }[] = [
    { name: "Particulares", icon: User, color: "text-blue-600" },
    { name: "Grupos", icon: Users, color: "text-[#002147]" },
    { name: "Despertadores", icon: Bell, color: "text-amber-600" },
    { name: "Contactos", icon: Contact, color: "text-emerald-600" },
    { name: "Info Importante", icon: Info, color: "text-rose-600" },
    { name: "Incidencias", icon: MessageSquareWarning, color: "text-orange-600" },
  ];

  if (!isAuthReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F5F5F0]">
        <div className="animate-pulse flex flex-col items-center">
          <div className="w-16 h-16 bg-[#002147] rounded-2xl flex items-center justify-center mb-6 shadow-lg">
            <Hotel className="w-10 h-10 text-white" />
          </div>
          <p className="text-[#002147] font-serif italic">Iniciando Libro de Recepción...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F5F5F0] p-4">
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="max-w-md w-full bg-white rounded-[32px] p-12 shadow-xl text-center border border-black/5"
        >
          <div className="w-24 h-24 bg-[#002147] rounded-3xl flex items-center justify-center mx-auto mb-8 shadow-xl overflow-hidden">
            <img 
              src="https://media.licdn.com/dms/image/v2/C4D0BAQG_X_X_X_X/company-logo_200_200/company-logo_200_200/0/1630652646464?e=2147483647&v=beta&t=X_X_X_X" 
              alt="4R Hotels Logo" 
              className="w-full h-full object-cover"
              referrerPolicy="no-referrer"
              onError={(e) => {
                (e.target as HTMLImageElement).style.display = 'none';
                (e.target as HTMLImageElement).parentElement!.innerHTML = '<div class="text-white font-black text-2xl">4R</div>';
              }}
            />
          </div>
          <h1 className="text-4xl font-serif text-[#1A1A1A] mb-4">Salou Park</h1>
          <p className="text-[#002147]/70 mb-10 leading-relaxed">
            Libro de Recepción Digital. Acceso exclusivo para personal autorizado.
          </p>
          <button 
            onClick={handleLogin}
            className="w-full bg-[#002147] text-white py-4 rounded-full font-bold hover:bg-[#001a3a] transition-all flex items-center justify-center gap-3 shadow-lg shadow-[#002147]/20"
          >
            <User className="w-5 h-5" />
            Identificarse con Google
          </button>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F5F5F0] text-[#1A1A1A] font-sans flex">
      {/* Sidebar Navigation */}
      <aside className="w-72 bg-white border-r border-black/5 flex flex-col sticky top-0 h-screen z-40">
        <div className="p-8 border-b border-black/5">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 bg-[#002147] rounded-xl flex items-center justify-center shadow-md overflow-hidden">
              <img 
                src="https://media.licdn.com/dms/image/v2/C4D0BAQG_X_X_X_X/company-logo_200_200/company-logo_200_200/0/1630652646464?e=2147483647&v=beta&t=X_X_X_X" 
                alt="4R Logo" 
                className="w-full h-full object-cover"
                referrerPolicy="no-referrer"
                onError={(e) => {
                  (e.target as HTMLImageElement).style.display = 'none';
                  (e.target as HTMLImageElement).parentElement!.innerHTML = '<div class="text-white font-black text-sm">4R</div>';
                }}
              />
            </div>
            <h2 className="text-lg font-serif font-bold text-[#002147]">Salou Park</h2>
          </div>
          <p className="text-[10px] text-[#002147]/60 uppercase tracking-[0.2em] font-black">Libro de Recepción</p>
        </div>

        <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
          <button 
            onClick={() => setActiveCategory('Dashboard')}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-2xl transition-all ${
              activeCategory === 'Dashboard' ? 'bg-[#002147] text-white shadow-lg shadow-[#002147]/20' : 'hover:bg-[#F5F5F0] text-[#002147]'
            }`}
          >
            <LayoutDashboard className="w-5 h-5" />
            <span className="font-bold">Dashboard</span>
          </button>

          <div className="pt-4 pb-2 px-4">
            <p className="text-[10px] uppercase font-black tracking-widest text-[#002147]/40">Apartados</p>
          </div>

          {categories.map(cat => (
            <button 
              key={cat.name}
              onClick={() => setActiveCategory(cat.name)}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-2xl transition-all ${
                activeCategory === cat.name ? 'bg-[#002147] text-white shadow-lg shadow-[#002147]/20' : 'hover:bg-[#F5F5F0] text-[#002147]'
              }`}
            >
              <cat.icon className={`w-5 h-5 ${activeCategory === cat.name ? 'text-white' : cat.color}`} />
              <span className="font-bold">{cat.name}</span>
            </button>
          ))}
        </nav>

        <div className="p-6 border-t border-black/5 bg-[#F5F5F0]/30">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 bg-white rounded-full flex items-center justify-center border border-black/5 shadow-sm">
              <User className="w-6 h-6 text-[#002147]" />
            </div>
            <div className="overflow-hidden">
              <p className="text-xs font-bold truncate">{profile?.name}</p>
              <p className="text-[10px] text-[#002147]/60 font-black uppercase tracking-tighter">{profile?.role}</p>
            </div>
          </div>
          <button 
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-rose-50 text-rose-600 rounded-2xl text-xs font-bold hover:bg-rose-100 transition-all"
          >
            <LogOut className="w-4 h-4" />
            Cerrar Sesión
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col min-h-screen">
        <header className="bg-white/80 backdrop-blur-md border-b border-black/5 px-8 py-6 sticky top-0 z-30 flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-serif">{activeCategory}</h1>
            <p className="text-xs text-[#002147]/60 mt-1">
              {activeCategory === 'Dashboard' ? 'Tabloide general de información' : `Registro de ${activeCategory}`}
            </p>
          </div>

          <div className="flex items-center gap-4">
            <div className="relative">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#002147]/40" />
              <input 
                type="text" 
                placeholder="Buscar en el libro..." 
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10 pr-4 py-2.5 bg-[#F5F5F0] border-none rounded-full text-sm w-64 focus:ring-2 focus:ring-[#002147]/20"
              />
            </div>
            <button 
              onClick={() => exportToDoc(logs)}
              className="p-2.5 bg-white border border-black/5 rounded-full text-[#002147] hover:bg-[#F5F5F0] transition-all shadow-sm flex items-center gap-2"
              title="Exportar libro a Word"
            >
              <FileDown className="w-5 h-5" />
              <span className="text-xs font-bold pr-1">Exportar</span>
            </button>
            <button 
              onClick={() => setShowModal(true)}
              className="bg-[#002147] text-white px-6 py-2.5 rounded-full font-bold flex items-center gap-2 hover:bg-[#001a3a] transition-all shadow-lg shadow-[#002147]/20"
            >
              <Plus className="w-5 h-5" />
              Nuevo Ingreso
            </button>
          </div>
        </header>

        <div className="p-8 max-w-5xl mx-auto w-full space-y-8">
          {activeCategory === 'Dashboard' && (
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
              <div className="bg-white p-6 rounded-[24px] border border-black/5 shadow-sm">
                <p className="text-[10px] font-black uppercase tracking-widest text-[#002147]/40 mb-1">Pendientes</p>
                <p className="text-3xl font-serif text-[#002147]">{stats.totalOpen}</p>
              </div>
              <div className="bg-rose-50 p-6 rounded-[24px] border border-rose-100 shadow-sm">
                <p className="text-[10px] font-black uppercase tracking-widest text-rose-600/50 mb-1">Urgentes</p>
                <p className="text-3xl font-serif text-rose-600">{stats.urgent}</p>
              </div>
              <div className="bg-orange-50 p-6 rounded-[24px] border border-orange-100 shadow-sm">
                <p className="text-[10px] font-black uppercase tracking-widest text-orange-600/50 mb-1">Incidencias</p>
                <p className="text-3xl font-serif text-orange-600">{stats.incidencias}</p>
              </div>
              <div className="bg-amber-50 p-6 rounded-[24px] border border-amber-100 shadow-sm">
                <p className="text-[10px] font-black uppercase tracking-widest text-amber-600/50 mb-1">Despertadores</p>
                <p className="text-3xl font-serif text-amber-600">{stats.despertadores}</p>
              </div>
            </div>
          )}

          <AnimatePresence mode="popLayout">
            {filteredLogs.length === 0 ? (
              <motion.div 
                key="empty-state"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="text-center py-20"
              >
                <div className="w-20 h-20 bg-white rounded-[32px] flex items-center justify-center mx-auto mb-6 border border-black/5">
                  <Search className="w-8 h-8 text-[#002147]/10" />
                </div>
                <h3 className="text-xl font-serif text-[#002147]">No hay ingresos aquí</h3>
                <p className="text-sm text-[#002147]/60 mt-2">El libro está vacío para este apartado o búsqueda.</p>
              </motion.div>
            ) : activeCategory === 'Contactos' ? (
              <motion.div 
                key="contactos-list"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="space-y-3"
              >
                {filteredLogs.map((log) => (
                  <ContactAgendaItem 
                    key={log.id} 
                    log={log} 
                    onEdit={handleEdit} 
                  />
                ))}
              </motion.div>
            ) : (
              filteredLogs.map((log) => (
                <LogEntryCard 
                  key={log.id} 
                  log={log} 
                  user={user} 
                  profile={profile} 
                  onEdit={handleEdit} 
                  categories={categories} 
                />
              ))
            )}
          </AnimatePresence>
        </div>
      </main>

      <AnimatePresence>
        {showModal && (
          <NewEntryModal 
            isOpen={showModal} 
            onClose={handleCloseModal} 
            user={user} 
            profile={profile} 
            initialCategory={activeCategory} 
            entry={editingEntry}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
